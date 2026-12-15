# Release preparation

The repository produces an MV3 ZIP with `manifest.json` at its root. Packaging
is local; it does not publish to the Chrome Web Store or deploy a public API.
Python 3.12, Node.js 22, and `npm ci` in `extension/` are prerequisites.

## Standalone package

From the repository root, install dependencies, package the standalone version
and check the archive.

```bash
npm --prefix extension ci
python3 scripts/package_extension.py --standalone
python3 -m zipfile -t dist/antislop-0.2.0-standalone.zip
```

The standalone ZIP has ten files, including the manifest, two bundles,
two stylesheets, the popup HTML and four icons. It excludes the service worker
and API permission. The companion SHA-256 file detects accidental changes.
Extract the ZIP into a permanent folder. In `chrome://extensions`, turn on
Developer mode and use **Load unpacked** to select that folder. Reload YouTube.
Check title matching, channel block and undo, reversal, and mode changes.

## Local community package

Use `python3 scripts/package_extension.py --local` for
`dist/antislop-0.2.0-local.zip`. This adds the service worker and targets
`http://127.0.0.1:8000`. Start the backend and migrate the database as described
in the README. Only use synthetic fixtures when testing reports.

## Hosted community candidate

Deploy and verify your own HTTPS API first, then replace the example origin:

```bash
ANTISLOP_API_BASE_URL=https://api.example.com python3 scripts/package_extension.py
```

Expected: `dist/antislop-0.2.0.zip` and `.zip.sha256`. Omitting an HTTPS origin
fails before building. `--local` deliberately labels a development archive.
The build validates origin syntax and embeds it in the background worker; packaging
does not prove that the host exists or its API is healthy. Chrome host permissions
are scoped to its scheme and hostname (Chrome match patterns do not restrict ports).
Never configure an admin key in this build.

## Store submission for either edition

Before submission, update matching manifest/package versions and lock file, run
the full checks in [testing and CI](testing-and-ci.md), inspect the archive, and
load that exact extracted archive for a smoke test. Prepare store artwork, listing
text, permission explanations, and a public privacy-policy URL that describes the
actual hosted service and operator contact. Store review and publication remain
separate manual steps; this package is not a claim of store approval.

## Hosting boundary

Compose is a local setup with disposable database credentials and loopback ports.
Public hosting needs HTTPS, protected database/Redis access, managed secrets,
backup/restore planning, a real privacy/contact/retention policy, and restricted
admin and monitoring access. Grafana's local anonymous Viewer configuration must
not simply be exposed publicly. Configure trusted-proxy handling deliberately
before relying on per-client IP limits behind a proxy. Keep one API worker per
container with the current metrics implementation. See
[moderation](moderation.md), [rate limits](rate-limits.md), and
[observability](observability.md) for the corresponding operating constraints.
