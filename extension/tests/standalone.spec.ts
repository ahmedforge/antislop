import { test, expect, chromium, type BrowserContext, type Page } from "@playwright/test";
import path from "node:path";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
const root = path.resolve(process.env.ANTISLOP_TEST_DIR || "dist-standalone-test");
let context: BrowserContext, popup: Page, page: Page, profile: string;
const body = `<!doctype html><style>
ytd-video-renderer, yt-lockup-view-model, ytm-shorts-lockup-view-model-v2 { display:block; width:320px; margin:10px; }
h3 { height:70px; } </style>
<ytd-video-renderer id="clip"><h3><a href="/watch?v=one">Song (AI Cover)</a></h3><a href="/@Artist">Artist</a></ytd-video-renderer>
<yt-lockup-view-model id="discussion"><h3><a href="/watch?v=two">How to spot AI-generated music</a></h3>
<a href="/@teacher">Teacher</a><div id="description"><a href="/@artist">Credit</a></div></yt-lockup-view-model>
<ytm-shorts-lockup-view-model-v2 id="short"><ytm-shorts-lockup-view-model><h3><a href="/shorts/example">Sunset #AIGenerated</a></h3></ytm-shorts-lockup-view-model></ytm-shorts-lockup-view-model-v2>
<ytd-video-renderer id="safe"><h3><a href="/watch?v=three">Jazz playlist</a></h3><a href="/@artist">Artist</a></ytd-video-renderer>
<ytd-video-renderer id="plain"><h3>AI news</h3><div id="description"><a href="/@artist">Credit</a></div></ytd-video-renderer>`;

async function launch() {
  context = await chromium.launchPersistentContext(profile, {
    headless: true, channel: "chromium", args: ["--disable-extensions-except=" + root, "--load-extension=" + root],
  });
  await context.route("https://www.youtube.com/**", route => route.fulfill({ contentType: "text/html", body }));
  popup = context.pages()[0];
  await popup.goto("chrome://extensions/");
  const id = await popup.locator("extensions-item").filter({hasText: "AntiSlop"}).first().getAttribute("id");
  await popup.goto("chrome-extension://" + id + "/popup.html");
  await expect(popup.locator("#enabled")).toBeEnabled();
  page = await context.newPage();
  await page.goto("https://www.youtube.com/");
}
async function add(type: string, input: string) {
  await popup.locator("#action").selectOption(type);
  await popup.locator("#input").fill(input);
  await popup.locator("#add").click();
}

test.beforeEach(async () => {
  profile = await mkdtemp(path.join(tmpdir(), "antislop-offline-"));
  await launch();
});
test.afterEach(async () => {
  await context?.close();
  if (profile) await rm(profile, {recursive:true,force:true});
});
test("fresh install works without a server, skips discussions, and targets a nested Short once", async () => {
  const manifest = JSON.parse(await readFile(path.join(root,"manifest.json"),"utf8"));
  expect(manifest.permissions).toEqual(["storage"]);
  expect(manifest.host_permissions).toBeUndefined();
  expect(manifest.background).toBeUndefined();
  await expect(page.locator(".antislop-collapse")).toHaveCount(2);
  await expect(page.locator("#short .antislop-panel")).toHaveCount(1);
  await expect(page.locator("#clip .antislop-panel")).toContainText("AI Cover");
  await expect(page.locator("#discussion, #safe, #plain").locator(".antislop-panel")).toHaveCount(0);
  await expect(page.locator(".antislop-report, #plain .antislop-block")).toHaveCount(0);
  await expect(popup.locator("#count")).toContainText("2 cards filtered");
  await popup.locator("#automatic").uncheck();
  await expect(page.locator(".antislop-collapse")).toHaveCount(0);
});
test("personal block via hover applies across tabs and can be undone", async () => {
  const other = await context.newPage();
  await other.goto("https://www.youtube.com/results");
  const safe = page.locator("#safe");
  await safe.locator("button").evaluate((b: HTMLButtonElement) => b.click());
  await expect(popup.locator("#total")).toHaveText("0");
  await safe.hover();
  await safe.locator(".antislop-block").click();
  await expect(other.locator("#safe")).toHaveClass(/antislop-collapse/);
  await expect(popup.locator("#rules")).toContainText("@artist");
  await expect(page.locator("#discussion")).not.toHaveClass(/antislop-collapse/);
  await page.getByRole("button", {name:"Undo"}).click();
  await expect(other.locator("#safe")).not.toHaveClass(/antislop-collapse/);
  await expect(popup.locator("#total")).toHaveText("0");
});
test("title rules, allow exceptions, pause and removal survive a browser restart", async () => {
  await add("block", "https://notyoutube.example/@artist");
  await expect(popup.locator("#status")).toContainText("Use an @handle");
  await add("phrase", "JAZZ");
  await expect(page.locator("#safe")).toHaveClass(/antislop-collapse/);
  await add("allow","https://www.youtube.com/@ArTiSt/videos");
  await expect(page.locator("#safe")).not.toHaveClass(/antislop-collapse/);
  await expect(page.locator("#clip")).not.toHaveClass(/antislop-collapse/);
  await popup.locator("#mode").selectOption("hide");
  await expect(page.locator("#short")).toBeHidden();
  await context.close();
  await launch();
  await expect(popup.locator("#total")).toHaveText("2");
  await expect(page.locator("#short")).toBeHidden();
  await expect(page.locator("#clip")).toBeVisible();
  await popup.getByRole("button",{name:"Remove @artist"}).click();
  await expect(page.locator("#safe")).toBeHidden();
  await popup.locator("#enabled").uncheck();
  await expect(page.locator(".antislop-hide")).toHaveCount(0);
  await popup.locator("#enabled").check();
  await expect(page.locator(".antislop-hide")).toHaveCount(3);
});
test("reveal is limited to a video, even when a channel reuses the same card", async () => {
  const clip = page.locator("#clip");
  await clip.getByRole("button",{name:"Show",exact:true}).click();
  await expect(clip).not.toHaveClass(/antislop-collapse/);
  await clip.locator("h3 a").evaluate(a => a.setAttribute("href","/watch?v=next"));
  await expect(clip).toHaveClass(/antislop-collapse/);
  await clip.locator("h3 a").evaluate(a => { a.firstChild!.nodeValue = "Acoustic song"; });
  await expect(clip).not.toHaveClass(/antislop-collapse/);
  await clip.locator("h3 a").evaluate(a => { a.firstChild!.nodeValue = "Made with AI"; });
  await expect(clip).toHaveClass(/antislop-collapse/);
});
test("blocking after reveal reapplies filtering, and music playlists match without hiding news", async () => {
  const clip = page.locator("#clip");
  await clip.getByRole("button",{name:"Show",exact:true}).click();
  await clip.hover();
  await clip.locator(".antislop-block").click();
  await expect(clip).toHaveClass(/antislop-collapse/);
  await page.locator("#plain h3").evaluate(h => { h.textContent = "AI Music Playlist 2026"; });
  await expect(page.locator("#plain")).toHaveClass(/antislop-collapse/);
  await page.locator("#plain h3").evaluate(h => { h.textContent = "AI music playlist news"; });
  await expect(page.locator("#plain")).not.toHaveClass(/antislop-collapse/);
});
