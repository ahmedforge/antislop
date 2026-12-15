import { updateReportControl } from "./submission-ui";
import { watchBlocklist } from "./blocklist-cache";
import { SELECTORS } from "./selectors";
import { applyFilter, setBlocklist, resolveChannelId, type Channel } from "./filter";
import { DEFAULT_SETTINGS, watchSettings } from "./settings";
import { channelKey, type Rules, watchRules, titleReason } from "./rules";
declare const __COMMUNITY__: boolean;
import { updateBlockButton } from "./personal";

let settings = { ...DEFAULT_SETTINGS };
let rules: Rules = new Map();
let phrases: string[] = [];

function extractChannel(card: Element): Channel | null {
  const channel: Channel = { channelId: null, handle: null };
  const bylines = card.querySelectorAll<HTMLAnchorElement>(SELECTORS.bylines);
  const links = bylines.length ? bylines : card.querySelectorAll<HTMLAnchorElement>(SELECTORS.channelLinks);
  for (const link of links) {
    if (link.closest(SELECTORS.description)) continue;
    const key = channelKey(link.href);
    if (!key) continue;
    if (key.startsWith("@")) channel.handle ??= key;
    else channel.channelId ??= key;
  }
  return channel.channelId || channel.handle ? channel : null;
}

const pending = new Set<Element>();
let scheduled = false;

function queueCard(candidate: Element): void {
  let card = candidate;
  let parent = card.parentElement?.closest(SELECTORS.cards);
  while (parent) {
    card = parent;
    parent = card.parentElement?.closest(SELECTORS.cards);
  }
  pending.add(card);
}

function collect(root: Element): void {
  const containingCard = root.closest(SELECTORS.cards);
  if (containingCard) { queueCard(containingCard); return; }
  for (const card of root.querySelectorAll(SELECTORS.cards)) queueCard(card);
}

function inspect(card: Element) {
  const channel = extractChannel(card);
  const key = channel?.handle ?? channel?.channelId ?? null;
  const action = (channel?.channelId && rules.get(channel.channelId)) || (key && rules.get(key));
  const titleNode = card.querySelector(SELECTORS.title);
  const title = titleNode?.textContent?.trim() || titleNode?.getAttribute("title")?.trim() || "";
  const video = card.querySelector<HTMLAnchorElement>(SELECTORS.video);
  let videoKey = "";
  if (video) videoKey = video.search ? new URLSearchParams(video.search).get("v") || video.pathname : video.pathname;
  const reason = action === "block" ? "Channel on your blocklist" : titleReason(title, phrases, settings.automatic);
  if (__COMMUNITY__) updateReportControl(card, channel, resolveChannelId(channel));
  updateBlockButton(card, settings.enabled && !action ? key : null);
  applyFilter(card, channel, settings, reason, action === "allow", videoKey || title);
}

function flush(): void {
  scheduled = false;
  for (const card of pending) if (card.isConnected) inspect(card);
  pending.clear();
}

function scheduleFlush(): void {
  if (!scheduled && pending.size) {
    scheduled = true;
    requestAnimationFrame(flush);
  }
}

function rescan() {
  collect(document.documentElement);
  scheduleFlush();
}

const observer = new MutationObserver(mutations => {
  for (const mutation of mutations) {
    const target = mutation.target instanceof Element ? mutation.target : mutation.target.parentElement;
    const card = target?.closest(SELECTORS.cards);
    if (card) {
      queueCard(card);
      continue;
    }
    for (const node of mutation.addedNodes) if (node instanceof Element) collect(node);
  }
  scheduleFlush();
});
observer.observe(document.documentElement, {
  childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["href", "title"],
});
if (__COMMUNITY__) watchBlocklist(channels => { setBlocklist(channels); rescan(); });
watchRules(next => {
  rules = next;
  phrases = [...rules].filter(([, action]) => action === "phrase").map(([name]) => name.slice(6));
  rescan();
});
watchSettings(next => { settings = next; rescan(); });
chrome.runtime.onMessage.addListener((message, _sender, respond) => {
  if (message?.type === "antislop-count") {
    respond(document.querySelectorAll(".antislop-hide,.antislop-collapse,.antislop-blur").length);
  }
});
rescan();
