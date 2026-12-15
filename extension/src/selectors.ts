// Match recommendation cards, never the active player or the Shorts viewer.
export const SELECTORS = {
  cards: [
    "ytd-rich-item-renderer", "ytd-video-renderer", "ytd-compact-video-renderer",
    "yt-lockup-view-model", "ytm-shorts-lockup-view-model-v2",
    "ytm-shorts-lockup-view-model", "ytd-reel-item-renderer",
    "ytm-video-with-context-renderer", "ytm-compact-video-renderer",
  ].join(","),
  channelLinks: 'a[href*="/channel/"], a[href*="/@"]',
  bylines: 'ytd-channel-name a[href], #channel-name a[href], #avatar-link[href], .yt-content-metadata-view-model__metadata-text a[href*="/@"]',
  description: "#description-text, .metadata-snippet-text, ytd-text-inline-expander, #description",
  title: '#video-title, .yt-lockup-metadata-view-model__title, h3 a[href], h3[title], .media-item-headline, h3',
  video: 'a[href*="/watch?"], a[href*="/shorts/"]',
} as const;
