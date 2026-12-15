import { COMMUNITY } from "./config";
export type Mode = "blur" | "collapse" | "hide";
export type Settings = { mode: Mode; enabled: boolean; automatic: boolean };
export const DEFAULT_SETTINGS: Settings = { mode: COMMUNITY ? "blur" : "collapse", enabled: true, automatic: true };
const area = COMMUNITY ? "sync" : "local";
export const settingsStore = chrome.storage[area];

export function normalizeSettings(raw: Record<string, unknown>): Settings {
  return {
    mode: raw.mode === "collapse" || raw.mode === "hide" || raw.mode === "blur" ? raw.mode : DEFAULT_SETTINGS.mode,
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : true,
    automatic: typeof raw.automatic === "boolean" ? raw.automatic : true,
  };
}

export function watchSettings(onUpdate: (settings: Settings) => void): void {
  const keys = Object.keys(DEFAULT_SETTINGS);
  let revision = 0;
  function read() {
    const current = ++revision;
    void settingsStore.get(keys).then(stored => {
      if (current === revision) onUpdate(normalizeSettings(stored));
    }).catch(() => { if (current === revision) onUpdate({ ...DEFAULT_SETTINGS }); });
  }
  chrome.storage.onChanged.addListener((changes, source) => {
    if (source === area && keys.some(key => key in changes)) read();
  });
  read();
}
