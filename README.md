# Рецепти

Клиентско Angular приложение с AnalogJS/Vite. Production build-ът е статичен и се публикува в GitHub Pages.

## Локална работа

Използва се npm и Node.js 22.22.3 (виж `.nvmrc`). Проектът изисква npm 12.2.2+, тъй като npm 10 има проблем при разрешаването на използвания Vitest peer граф. След инсталиране на Node.js:

```sh
npm install --global npm@12.2.2
npm ci
npm run dev
```

Команди: `npm run build`, `npm run preview`, `npm run lint`, `npm run typecheck`, `npm test`.

## GitHub Pages

В Settings → Pages → Build and deployment → Source изберете GitHub Actions. При push към `main` или ръчно стартиране на Deploy GitHub Pages workflow-ът публикува съдържанието на `dist` под `/family-recipes/`. За локална проверка изпълнете `npm run build -- --base /family-recipes/`. Копието на `index.html` в `404.html` позволява на Angular да отвори директни връзки към рецепти.

## Firebase Emulator-и

Преди да стартирате `npm run test:rules`, инсталирайте JDK 25 или по-нова версия. Командата стартира локалните Firestore и Storage Emulator-и и изпълнява правилата им.

В жив Firebase проект трябва предварително да се създаде документ `config/authorizedUsers` през Firebase Console или Admin SDK със съдържание `{ "emails": ["lowercase@example.com"] }`. Клиентските правила забраняват достъп до този документ. След вход приложението проверява достъпа с четене от собствената колекция за любими, защитена от същия whitelist във Firestore Rules. За проверката е необходима връзка със сървъра; до приключването ѝ защитените действия са недостъпни.

Firestore Rules проверяват типовете на полетата, разрешените ключове и размерите на масивите. Zod схемите валидират структурата на отделните съставки и стъпки преди запис; Firestore Rules не поддържат цикъл за проверка на всеки елемент от масив.

## Офлайн и PWA

Production build регистрира service worker, който кешира app shell и вече посетени статични ресурси. Firestore използва persistent local cache за заредените рецепти. Новите и редактираните рецепти остават блокирани, когато браузърът е офлайн.

В момента dev и production използват проекта `family-recipes-8bbd3`; създайте отделен dev проект, преди да използвате реални данни за разработка. За изолиран демо каталог използвайте `npm run dev:demo` на `http://127.0.0.1:5174` в отделен браузърен профил. Режимът използва `environment.demo.ts`, локални рецепти и изключва всички Firebase клиенти, включително входа и записите. Не променяйте реалните конфигурации за визуални проверки. `npm run build:demo -- --base /family-recipes/` създава отделен `dist-demo`, без регистрация на service worker. Използвайте чист профил и за преглед на този build, за да няма стар worker или локални данни. За защитените потоци остават необходими емулатори и тестови потребители. Firebase конфигурацията съдържа публични клиентски идентификатори, не тайни; не добавяйте service account ключове в хранилището. Наличният `measurementId` не включва Analytics автоматично.

Иконата с тенджера и босилек е в `tools/basil-pot.png`. Експорт за PWA, Safari и favicon с `node tools/icons.mjs`.

## Проверка преди публикуване

След `npm ci` изпълнете `npx playwright install chromium --only-shell` и `npm run test:browser`.
Тестът използва изолирания демо build под `/family-recipes/`, регистрира локално
service worker в еднократен профил и проверява покупки без мрежа. За промени в
снимките на категориите използвайте `node tools/categories.mjs`. При нови икони
обновете локалния шрифт чрез `node tools/symbols.mjs` с достъп до Google Fonts.

GitHub Pages изчаква проверките от CI. При проблем възстановете последната
проверена версия през Git и изпълнете отново същия workflow. Затворете всички
прозорци на приложението след запазване на работата и го отворете отново, за
да се активира чакащата версия. Не изчиствайте локалните данни на сайта.

С `npm run test:family` Chromium изпълнява сценарии за чернови, редакция и импорт с тестов профил и локални Firebase емулатори. Необходими са Java 25 и Chromium от Playwright. Тестът създава временно копие на изходния код и не извършва вход през Google.
За допълнителните браузъри използвайте `npx playwright install --with-deps firefox webkit`.
След `npm run test:browser` изпълнете `node tools/browser.mjs firefox` и
`node tools/browser.mjs webkit` върху същия демо build. Проверката на кеша и
смяната на service worker се изпълнява само в Chromium.

## Затворена бета

1. Във Firebase Authentication включете Google и добавете домейна на сайта в Authorized domains.
2. Създайте чрез конзолата документ `mailRecipients/owner` с поле `email` (вашия адрес за известия).
3. Инсталирайте [Trigger Email from Firestore](https://firebase.google.com/docs/extensions/official/firestore-send-email) в същия проект и база. Задайте SMTP и адрес на подателя, Email documents collection = `betaRequests`, Users collection = `mailRecipients`. Оставете автоматичното изтриване на заявки изключено. Проверете условията за таксуване преди инсталиране.
4. Публикувайте правилата с `firebase deploy --only firestore:rules --project family-recipes-8bbd3`. Тествайте с неодобрен Google профил. Проверете документа `betaRequests/{uid}` и полето `delivery.state` за резултата от доставката. Без разширението заявките само се записват.
5. За одобрение добавете имейла с малки букви към съществуващия масив `config/authorizedUsers.emails`. Потребителят може да влезе отново. Заявката сама по себе си не дава права. Запазеният документ предотвратява повторно изпращане от същия профил.
