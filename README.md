# AntiSlop

AntiSlop filters video cards on the YouTube website in Chrome. Version 0.2.0
works locally after installation. The optional community edition can also sync a
moderated list and handle reports and appeals. No public API or store listing is
required for standalone use.

![AntiSlop collapses a title marked AI Cover, reveals it, switches to blur and hide, then restores the feed](docs/antislop-demo.gif)

The standalone extension runs on a sample feed in this demo. It matches title
patterns, keywords and channel rules. It does not analyze video or audio.

## Try it in Chrome

1. [Download the standalone ZIP for v0.2.0](https://github.com/ahmedforge/antislop/releases/download/v0.2.0/antislop-0.2.0-standalone.zip)
   or [build from source](#setup). The [release notes](https://github.com/ahmedforge/antislop/releases/tag/v0.2.0)
   include the SHA-256 checksum.
2. Extract the standalone ZIP into a folder you plan to keep. Open
   `chrome://extensions` in desktop Chrome and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder containing `manifest.json`.
   Reload any open YouTube tabs.
4. Pick a title on your YouTube homepage. In the popup, choose **Filter title
   containing**, enter a distinctive phrase and click **Add**. The matching card should
   collapse. Click **Show** to reveal it, then remove the test phrase.

The standalone edition keeps your rules in Chrome and works without an
AntiSlop account or backend. This is a manual install. To uninstall, select
**Remove** on the AntiSlop card in `chrome://extensions`.

### Two ways to handle a match

| Collapse into a row | Blur the card |
| --- | --- |
| ![Sample feed with an AI Cover title collapsed into a row with a Show button](docs/collapse.png) | ![Same sample feed with the matching card blurred and a Show anyway button](docs/blur.png) |

## What gets filtered

- English title cues such as “AI cover”, “made with AI”, “AI-generated” and
  #AIGenerated. Common tutorial and discussion wording is excluded. These rules
  can be wrong and will miss unlabeled content. No pixels or audio are analyzed.
- Your own title phrases, matched as case-insensitive substrings, even when
  automatic title matching is off. For example, enter a distinctive series name.
- Your personal list of channels. Use **Block channel** on hover or add a
  YouTube handle, UC channel ID or channel URL in the popup. Use **Always show
  channel** to exempt a channel. A new rule for the same key replaces the old one.
  An exact channel ID takes precedence over a handle when both are available.
- Optional community rules only apply to the community edition. Submissions go
  to review and never automatically flag other users' feeds.

YouTube must expose the matching handle or ID on a card. Some sidebar and Shorts
cards only have titles. Channel rules and exceptions cannot identify those cards.
Handles may change or be reassigned. The extension filters recommendations,
search cards and supported Shorts previews. It does not block direct video URLs,
inspect the playing video or alter the native YouTube app.

## Repository layout

```text
antislop/
├── extension/       # TypeScript Chrome MV3 extension
├── backend/         # FastAPI app, database models, migrations, and tests
├── docs/            # Architecture and contributor documentation
├── monitoring/      # Prometheus configuration and Grafana dashboard
├── scripts/         # Release packaging
├── docker-compose.yml # Local API, PostgreSQL, Redis, Prometheus, Grafana
├── .gitignore
├── LICENSE
└── README.md
```

## Stack

- Extension: TypeScript, Manifest V3, esbuild, no UI framework.
- Backend: Python 3.12, FastAPI, SQLAlchemy 2, Alembic, PostgreSQL, Redis, pytest.
- Engineering: GitHub Actions CI, Prometheus metrics, and Grafana dashboards.

## Setup

Requires Node.js 22 and npm.

```bash
cd extension
npm ci
npm run build
```

Expected: TypeScript exits successfully and the build prints
`Built extension/dist — ready to load unpacked.`

With no API environment variable, this produces the standalone build.
Use `npm run build -- --standalone` to select it explicitly. Go to
`chrome://extensions`, enable Developer mode, select **Load unpacked**, choose
`extension/dist`, and reload YouTube. Disable any older AntiSlop copy first.

The default standalone mode collapses matches into rows with a reason and
**Show**. Choose **Hide completely** for a clear feed, or **Blur** to retain
the layout. You can pause filters or change modes without reloading. The popup
count shows matched cards currently in the tab, including cards below the fold.
Undo a channel block from the notification or remove its rule in the popup.
Settings and rules persist in local extension storage. Removing the extension
clears them. Changing the unpacked folder can give you a different extension ID.

Filtering uses reversible CSS and preserves the original YouTube nodes. Reveal
applies to one card and resets on video changes or page reload. Card matching
runs locally and only changed subtrees are rescanned during normal browsing.

### Optional community build

`npm run build -- --community` uses the Compose API at `http://127.0.0.1:8000`
unless an API origin is specified. This build defaults to Blur, syncs display
settings via Chrome and adds the community cache, reports and appeals.
The demo seed contains synthetic channels. See [community setup](docs/extension-sync.md)
for API configuration, startup and offline behavior.

### Automated verification

From `extension/`:

```bash
npm ci
npx playwright install chromium
npm test
```

The tests build `dist-test` and `dist-standalone-test` and load them in isolated Chromium
with real Chrome storage/alarms. A local API fixture uses port 18076, and intercepted
YouTube requests serve controlled fixture HTML. They check default
blur, classic and nested cards, collapse, hide, live on/off, DOM preservation,
individual reveal, delayed links, recycled cards, settings persistence, delta sync,
removals, ETags, offline recovery, and browser restart.
This verifies extension behavior, not compatibility with every live YouTube layout.
Rebuild and reload the unpacked extension after source changes.

## Backend development

Python 3.12 is required. From the repository root:

```bash
python3.12 -m venv backend/.venv
backend/.venv/bin/python -m pip install --require-hashes -r backend/requirements-dev.txt
cd backend
cp .env.example .env
.venv/bin/python -m pytest -q
.venv/bin/python -m uvicorn app.main:create_app --factory --reload --no-access-log --no-proxy-headers
```

Without a test database, PostgreSQL integration tests explicitly skip; health and
other non-integration checks still run. Submission integration tests also require
`TEST_REDIS_URL`; see [rate-limit verification](docs/rate-limits.md). The development API listens on
`http://127.0.0.1:8000`; `curl http://127.0.0.1:8000/health` returns `{"status":"ok"}`.
Interactive API documentation is at `/docs`.

Settings are read from environment variables or `backend/.env` when running from
`backend/`. Environment variables take precedence. Supported settings are
`APP_NAME`, `ENVIRONMENT` (`development`, `test`, or `production`), `DATABASE_URL`,
`REDIS_URL`, rate-limit settings, `REVIEW_THRESHOLD`, and `ADMIN_API_KEY`.
Connection URLs are validated; database and Redis connections are opened on demand.
The `/health` endpoint is a liveness check, not database/cache readiness.
Request access logging is disabled in the documented launch commands and image.

### Local containers

From the repository root:

```bash
docker compose up --build -d --wait
docker compose exec -T backend alembic upgrade head
docker compose ps
curl --fail http://127.0.0.1:8000/health
docker compose exec postgres pg_isready -U antislop -d antislop
docker compose exec redis redis-cli ping
```

Stop the local stack later with `docker compose down` (retains database volumes).

Expected: all five services healthy, `{"status":"ok"}`, PostgreSQL
`accepting connections`, and Redis `PONG`. Set `API_PORT=8001` before the Compose
command if port 8000 is occupied. API, Prometheus (9090), and Grafana (3000) ports are published on loopback;
PostgreSQL and Redis are available on the internal Compose network.

Compose is a local-development configuration with explicitly disposable database
credentials. PostgreSQL data persists in a named volume across `down`/`up`.
Redis is ephemeral at this stage. The API waits for each dependency's own health
check before starting. The SQLAlchemy models and Alembic migrations are available;
the blocklist endpoint uses them. Apply migrations explicitly before serving blocklist requests:

```bash
docker compose run --rm --no-deps backend alembic upgrade head
docker compose run --rm --no-deps backend alembic check
```

Run these while PostgreSQL is up. See [database design and migration instructions](docs/database.md)
for table/index rationale, constraints, rollback behavior, and PostgreSQL integration tests.

`requirements.in` and `requirements-dev.in` declare dependency ranges; the matching
`.txt` files pin all resolved packages and hashes. To intentionally refresh them
with uv, run from the repository root:

```bash
uv pip compile backend/requirements.in --generate-hashes -o backend/requirements.txt
uv pip compile backend/requirements-dev.in --generate-hashes -o backend/requirements-dev.txt
```

See [blocklist sync and seed import](docs/blocklist-sync.md) for the Stage 5 API
contract, ETags, removal notices, seed commands, and concurrency trade-offs.

See [reports and appeals](docs/reports-and-appeals.md) for explicit submission
behavior, stable-channel-ID requirements, deduplication, and anonymous install-ID limits.

See [rate limits](docs/rate-limits.md) for token-bucket settings, retry semantics,
Redis failure behavior, and proxy/IP considerations.

See [scoring and moderation](docs/moderation.md) for admin setup, review queues,
reputation scoring, appeal decisions, and brigading limitations.

See [tests and CI](docs/testing-and-ci.md) for the local verification commands,
coverage gate, isolated database setup, and GitHub workflow details.

See [observability](docs/observability.md) for the ready-to-use local Grafana
dashboard, metric definitions, privacy boundaries, and monitoring verification.

## Optional community architecture and development

```mermaid
flowchart LR
    Y[YouTube cards] --> C[Content script: local channel lookup]
    S[Chrome synced display preferences] --> C
    L[Chrome local blocklist cache] --> C
    W[Background service worker] -->|hourly delta + ETag| A[FastAPI]
    W -->|save approved channels and removals| L
    C -->|explicit report or appeal only| W
    W -->|install ID + channel ID + reason| A
    A --> P[(PostgreSQL)]
    A -->|submission token buckets| R[(Redis)]
    M[Admin with API key] -->|review and decisions| A
    Q[Prometheus] -->|scrape aggregate metrics| A
    G[Grafana] --> Q
```

Browsing lookups stay in the tab. Reports add evidence; the score can trigger
review, but only an admin approval adds a channel to the downloaded blocklist.
Accepted appeals remove channels through the next delta. The API uses one worker
per container for its current in-process metrics registry.

Read [Privacy](PRIVACY.md) for storage, transmission, and retention details,
[Contributing](CONTRIBUTING.md) for development rules and verification, and
[Release preparation](docs/release.md) for ZIP packaging and deployment boundaries.

Package the standalone ZIP with `python3 scripts/package_extension.py --standalone`
after installing extension dependencies. See the release guide for other builds.

## License

[MIT](LICENSE), copyright 2026 ahmedforge.
