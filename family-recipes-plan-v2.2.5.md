# Техническа спецификация: Семейна платформа за рецепти

**Версия:** 2.2.3 (с детайлни задачи за OpenSpec/OpenDev)

**Дата:** 23.12.2026

**Статус:** Актуална спецификация

## Актуализация от 26.12.2026

Текущото състояние и ограниченията на новата реализация са описани в [оперативния отчет](docs/security-operations.md). Следващите исторически бележки са от предходната версия.

## Проследяване на изпълнението

**Последна актуализация:** 24.12.2026

Отметките по задачите по-долу показват реалния напредък в repository-то. `[x]` означава изпълнено; `[ ]` означава оставащо. При частична задача има бележка какво е готово и какво липсва. Критериите за приемане се отбелязват отделно от имплементационните задачи.

### Обобщение

| Change | Състояние | Бележка |
| --- | --- | --- |
| project-foundation | В основната си част е готов | Има Angular/Analog SPA, CI и статичен build; няма prerender и routing-ът е деклариран ръчно с Angular Router. |
| firebase-infrastructure | Частично готов | Проектът `family-recipes-8bbd3` е конфигуриран, а потребителят потвърди създаване на Firestore база и настройка на authorized domains. Dev и prod използват един проект; публикуването на правила, разрешените имейли, billing/alerts, App Check и реалният вход остават за потвърждение. |
| recipe-domain | Частично готов | Zod модел, Firestore CRUD, нормализация, мащабиране и unit тестове са налични; закръглянето на количества се нуждае от корекция според одита. |
| recipe-catalog | Готов с непроверени приемателни проверки | Каталог, филтри с URL, детайли, порции и тестове са налични; остава да се потвърди директно отваряне/refresh в браузър/E2E. |
| recipe-management | Частично готов | Login, редактор, чернови и качване/замяна на снимки са готови; UI за безопасно изтриване липсва. |
| cooking-experience | Готова основна функционалност | Cooking Mode, Wake Lock и shopping list са имплементирани; мобилна ергономия и клавиатурна навигация искат отделна проверка. |
| recipe-import-export | Частично готов | AI импортът на JSON с една или повече рецепти работи с преглед, редакция, групов запис и локален прогрес. YAML/Markdown импорт, backup/restore и orphan cleanup липсват. |
| pwa-offline | Имплементиран, с отклонение от спецификацията | Има manifest, custom service worker, offline UI и Firestore cache; използван е custom SW вместо Angular Service Worker. |
| production-readiness | Не е започнат/частичен | Няма E2E/Lighthouse и production smoke; audit е чист, но build-ът има chunk-size предупреждение и deployment не е потвърден. |

Последните UI промени включват Material оформление за детайли и shopping list, категорийни икони, филтриране от chip-а на категорията и видим chip за активния филтър с действие за премахване.

**Мобилен дизайн — в процес:** Категорийните chips преливаха в тесните карти. Каталогът е променен на една колона до 600 px и ограничението за ширината на chips е премахнато. Остават визуална проверка на реален телефон, проверка на отстоянията и подравняването в детайлите, както и преглед на активните филтри и офлайн иконите.

**Последни промени:** Firebase конфигурацията е добавена в dev/prod и мок режимът е изключен. Firestore инстанцията се използва повторно; добавен е unit тест. Каталогът показва илюстрация при празна база, отделно състояние при празен филтър и бутон за повторен опит при забавена заявка. Създадена е документация за извличане на рецепти от AI в `docs/ai-recipe-extraction.md`.

**Firebase — остава:** потвърждение на Google Sign-In, публикуване и проверка на Firestore/Storage Rules, настройка на `config/authorizedUsers`, проверка на Storage и създаване на отделна dev среда. Клиентът проверява достъпа през Firestore Rules; списъкът с имейли не е в клиентската конфигурация. Не е потвърдено дали тези настройки вече са направени в конзолата.

### Как работи приложението в момента

- Публичният каталог чете рецепти от Firestore на страници по 50, до 500 рецепти. Търсенето, филтрите и сортирането работят върху заредените данни. Детайлната страница показва съставки, стъпки, изчисляване на порции и режим „Готвене“.
- Google входът отключва създаване и редакция само за потвърден имейл от `config/authorizedUsers`. Firestore и Storage Rules защитават записите независимо от интерфейса. Редакторът валидира рецептата със Zod, пази локална чернова и може да обработва и качва снимка.
- `/import` изисква допълнително разрешение в `config/aiImport` по UID. Приема JSON файл или поставен текст във формат `formatVersion: 1`, показва предупрежденията и позволява редакция преди запис. При няколко рецепти записва последователно, пропуска вече запазените и показва конкретната грешка при неуспех. Прогресът и текстовите чернови се пазят локално за текущия профил. Рецепти без посочени порции могат да се запишат.
- Списъкът за пазаруване се пази в браузъра. PWA кешира посещаваните статични ресурси, а Firestore пази локален кеш за вече заредени рецепти. Създаването и редакцията изискват връзка.
- `/admin/backup` е само placeholder. Изтриването на рецепта съществува в услугата, но няма потребителски поток с потвърждение и почистване на снимките.

**Проверки на 24.12.2026:** `typecheck`, `lint` и 29 unit теста преминават. Firestore/Storage Rules тестовете не стартират в текущата среда, защото липсва Java; реалният Firebase поток и production deployment остават непотвърдени.

## 1. Общ преглед и цели

Създаване на лека, бърза, мобилно ориентирана семейна платформа на български език за съхранение, разглеждане и управление на рецепти.

### Ключови изисквания

* **Фронтенд фреймуърк:** AnalogJS (Angular) в **static-only** режим (SSG/SPA без Node.js SSR runtime в production).

* **Бекенд услуги (BaaS):** Firebase (Authentication с Google, Cloud Firestore, Firebase Storage).

* **Език на интерфейса:** Български език.

* **URL маршрути:** `/`, `/recipes/:id`, `/new`, `/recipes/:id/edit`, `/login`, `/about`, `/admin/backup`.

* **Валидация:** **Zod** като единствена клиентска schema библиотека + независими ограничения във Firebase Security Rules.

* **Офлайн поведение:** Кешираните рецепти и снимки са достъпни офлайн; добавянето и редактирането изискват активна интернет връзка (без автоматична синхронизация на офлайн промени).

* **Хостинг:** Cloudflare Pages с коректен SPA fallback за динамичните маршрути.

## 2. Архитектура и технологичен стек

| Компонент | Технология |
| ----- | ----- |
| Frontend | AnalogJS + Angular |
| Език | TypeScript (strict mode) |
| Styling | Tailwind CSS |
| State management | Angular Signals |
| Forms | Angular Reactive Forms |
| Validation | Zod |
| Authentication | Firebase Authentication (Google Sign-In) |
| Database | Cloud Firestore |
| File storage | Firebase Storage (Blaze billing с alerts) |
| Hosting | Cloudflare Pages |
| PWA | Angular Service Worker и browser APIs |
| Unit tests | Vitest |
| E2E tests | Playwright |
| CI/CD | GitHub Actions |

## 3. Модел на данните (Firestore)

Колекция: `recipes/{recipeId}`

```
export type RecipeCategory =
  | 'soups'
  | 'main'
  | 'salads'
  | 'desserts'
  | 'pastries'
  | 'side-dishes'
  | 'sauces'
  | 'other';

export interface Ingredient {
  id: string;
  name: string;
  amount: number | null;
  unit: string;
  preparation?: string;
  quantityText?: string;
  scalable: boolean;
}

export interface RecipeStep {
  id: string;
  order: number;
  instruction: string;
}

export interface Recipe {
  id: string;
  title: string;
  normalizedTitle: string;
  description?: string;
  category: RecipeCategory;
  tags: string[];
  prepMinutes?: number;
  cookMinutes?: number;
  baseServings?: number;
  ingredients: Ingredient[];
  instructions: RecipeStep[];
  notes?: string;
  imagePath?: string;
  imageAlt?: string;
  aiImported?: true;
  authorUid: string;
  authorName?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  schemaVersion: number;
}
```

Storage структура:

```
recipe-images/
  {recipeId}/
    main.webp
```

## 4. Детайлен план по OpenSpec/OpenDev changes и задачи

Разработката се изпълнява фаза по фаза в препоръчания ред:
`project-foundation` → `firebase-infrastructure` → `recipe-domain` → `recipe-catalog` → `recipe-management` → `cooking-experience` → `recipe-import-export` → `pwa-offline` → `production-readiness`.

### Change 1: `project-foundation`

**Зависимости:** Няма

**Цел:** Работещ AnalogJS проект в static-only режим с Tailwind CSS, strict TypeScript, базово маршрутизиране и CI pipeline (инициализиран от напълно празно репо).

#### Task 0: Repository Bootstrap (от празно репо)

* [x] **0.1.** Създай `package.json` с Angular, AnalogJS, Tailwind CSS, Vitest, ESLint и Prettier (съвместими стабилни версии) и скриптове: `dev`, `build`, `test`, `lint`, `typecheck`.

* [x] **0.2.** Генерирай lockfile (`package-lock.json` / `pnpm-lock.yaml` — избери един пакетен мениджър и го документирай в `README.md`).

* [x] **0.3.** Създай `.gitignore`, `.editorconfig` и `.nvmrc` (фиксирана LTS версия на Node.js).

* [x] **0.4.** Създай `tsconfig.json` и `tsconfig.app.json` с включен `strict: true` (вкл. `noImplicitAny`, `strictNullChecks`) и забрана за необосновано `any`.

* [ ] **0.5.** Конфигурирай `vite.config.ts` и `index.html` за **static-only client rendering** (без SSR и без Node.js runtime в production; prerender само за `/` и `/about`). — **Частично:** Статично се компилира SPA; prerender на / и /about не е настроен.

* [x] **0.6.** Конфигурирай Tailwind CSS и базов глобален стил в `src/styles/` (мобилно ориентирани шрифтове, контраст, touch targets).

* [ ] **0.7.** Създай началната файлова структура: `src/app/pages/` (`index.page.ts`, `about.page.ts`), `src/app/core/`, `src/app/features/`, `src/app/shared/`, `src/environments/` и `public/`. — **Частично:** Основните директории има; структурата не следва дословно всички папки от спецификацията.

* [x] **0.8.** Добави минимален `README.md` с инструкции за локално стартиране, build и използваните команди.

#### Основни задачи:

* [ ] **1.1.** Конфигуриране на file-based routing скелети за `/`, `/about`, `/login`, `/new`, `/recipes/[id]`, `/recipes/[id]/edit`, `/admin/backup`. — **Частично:** Маршрутите работят чрез Angular Router; file-based routing не се използва.

* [x] **1.2.** Добавяне на `_redirects` / Cloudflare Pages SPA fallback конфигурация за клиентските маршрути без да се маскират 404 за липсващи assets.

* [x] **1.3.** Настройка на `dev` и `prod` environment файлове (без реални секрети в repository).

* [x] **1.4.** Настройка на ESLint, Prettier и Vitest.

* [x] **1.5.** Настройка на GitHub Actions workflow за PR (install от lockfile, lint, typecheck, unit tests, production build).

**Критерии за приемане:**
* [ ] Чиста инсталация от lockfile (`npm ci` или еквивалент) преминава без грешки.
* [ ] `typecheck`, `lint` и `build` преминават успешно.
* [ ] Build output-ът е изцяло статичен (без сървърни функции / SSR сървър).
* [ ] Работещ локален preview и зелен PR CI pipeline.

### Change 2: `firebase-infrastructure`

**Зависимости:** `project-foundation`

**Цел:** Настройка на Firebase `dev`/`prod` средите, Auth, Firestore, Storage, App Check, Security Rules и Emulator тестове.

#### Задачи:

* [ ] **2.1.** Потвърждение на избора за Firebase Storage с Blaze billing и конфигуриране на budget alerts (преди имплементация на upload функционалност).

* [ ] **2.2.** Създаване/свързване на два отделни Firebase проекта: `family-recipes-dev` и `family-recipes-prod`. — **Частично:** потребителят потвърди създаване на Firestore база; и двете среди в момента сочат към `family-recipes-8bbd3`. Отделни dev/prod проекти липсват.

* [x] **2.3.** Инсталиране на `firebase` SDK и създаване на клиентска инициализация в `src/app/core/firebase/` (само в браузъра). Конфигурацията на предоставения проект е добавена; Firestore инстанцията се използва повторно.

* [x] **2.4.** Имплементиране на `AuthService` с Google Sign-In (с предпочитан redirect flow за мобилни браузъри) и Angular Signals (`currentUser`, `isAuthenticated`, `isAuthorized`, `isLoading`, `authError`). Потребителят потвърди настройка на authorized domains; успешен вход и мобилен redirect още не са проверени.

* [x] **2.5.** Имплементиране на `authGuard` (пренасочва към `/login` с `returnUrl`) и `allowedUserGuard` (проверка на lowercase whitelist и `email_verified`).

* [ ] **2.6.** Написване на `firestore.rules` с инварианти за create/update/delete: `email_verified == true`, lowercase whitelist, `authorUid == request.auth.uid`, непроменяеми `authorUid`/`createdAt`, `updatedAt == request.time`, разрешени ключове, типове и лимити на масивите (`<= 100`). — **Частично:** Основните ограничения са добавени; вложени елементи на масиви не могат да се валидират изцяло с текущите Firestore Rules.

* [x] **2.7.** Написване на `storage.rules`: публично четене за `recipe-images/{recipeId}/`, писане/триене само от оторизирани потребители, позволени типове (`WebP`, `JPEG`, `PNG`), макс. размер `5 MB`.

* [ ] **2.8.** Конфигуриране на Firebase App Check (debug provider/token за dev/CI чрез secret; web provider за production).

* [x] **2.9.** Настройка на Firebase Emulator Suite (`firebase.json`, `firestore.indexes.json`).

* [ ] **2.10.** Написване и изпълнение на Security Rules тестове (разрешени и забранени create/update/delete, невалидни полета, непроменени `authorUid`/`createdAt`, Storage лимити). — **Частично:** Rules unit тестовете са написани, но локалното изпълнение е блокирано от липсваща Java.

**Критерии за приемане:** Успешен Google Sign-In, неоторизиран потребител не може да пише, Rules тестовете минават в Emulator Suite, `dev` и `prod` са напълно разделени.

### Change 3: `recipe-domain`

**Зависимости:** `project-foundation`

**Цел:** Домейн модели, Zod валидация, мащабиране и форматиране на количества и нормализация на български текст.

#### Задачи:

* [x] **3.1.** Инсталиране на **Zod** като единствена schema библиотека.

* [x] **3.2.** Дефиниране на TypeScript интерфейси и Zod схеми за `RecipeCategory`, `Ingredient`, `RecipeStep`, `Recipe` и `schemaVersion`.

* [x] **3.3.** Имплементиране на валидация за трите типа съставки (числово мащабируемо, числово немащабируемо, текстово) и забрана за `NaN`, `Infinity`, отрицателни стойности.

* [x] **3.4.** Имплементиране на `normalizeSearchText(input)`: `NFKC`, lowercase за locale `bg`, trim, свиване на whitespace, нормализиране на пунктуация, без транслитерация.

* [x] **3.5.** Имплементиране на `scaleAmount(amount, baseServings, desiredServings)` с проверка за `baseServings > 0` и `desiredServings > 0`.

* [ ] **3.6.** Имплементиране на `formatQuantity(amount, unit)` по правилата за закръгляне: `г`/`гр`/`мл` до цяло; `кг`/`л` до 2 знака; `ч.л.`/`с.л.` до `¼`; `бр.`/`яйца` до `½`; четими дроби (`½`, `¼`, `¾`, `1½`, `2¼`). — **Частично:** форматирането съществува, но закръглянето за бройки и лъжици се различава от изискването.

* [x] **3.7.** Създаване на `RecipeService` с CRUD операции към Firestore (`recipes` колекция) и Zod валидация преди запис.

* [x] **3.8.** Написване на unit тестове (Vitest) за Zod схемите, `normalizeSearchText`, `scaleAmount` и `formatQuantity`.

**Критерии за приемане:** Всички unit тестове преминават, коректно мащабиране и форматиране на дроби, коректна нормализация на български текст.

### Change 4: `recipe-catalog`

**Зависимости:** `recipe-domain`, `firebase-infrastructure`

**Цел:** Публичен каталог с локално търсене, филтри, сортиране и страница за детайли с калкулатор за порции.

#### Задачи:

* [x] **4.1.** Имплементиране на `SearchService` с `searchLoadedRecipes(recipes, filters)` и лимит от 500 рецепти (pagination по 50 при надхвърляне, флаг `isPartial`).

* [ ] **4.2.** Изграждане на базов Layout (хедър с навигация, Google Login бутон / профил, бутон „Нова рецепта“ за оторизирани). — **Частично:** Има обща навигация, но пълният header/profile flow от спецификацията не е реализиран.

* [ ] **4.3.** Имплементиране на начална страница `/` с мрежа от Recipe Cards (lazy loading на снимки, заглавие, време, категория). — **Частично:** Каталогът показва заглавие, категория и време; снимките не се показват в картите.

* [x] **4.4.** Имплементиране на търсачка (по `title`, `description`, `ingredients[].name`, `tags[]`), филтри по категория/тагове/време, сортиране (`newest`, `oldest`, `title-asc`, `title-desc`), брой резултати и бутон „Изчисти“.

* [ ] **4.5.** Синхронизиране на филтрите и търсенето с URL query параметрите. — **Частично:** записването и първоначалното четене работят; промени в URL при активна страница, включително назад/напред, не се проследяват.

* [x] **4.6.** Имплементиране на състояния за зареждане, грешка, празен каталог и предупреждение при `isPartial`.

* [x] **4.7.** Имплементиране на `/recipes/:id` (снимка, метаданни, чекбоксове за съставки, структурирани стъпки, бележки, бутон за копиране на съставки, връщане със запазени филтри).

* [x] **4.8.** Интегриране на контрола за брой порции в `/recipes/:id` с живо преизчисляване и форматиране на дроби.

* [ ] **4.9.** Unit тестове за `SearchService` и проверка на директно отваряне/refresh на `/recipes/:id`. — **Частично:** Unit тестове за търсене има; browser refresh/E2E проверката не е направена.

**Критерии за приемане:** Каталогът зарежда данни от Firestore, търсенето е изцяло локално, филтрите се пазят в URL, динамичните маршрути работят при refresh.

### Change 5: `recipe-management`

**Зависимости:** `firebase-infrastructure`, `recipe-domain`

**Цел:** Google вход, защитени маршрути, форма за създаване/редакция с `FormArray`, бързо paste/split въвеждане, компресиране на снимки, чернови и безопасно изтриване.

#### Задачи:

* [x] **5.1.** Изграждане на страница `/login` с Google Sign-In бутон, обработка на `returnUrl` и ясни съобщения за грешка.

* [x] **5.2.** Прилагане на `authGuard` и `allowedUserGuard` върху `/new`, `/recipes/:id/edit` и `/admin/backup`.

* [x] **5.3.** Имплементиране на `ImageService`: валидация на тип/размер, декодиране в браузъра, resize до макс. `1200×1200 px`, конвертиране в `WebP` (качество `0.8`), локален preview и показване на размер преди/след.

* [x] **5.4.** Изграждане на `RecipeEditor` (Reactive Forms) в зададения ред на полетата с `FormArray` за съставки и динамични стъпки (уникални ID-та и пренареждане).

* [x] **5.5.** Добавяне на бързо paste/split поле за съставки (best-effort парсване с preview и задължително потвърждение преди добавяне в `FormArray`).

* [x] **5.6.** Имплементиране на локални чернови в LocalStorage/IndexedDB (без upload на снимки за чернови) и възстановяване след презареждане + предупреждение при напускане с незапазени промени.

* [x] **5.7.** Имплементиране на сигурна замяна на снимка (upload нов файл → update Firestore → delete стар файл; cleanup при грешка).

* [ ] **5.8.** Имплементиране на двустъпково изтриване на рецепта (потвърждение → delete Firestore документ → delete `recipe-images/{recipeId}/*` + предупреждение при неуспешен cleanup). — **Частично:** RecipeService поддържа delete; UI за потвърждение и image cleanup при изтриване липсва.

**Критерии за приемане:** Пълни CRUD операции, работеща WebP компресия и upload, коректно управление на чернови и безопасно изтриване.

### Change 6: `cooking-experience`

**Зависимости:** `recipe-catalog`

**Цел:** Удобен режим „Готвене“ и локален списък за пазаруване.

#### Задачи:

* [x] **6.1.** Имплементиране на Cooking Mode: една стъпка на екрана, едър шрифт, бутони „Предишна“ / „Следваща“, индикатор за напредък и отбелязване на изпълнените стъпки.

* [x] **6.2.** Добавяне на поддръжка за Screen Wake Lock API (с graceful fallback, когато браузърът не го поддържа).

* [x] **6.3.** Имплементиране на локален Shopping List в LocalStorage (отбелязване от рецепта, групиране по рецепта, премахване на закупени продукти, копиране на списъка).

* [ ] **6.4.** Проверка за мобилна ергономия, големи touch targets и клавиатурна навигация. — **Частично:** Има responsive layout; систематична проверка на touch targets и клавиатурата не е документирана.

**Критерии за приемане:** Режимът за готвене и списъкът за пазаруване работят без грешки на телефон и са достъпни с клавиатура.

### Change 7: `recipe-import-export`

**Зависимости:** `recipe-domain`, `recipe-management`

**Цел:** Single-recipe import (JSON/YAML/Markdown) и административен backup/restore (JSON + ZIP) с orphan cleanup.

#### Задачи:

* [ ] **7.1.** Имплементиране на парсъри за JSON, YAML и Markdown с YAML frontmatter към каноничен DTO, валидиран през Zod. — **Частично:** AI JSON форматът се парсва и валидира през Zod; YAML, Markdown и общ каноничен импортер липсват.

* [ ] **7.2.** Изграждане на UI поток за single-recipe import: файл или текст → parse → validation → preview с грешки по поле → потвърждение → генериране на нови ID-та → запис. — **Частично:** Потокът работи за AI JSON, включително няколко рецепти, локални чернови и групов запис. Остават останалите формати и подробни грешки по всяко поле при първоначалното парсване.

* [ ] **7.3.** Имплементиране на `BackupService` и страница `/admin/backup`: Export JSON, Export images (ZIP), Full backup (с `backupVersion` и `schemaVersion`).

* [ ] **7.4.** Имплементиране на Import/Restore с validation, duplicate ID detection и preview преди запис.

* [ ] **7.5.** Добавяне на maintenance инструмент за откриване и почистване на orphan изображения в `recipe-images/`.

* [ ] **7.6.** Тестване на export/restore процеса с реални тестови данни.

**Критерии за приемане:** Работещ single-recipe import за трите формата и успешно тестван пълен backup/restore цикъл.

### Change 8: `pwa-offline`

**Зависимости:** `recipe-catalog`

**Цел:** Инсталируемо PWA приложение и надеждно четене на кеширани рецепти офлайн.

#### Задачи:

* [x] **8.1.** Добавяне на `manifest.webmanifest`, икони и standalone конфигурация.

* [ ] **8.2.** Конфигуриране на Angular Service Worker за статичните ресурси (HTML, JS, CSS) и offline fallback страница. — **Частично:** Използва се custom public/sw.js и offline fallback, не Angular Service Worker.

* [x] **8.3.** Включване на Firestore persistent cache за вече заредени рецепти.

* [x] **8.4.** Ясна индикация в UI, когато потребителят е офлайн: добавянето и редактирането са деактивирани с обяснение, че изискват интернет и няма автоматична синхронизация.

**Критерии за приемане:** Приложението се инсталира на телефон, кешираните рецепти се отварят офлайн, а офлайн ограниченията са ясно комуникирани.

### Change 9: `production-readiness`

**Зависимости:** Всички предходни changes

**Цел:** Пълно тестване, Lighthouse одит и деплой в production.

#### Задачи:

* [ ] **9.1.** Написване на Playwright E2E тестове за критичните пътеки (каталог, търсене/филтри, `/recipes/:id` refresh, login, CRUD, scaling, backup).

* [ ] **9.2.** Настройка на Lighthouse CI за публичните страници (цел: `90+` за Performance, Accessibility, Best Practices, SEO).

* [ ] **9.3.** Проверка на bundle size, lazy loading на маршрути и сигурност на зависимостите. — **Частично:** Audit е с 0 уязвимости и routes са lazy; build-ът продължава да предупреждава за chunk над 500 kB.

* [ ] **9.4.** Конфигуриране на Cloudflare Pages deployment (preview за PR/branch и production за release). — **Частично:** Cloudflare Pages конфигурация/fallback има; preview/production deployment не е потвърден.

* [ ] **9.5.** Изпълнение на production smoke tests, проверка на App Check enforcement и финална верификация на backup/restore.

**Критерии за приемане:** Всички тестове и Rules проверки минават, Lighthouse целите са постигнати, production deployment е верифициран.
