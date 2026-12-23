# Семейни рецепти

Клиентско Angular приложение с AnalogJS/Vite. Production build-ът е статичен и се публикува в Cloudflare Pages.

## Локална работа

Използва се npm и Node.js 22.22.3 (виж `.nvmrc`). Проектът изисква npm 12.2.2+, тъй като npm 10 има проблем при разрешаването на използвания Vitest peer граф. След инсталиране на Node.js:

```sh
npm install --global npm@12.2.2
npm ci
npm run dev
```

Команди: `npm run build`, `npm run preview`, `npm run lint`, `npm run typecheck`, `npm test`.

Firebase конфигурацията се попълва за отделните среди в `src/environments/` след създаване на проектите. Тези стойности са публични клиентски идентификатори, не тайни; не добавяйте service account ключове в хранилището.
