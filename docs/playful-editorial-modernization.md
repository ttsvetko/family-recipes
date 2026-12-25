# Рецепти — Playful Editorial

Modernization blueprint • baseline `df98312` • implementation started by user approval • release remains gated

Implementation progress and verification are recorded in [modernization-progress.md](modernization-progress.md).

## 1. Executive summary

Turn the Bulgarian family cookbook into a mobile-first culinary product. Use large food photography, generous whitespace, confident Bulgarian typography, orange brush strokes and occasional basil leaves. Reserve expressive shapes for discovery and keep working surfaces quiet. Preserve the existing Firebase data model, routes, family access, shopping, drafts and **Импорт от AI in the menu for permitted users**. Deliver an installable PWA with a newly generated icon reused on its launch screen.

Modernize incrementally using standalone Angular, Material controls, CDK behavior, custom editorial layouts, Signals and typed Reactive Forms. No mandatory database migration. Exclude collections, weekly menus, recipe of the day, new AI capabilities and recommendations. The showcase informs art direction. Do not copy device frames or introduce unsupported notifications, microphone input, language or unit settings.

|Area|Recommended direction|
|---|---|
|Visual identity|Fresh Editorial hierarchy and Playful Organic accents|
|Platform|Angular 22 standalone, Vite, installable PWA|
|Interaction|Material 3 controls, CDK primitives, CSS-first motion|
|Architecture|Feature pages, reusable presentation, explicit service ownership|
|State|Signals, typed Reactive Forms, URL filters|
|Data|Existing Firestore, Storage, browser preferences and drafts|
|Delivery|Incremental changes, verified GitHub Pages builds|

The highest priorities are a shared editing workflow, cohesive recipe discovery, readable cooking instructions and dependable offline startup. Implementation phases are in section 17, release checks in section 21 and the required PWA experience in section 23.

## 2. Current-state assessment

### 2.1 Stack and verification

- Locked Angular, Router, Forms, Material and CDK 22.3.4, Angular Build 22.3.2, TypeScript 6.0.3, Vite 8.4.5, Analog Angular plugin 3.2.1. Node >=22.22.3 <23 and npm >=12.2.2 <13. Strict templates and types.
- Firebase 12.19.0, RxJS 7.8.2, Zod 4.6.7. Vitest 4.1.12 with jsdom 27.4.0, separate Firebase emulator rules suite, Firebase Tools 16.0.1. Prettier 3.10.3. ESLint 9.39.5 has three basic rules and is flagged unsupported in the lockfile. Upgrade tooling separately, align Node types (currently 26) and Angular patches, review deprecated transitive dts-resolver, json-ptr and node-domexception through parent packages. Verify direct Sass tooling before extending SCSS. No blanket dependency replacement.
- src/main.ts imports theme.scss and styles.css, bootstraps AppComponent and registers public/sw.js in production. app.config.ts configures HTTP mock interception, component input binding and ID-sensitive route reuse. Keep that strategy until ID change tests pass. app.routes.ts lazy-loads pages and guards. vite.config.ts has path-specific prebundling, environment aliases and chunk groups. Update all when moving files.
- CI runs lint, typecheck, unit tests, rules with Java 25 and build. GitHub Pages builds under /family-recipes/ and copies index.html to 404.html for direct routes. Pages currently deploys separately from CI. Gate it on verification and reconcile README Cloudflare references and incomplete public/_redirects.
- Both environments point at the same live Firebase project. An attempted mock preview showed regular catalogue data and may have read public records. No authenticated operations or writes. Verify isolation before future browser runs.
- Baseline checks passed lint, typecheck, 39 tests in 11 files and in-memory production build. Rules suite, accessibility conformance and field performance were not verified. Headless Zen at 375×812 showed four tiny category tiles per row, compact horizontal recipes, large shopping entry area and sparse settings. At 1366×850 the 288px sidebar and wide search dominate. Deliberately blocking external fonts exposed clipped icon ligatures. Detail showed the unavailable state. Populated detail, protected pages and cooking assessed from source.

These measurements describe the audited revision. No registry-wide version comparison, Lighthouse run or production analytics baseline is implied.

### 2.2 Entry points and existing structure

```text
src/
  main.ts
  styles.css
  theme.scss
  environments/
  app/
    app.component.ts
    app.config.ts
    app.routes.ts
    core/{auth,firebase,network}/
    features/{recipes,shopping}/
    pages/
```

[index.html](../index.html) sets Bulgarian language, preloads manual theme preference and references remote Roboto and Material Symbols. [app.config.ts](../src/app/app.config.ts) keeps pages that read IDs once from reusing a stale recipe. [app.routes.ts](../src/app/app.routes.ts) loads guards lazily and keeps editor leave confirmation. [vite.config.ts](../vite.config.ts) splits framework, navigation, Firebase authentication, RE2, recipe data and category grid. Keep these boundaries measurable through the moves.

### Existing component inventory

Paths relative to src/app. All 15 standalone classes use inline templates and inline or global styling. Pages use routed inputs and service operations unless noted. Dedicated component coverage is missing except settings and partial editor draft coverage. Target tests below cover replacements.

|Class and file|Responsibilities, inputs → effects and dependencies|
|---|---|
|AppComponent · app.component.ts|Router, CDK breakpoints, Material toolbar/sidenav, auth, network and import permission → menus, account, logout, scroll and desktop preference|
|IndexPage · pages/index.page.ts|323 lines. Path and query → Home, Mine, Favourites, ngModel filters, URL updates, recipe cards, search and favourite mutations|
|CategoriesPage · pages/categories.page.ts|Title and CategoryGrid|
|CategoryGridComponent · features/recipes/category-grid.component.ts|Fixed taxonomy and sprite positions → filtered RouterLinks on Home and Categories|
|RecipeCoverComponent · features/recipes/recipe-cover.component.ts|category/path/alt → ImageService URL, lazy image or icon|
|RecipeDetailPage · pages/recipe-detail.page.ts|328 lines. ID and return params → recipe, tabs, favourite, scaling, clipboard, shopping, native cooking dialog, completion, fullscreen and wake lock|
|RecipeEditorPage · pages/recipe-editor.page.ts|786 lines. ID and import route data → reactive form, paste, reorder, uploads, drafts, CRUD, navigation guards, individual and bulk import|
|EditorConfirmation · same editor file|Injected title/message/action → MatDialog boolean result|
|AiImportComponent · features/recipes/ai-import.component.ts|ImportSession → JSON/file entry, progress, selected index and importAll|
|ImportWarningsComponent · features/recipes/import-warnings.component.ts|title/messages → warnings|
|ShoppingListPage · pages/shopping-list.page.ts|DOM values and ShoppingListService → local additions, checklist, copy, removal|
|SettingsPage · pages/settings.page.ts|Root theme and Material radios → DOM and localStorage|
|LoginPage · pages/login.page.ts|returnUrl and AuthService → Google popup/redirect, denial, retry, safe return|
|AboutPage · pages/about.page.ts|Static family introduction and Home link|
|PlaceholderPage · pages/placeholder.page.ts|Protected unfinished backup page and Home link|

Main problems are mixed editor responsibilities, duplicated favourite state, direct storage and browser calls in pages, inconsistent errors, repeated card styling, global page selectors, fixed bar offsets and no consistent route focus. Existing cooking lacks a timer. Theme startup already reads manual preference but ownership is split. No custom pipes or directives need migration.

### 2.3 Service inventory and functional status

|Current owner|Working behavior|Disposition|
|---|---|---|
|AuthService and family-access|Google popup/redirect, readiness, server-side family access check, sign out, retry|Preserve account-change protection|
|ImportPermissionService and import-access|Online UID-specific menu visibility and fresh guard check|Keep both checks|
|NetworkStatusService|Online/offline events and banner|Retain and explain blocked operations|
|Firebase clients|App, Auth, multi-tab persistent Firestore and Storage initialization, optional emulators|Centralize under core|
|RecipeService and recipe-document|Public catalogue, lookup, create with generated or supplied ID, update, delete, server timestamps|Keep data-access API|
|SearchService|Bulgarian normalization, loaded-record filters, four sorts|Characterize before moving|
|FavoriteService|List/add/remove under user UID|Coordinate shared state|
|Recipe model and categories|Zod schemas, scaling, fraction formatting, eight IDs and labels|Separate pure calculations from schemas|
|ImageService|WebP optimization, upload, download URL, cleanup|Split processing and storage|
|ShoppingListService|Manual and recipe additions, duplicate suppression, toggle, remove, clear checked, local persistence|Keep storage shape|
|ImportSession and ai-import|Strict JSON, draft rows, warnings, resume, batch and retry|Separate from ordinary editing|
|Mock interceptor|HTTP read fixtures for catalogue and detail|Prove selected environment in tests|

The editor already supports preview, paste, reorder, change detection, auto drafts, leave guards and deletion. Detail already supports scaled quantities, clipboard, selected shopping, completion and fullscreen. Cooking needs countdown and wake-lock recovery. Offline reading covers previously cached data. Protected editing intentionally requires a connection. Backup remains a placeholder. No new custom pipes or directives are required.

## 3. Current UI and UX assessment

The current cool background, Roboto, repeated raised cards and small food crops give discovery and working screens similar visual weight. Preserve recognizable food photography and give each screen its own hierarchy.

|Screen|Current composition|Design objective|
|---|---|---|
|Home|Search and filters above horizontal recipes|Hero, shortcuts and larger photographs|
|Categories|Same compact preview as Home|Full mosaic|
|Details|Raised hero, chips, tabs|Editorial article with clear serving controls|
|Cooking|Native text dialog|Immersive one-step view and timer|
|Add|Long Material form|Grouped sections and reachable save|
|Edit|Same form with fixed actions|Image replacement, clear changed state and safe deletion|
|Favourites / Mine|Path checks inside IndexPage|Scoped headings, actions and empty states|
|Shopping|Large entry fields, checklist|Quick one-handed entry|
|Settings|Three radios|Visual theme choices and supported preferences|
|Login / About|Simple cards|Brand and readable account feedback|
|Import|Batch card list|Clear row state and shared review|

Browser observations in section 2 cover public pages only. At small widths fixed navigation competes with the last rows. At desktop width the side menu and stretched search draw attention away from food. Audit the coarse-pointer touch-action rule for pinch zoom, fixed drawer offsets with offline banner, keyboard overlap, route focus, icon fallbacks, progress names, snackbar-only feedback and save-time validation.

## 4. UI framework architectural decision

### Options

- **Material 3** offers integrated form validation, overlays and mature controls with low migration effort. Default surfaces and density require deliberate customization.
- **CDK with custom controls** offers maximum control of markup, bundle composition and visual identity. Reimplementing accessible selects, autocomplete, keyboard behavior and dialogs adds substantial testing and maintenance.
- **Hybrid** keeps the complex controls and gives product components ownership of art direction. No additional full UI library is justified.

Scores 1–5, higher is preferable. Performance and size are estimates to verify in builds.

|Criterion|Material 3|CDK + custom|Hybrid|
|---|---:|---:|---:|
|Visual flexibility|3|5|5|
|Accessibility foundations|5|3|5|
|Mobile UX|4|5|5|
|Performance potential|4|5|4|
|Bundle efficiency|3|5|4|
|Development effort|5|2|4|
|Maintenance|4|3|5|
|Theming|4|5|5|
|Completeness|5|2|5|
|Long-term viability|5|4|5|
|Total|42|39|47|

Choose hybrid. Material provides forms, autocomplete, radio, checkboxes, dialogs, snackbars, tabs, progress, buttons and sidenav. CDK supplies focus, accessibility, breakpoints and overlays when needed. Use semantic HTML and custom SCSS for editorial surfaces, photography and navigation styling. This retains tested interaction patterns and avoids rebuilding keyboard behavior. Use supported theme overrides. No private MDC selectors, ng-deep, redundant control wrappers, second framework or drag-only operations.

## 5. Target software architecture

### Layers

```mermaid
flowchart TD
    Bootstrap --> Layout --> Pages
    Layout --> Core
    Pages --> FeatureComponents --> Shared --> DesignSystem
    Pages --> Shared
    FeatureComponents --> DesignSystem
    Pages --> Facades
    Facades --> Domain
    Facades --> DataAccess --> Core
    Core --> Firebase
    Core --> BrowserStorage
```

```text
src/
  main.ts
  environments/
  styles/                 styles.scss, _reset, _base, _utilities, _material
  app/
    app.component.*       app.config.ts, app.routes.ts
    core/                 auth, firebase, network, preferences, browser
    domain/               recipes, shopping
    data-access/          recipes, favorites, images, shopping
    design-system/        tokens, themes, typography, motion, patterns, components
    layouts/              main-layout, app-header, navigation-drawer, mobile-navigation
    shared/               components, recipes, categories
    features/
      home/               categories/      catalog/       recipes/
      recipe-editor/      recipe-import/   cooking/       shopping/
      settings/           auth/            information/
public/
  images/                 categories, editorial, illustrations
  icons/                  fonts/
  icon.svg                manifest.webmanifest, offline.html, sw.js
```

Each feature owns pages, components, services, forms and tests as needed. No empty scaffolding. Domain contains framework-independent schemas, categories, normalization, scaling and formatting. Data access owns persistence. Core owns infrastructure. Layouts own navigation. Shared components never depend on pages. Design system owns visual foundations. Allow explicit public contracts for catalogue results and editor reuse. Prevent circular dependencies.

Use one standalone OnPush class per folder with external templateUrl and styleUrl. RecipeCardComponent maps to shared/recipes/recipe-card/recipe-card.component.{ts,html,scss,spec.ts}. RecipeDetailPage maps to features/recipes/pages/recipe-detail/recipe-detail.page.{ts,html,scss,spec.ts}. Apply this naming rule to every entry below, with the root app exception. Use dedicated tests for services and utilities. No inline component templates or styles. Retain favorite spelling in code.

### File organization and dependencies

```text
shared/recipes/recipe-card/
  recipe-card.component.ts
  recipe-card.component.html
  recipe-card.component.scss
  recipe-card.component.spec.ts
features/recipes/pages/recipe-detail/
  recipe-detail.page.ts
  recipe-detail.page.html
  recipe-detail.page.scss
  recipe-detail.page.spec.ts
```

Domain recipes owns recipe.model, recipe.schema, categories, recipe-quantity and recipe-search. Shopping owns a small item contract. Neither imports Angular UI or Firebase. Design-system tokens contain colors, spacing, radius and elevation. Themes contain light, dark and Material mappings. Put layout styles in the owning component and reserve global SCSS for reset, typography, utilities and Material integration. Use one responsive shell. Cooking consumes domain steps directly. Import consumes the editor's public form contract. Standard editing never imports batch progress.

## 6. Routing and navigation architecture

|Lazy route|Page and access|
|---|---|
|/ and /?category=soups|HomePage public, discovery or search|
|/categories|CategoriesPage public|
|/favorites, /mine|CatalogPage with route scope, auth guard and authorized user data|
|/recipes/:id|RecipeDetailPage public|
|/recipes/:id/cook|CookingPage public, outside shell|
|/new, /recipes/:id/edit|RecipeEditorPage online family guard and leave protection|
|/import|RecipeImportPage online family and import guards, protected review exit|
|/shopping, /settings, /about, /login|ShoppingListPage, SettingsPage, AboutPage, LoginPage public|
|/admin/backup|PlaceholderPage existing guards|
|**|Home redirect|

Preserve q, category, tag, minutes, sort and scope. Validate query values, replace history during typing, pass return context through detail and restore catalogue focus and scroll. Focus the heading on fresh navigation. Keep safe local login returns.

**Shell** — Mobile Начало, Категории, Добави, Любими, Покупки in that order. Emphasize central add. Drawer includes Моите рецепти, Импорт от AI only with current permission, Настройки, За приложението and account actions. Desktop collapsible 240/72px rail remembers preference. Share configuration, aria-current and labels. Hide standard navigation in cooking and replace bottom bar with editor actions during editing. Respect keyboard, safe areas and offline banner.

|Mobile position|Label|Destination|
|---|---|---|
|1|Начало|/|
|2|Категории|/categories|
|3|Добави|/new|
|4|Любими|/favorites|
|5|Покупки|/shopping|

Use a single named bottom navigation, strong dark plus on orange, current-page state and an explicit editor exit. Collapsed desktop icons need names and tooltips. Retain the drawer's account and logout access. Menu visibility never replaces authorization. Restore previous focus on drawer close.

## 7. Complete proposed component architecture

Names omit Component suffix except pages. Group identifies category, owner and reuse. Every row requires its own four files and tests per section 4. Pages coordinate service effects. Child events are typed, with native links for navigation. A dash means no explicit event.

|Owner / component|Use and inputs|Outputs and dependencies|Spec coverage|
|---|---|---|---|
|Root App|Bootstrap preferences and routes|Router, ThemeService|Initial activation|
|Layouts MainLayout|All standard routes, metadata|Auth/network/permissions, CDK, router|Breakpoints, offline, menu|
|Layouts AppHeader|Brand, account VM, title, back, menu state|Menu, login/logout, back, Material|Accessible names, account states|
|Layouts NavigationDrawer|Rail/drawer links, compact state, URL|Select, RouterLink, sidenav|Permission, focus, active route|
|Layouts MobileNavigation|Five links and URL|Select, RouterLink|Order, safe areas|
|Design system ConfirmationDialog|Leave/delete/bulk dialog data|Boolean MatDialog result|Escape, focus, cancel|
|Shared PageHeader|Title, description, back, projected actions|Back, router|Heading and return|
|Shared SectionHeader|Title, optional link and label|RouterLink|Optional action|
|Shared StatusPanel|Loading/empty/error, message, art, action|Retry/action, Material progress|Roles and variants|
|Shared SearchField|Value, label, placeholder, disabled|Change/clear/submit, reactive input|Keyboard and text composition|
|Shared recipes RecipeCard|Home and catalogues, card VM, favourite/busy|Toggle, cover, metadata, link|Long title, separate actions|
|Shared recipes RecipeGrid|Cards, variant|Toggle/show more, RecipeCard|Order, tracking, reflow|
|Shared recipes RecipeCover|Card/detail/cooking source, category, alt, ratio, priority|Error, native image|Fallback, changed source|
|Shared recipes RecipeMetadata|Summary VM, density|— icons|Missing fields, formatting|
|Shared recipes FavoriteButton|Selected, busy, title|Toggle, icon button|Pressed and disabled states|
|Shared recipes RecipeFilters|Filters and options|Change/reset, reactive controls|Validation, reset|
|Shared categories CategoryCard|Category VM, size|RouterLink, artwork|Contrast and keyboard|
|Shared categories CategoryGrid|Home/categories items and variant|CategoryCard links|All destinations|
|Home HomePage|Query and discovery mode|CatalogFacade, navigation|Results mode and retry|
|Home HomeHero|Search value and filter state|Search/open filters, SearchField|Reflow and events|
|Home QuickAccess|Shortcut models|Select, buttons|Correct mapping|
|Categories CategoriesPage|Full mosaic|CategoryGrid, taxonomy|Eight filters|
|Catalog CatalogPage|Mine/favourites scope and query|Auth, CatalogFacade|Scope and empty states|
|Catalog CatalogResults|Home and scoped results VM|Filters, retry, toggle, more, grid/status|Partial and failed results|
|Recipes RecipeDetailPage|ID and return params|Detail facade, router|ID change, access, missing|
|Recipes RecipeHero|Hero VM|Category link, cover, metadata|Fallback and long text|
|Recipes RecipeActions|Allowed actions, busy, selected count|Toggle/edit/add/cook, FavoriteButton|Permission and selection|
|Recipes IngredientList|Rows, servings, selected IDs|Change servings/toggle/copy, fields|Text amounts, scaling|
|Recipes RecipeSteps|Steps and completed IDs|Toggle/start, checkboxes|Order and empty|
|Editor RecipeEditorPage|ID and mode|Editor facade, guards, router|CRUD and failure|
|Editor RecipeForm|Create/edit/import group, mode, state, preview|Save/cancel/delete/file/draft, reactive sections|Single form, submit, busy|
|Editor RecipeBasicInformation|Typed controls, categories, levels|Control changes, Material|Required and numeric limits|
|Editor RecipeImageEditor|Preview, processing and errors|File/discard replacement, native picker|Formats and reselection|
|Editor IngredientEditor|Typed array and units|Add/remove/move/paste, rows|Order and validation|
|Editor IngredientEditorRow|Group, index, available moves|Remove/up/down, autocomplete|Text quantity and movement|
|Editor IngredientPaste|Optional source|Accept/cancel, pure parser|Comma decimals, whitespace|
|Editor StepEditor|Typed step array|Add/remove/move, fields|Stable IDs and order|
|Editor DraftRecovery|Summary and disabled|Restore/discard, buttons|Both actions|
|Editor EditorActions|Mode, dirty, valid, busy|Save/cancel/delete|Unchanged edit, duplicate submit|
|Import RecipeImportPage|Authorized UID|ImportFacade and shared form|Permission loss, resume|
|Import AiImport|Busy and validation state|Source/file, Material input|Invalid JSON, file failures|
|Import ImportResults|Batch rows, progress and errors|Review/resume/import remaining/restart|Partial retry|
|Import ImportWarnings|Batch/review title and messages|— semantic list|Empty and long messages|
|Cooking CookingPage|ID and context|Session, wake lock, exit, router|Refresh, empty steps, teardown|
|Cooking CookingProgress|Index, count, completion|— progress indicator|Bounds, accessible name|
|Cooking CookingStep|Step and completed|Toggle, checkbox|Long text, announcements|
|Cooking CookingTimer|Timer state|Set/start/pause/resume/reset, reactive fields|Invalid, paused, finished|
|Cooking CookingControls|First/last and busy|Previous/next/finish, buttons|Boundaries, keyboard|
|Shopping ShoppingListPage|Local list|ShoppingListService and clipboard|Empty, storage failure|
|Shopping ShoppingItemForm|Disabled|Add, typed controls|Whitespace, focus|
|Shopping ShoppingItem|Item|Toggle/remove, checkbox|Long values, checked state|
|Shopping ShoppingListActions|Has items, has checked|Copy/clear purchased|Disabled states|
|Settings SettingsPage|Preference state|ThemeService, router|Persistence and links|
|Settings ThemeSelector|Preference|Select, Material radios|Keyboard and selected state|
|Auth LoginPage|Return URL|AuthService, retry, router|Denied and safe return|
|Information AboutPage|Introduction|PageHeader, Home link|Heading and link|
|Information PlaceholderPage|Backup metadata|StatusPanel, Home link|Guard preserved|

Keep notes, simple list rows, recent sections and static settings labels within their owners. Avoid separate classes for trivial markup.

### Component relationship map

```mermaid
flowchart TD
 App --> MainLayout
 App --> CookingPage
 MainLayout --> AppHeader & NavigationDrawer & MobileNavigation
 MainLayout --> HomePage & CategoriesPage & CatalogPage & RecipeDetailPage
 MainLayout --> RecipeEditorPage & RecipeImportPage & ShoppingListPage & SettingsPage
 MainLayout --> LoginPage & AboutPage & PlaceholderPage
 HomePage --> HomeHero & QuickAccess & CategoryGrid & CatalogResults
 HomeHero --> SearchField
 CategoriesPage --> CategoryGrid --> CategoryCard
 CatalogPage --> CatalogResults
 CatalogResults --> RecipeFilters & RecipeGrid & StatusPanel
 RecipeGrid --> RecipeCard
 RecipeCard --> RecipeCover & RecipeMetadata & FavoriteButton
 RecipeDetailPage --> RecipeHero & IngredientList & RecipeSteps & RecipeActions
 RecipeHero --> RecipeCover & RecipeMetadata
 RecipeActions --> FavoriteButton
 RecipeEditorPage --> RecipeForm
 RecipeImportPage --> AiImport & ImportResults & RecipeForm
 ImportResults --> ImportWarnings
 RecipeForm --> RecipeBasicInformation & RecipeImageEditor & IngredientEditor & StepEditor & DraftRecovery & EditorActions
 IngredientEditor --> IngredientEditorRow & IngredientPaste
 CookingPage --> CookingProgress & CookingStep & CookingTimer & CookingControls
 ShoppingListPage --> ShoppingItemForm & ShoppingItem & ShoppingListActions
 SettingsPage --> ThemeSelector
```

Home previews reuse SectionHeader, RecipeGrid and CategoryGrid. A separate ingredient editor row is justified by quantity, unit, preparation and scalability validation. Keep simple step rows within StepEditor. RecipeCover receives a resolved source and never opens Storage. Keep controls such as checkboxes and radio groups directly accessible to the Material harnesses.

## 8. State management and data flow

Typed input.required/input and output events → page → feature service → data access → Firebase or browser storage → readonly Signals and computed presentation models. Use effects for side effects, RxJS for debounce and cancellation, takeUntilDestroyed for subscriptions. No NgRx. Avoid mirrored mutable state.

- Keep AuthService, ImportPermissionService, NetworkStatusService and Firebase clients. Account changes invalidate previous user's requests and state. ThemeService and NavigationPreferencesService own persisted preferences.
- CatalogFacade coordinates RecipeService, SearchService, route filters and session cache. FavoritesStore wraps FavoriteService, owns per-UID IDs, pending IDs and errors. Favourite failures leave catalogue visible.
- RecipeDetailFacade loads by ID. RecipeInteractionService shares current servings, selected ingredients and completed steps with cooking. Reset on recipe change.
- RecipeFormFactory builds typed groups and arrays. RecipeDraftService owns local validation and recovery. RecipeEditorFacade coordinates saves, deletion and cleanup. ImportFacade owns ImportSession, rechecks permission, keeps successful rows on retry. Extract localDraftSchema from import-session.ts for shared use.
- Split ImageService into RecipeImageProcessor, RecipeImageStorage and on-demand RecipeImageResourceService with session URL caching and stale-request cancellation. ClipboardService maps failures to Bulgarian feedback. ShoppingListService retains local state.
- CookingSessionService owns index, completion and countdown. WakeLockService owns request/release lifecycle.
- Readonly models include RecipeCardVM (ID, title, image, category, metadata, destination), RecipeHeroVM (plus description), RecipeMetadataVM (minutes, servings, difficulty), IngredientRowVM (ID, name, formatted quantity, preparation, selected), CategoryVM (ID, label, art, accent, link), CatalogResultsVM (items, count, pending, partial, errors, filters), NavigationItem (label, icon, path, visibility, match), EditorState (mode, draft, processing, dirty, saving), TimerState (duration, status, remaining, deadline).
- Map offline, authorization, validation, storage, upload and clipboard failures to actionable Bulgarian messages. Preserve good content and form values. Retry the failed operation only. Report cleanup failures separately from successful writes.

```mermaid
flowchart LR
 Presentation -->|Typed event| Page -->|Operation| Facade --> DataAccess
 DataAccess --> Storage
 Storage --> DataAccess --> Facade
 Facade -->|Computed view model| Presentation
```

|State|Lifetime and invalidation|
|---|---|
|Authentication, connectivity, application preferences|Root services, persist only supported preferences|
|Import permission|Recompute on UID, access and connectivity changes|
|Catalogue records|Application session, invalidate on mutation|
|Filters and scope|Router query and route metadata, restore on back|
|Favourite IDs and pending operations|Current authorized UID, clear on identity change|
|Detail, selected ingredients and servings|Current recipe ID|
|Editor form and photo preview|Editing session, release object URLs on exit|
|Drafts and import progress|Persisted by owner and recipe or batch row|
|Shopping|Local device across sessions|
|Steps and countdown|Active cooking session with refresh recovery|

Avoid duplicating writable state. Use readonly projections, stable IDs and local busy flags. Failed writes preserve user input. An image failure falls back to category art. A failed favourite write leaves the previous selection intact. Recheck the initiating user before accepting asynchronous results.

## 9. Design system specification

Preserve warm ivory, orange underline, near-black display headings, occasional basil, rounded photography and the central add action. Keep botanical accents away from dense forms. Avoid repeated heavy shadows, arbitrary gradients, fake phone chrome and decorative clutter.

### Semantic palette

Use --color-* custom properties and map Material roles onto the same source. Contrast against white for FF6B22, E95716, 789B62 and E9A7A0 is respectively 2.85, 3.60, 3.15 and 2.00 to 1. Reserve these for brand, decoration and appropriately contrasted surfaces. Original 77766F on ivory gives 4.26 to 1. Revised secondary gives 5.54, main text 14.40, white on deep orange 6.33 and dark ink on brand orange 5.41.

|Role|Light|Dark|
|---|---|---|
|background|#FAF7F0|#191914|
|surface|#FFFFFF|#25241F|
|surface-raised|#FFFFFF|#302E27|
|surface-muted|#F2EDE3|#353229|
|text|#25251F|#FFF4E4|
|text-secondary|#66645D|#CEC5B8|
|brand / on-brand|#FF6B22 / #25251F|#FF9862 / #25251F|
|primary / on-primary|#AB3900 / #FFFFFF|#FF9862 / #25251F|
|primary-hover|#8D3000|#FFB087|
|secondary|#446637|#B6D59F|
|peach|#E9A7A0|#8A514B|
|divider / outline|#E8E3DA / #868177|#454238 / #A59D90|
|focus|#984000|#FFD093|
|error|#AD2626|#FFB4AB|
|success|#386132|#B1D7A5|
|favorite|#B9223A|#FF92A2|

|Category|Bulgarian|Light / dark accent|
|---|---|---|
|soups|Супи|#FFCA62 / #664515|
|main|Основни|#FF9B73 / #713820|
|salads|Салати|#B6D978 / #385126|
|desserts|Десерти|#F4A8B4 / #66333E|
|pastries|Печива|#EBC48D / #604324|
|side-dishes|Гарнитури|#D5C1EC / #4D3B61|
|sauces|Сосове|#F0A48D / #68382D|
|other|Други|#A9D6C9 / #2D5148|

Use dark labels on light accents and cream on dark accents. Verify every pairing, including focus and selected states.

### Typography and icons

Self-host variable [Manrope](https://raw.githubusercontent.com/google/fonts/main/ofl/manrope/METADATA.pb) Latin and Cyrillic. Check Bulgarian localized forms with lang=bg, ѝ, щ, я, fractions and long titles. [Inter](https://raw.githubusercontent.com/google/fonts/main/ofl/inter/METADATA.pb) is the alternative if Bulgarian review fails. Roboto is familiar but less distinctive. Sofia Sans is another local typography candidate. System sans fallback. Use rem and fluid clamp.

|Role|Mobile → desktop px|Weight / line height|
|---|---|---|
|Display|36 → 60|800 / 1.10|
|Recipe headline|30 → 44|800 / 1.15|
|Page headline|26 → 34|800 / 1.20|
|Section|22 → 26|750 / 1.25|
|Card title|18 → 20|750 / 1.30|
|Title|16 → 18|700 / 1.40|
|Large body|18 → 20|450 / 1.55|
|Body|16|450 / 1.55|
|Label|14|650 / 1.40|
|Metadata|13 → 14|550 / 1.45|
|Navigation|12 → 14|650 / 1.35|
|Cooking|26 → 36|650 / 1.40|

Bundle Material Symbols Outlined locally as a subset or matching SVGs, filled for selection. Sizes 20/24/28–32px for metadata, normal and prominent actions. Hide decorative icons and label actions. Use the original PWA brand mark separately.

### Layout and photography

- Spacing scale 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96px. Mobile/tablet/desktop gutters 16/24/32–48, gaps 12/16/24, sections 32/40/56, surface padding 16/20/24, form gaps 24/32/40. Rows ≥56px.
- Radii 8/12/16/24/32/40px and pill. Asymmetry only in artwork. Flat reading surfaces, subtle card shadow, elevated navigation and stronger dialogs. Dark mode favors tonal separation.
- Recipes 1/2/2–3/3–4 columns, minimum 156px when possible. Categories 2/2/3/4. Natural daylight, warm neutral backgrounds, visible texture. Cards 4:3, Home 4:3 then 3:2, categories square, detail 4:3 then 16:9, editor 16:9, cooking full bleed, empty illustration square. Preserve focal point and reserve dimensions.
- Replace 312 KB categories.webp progressively with eight optimized photos. Compress 1.3 MB empty-recipes.png. Review harvest.svg for reuse. Never remove an asset still referenced by an active worker.

Check “Какво ще готвим днес?”, “Пълнени чушки с ориз и зеленчуци”, “Домашна баница със сирене”, “Изчисти купените”, “1½ ч.л.” and “½ връзка магданоз”. Never truncate essential instructions. Use radius 8 for indicators, 12 for fields, 16 for panels, 24 for cards, 32 for photos, 40 for large compositions. Reserve pill geometry for chips and actions.

## 10. Theme architecture

System default. Minimal pre-paint script in index.html validates family-recipes.theme, sets root attribute, color-scheme and initial background. ThemeService adopts it, computes effective light/dark, follows OS changes only in System, updates browser metadata and synchronizes storage events. Apply manual changes immediately even if storage fails. Test startup without flashes. Use warm charcoal, subdued accents and unchanged food colors in dark mode.

|ThemePreference|OS light|OS dark|
|---|---|---|
|system|light|dark|
|light|light|light|
|dark|dark|dark|

Read the existing key before bootstrap. Reject unknown preferences to System. Set initial document color, hydrate the computed EffectiveTheme, subscribe to media changes and update the browser chrome. ThemeSelector emits preference only. Keep the startup splash, overlays, native inputs, offline fallback and loaded UI coherent. Use warm charcoal layers, cream text and softer greens. Never invert food photography. Skip startup transitions.

## 11. Screen-by-screen design specifications

### 11.1 Home — Начало

**Home** — “Какво ще готвим днес?” with brush underline, herbs, search and filter trigger. Бързи applies ≤30 minutes excluding unknown totals, Нови newest first, Любими and Моите link to scopes. Four shortcuts, 2×2 on compact. Photographic categories with Виж всички and recent grid. Desktop split hero. Active search collapses discovery, shows chips, reset and counts. Keep normalized title, description, ingredient and tag search, exact normalized tag, category, duration, oldest/newest and Bulgarian alphabetical sorts.

```text
☰            Рецепти             Профил
Какво ще готвим днес?             basil
━━━━━━━━━━━━
[ Търси рецепта... ]           Филтри
Бързи      Нови      Любими      Моите
Категории                    Виж всички
[Салати]     [Супи]          [Основни]
Последно добавени
[ Recipe ]                [ Recipe ]
Начало   Категории   +   Любими   Покупки
```

Place copy and search on the desktop left and editorial photo on the right. Show three or four recipe columns below. Search title, description, ingredients and tags. Quick Нови opens results even when newest is already the default. Preserve current filters in links. Avoid “Здравословни” without reliable classification.

### 11.2 Categories — Категории

**Categories** — Dedicated mosaic, all eight IDs, playful photo crops, readable labels, verified counts only for complete data. Link to filtered Home.

Combine tinted backgrounds, individual crops and asymmetric corners. Vary focal points without changing keyboard order. Reserve small botanical art for the edge of the composition.

### 11.3 Recipe details

**Detail** — Large photo and curved transition to title, linked category, description, total time, servings, difficulty. Authorized heart/edit. Mobile Продукти, Стъпки, Бележки tabs. Desktop ingredients alongside steps, notes below. Scale numeric scalable amounts only, preserve preparation and textual quantities. Copy all, add selected only, explain empty selection. Cooking available with steps.

```text
Back                        Heart   Edit
             Food photograph
          Curved surface edge
Картофи с лимон по гръцки
Основни
60 мин.       4 порции        Лесна
Продукти       Стъпки         Бележки
Порции                         − 4 +
□ Картофи                       1 кг
□ Лимони                       2 бр.
□ Зехтин                       60 мл
[В списъка]                  [Готви]
```

Use the same ingredient and step components in tabs and desktop sections. Desktop can place metadata beside the main image and notes below both columns. Keep shopping selection separate from step completion. Show empty steps and notes explicitly. Preserve category navigation.

### 11.4 Cooking — Готвене

**Cooking** — Distraction-free viewport with image or fallback, contrast scrim, title, named progress, one scrollable instruction, completion, previous/next/finish and exit. Manual timer initially inactive, editable 5-minute suggestion, 1 second–24 hours. Start, pause, resume, reset, deadline-based remaining time, recalculate on visibility or sleep recovery. Keep timer across steps, restore sessionStorage by recipe on refresh, confirm active exit. Announce state changes and completion once. No auto advance, sound or notifications. Optional user-initiated fullscreen. Acquire [screen wake lock](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API), handle denial and release, reacquire on visibility, clean up late requests on exit. Explain fallback. Support landscape and keyboard outside inputs.

|Action|Expected session transition|
|---|---|
|Configure|Validate minutes and seconds, show suggested 05:00 without starting|
|Start|Compute deadline from current time and configured duration|
|Pause|Store remaining time, stop ticking|
|Resume|Build a new deadline from remaining time|
|Reset|Restore configured duration in inactive state|
|Previous / next|Retain active timer and per-step completion, bound the index|
|Finish countdown|Clamp at zero and show one visible and spoken completion|
|Exit|Confirm an active countdown, release resources, return to detail|
|Refresh|Validate recipe identity, restore available state and recompute remaining time|

Use large controls and polite step announcements. Center the text on desktop. Prefer an opaque text surface if a scrim cannot guarantee contrast. Resolve pending wake lock requests safely even after destruction.

### 11.5 Add — Нова рецепта

**Add/edit** — Single form with image preview, title, category, description, tags, separate preparation and cooking time, servings, difficulty, ingredients, ordered steps and notes. Mobile stack with sticky save, desktop split photo and basics. Preserve multiline paste preview, comma decimals, preparation, numeric/text quantity, unit autocomplete, scalability, keyboard reorder and stable IDs. Edit preloads fields, tracks meaningful changes, disables unchanged saves, confirms family-wide deletion. Preserve 350ms owner-scoped draft autosave, restore/discard, beforeunload and canDeactivate. Warn that photos are not persisted.

1. Photo picker, type and size feedback, preview and optimized size.
2. Име на рецептата, Категория, Описание and Тагове.
3. Време за подготовка, Време за готвене, Порции and Трудност.
4. Dynamic ingredients with product, number or text quantity, unit, preparation, scalability, remove and move. Confirm paste preview before appending.
5. Ordered steps with full-width instruction text, add/remove and move.
6. Free-form notes.
7. Save, cancel and owner-specific recovery.

Validate title 1–160, description ≤2000, tags ≤30 × 40, optional positive whole minutes ≤1440 per field, editor servings 1–100, difficulty Лесна/Средна/Трудна. Preserve valid historical values outside editor defaults. Arrays ≤100 each, empty arrays readable. Ingredient ID, trimmed name ≤120, amount nonnegative or null with quantityText ≤80, unit ≤40, preparation ≤200, scalable flag. Steps keep ID, positive order and instruction ≤4000. Notes ≤4000. Map pasted missing quantities to actionable field errors. Align zero-time mocks with schema. Isolate malformed records and report partial results.

Report validation at the field before persistence. Retain the same control instances when moving rows. Use the existing ID if a row is edited.

### 11.6 Edit — Редактиране

Populate the same RecipeForm after successful loading. Compare normalized editable values against the original snapshot. A pending replacement image counts as a change. Retain the current image path when the preview cannot load. Disable unchanged or pending saves. Confirm deletion by title and explain the family-wide effect. Preserve author, creation time and provenance. Remove the matching draft after confirmed success. Block accidental exit during processing. Ensure action bars clear the virtual keyboard.

### 11.7 Favourites — Любими рецепти

**Favourites and Mine** — Shared search grid with distinct title and empty action. Favourites points to discovery, Mine to Нова рецепта. Mine filters by author UID without changing family editing rights.

Use a small heart accent and the shared filterable grid. Empty copy “Все още нямаш любими рецепти. Запази рецептите, които искаш да приготвиш отново.” Action “Разгледай рецептите”. Keep favourite changes consistent across Home, Detail and Favourites.

### 11.8 My recipes — Моите рецепти

Display the current user's records with a prominent Нова рецепта action. Empty copy “Тук ще откриеш рецептите, които си добавил.” Action “Добави рецепта”. Distinguish an empty personal catalogue from no filter matches and pending access checks.

### 11.9 Shopping — Списък с покупки

**Shopping** — Product required after trimming, optional quantity/unit, Enter adds and refocuses. Flat checklist, stable order, toggle, individual remove, copy and Изчисти купените. Preserve recipe-specific duplicate suppression and combined amount string. No tabs, grouping or filters.

```text
[ Продукт                            ]
[ Количество ] [ Мярка ]    [Добави]
□ Картофи                      2 кг ×
□ Кисело мляко                 1 кг ×
☑ Яйца                        10 бр. ×
Копирай              Изчисти купените
```

Show combined quantities right aligned. Keep checked items in place, expose their state and preserve the clipboard export including completion. Present copy failures explicitly.

### 11.10 Settings — Настройки

**Settings** — Accessible icon radio options Система, Светла, Тъмна, desktop rail preference, About and supported installation options. Explain offline behavior. No inert switches.

Pair each radio with an icon, text and a selected indicator. Keep the PWA install entry conditional as specified in section 23. Explain caching without promising offline availability for unvisited content.

### 11.11 Login, About and Import

**Login/About/import** — Branded sign-in, progress, access denial and retry. Brief family introduction. Authorized JSON file/paste formatVersion 1, warnings, individual review, batch confirmation, partial failures, resume, saved record links and skip previously saved rows. Preserve config/aiImport userIds and legacy ownerUid.

Google account selection preserves a safe return URL. About links back to Home. Keep import operational for permitted users in the menu and at /import. Isolate input, warnings, progress and errors from the shared form. Recheck permissions before writes and stop remaining work on permission loss. Preserve previous completed rows.

## 12. Responsive architecture

Compact 320–359, mobile 360–599, tablet 600–899, rail 900–1199, desktop 1200–1599, centered wide ≥1600px. Container queries for available width. Max widths catalogue/Home 1280, detail 1120, editor 960, shopping 720, settings 680, login 480px. Reading measure about 70ch.

|Experience|Compact|Mobile|Tablet|Desktop|
|---|---|---|---|---|
|Navigation|Bottom|Bottom|Bottom and drawer|72/240px rail|
|Recipe grid|1|2 when possible|2–3|3–4|
|Categories|2|2|3|4|
|Shortcuts|2×2|4|4|4|
|Ingredient fields|Stack|1–2|2–3|Structured rows|
|Detail|Tabs|Tabs|1–2 columns|2 columns|
|Cooking|One step|One step|One step|Centered reading area|

Use content width for grid changes and CDK only where behavior changes. Keep page gutters 16/24/32–48px, grid gaps 12/16/24px and section spacing 32/40/56px. Reserve safe-area space and test the on-screen keyboard. Switch back to a single recipe column when enlarged Bulgarian text requires it.

## 13. Motion system

Fast 120ms for feedback, normal 200ms for states, medium 280ms for content and slow 400ms for exceptional editorial transitions. Prefer transforms and opacity. Use keyframes for isolated pulses. No loops, flashing, bouncing navigation or parallax.

CSS transitions and keyframes first. Use cancellable Web Animations only where necessary. Optional [Angular router view transitions](https://angular.dev/guide/routing/route-transition-animations) degrade to ordinary navigation. Standard cubic-bezier(.2,0,0,1), enter (0,0,.2,1), exit (.4,0,1,1), expressive (.2,.8,.2,1). Reduced motion replaces all effects with immediate equivalent state. Never delay use or animate the splash continuously.

|Trigger|Effect|ms / easing|
|---|---|---|
|Press, search clear, ingredient toggle|0.98 press or state emphasis|120 standard|
|Fine pointer card hover|Lift ≤3px, image zoom 1.03|200 / 280 standard|
|Favourite success|Fill and pulse|200 expressive|
|Category hover/focus|Photo shift and outline|280 standard|
|Filter, drawer, dialog open/close|Reveal or native Material motion|200–280 enter/exit|
|Initial results|Fade and 6px entry|280 enter|
|Card to detail|Optional photo transition|400 standard|
|Tabs, progress, theme selection|Indicator or color change|200 standard|
|Shopping check/remove|Strike or fade/collapse|200 standard/exit|
|Step change|Directional fade|280 enter|
|Timer completion|Single emphasis, static status|280 expressive|

Reduced motion preserves fill, checkmarks, outline, immediate section changes and static completion text. Countdown ticks once per second without animation. Normal router navigation remains the fallback if transitions are unavailable.

## 14. Data integrity, persistence and migration

### Existing contracts

```text
Recipe
  id, title, normalizedTitle, description?, category, tags[], difficulty?
  prepMinutes?, cookMinutes?, baseServings?, ingredients[], instructions[]
  notes?, imagePath?, imageAlt?, aiImported?, authorUid, authorName?
  createdAt, updatedAt, schemaVersion
Ingredient
  id, name, amount (number or null), unit, preparation?, quantityText?, scalable
RecipeStep
  id, order, instruction
ShoppingItem
  id, recipeId (string or null), recipeTitle, name, amount (string), checked
```

- Preserve recipes/{id} schemaVersion 1, normalizedTitle, timestamps, authorUid/name, optional aiImported provenance, imagePath/Alt and domain fields. Public reads, verified authorized family writes, immutable author UID, creation time and import provenance. Preserve config/authorizedUsers and users/{uid}/favorites/{recipeId}. Backend rules remain authoritative.
- Keep family-recipes. prefix and shopping-list.v1 (id, recipeId or null, recipeTitle, name, amount string, checked), theme, menu-open, recipe-draft.v2. + JSON.stringify([uid,recipeId]), recipe-draft.import. + uid and ai-import.v1. + uid. Preserve invalid stored data for recovery instead of silently overwriting. Maintain Firestore multi-tab persistence.

Retain [Firestore rules](../firestore.rules) and [Storage rules](../storage.rules). Author filtering does not restrict authorized family edits. No new timer field or thumbnail path. Preserve legacy category IDs, document timestamps and current storage keys. Existing mocks permit zero duration while persisted optional minutes must be positive. Domain servings may exceed editor limits. Preserve readable historic values and avoid silent rewrites. A malformed record must not hide valid records.

### Image replacement

JPEG/PNG/WebP ≤20 MiB → max dimension 1200px, WebP quality .8, strictly <5 MiB to match storage.rules. Preserve recipe-images/{id}/main.webp and main-{uuid}.webp. Upload unique replacement, commit document, then clean owned old image. On confirmed failed save remove unreferenced upload when safe. Keep original when unchanged. Revoke preview URLs. Delete document before image cleanup.

Sequence validation → optimization → upload → document confirmation → old file cleanup. On ambiguous connectivity failure verify the current document before deleting a candidate asset. Surface cleanup warnings independently. Skip deletion outside the current recipe's owned directory.

### Backup, validation and rollback

Before persistence changes retain verified release artifact, authorized Firestore export, Storage inventory and sanitized fixtures. Compare IDs, ownership, timestamps, categories, favourite links and images after round trip. Rehearse restoring a sample. Roll back static release with compatible worker and fresh cache version. Restore data only after confirmed corruption. No destructive changes or required backfill.

The administrative placeholder does not perform backup. Verify previous-version compatibility before release. Redeploy a known good artifact with a fresh compatible cache version. Keep keys, local drafts and shopping data intact. Require separate approval and a recovery rehearsal for any later migration.

## 15. Performance engineering

### Baseline and budgets

Production gzip baseline in KiB: entry graph 189, additional Home 214, combined 403. Overlapping chunks framework 106, Firestore 105, navigation 53, RE2 46, auth 29, editor 26, detail 21. Excludes media, CSS, fonts and other runtime loads. Target entry ≤200, Home ≤410 then optimize toward 375, initial mobile images ≤600, local fonts ≤150, empty illustration ≤80, category photos 40–90 each. Target [Core Web Vitals](https://web.dev/articles/vitals) p75 LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 where field data exists. Use repeatable mobile lab comparisons.

|Production JS graph|Gzip baseline KiB|Gate KiB|
|---|---:|---:|
|Initial|189|200|
|Additional Home|214|Track changes|
|Combined Home|403|410, goal 375|

### Loading and rendering

Keep route splitting, isolate import and cooking, defer filters, eager primary hero, lazy other photos, async decoding and stable dimensions. Preserve 50-record batches, 500 cap and overflow check. Render first batch progressively, filter all loaded records, distinguish loading from partial coverage and never claim full results beyond cap. Incrementally mount cards. Invalidate cache on CRUD. Track IDs and isolate timer ticks.

Show pending coverage while batches arrive. Query one extra record to flag overflow. A result count refers only to the loaded dataset. A future server search must address tags, descriptions and ingredients before changing local semantics. Verify Storage stays out of the eager shell. Avoid repeated template calculations and duplicate download URL lookups. Keep timers isolated from catalogue rendering.

### Offline performance

The existing worker caches same-origin assets and navigation responses. Firestore persistent data and remote photos have separate availability. Test cold launch, repeat launch and cached route transitions separately. Include startup assets in mobile transfer budgets. See section 23 for upgrade and recovery requirements.

## 16. Accessibility specification

Target [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). One main and h1, skip link, semantic lists and landmarks, keyboard navigation, visible focus, Escape and focus return, persistent labels, linked errors and focus first invalid. Announce progress, alerts and status without timer chatter. Test forced colors, 4.5:1 normal text, 3:1 large text and control indicators. Preserve pinch zoom, 200% text resizing, reflow at 320px. Minimum 48px controls, 56px cooking, 16px mobile input. Verify long Bulgarian text, virtual keyboard and safe areas.

- **Structure** — one named main region, logical headings, skip-to-content, semantic links, buttons and lists. Use distinct landmark names for navigation.
- **Keyboard** — logical focus order, Escape closes overlays, return focus to opener, keyboard reorder buttons and no drag-only operations.
- **Forms** — labels survive typing, errors reference their controls, required state is independent of color, focus first invalid field without losing valid inputs.
- **Screen readers** — expose pressed hearts, checked shopping items, named progress, meaningful alternatives and empty decorative alt text. Announce saves, errors and step changes with appropriate urgency.
- **Vision and motion** — inspect both themes, forced colors, focus indicators, zoom, missing fonts, reduced motion and legibility over photos. Check pinch zoom and 320px reflow.
- **Cooking** — large controls, landscape use, no gesture requirement, visible completion, no per-second announcements and usable fallback after denied wake lock.

## 17. Implementation roadmap

Each row is an independently reviewable phase. Retain working routes throughout.

|Phase and dependency|Affected areas and tasks|Acceptance and tests|
|---|---|---|
|0 Baseline|Environments, Vite, fixtures, CI. Assert isolated mock/emulator project before browser runs|39 existing tests stay green, fixture identities and demo rules verified, baseline screenshots and bundles captured|
|1 Foundation after 0|Domain/data access moves, draft schema, dialog extraction, external files, tokens, Vite paths|Strict build, route smoke, no cycles, unchanged persistence|
|2 Brand after 1|ThemeService, index.html, SCSS, local font/icons, generate PWA master, exports and launch screen|Bulgarian review, contrast, OS/storage matrix, first paint and icon masks|
|3 Shared after 2|Cards, category grid, filters, status, image resources, favourites and clipboard|Component specs, fallback and synchronized hearts|
|4 Shell after 3|Layouts, links, focus, network feedback|Five destinations, authorized import, drawer, rail and sign-out tests|
|5 Discovery after 4|Home, categories, scoped catalogues, progressive rendering|Query restoration, all categories, scope, 0/1/50/500/501 records|
|6 Detail after 5|Hero, ingredients, actions, steps, interaction state|Scaling, fractions, shopping, changed IDs and access tests|
|7 Cooking after 6|Route, countdown, wake lock, session recovery|Virtual clock, sleep, denial, active exit, landscape|
|8 Editor and import after 6|Factory, form sections, drafts, image lifecycle, import orchestration in focused changes|CRUD, reorder, failed saves, upload cleanup, owner isolation, leave protection, partial batch resume|
|9 Shopping after 4|Typed entry, rows, copy and persistence errors|Legacy items, duplicates, blocked storage and clipboard|
|10 Settings after 4|Theme selector, Login, About, backup placeholder, install entry|Return URL, permission retry, theme and preference tests|
|11 Motion after 5–10|Motion tokens and optional transitions|Interruptions, reduced motion and immediate navigation|
|12 Responsive and PWA after 11|Manifest, worker, offline page, installed launch, accessibility and layout audit|Section 23 device matrix, upgrade, keyboard, screen reader and zoom checks|
|13 Release after 12|Optimize assets, check Pages subpath, deployment gate, README and recovery rehearsal|Full CI, deep links, budgets, cached upgrade and rollback verified before release approval|

### Phase 0 — Establish a safe baseline

**Dependency** — None

**Affected areas** — Environments, Vite, fixtures, CI. Assert isolated mock/emulator project before browser runs

**Tasks** — Save release revision and bundle sizes. Assert demo identity before any browser request. Capture screenshots and sanitized fixtures for recipes, shopping, drafts and import.

**Expected outcome and acceptance** — 39 existing tests stay green, fixture identities and demo rules verified, baseline screenshots and bundles captured

**Tests** — Run the existing suite, check signed-out, denied and authorized fixtures, then run rules against the demo project.

### Phase 1 — Establish ownership

**Dependency** — 0

**Affected areas** — Domain/data access moves, draft schema, dialog extraction, external files, tokens, Vite paths

**Tasks** — Move pure contracts before consumers. Extract draft schema and EditorConfirmation. Split external files and update optimization globs, chunk groups and imports in the same changes.

**Expected outcome and acceptance** — Strict build, route smoke, no cycles, unchanged persistence

**Tests** — Check domain calculations, route activation, unchanged storage round trips and chunk boundaries.

### Phase 2 — Establish visual identity

**Dependency** — 1

**Affected areas** — ThemeService, index.html, SCSS, local font/icons, generate PWA master, exports and launch screen

**Tasks** — Map Material to semantic tokens. Load local Manrope and icons. Generate and review the culinary mark, export platform variants and integrate theme-aware startup.

**Expected outcome and acceptance** — Bulgarian review, contrast, OS/storage matrix, first paint and icon masks

**Tests** — Test blocked storage, OS changes, both manual modes, masks, localized glyphs and first paint.

### Phase 3 — Build reusable presentation

**Dependency** — 2

**Affected areas** — Cards, category grid, filters, status, image resources, favourites and clipboard

**Tasks** — Implement search, headers, feedback, grid, category variants and metadata. Move image resolution out of RecipeCover and unify favourite state.

**Expected outcome and acceptance** — Component specs, fallback and synchronized hearts

**Tests** — Check typed events, keyboard flow, stale image responses and pending favourite failure.

### Phase 4 — Compose navigation

**Dependency** — 3

**Affected areas** — Layouts, links, focus, network feedback

**Tasks** — Extract shell and permission-aware link configuration. Preserve desktop preference, account actions, network feedback and editor exits.

**Expected outcome and acceptance** — Five destinations, authorized import, drawer, rail and sign-out tests

**Tests** — Test active destinations, drawer focus return, sign-out, offline layout and import visibility by UID.

### Phase 5 — Deliver discovery

**Dependency** — 4

**Affected areas** — Home, categories, scoped catalogues, progressive rendering

**Tasks** — Split IndexPage into Home and scoped results. Introduce shortcut filtering, mosaic artwork, progressive results and independent errors.

**Expected outcome and acceptance** — Query restoration, all categories, scope, 0/1/50/500/501 records

**Tests** — Test normalization, duration gaps, query restoration, limits and distinct empty states for Mine and Favourites.

### Phase 6 — Modernize detail

**Dependency** — 5

**Affected areas** — Hero, ingredients, actions, steps, interaction state

**Tasks** — Extract hero, actions, ingredient and step views. Establish active-recipe state independent from layout. Keep desktop and mobile controls synchronized.

**Expected outcome and acceptance** — Scaling, fractions, shopping, changed IDs and access tests

**Tests** — Check text quantities, fractions, non-scalable values, missing fields, new IDs, clipboard and selected shopping.

### Phase 7 — Deliver cooking

**Dependency** — 6

**Affected areas** — Route, countdown, wake lock, session recovery

**Tasks** — Add isolated route, session restoration, timer state machine and lifecycle-safe wake lock. Keep fullscreen optional.

**Expected outcome and acceptance** — Virtual clock, sleep, denial, active exit, landscape

**Tests** — Use virtual time for pause, sleep, resume and expiry. Exercise denied lock, late acquisition, rotation and active exit.

### Phase 8 — Unify editing and retain import

**Dependency** — 6

**Affected areas** — Factory, form sections, drafts, image lifecycle, import orchestration in focused changes

**Tasks** — Split into focused changes for form factory, validation, row editors, draft recovery, image handling, save/delete and import orchestration. Reuse the same form throughout.

**Expected outcome and acceptance** — CRUD, reorder, failed saves, upload cleanup, owner isolation, leave protection, partial batch resume

**Tests** — Check changed and reverted edits, ownership, reorder, parse preview, navigation guards, upload rollback, cleanup warnings and partial batch retry.

### Phase 9 — Simplify shopping

**Dependency** — 4

**Affected areas** — Typed entry, rows, copy and persistence errors

**Tasks** — Replace DOM references with a typed entry form. Preserve combined amount, source recipe and local key. Extract checklist and actions.

**Expected outcome and acceptance** — Legacy items, duplicates, blocked storage and clipboard

**Tests** — Check duplicates, whitespace, optional fields, keyboard refocus, clipboard failure, checked cleanup and reload.

### Phase 10 — Finish supporting pages

**Dependency** — 4

**Affected areas** — Theme selector, Login, About, backup placeholder, install entry

**Tasks** — Bind selector to ThemeService. Align login, About and protected placeholder. Surface only available install actions.

**Expected outcome and acceptance** — Return URL, permission retry, theme and preference tests

**Tests** — Check safe returns, denied access, permission retry, theme snapshots, standalone visibility and unsupported install flows.

### Phase 11 — Polish interactions

**Dependency** — 5–10

**Affected areas** — Motion tokens and optional transitions

**Tasks** — Introduce tokenized feedback and optional photo transitions after functional behavior stabilizes. Respect platform motion preferences.

**Expected outcome and acceptance** — Interruptions, reduced motion and immediate navigation

**Tests** — Interrupt transitions, repeat actions and compare reduced-motion state, scroll stability and frame cost.

### Phase 12 — Validate responsive and installed use

**Dependency** — 11

**Affected areas** — Manifest, worker, offline page, installed launch, accessibility and layout audit

**Tasks** — Complete device, browser, install, upgrade, offline and accessibility matrices. Review all screens with real Bulgarian text.

**Expected outcome and acceptance** — Section 7 device matrix, upgrade, keyboard, screen reader and zoom checks

**Tests** — Record keyboard and screen-reader results, launcher and startup screenshots, contrast, keyboard overlap and worker recovery.

### Phase 13 — Release safely

**Dependency** — 12

**Affected areas** — Optimize assets, check Pages subpath, deployment gate, README and recovery rehearsal

**Tasks** — Optimize assets, verify split chunks and deep links, reconcile README, gate deployment and prepare last known good build. Publish only after release approval.

**Expected outcome and acceptance** — Full CI, deep links, budgets, cached upgrade and rollback verified before release approval

**Tests** — Run full CI, compare budgets and test the previous cached app upgrading and rolling back without lost state.

## 18. Risk assessment

Highest risks are live test data, lost drafts, import access regression and broken image references. Require isolation, old storage fixtures, permission transitions and injected failure tests before merging these changes. Mitigate stale workers with upgrade rehearsal, timer drift with virtual time, heavy photography with budgets and mobile overlap with real devices.

|Risk|Probability|Impact|Mitigation|
|---|---|---|---|
|Draft loss|Medium|Critical|Versioned owner fixtures and recovery tests|
|Lost import access|Medium|High|Menu, route, rules and permission-change tests|
|Broken image reference|Medium|Critical|Upload, commit, then cleanup|
|Live data used during testing|High|High|Verified fixture or emulator configuration|
|Stale favourites|Medium|Medium|Invalidate by UID and ignore stale results|
|Filter regression|Medium|High|Characterize query and partial semantics|
|Inconsistent dark theme|Medium|High|Semantic tokens and screenshot matrix|
|Duplicate control behavior|Medium|Medium|Use supported Material controls|
|Photography transfer cost|High|High|Budgets, crops and lazy loading|
|Excessive fragmentation|Medium|Medium|Require distinct ownership or reuse|
|Lost catalogue context|Medium|Medium|Back navigation integration tests|
|Overlapping mobile actions|Medium|High|Safe area, zoom and keyboard tests|
|Countdown drift|Medium|High|Deadline and visibility recovery|
|Wake lock unavailable|Medium|Medium|Visible fallback|
|Stale worker or stuck splash|Medium|High|Scoped update, bootstrap error and rollback tests|
|Malformed or blocked storage|Medium|High|Validate, retain original data and warn|
|Long Bulgarian strings|High|Medium|Real fixtures and flexible dimensions|
|Toolchain instability|Medium|High|Separate dependency work from UI changes|

## 19. Testing strategy

Keep Vitest/jsdom, Angular TestBed and Material harnesses, rules emulators and dedicated specs per component. Proposed future Playwright and axe-core additions require implementation approval. Cover Chromium, Firefox, WebKit and physical Android/iOS. Snapshot both themes at representative 320, 360, 375, 390, 430, 600, 768, 900, 1024, 1280, 1440 and 1920px widths with local assets. Include missing imagery, errors, empty states and landscape cooking. Manually check keyboard, NVDA and VoiceOver.

### Unit and component coverage

Preserve auth, search, model, shopping, import, editor draft, theme and rules tests. Add normalization, Bulgarian sorting, fractions, text quantities, parser, timer, theme fallback, categories and editor mapping. Test every component in section 7 for its contract, optional data, error and busy states, focus, accessible names and conditional actions.

### Integration matrix

|Journey|Required observation|
|---|---|
|Search → detail → back|Query, scroll and focus restored|
|Category → results|Stable category ID and matching records|
|Favourite → favourites|Single consistent state|
|Sign out → switch UID|No previous user's private data|
|Servings → shopping|Correct scaled selection only|
|Add → leave → restore|Correct owner and recipe draft|
|Edit → revert|No unnecessary write|
|Image replacement → save failure|Original path still usable|
|Bulk import → retry|Saved records skipped|
|Detail → cooking → return|Completion retained|
|Shopping → reload|Existing rows and checks retained|
|System → OS change|Immediate update|
|Offline → editor|Access blocked with guidance|
|PWA upgrade → relaunch|Deep links and local data retained|

### Browser and release verification

Snapshot Home, active search, categories, detail with and without image, cooking, add, edit, import, favourites, mine, shopping, settings, login, empty and error states. Use deterministic fonts and images. Supplement automation with real iOS and Android install, keyboard and accessibility checks. Keep deployment blocked until required checks pass.

Release gates include npm run lint, npm run typecheck, npm test, npm run test:rules, npm run build and npm run build -- --base /family-recipes/. Add read-only formatting, boundary, browser, accessibility and budget checks. No critical or serious automated accessibility findings. Verify search → detail → back, favourite → logout → other user, scaled shopping → reload, edit → restore, import → retry, cooking → detail, install → offline → update. Require all supported workflows, PWA checks and data compatibility before rollout.

## 20. Architectural quality gates

Enforce import boundaries, external files, dedicated tests, no scattered raw colors, no persistence in presentation, no duplicate forms/theme logic. Review presentation TS above 150–200 lines, pages above 250, HTML above 150 and SCSS above 200 for mixed responsibilities. Extract only meaningful behavior.

|Gate|Verification|
|---|---|
|Single meaningful responsibility and feature ownership|Architecture review|
|One standalone class, external HTML and SCSS, dedicated spec|Static component inventory|
|Typed inputs, outputs and forms|Strict compiler and template checks|
|No persistence in presentation|Import boundaries|
|No duplicate create/edit/import review form|Shared integration fixtures|
|Single runtime theme service|Preference tests and pre-paint contract|
|No scattered raw design values or private Material selectors|Style review|
|No circular dependencies or page imports from shared|Dependency graph|
|No unnecessary wrappers, empty layers or tooling|Review reuse, package graph and bundle change|
|No destructive migration without recovery|Fixture round trips and rollback rehearsal|
|No untested architectural moves|Characterization tests before moves|
|Authorized import only|Menu, route and emulator checks|
|Accessible operations across themes|Keyboard, assistive tech and contrast audit|

## 21. Final acceptance criteria

### Product and design

- [ ] Home has editorial hierarchy
- [ ] Categories use the photographic mosaic
- [ ] Detail prioritizes readable food content
- [ ] Cooking is immersive
- [ ] Editor sections are clear
- [ ] Shopping stays flat and quick
- [ ] Settings exposes supported preferences
- [ ] All screens share brand and Bulgarian typography

### Architecture

- [ ] Each component has separate TS, HTML, SCSS and spec files
- [ ] No inline component templates or styles
- [ ] One form serves Add, Edit and import review
- [ ] Presentation has no Firebase access
- [ ] Feature ownership and dependencies are acyclic
- [ ] Lazy loading preserved

### Functionality

- [ ] Existing recipes remain readable
- [ ] Search, sorting and filters retain URL state
- [ ] All eight category IDs preserved
- [ ] Favourites and Mine respect identity
- [ ] Serving calculations and selected shopping work
- [ ] Existing drafts restore
- [ ] Existing image references remain valid
- [ ] Authorized users retain import menu and batch recovery
- [ ] Timer start, pause, resume, reset and completion work
- [ ] Cooking works without wake lock

### Themes

- [ ] System default follows OS
- [ ] Manual Light and Dark persist
- [ ] Changes require no reload
- [ ] Initial paint respects preference
- [ ] Both themes pass contrast checks

### Quality and accessibility

- [ ] Existing and new automated tests pass
- [ ] Firebase emulator rules pass
- [ ] Critical E2E journeys pass
- [ ] No serious or critical automated accessibility violations
- [ ] Essential tasks work by keyboard and screen reader
- [ ] No horizontal page scroll at 320px
- [ ] Reduced motion respected
- [ ] Production budgets verified
- [ ] Deep links and static deployment work
- [ ] Upgrade and rollback rehearsed

### PWA

- [ ] Original generated icon shared by launcher and splash
- [ ] Install and standalone launch tested on target devices
- [ ] Offline relaunch and unavailable content states verified
- [ ] No forced reload or local data loss on update

## 22. Decisions and approval boundary

### Confirmed product requirements

Playful Editorial, Bulgarian, mobile-first responsiveness, three theme preferences, simple shopping, preserved features and data, external component files, permitted AI import in the menu and installable PWA with a generated icon reused on the launch screen. Exclusions in section 1 remain in force.

### Proposed implementation decisions

|Area|Approved implementation direction|
|---|---|
|Framework|Angular Material 3, CDK and custom editorial presentation|
|Typography and icons|Local Manrope and Material Symbols Outlined|
|Components and state|Standalone features, Signals, focused services|
|Cooking|Dedicated lazy route with session countdown|
|Photography|Eight independently optimized category assets|
|Persistence|Current schema and storage keys|
|Testing|Playwright and axe-core in a future tooling change|
|Delivery|GitHub Pages gated on verification|

Prioritize isolated regression protection, architecture and branding, shared components, navigation and discovery, detail and cooking, editing and import, shopping and supporting screens, then accessibility, installed use and release verification.

The user authorized implementation of this plan on 2026-12-24. Production migration and deployment still require separate release approval. Product requirements include the existing permitted import workflow and the generated PWA icon shared with the launch screen. Implementation follows the proposed framework, font, visual assets and test tooling.

## 23. PWA installation, generated icon and launch screen — required

Current public/manifest.webmanifest already declares standalone display, relative start and scope, and one icon.svg for any and maskable. Production registers public/sw.js with a scoped v3 cache. Complete the installed experience as a first-class deliverable.

1. **Generate an original application icon** during implementation. Use a simple cream chef hat on brand orange with a distinctive basil detail, recognizable at small sizes, without lettering, mock device frame or baked-in corner mask. Review a high-resolution square master before replacing the book icon. Use one approved source for the installed icon, browser favicon, app header and launch screen.
2. Export standard PNGs 192×192 and 512×512, separate full-bleed maskable PNGs at both sizes with the essential mark inside the centered safe circle of diameter 80%, opaque 180×180 Apple touch icon and a small favicon. Keep a compatible SVG favicon or replace its references together. Record generation source and export instructions. Test circular, square and rounded masks.
3. In the manifest keep Рецепти, bg, standalone, relative start_url and scope ./, stable identity matching the existing resolved start URL, coordinated background/theme colors and separate any and maskable entries with correct sizes and MIME types. Wire manifest, favicon, apple-touch-icon and theme-color in index.html. Resolve assets under the Vite base, including deep links. Serve over HTTPS.
4. **Reuse the generated icon on the startup splash screen** inspired by the first showcase panel. Support OS-generated launch surfaces through manifest metadata. Provide a matching lightweight pre-bootstrap fallback inside app-root using the local mark, Рецепти, optional “Твоят кулинарен вдъхновител”, orange underline and restrained botanical detail on ivory or charcoal. Respect the early theme preference. Native splash rendering varies by OS. Check iOS standalone launch separately. Avoid duplicate prolonged branding, fake progress, compulsory taps and artificial delays. Replace fallback when Angular renders, independently of catalogue loading. On bootstrap failure show an accessible retry or offline message. Do not replay on route changes or shadow a deep link.
5. Keep browser access fully functional. Offer “Инсталирай приложението” in Settings when a native install prompt is available. Invoke from a user action, handle dismissal and hide in standalone mode. Provide concise platform-specific Add to Home Screen guidance for supported manual installation flows. Never show an unusable prompt.
6. Version the scoped cache. Precache the minimum working shell, startup mark, fonts, essential icons and offline fallback, including hashed entry dependencies via build asset inventory. Treat optional artwork independently. Cache visited lazy chunks. Keep navigation fallback base-aware and use a relative Home link in public/offline.html. Preserve Firestore persistent cache. Distinguish cached recipes from unavailable remote photos. Shopping remains local. Keep creation, editing and import online-only.
7. Upgrade without interrupting active edits, imports or timers. Avoid forced reload on activation. Offer a safe refresh after work is saved. Verify old tabs can finish using the previous assets. Remove only obsolete app-owned cache versions when safe. Preserve drafts, shopping, preferences and Firebase data.

**PWA release checks** — Validate manifest and asset responses under / and /family-recipes/. Install, close and relaunch on Android Chrome, iOS Safari Home Screen and supported desktop browsers. Inspect real launcher masks, splash, light/dark first paint, standalone navigation, deep links, dismiss/reinstall, browser fallback and slow/failed bootstrap. Test an offline relaunch after a successful visit, uncached route fallback, cached recipe, missing image, shopping persistence, reconnection, upgrade from v3 and rollback. Capture screenshots and record OS/browser versions. Acceptance requires a recognizable shared mark, usable standalone launch, no stuck splash or broken asset paths and no lost local data.
