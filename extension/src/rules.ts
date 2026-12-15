export type Action = "block" | "allow" | "phrase";
export type Rules = Map<string, Action>;
export const prefix = "rule:";
export const normalize = (s: string) => s.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();

export function channelKey(input: string): string | null {
  let value = input.trim();
  if (/^UC[\w-]{22}$/.test(value)) return value;
  if (!value.startsWith("@")) {
    try {
      const url = new URL(value);
      if (url.protocol !== "https:" || !["www.youtube.com", "youtube.com", "m.youtube.com"].includes(url.hostname)) return null;
      const id = /^\/channel\/(UC[\w-]{22})(?:\/|$)/.exec(url.pathname);
      if (id) return id[1];
      const handle = /^\/(@[^/]+)(?:\/|$)/.exec(url.pathname);
      if (!handle) return null;
      value = decodeURIComponent(handle[1]);
    } catch { return null; }
  }
  value = normalize(value);
  return /^@[\p{L}\p{N}\p{M}_.·-]{1,100}$/u.test(value) ? value : null;
}

export function ruleKey(input: string, action: Action): string | null {
  if (action !== "phrase") return channelKey(input);
  const phrase = normalize(input);
  return phrase.length >= 2 && phrase.length <= 100 ? "title:" + phrase : null;
}

// One local key per rule avoids overwriting edits made in another tab.
export function watchRules(update: (rules: Rules) => void, failure?: () => void): void {
  const rules: Rules = new Map();
  const touched = new Set<string>();
  let loaded = false;
  function apply(key: string, value: unknown) {
    const name = key.slice(prefix.length);
    if (value === "block" || value === "allow" || value === "phrase") rules.set(name, value);
    else rules.delete(name);
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    let changed = false;
    for (const [key, change] of Object.entries(changes)) {
      if (!key.startsWith(prefix)) continue;
      if (!loaded) touched.add(key);
      apply(key, change.newValue);
      changed = true;
    }
    if (changed) update(rules);
  });
  void chrome.storage.local.get(null).then(stored => {
    for (const [key, value] of Object.entries(stored)) {
      if (key.startsWith(prefix) && !touched.has(key)) apply(key, value);
    }
    loaded = true;
    touched.clear();
    update(rules);
  }).catch(() => { loaded = true; failure?.(); });
}

const disclosure = /#(?:aigenerated|aicover|aimusic|aiart|aivideo|madebyai|madewithai|sunoai)\b|\b(?:ai[- ]generated|ai[- ]cover(?: song)?|ai[- ]music (?:playlist|mix|video)|ai[- ](?:songs?|covers?) (?:playlist|mix)|(?:made|created|produced|generated|composed|sung) (?:with|by|using) (?:generative )?ai)\b/i;
const discussion = /\b(?:how (?:to|i|we)|detect(?:ing|ion)?|spot(?:ting)?|tutorial|explained|review|news|discussion|guide|debunk(?:ed|ing)?|is (?:it|this)|not|never|no|isn['’]t|without|fake vs|vs\.? real)\b/i;

export function titleReason(title: string, phrases: string[], automatic: boolean): string | null {
  const text = normalize(title).replace(/[‐‑‒–—]/g, "-");
  const custom = phrases.find(p => text.includes(p));
  if (custom) return "Title contains “" + custom + "”";
  if (!automatic || discussion.test(text) || text.endsWith("?")) return null;
  const match = disclosure.exec(title.normalize("NFKC").trim().replace(/\s+/g, " ").replace(/[‐‑‒–—]/g, "-"));
  return match ? "AI title match · " + match[0] : null;
}
