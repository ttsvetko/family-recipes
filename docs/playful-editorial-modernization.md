# Рецепти — Playful Editorial

Modernization blueprint • baseline `df98312` • proposed, awaiting implementation approval

## 1. Executive summary

Turn the Bulgarian family cookbook into a mobile-first culinary product. Use large food photography, generous whitespace, confident Bulgarian typography, orange brush strokes and occasional basil leaves. Reserve expressive shapes for discovery and keep working surfaces quiet. Preserve the existing Firebase data model, routes, family access, shopping, drafts and **Импорт от AI in the menu for permitted users**. Deliver an installable PWA with a newly generated icon reused on its launch screen.

Modernize incrementally using standalone Angular, Material controls, CDK behavior, custom editorial layouts, Signals and typed Reactive Forms. No mandatory database migration. Exclude collections, weekly menus, recipe of the day, new AI capabilities and recommendations. The showcase informs art direction. Do not copy device frames or introduce unsupported notifications, microphone input, language or unit settings.

## 2. Baseline audit

- Locked Angular, Router, Forms, Material and CDK 22.3.4, Angular Build 22.3.2, TypeScript 6.0.3, Vite 8.4.5, Analog Angular plugin 3.2.1. Node >=22.22.3 <23 and npm >=12.2.2 <13. Strict templates and types.
- Firebase 12.19.0, RxJS 7.8.2, Zod 4.6.7. Vitest 4.1.12 with jsdom 27.4.0, separate Firebase emulator rules suite, Firebase Tools 16.0.1. Prettier 3.10.3. ESLint 9.39.5 has three basic rules and is flagged unsupported in the lockfile. Upgrade tooling separately, align Node types (currently 26) and Angular patches, review deprecated transitive dts-resolver, json-ptr and node-domexception through parent packages. Verify direct Sass tooling before extending SCSS. No blanket dependency replacement.
- src/main.ts imports theme.scss and styles.css, bootstraps AppComponent and registers public/sw.js in production. app.config.ts configures HTTP mock interception, component input binding and ID-sensitive route reuse. Keep that strategy until ID change tests pass. app.routes.ts lazy-loads pages and guards. vite.config.ts has path-specific prebundling, environment aliases and chunk groups. Update all when moving files.
- CI runs lint, typecheck, unit tests, rules with Java 25 and build. GitHub Pages builds under /family-recipes/ and copies index.html to 404.html for direct routes. Pages currently deploys separately from CI. Gate it on verification and reconcile README Cloudflare references and incomplete public/_redirects.
- Both environments point at the same live Firebase project. An attempted mock preview showed regular catalogue data and may have read public records. No authenticated operations or writes. Verify isolation before future browser runs.
- Baseline checks passed lint, typecheck, 39 tests in 11 files and in-memory production build. Rules suite, accessibility conformance and field performance were not verified. Headless Zen at 375×812 showed four tiny category tiles per row, compact horizontal recipes, large shopping entry area and sparse settings. At 1366×850 the 288px sidebar and wide search dominate. Deliberately blocking external fonts exposed clipped icon ligatures. Detail showed the unavailable state. Populated detail, protected pages and cooking assessed from source.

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

## 3. Framework decision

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

## 4. Architecture, ownership and routing

~~~text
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
~~~

Each feature owns pages, components, services, forms and tests as needed. No empty scaffolding. Domain contains framework-independent schemas, categories, normalization, scaling and formatting. Data access owns persistence. Core owns infrastructure. Layouts own navigation. Shared components never depend on pages. Design system owns visual foundations. Allow explicit public contracts for catalogue results and editor reuse. Prevent circular dependencies.

Use one standalone OnPush class per folder with external templateUrl and styleUrl. RecipeCardComponent maps to shared/recipes/recipe-card/recipe-card.component.{ts,html,scss,spec.ts}. RecipeDetailPage maps to features/recipes/pages/recipe-detail/recipe-detail.page.{ts,html,scss,spec.ts}. Apply this naming rule to every entry below, with the root app exception. Use dedicated tests for services and utilities. No inline component templates or styles. Retain favorite spelling in code.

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

### State and operations

Typed input.required/input and output events → page → feature service → data access → Firebase or browser storage → readonly Signals and computed presentation models. Use effects for side effects, RxJS for debounce and cancellation, takeUntilDestroyed for subscriptions. No NgRx. Avoid mirrored mutable state.

- Keep AuthService, ImportPermissionService, NetworkStatusService and Firebase clients. Account changes invalidate previous user's requests and state. ThemeService and NavigationPreferencesService own persisted preferences.
- CatalogFacade coordinates RecipeService, SearchService, route filters and session cache. FavoritesStore wraps FavoriteService, owns per-UID IDs, pending IDs and errors. Favourite failures leave catalogue visible.
- RecipeDetailFacade loads by ID. RecipeInteractionService shares current servings, selected ingredients and completed steps with cooking. Reset on recipe change.
- RecipeFormFactory builds typed groups and arrays. RecipeDraftService owns local validation and recovery. RecipeEditorFacade coordinates saves, deletion and cleanup. ImportFacade owns ImportSession, rechecks permission, keeps successful rows on retry. Extract localDraftSchema from import-session.ts for shared use.
- Split ImageService into RecipeImageProcessor, RecipeImageStorage and on-demand RecipeImageResourceService with session URL caching and stale-request cancellation. ClipboardService maps failures to Bulgarian feedback. ShoppingListService retains local state.
- CookingSessionService owns index, completion and countdown. WakeLockService owns request/release lifecycle.
- Readonly models include RecipeCardVM (ID, title, image, category, metadata, destination), RecipeHeroVM (plus description), RecipeMetadataVM (minutes, servings, difficulty), IngredientRowVM (ID, name, formatted quantity, preparation, selected), CategoryVM (ID, label, art, accent, link), CatalogResultsVM (items, count, pending, partial, errors, filters), NavigationItem (label, icon, path, visibility, match), EditorState (mode, draft, processing, dirty, saving), TimerState (duration, status, remaining, deadline).
- Map offline, authorization, validation, storage, upload and clipboard failures to actionable Bulgarian messages. Preserve good content and form values. Retry the failed operation only. Report cleanup failures separately from successful writes.

## 5. Target component contracts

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

~~~mermaid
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
~~~

## 6. Design system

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

### Theme and type

System default. Minimal pre-paint script in index.html validates family-recipes.theme, sets root attribute, color-scheme and initial background. ThemeService adopts it, computes effective light/dark, follows OS changes only in System, updates browser metadata and synchronizes storage events. Apply manual changes immediately even if storage fails. Test startup without flashes. Use warm charcoal, subdued accents and unchanged food colors in dark mode.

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
- Compact 320–359, mobile 360–599, tablet 600–899, rail 900–1199, desktop 1200–1599, centered wide ≥1600px. Container queries for available width. Max widths catalogue/Home 1280, detail 1120, editor 960, shopping 720, settings 680, login 480px. Reading measure about 70ch.
- Recipes 1/2/2–3/3–4 columns, minimum 156px when possible. Categories 2/2/3/4. Natural daylight, warm neutral backgrounds, visible texture. Cards 4:3, Home 4:3 then 3:2, categories square, detail 4:3 then 16:9, editor 16:9, cooking full bleed, empty illustration square. Preserve focal point and reserve dimensions.
- Replace 312 KB categories.webp progressively with eight optimized photos. Compress 1.3 MB empty-recipes.png. Review harvest.svg for reuse. Never remove an asset still referenced by an active worker.

## 7. PWA installation, generated icon and launch screen — required

Current public/manifest.webmanifest already declares standalone display, relative start and scope, and one icon.svg for any and maskable. Production registers public/sw.js with a scoped v3 cache. Complete the installed experience as a first-class deliverable.

1. **Generate an original application icon** during implementation. Use a simple cream chef hat on brand orange with a distinctive basil detail, recognizable at small sizes, without lettering, mock device frame or baked-in corner mask. Review a high-resolution square master before replacing the book icon. Use one approved source for the installed icon, browser favicon, app header and launch screen.
2. Export standard PNGs 192×192 and 512×512, separate full-bleed maskable PNGs at both sizes with the essential mark inside the centered safe circle of diameter 80%, opaque 180×180 Apple touch icon and a small favicon. Keep a compatible SVG favicon or replace its references together. Record generation source and export instructions. Test circular, square and rounded masks.
3. In the manifest keep Рецепти, bg, standalone, relative start_url and scope ./, stable identity matching the existing resolved start URL, coordinated background/theme colors and separate any and maskable entries with correct sizes and MIME types. Wire manifest, favicon, apple-touch-icon and theme-color in index.html. Resolve assets under the Vite base, including deep links. Serve over HTTPS.
4. **Reuse the generated icon on the startup splash screen** inspired by the first showcase panel. Support OS-generated launch surfaces through manifest metadata. Provide a matching lightweight pre-bootstrap fallback inside app-root using the local mark, Рецепти, optional “Твоят кулинарен вдъхновител”, orange underline and restrained botanical detail on ivory or charcoal. Respect the early theme preference. Native splash rendering varies by OS. Check iOS standalone launch separately. Avoid duplicate prolonged branding, fake progress, compulsory taps and artificial delays. Replace fallback when Angular renders, independently of catalogue loading. On bootstrap failure show an accessible retry or offline message. Do not replay on route changes or shadow a deep link.
5. Keep browser access fully functional. Offer “Инсталирай приложението” in Settings when a native install prompt is available. Invoke from a user action, handle dismissal and hide in standalone mode. Provide concise platform-specific Add to Home Screen guidance for supported manual installation flows. Never show an unusable prompt.
6. Version the scoped cache. Precache the minimum working shell, startup mark, fonts, essential icons and offline fallback, including hashed entry dependencies via build asset inventory. Treat optional artwork independently. Cache visited lazy chunks. Keep navigation fallback base-aware and use a relative Home link in public/offline.html. Preserve Firestore persistent cache. Distinguish cached recipes from unavailable remote photos. Shopping remains local. Keep creation, editing and import online-only.
7. Upgrade without interrupting active edits, imports or timers. Avoid forced reload on activation. Offer a safe refresh after work is saved. Verify old tabs can finish using the previous assets. Remove only obsolete app-owned cache versions when safe. Preserve drafts, shopping, preferences and Firebase data.

**PWA release checks** — Validate manifest and asset responses under / and /family-recipes/. Install, close and relaunch on Android Chrome, iOS Safari Home Screen and supported desktop browsers. Inspect real launcher masks, splash, light/dark first paint, standalone navigation, deep links, dismiss/reinstall, browser fallback and slow/failed bootstrap. Test an offline relaunch after a successful visit, uncached route fallback, cached recipe, missing image, shopping persistence, reconnection, upgrade from v3 and rollback. Capture screenshots and record OS/browser versions. Acceptance requires a recognizable shared mark, usable standalone launch, no stuck splash or broken asset paths and no lost local data.

## 8. Screen specifications

- **Shell** — Mobile Начало, Категории, Добави, Любими, Покупки in that order. Emphasize central add. Drawer includes Моите рецепти, Импорт от AI only with current permission, Настройки, За приложението and account actions. Desktop collapsible 240/72px rail remembers preference. Share configuration, aria-current and labels. Hide standard navigation in cooking and replace bottom bar with editor actions during editing. Respect keyboard, safe areas and offline banner.
- **Home** — “Какво ще готвим днес?” with brush underline, herbs, search and filter trigger. Бързи applies ≤30 minutes excluding unknown totals, Нови newest first, Любими and Моите link to scopes. Four shortcuts, 2×2 on compact. Photographic categories with Виж всички and recent grid. Desktop split hero. Active search collapses discovery, shows chips, reset and counts. Keep normalized title, description, ingredient and tag search, exact normalized tag, category, duration, oldest/newest and Bulgarian alphabetical sorts.
- **Categories** — Dedicated mosaic, all eight IDs, playful photo crops, readable labels, verified counts only for complete data. Link to filtered Home.
- **Detail** — Large photo and curved transition to title, linked category, description, total time, servings, difficulty. Authorized heart/edit. Mobile Продукти, Стъпки, Бележки tabs. Desktop ingredients alongside steps, notes below. Scale numeric scalable amounts only, preserve preparation and textual quantities. Copy all, add selected only, explain empty selection. Cooking available with steps.
- **Cooking** — Distraction-free viewport with image or fallback, contrast scrim, title, named progress, one scrollable instruction, completion, previous/next/finish and exit. Manual timer initially inactive, editable 5-minute suggestion, 1 second–24 hours. Start, pause, resume, reset, deadline-based remaining time, recalculate on visibility or sleep recovery. Keep timer across steps, restore sessionStorage by recipe on refresh, confirm active exit. Announce state changes and completion once. No auto advance, sound or notifications. Optional user-initiated fullscreen. Acquire [screen wake lock](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API), handle denial and release, reacquire on visibility, clean up late requests on exit. Explain fallback. Support landscape and keyboard outside inputs.
- **Add/edit** — Single form with image preview, title, category, description, tags, separate preparation and cooking time, servings, difficulty, ingredients, ordered steps and notes. Mobile stack with sticky save, desktop split photo and basics. Preserve multiline paste preview, comma decimals, preparation, numeric/text quantity, unit autocomplete, scalability, keyboard reorder and stable IDs. Edit preloads fields, tracks meaningful changes, disables unchanged saves, confirms family-wide deletion. Preserve 350ms owner-scoped draft autosave, restore/discard, beforeunload and canDeactivate. Warn that photos are not persisted.
- **Favourites and Mine** — Shared search grid with distinct title and empty action. Favourites points to discovery, Mine to Нова рецепта. Mine filters by author UID without changing family editing rights.
- **Shopping** — Product required after trimming, optional quantity/unit, Enter adds and refocuses. Flat checklist, stable order, toggle, individual remove, copy and Изчисти купените. Preserve recipe-specific duplicate suppression and combined amount string. No tabs, grouping or filters.
- **Settings** — Accessible icon radio options Система, Светла, Тъмна, desktop rail preference, About and supported installation options. Explain offline behavior. No inert switches.
- **Login/About/import** — Branded sign-in, progress, access denial and retry. Brief family introduction. Authorized JSON file/paste formatVersion 1, warnings, individual review, batch confirmation, partial failures, resume, saved record links and skip previously saved rows. Preserve config/aiImport userIds and legacy ownerUid.

## 9. Motion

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

## 10. Persistence and recovery

- Preserve recipes/{id} schemaVersion 1, normalizedTitle, timestamps, authorUid/name, optional aiImported provenance, imagePath/Alt and domain fields. Public reads, verified authorized family writes, immutable author UID, creation time and import provenance. Preserve config/authorizedUsers and users/{uid}/favorites/{recipeId}. Backend rules remain authoritative.
- Validate title 1–160, description ≤2000, tags ≤30 × 40, optional positive whole minutes ≤1440 per field, editor servings 1–100, difficulty Лесна/Средна/Трудна. Preserve valid historical values outside editor defaults. Arrays ≤100 each, empty arrays readable. Ingredient ID, trimmed name ≤120, amount nonnegative or null with quantityText ≤80, unit ≤40, preparation ≤200, scalable flag. Steps keep ID, positive order and instruction ≤4000. Notes ≤4000. Map pasted missing quantities to actionable field errors. Align zero-time mocks with schema. Isolate malformed records and report partial results.
- Keep family-recipes. prefix and shopping-list.v1 (id, recipeId or null, recipeTitle, name, amount string, checked), theme, menu-open, recipe-draft.v2. + JSON.stringify([uid,recipeId]), recipe-draft.import. + uid and ai-import.v1. + uid. Preserve invalid stored data for recovery instead of silently overwriting. Maintain Firestore multi-tab persistence.
- JPEG/PNG/WebP ≤20 MiB → max dimension 1200px, WebP quality .8, strictly <5 MiB to match storage.rules. Preserve recipe-images/{id}/main.webp and main-{uuid}.webp. Upload unique replacement, commit document, then clean owned old image. On confirmed failed save remove unreferenced upload when safe. Keep original when unchanged. Revoke preview URLs. Delete document before image cleanup.
- Before persistence changes retain verified release artifact, authorized Firestore export, Storage inventory and sanitized fixtures. Compare IDs, ownership, timestamps, categories, favourite links and images after round trip. Rehearse restoring a sample. Roll back static release with compatible worker and fresh cache version. Restore data only after confirmed corruption. No destructive changes or required backfill.

## 11. Performance, accessibility and quality

Production gzip baseline in KiB: entry graph 189, additional Home 214, combined 403. Overlapping chunks framework 106, Firestore 105, navigation 53, RE2 46, auth 29, editor 26, detail 21. Excludes media, CSS, fonts and other runtime loads. Target entry ≤200, Home ≤410 then optimize toward 375, initial mobile images ≤600, local fonts ≤150, empty illustration ≤80, category photos 40–90 each. Target [Core Web Vitals](https://web.dev/articles/vitals) p75 LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 where field data exists. Use repeatable mobile lab comparisons.

Keep route splitting, isolate import and cooking, defer filters, eager primary hero, lazy other photos, async decoding and stable dimensions. Preserve 50-record batches, 500 cap and overflow check. Render first batch progressively, filter all loaded records, distinguish loading from partial coverage and never claim full results beyond cap. Incrementally mount cards. Invalidate cache on CRUD. Track IDs and isolate timer ticks.

Target [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). One main and h1, skip link, semantic lists and landmarks, keyboard navigation, visible focus, Escape and focus return, persistent labels, linked errors and focus first invalid. Announce progress, alerts and status without timer chatter. Test forced colors, 4.5:1 normal text, 3:1 large text and control indicators. Preserve pinch zoom, 200% text resizing, reflow at 320px. Minimum 48px controls, 56px cooking, 16px mobile input. Verify long Bulgarian text, virtual keyboard and safe areas.

Enforce import boundaries, external files, dedicated tests, no scattered raw colors, no persistence in presentation, no duplicate forms/theme logic. Review presentation TS above 150–200 lines, pages above 250, HTML above 150 and SCSS above 200 for mixed responsibilities. Extract only meaningful behavior.

## 12. Delivery roadmap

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
|12 Responsive and PWA after 11|Manifest, worker, offline page, installed launch, accessibility and layout audit|Section 7 device matrix, upgrade, keyboard, screen reader and zoom checks|
|13 Release after 12|Optimize assets, check Pages subpath, deployment gate, README and recovery rehearsal|Full CI, deep links, budgets, cached upgrade and rollback verified before release approval|

### Risk and test plan

Highest risks are live test data, lost drafts, import access regression and broken image references. Require isolation, old storage fixtures, permission transitions and injected failure tests before merging these changes. Mitigate stale workers with upgrade rehearsal, timer drift with virtual time, heavy photography with budgets and mobile overlap with real devices.

Keep Vitest/jsdom, Angular TestBed and Material harnesses, rules emulators and dedicated specs per component. Proposed future Playwright and axe-core additions require implementation approval. Cover Chromium, Firefox, WebKit and physical Android/iOS. Snapshot both themes at representative 320, 360, 375, 390, 430, 600, 768, 900, 1024, 1280, 1440 and 1920px widths with local assets. Include missing imagery, errors, empty states and landscape cooking. Manually check keyboard, NVDA and VoiceOver.

Release gates include npm run lint, npm run typecheck, npm test, npm run test:rules, npm run build and npm run build -- --base /family-recipes/. Add read-only formatting, boundary, browser, accessibility and budget checks. No critical or serious automated accessibility findings. Verify search → detail → back, favourite → logout → other user, scaled shopping → reload, edit → restore, import → retry, cooking → detail, install → offline → update. Require all supported workflows, PWA checks and data compatibility before rollout.

This document authorizes no implementation, dependency installation, production migration or deployment. Product requirements include the existing permitted import workflow and the generated PWA icon shared with the launch screen. Framework, font, visual assets and future test tooling remain proposed until implementation approval.
