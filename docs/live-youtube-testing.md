# Live YouTube smoke test — 2026-11-01

Tested the locally loaded v0.1.0 extension in Chrome on real YouTube pages.
This is a limited smoke test, not full live compatibility certification.
No real-channel reports or appeals were submitted and no blocklist entries were changed.

| Surface | Observed result |
| --- | --- |
| Search | Report controls appeared on 11 of 12 initially observed cards. After scrolling, 20 controls on 21 cards; no duplicate direct report controls found. |
| Report dialog | Opened on a real card, displayed its handle, explained the three submitted fields, and requested a stable channel ID because only a handle was available. Cancel removed the dialog. |
| Home | 37 rich-item containers; 16 exposed channel links, all 16 received controls, with no duplicate controls per rich-item container. |
| Watch recommendations | Eight newer lockup cards, none with channel links, and no report controls. Two sampled cards contained only video links. Playback was paused after inspection. |

The current selectors cannot identify channels in the observed watch-page layout.
Skipping these cards avoids guessing from names or sending browsing activity to a
resolver. This is an actual coverage limitation: that layout cannot currently be
filtered by channel. Counts are snapshots of dynamic pages, not fixed expectations.

Live Blur/Collapse/Hide, reveal, appeal, popup preference changes, and end-to-end
sync were not verified in this smoke test. Their existing fixture tests do not
substitute for those live checks. A separate, clearly temporary local test setup
is needed to trigger filtering without falsely adding creators to the community
blocklist. Do not claim all live checks passed.

## Isolated end-to-end live test — 2026-11-03

A separately loaded extension named `AntiSlop — LOCAL TEST ONLY` targeted a
separate Compose project/API on port 18077, with its own PostgreSQL and Redis.
Its copied build used a 30-second alarm; the regular build retains hourly sync.
No changes to production extension source were needed for this test.

Verified through real YouTube search cards and the real local test backend:

1. The report form submitted a clearly labeled synthetic channel ID. The isolated
   admin queue received it as `pending_review` (test threshold was 1).
2. Only inside this isolated database, the synthetic ID was temporarily mapped
   to the visible card's handle to exercise filtering. This was test scaffolding,
   not a verified identity mapping or an allegation about the real creator.
3. Admin approval appeared in the downloaded blocklist; an alarm sync applied
   Blur automatically without reloading the page. The community label and
   `Show anyway`/`This is wrong` buttons rendered over the blurred live card.
4. `Show anyway` removed the blur while keeping the card in the page.
5. Reloading restored Blur. `This is wrong` opened an appeal, found the test
   channel ID locally, and submitted it successfully to the isolated backend.
6. Accepting that appeal removed the flag automatically on the live page.
   Final DOM inspection found zero cards with Blur/Collapse/Hide classes.

The synthetic record remains rejected in the isolated database as test history;
there is no active approved test flag. The regular blocklist was not modified
by this run. Screenshot: workspace `work/live-appeal-removal.jpg` (not committed).

This verifies report/moderation/sync/filter/reveal/appeal/removal across the real
browser and backend, with deliberately synthetic channel identity scaffolding.
Collapse, Hide, live popup settings changes, and a browser restart still need
live testing. The watch-page identity limitation described above is unresolved.

## December 5, 2026 staging verification

The unpacked extension synced the synthetic demo blocklist from a read-only HTTPS endpoint in a GitHub Codespace. Full and incremental sync succeeded. The public endpoint exposed health and blocklist reads. Reports and appeals were tested against the local test server.

On live YouTube search and Home, a temporary browser-local flag triggered Blur on a real card. On Home the computed filter was `blur(12px)`. Clicking **Show anyway** cleared the filter and kept the same card in the feed. The local cache was restored to the demo entry after the test. No report was submitted.

All 26 extension tests passed in one Windows run. The Codespace serves staging traffic while running and may require port forwarding to be restored after an idle stop.

## Standalone v0.2.0 verification on December 15, 2026

A fresh Chromium profile loaded the extracted standalone release ZIP on
Windows. Public YouTube search results for "ai generated music" included
matched full-size cards and Shorts previews. The collapsed row showed the
matching words. Switching to Hide removed a match from layout. Switching to
Blur and clicking Show anyway revealed it. After turning automatic matching
off, Block channel and Undo both worked on a real result. The popup counter
updated on the active tab. No reports, server changes or signed-in profile
were involved.

This smoke test covers that search layout only. It does not establish a
detection rate or prove support for all Home, watch, mobile or localized layouts.

## Repackaged standalone v0.2.0

Tested the extracted ZIP with SHA-256
`daeed54575acd3087b422889b03a06e69b34e779dbf7e12a5205e79cbc1cb6fd`
in a disposable, signed-out Chromium profile on Windows. The search query
was `ai generated music` on live YouTube.

The extension collapsed matches, hid them, and revealed a blurred result.
With automatic matching off, blocking a channel blurred its card and Undo
removed the blur. With automatic matching back on, an Always show rule kept
the same matching card visible. Removing the exception restored the blur.
The test tracked that card across changes because applying an exception
also hides its Block channel control.

This run covered desktop search only. The README animation uses a separate
sample feed for repeatable examples.
