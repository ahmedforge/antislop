import { build } from "esbuild";
import { copyFile, mkdir, rm, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// Resolve paths relative to this script, even when invoked from another folder.
const root = new URL("./", import.meta.url);
const testing = process.argv.includes("--test");
const standaloneTest = process.argv.includes("--standalone-test");
const community = !standaloneTest && !process.argv.includes("--standalone") &&
  (testing || process.argv.includes("--community") || !!process.env.ANTISLOP_API_BASE_URL);
const api = new URL(!community ? "https://unused.invalid" : testing ? "http://127.0.0.1:18076" : (process.env.ANTISLOP_API_BASE_URL ?? "http://127.0.0.1:8000"));
if (api.username || api.password || api.search || api.hash || api.pathname !== "/" ||
    (api.protocol !== "https:" && !(api.protocol === "http:" && ["localhost", "127.0.0.1"].includes(api.hostname)))) {
  throw new Error("API base URL must be an HTTPS origin (HTTP allowed only for loopback development).");
}
const dist = new URL(testing ? "dist-test/" : standaloneTest ? "dist-standalone-test/" : "dist/", root);
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await build({
  entryPoints: (community ? ["content", "popup", "background"] : ["content", "popup"]).map((name) => fileURLToPath(new URL(`src/${name}.ts`, root))),
  outdir: fileURLToPath(dist),
  define: { __COMMUNITY__: JSON.stringify(community), __ANTISLOP_API_BASE_URL__: JSON.stringify(community ? api.origin : "") },
  bundle: true,
  minifySyntax: process.argv.includes("--release"),
  format: "iife",
  platform: "browser",
  target: "chrome110",
  sourcemap: !process.argv.includes("--release"),
  logLevel: "info",
});
for (const file of ["content.css", "popup.html", "popup.css", "icon16.png", "icon32.png", "icon48.png", "icon128.png"]) {
  await copyFile(new URL(file, root), new URL(file, dist));
}
const manifest = JSON.parse(await readFile(new URL("manifest.json", root), "utf8"));
if (community) {
  manifest.background = {service_worker: "background.js"};
  manifest.permissions.push("alarms");
  manifest.host_permissions = [`${api.protocol}//${api.hostname}/*`];
}
await writeFile(new URL("manifest.json", dist), JSON.stringify(manifest, null, 2) + "\n");
console.log(`Built extension/${testing ? "dist-test" : standaloneTest ? "dist-standalone-test" : "dist"} — ready to load unpacked.`);
