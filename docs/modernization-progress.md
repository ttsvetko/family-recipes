# Modernization implementation log

## 2026-12-24 — Phase 0 started

User approved implementation of the full blueprint. Baseline revision is `7fbbb83`.
Release, live data migration and deployment remain separate actions.

### Delivered

- Added `npm run dev:demo` on a dedicated loopback port 5174 and `npm run build:demo` with a separate output directory.
- Added an explicit demo environment. Vite resolves both root and nested environment imports to it in demo mode.
- Blocked Firebase initialization in mock mode even if real credentials are accidentally present. Normal Firebase initialization remains covered by regression tests.
- Disabled service-worker registration in demo builds. Use a clean browser profile to avoid a worker or browser storage left by an earlier session.
- Made recipe fixture dates deterministic and removed zero cooking durations from fixtures to satisfy the existing positive-duration schema. No persisted recipe schema changed.
- Added five tests covering Firebase isolation, normal instance reuse, fixture identity and schema compatibility.
- Documented isolated preview commands in README.

### Verification

|Check|Result|
|---|---|
|Original unit suite|39 tests passed in 11 files|
|Updated unit suite|44 tests passed in 13 files|
|TypeScript and ESLint|Passed|
|Production build under `/family-recipes/`|Passed|
|Demo build under `/family-recipes/`|Passed|
|Demo JavaScript artifact inspection|No production project ID or sender ID found|
|Firebase rules suite|Blocked locally because Java is unavailable; existing CI provisions Java 25|

Production chunk measurements after this increment, gzip bytes measured with
Python `gzip.compress` at level 9. These are individual chunks, not total route
transfer sizes or browser performance measurements.

|Chunk|gzip bytes|
|---|---:|
|framework|107983|
|navigation|53358|
|firebase-auth|29617|
|firestore.client|106742|
|recipe-editor.page|26872|
|recipe-detail.page|21558|

### Remaining Phase 0 work

Phase 0 is **in progress**. Browser screenshots, authenticated emulator fixtures,
shopping/draft/import fixture snapshots and the emulator rules run remain open.
The demo catalogue intentionally represents signed-out use. Protected editor and
import journeys need seeded emulator users and permissions. Existing guards and
permission-aware import navigation remain in place.

Use the isolated demo mode for future public-screen browser baselines. Do not
mark visual, accessibility, installed-PWA or authenticated journeys verified from
unit tests or successful builds alone.

Next architectural work is Phase 1 in the blueprint: pure domain contracts,
external component files and focused ownership changes with regression checks.

## 2026-12-25 — Architecture and theme foundations

All 15 components now use external HTML. Existing inline styles moved to SCSS.
The editor shares a standalone confirmation dialog. Recipe models, categories
and local draft validation live in domain/recipes. Recipe persistence, images
and favourites moved to data-access. Vite chunk matching follows the new paths.

ThemeService owns runtime preferences and retains the pre-paint storage contract.
Material now uses warm light and dark tokens. Settings exposes the same three
options in a responsive group. The coarse-pointer zoom restriction was removed.

45 tests passed across 13 files. Lint, typecheck, production and demo builds
under /family-recipes/ passed. The demo JS contains the demo project ID and
excludes the live project ID. The Phase 0 browser and emulator checks remain
open. Component coverage, visual review, local fonts and PWA branding remain
in progress.

## 2026-12-25 — Implementation and verification through Phase 13

|Phase|Changes delivered|Remaining acceptance work|
|---|---|---|
|0–1|Isolated demo, external templates and styles, data layers, strict Angular template checking. Temporary Corretto 25 allowed all 11 emulator rules tests to pass.|Seed authenticated browser sessions and compare against a pre-redesign capture. Finish per-component specs and remaining page extractions.|
|2|Local Manrope and Material Symbols, generated chef mark, PNG exports, manifest and startup fallback.|Physical launcher masks and installed first paint.|
|3–5|Eight category assets, photo fallback, account-scoped favourite state, drawer and mobile navigation, shortcuts and progressive rendering.|Separate Home and scoped results, extract more shared components, verify scroll restoration and compact desktop rail.|
|6–7|Photo detail, ingredient count, cooking route, deadline countdown, session and completion recovery, wake lock handling.|Real device lock loss, landscape, long sessions and assistive technology.|
|8–9|Shared form factory, existing permission-aware import, draft validation, typed shopping, storage and clipboard feedback.|Further divide editor and import orchestration, verify protected uploads, partial retry and edits in a browser.|
|10–11|Settings install offer, supporting pages and reduced motion.|Real install prompt, dismissal and standalone behavior.|
|12–13|Versioned worker, browser checks, CI dependency for Pages and asset checks.|Physical installations, WebKit and Firefox, cached upgrade from v3, rollback and release approval.|

The worker precaches all compiled JS and CSS to support direct offline routes.
This adds initial background traffic. Optional food artwork is cached when
visited. Existing tabs finish before the next worker activates.

### Latest automated evidence

- ESLint, Angular compilation including templates, 47 Vitest tests and 11 Firebase rules tests passed.
- Both production builds passed asset and icon checks. Initial linked JS gzip totals were 194241 bytes at root and 194249 bytes under /family-recipes/. Fonts totalled 84672 bytes. These figures exclude lazy route transfers.
- Local Chromium checked Home, Categories, recipe detail, cooking, shopping, settings, login and About for document overflow at 12 viewport widths from 320 to 1920. At 375 px axe found no serious or critical violations in either theme.
- Browser tests exercised timer start and pause, step recovery on reload, checked steps on return and offline shopping after registering the demo worker explicitly. Public screens used synthetic data. No production deployment or database migration was performed.

Release remains pending the open checks above. The phase numbers describe scope
and do not certify every item in the acceptance checklist.
