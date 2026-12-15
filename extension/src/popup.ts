import { COMMUNITY } from "./config";
import { settingsStore, watchSettings } from "./settings";
import { type Action, ruleKey, prefix, watchRules } from "./rules";

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const enabled = el<HTMLInputElement>("enabled");
const automatic = el<HTMLInputElement>("automatic");
const mode = el<HTMLSelectElement>("mode");
const action = el<HTMLSelectElement>("action");
const input = el<HTMLInputElement>("input");
const status = el("status");
if (COMMUNITY) el("privacy").textContent = "Community sync enabled · Personal rules stay local";

function message(text: string, error = false) {
  status.classList.toggle("error", error);
  status.textContent = text;
}

watchSettings(settings => {
  enabled.checked = settings.enabled;
  automatic.checked = settings.automatic;
  mode.value = settings.mode;
  el("power").textContent = settings.enabled ? "Filtering" : "Paused";
  el("warning").hidden = settings.mode !== "hide";
  for (const field of [enabled, automatic, mode]) field.disabled = false;
});

for (const field of [enabled, automatic, mode]) {
  field.addEventListener("change", async () => {
    field.disabled = true;
    try {
      await settingsStore.set({ [field.id]: field instanceof HTMLSelectElement ? field.value : field.checked });
      message("Saved");
    } catch {
      const previous = await settingsStore.get(field.id).catch(() => ({} as Record<string, unknown>));
      if (field instanceof HTMLSelectElement) field.value = String(previous.mode ?? (COMMUNITY ? "blur" : "collapse"));
      else field.checked = previous[field.id] !== false;
      message("Could not save. Please try again.", true);
    } finally { field.disabled = false; }
  });
}

action.addEventListener("change", () => {
  input.placeholder = action.value === "phrase" ? "Words in a video title" : "@handle or channel URL";
  input.value = "";
  message("");
  input.focus();
});

const labels = { block: "Blocked", allow: "Allowed", phrase: "Title" };
watchRules(rules => {
  const list = el("rules");
  el("total").textContent = String(rules.size);
  el("hint").hidden = rules.size !== 0;
  list.replaceChildren();
  for (const [key, type] of [...rules].reverse()) {
    const li = document.createElement("li");
    const value = type === "phrase" ? key.slice(6) : key;
    li.textContent = labels[type] + " · " + value;
    const remove = document.createElement("button");
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", "Remove " + value);
    remove.addEventListener("click", async () => {
      try { await chrome.storage.local.remove(prefix + key); message("Rule removed"); }
      catch { message("Could not remove rule.", true); }
    });
    li.append(remove);
    list.append(li);
  }
}, () => message("Could not load personal rules.", true));

document.querySelector("form")!.addEventListener("submit", async event => {
  event.preventDefault();
  const type = action.value as Action;
  const key = ruleKey(input.value, type);
  if (!key) {
    message(type === "phrase" ? "Enter 2–100 characters." : "Use an @handle, UC channel ID or YouTube channel URL.", true);
    return;
  }
  try {
    await chrome.storage.local.set({ [prefix + key]: type });
    input.value = "";
    message("Rule saved");
    el("rules").scrollTop = 0;
  } catch { message("Could not save rule.", true); }
});

async function countMatches() {
  try {
    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    if (tab?.id === undefined) return;
    const n = await chrome.tabs.sendMessage(tab.id, { type: "antislop-count" });
    if (typeof n === "number") el("count").textContent = n + (n === 1 ? " card filtered" : " cards filtered");
  } catch {
    el("count").textContent = "Open or refresh YouTube";
  }
}
void countMatches();
setInterval(countMatches, 800);
