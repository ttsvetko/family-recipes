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
