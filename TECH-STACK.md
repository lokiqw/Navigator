# T-Via — технологический стек

Полный перечень технологий, библиотек и инструментов, фактически используемых в репозитории `Navigator` (состояние на 10.12.2026). Версии проверены по установленным пакетам в `node_modules`; в скобках — диапазон из `package.json`.

---

## 1. Сводка

| Слой | Технологии |
|---|---|
| Платформа | Node.js 24+ (локально проверено на 26.15.0), npm 11+ (11.21.3), Windows/macOS/Linux |
| Frontend | React 19, TypeScript, Vite 8, React Router 7, TanStack React Query 5, React Hook Form 7, Tailwind CSS 4, Zod 4 |
| Backend | NestJS 12, Express 5 (platform-express), Prisma 6, PostgreSQL 17, Zod 4, argon2, JWT |
| Общие контракты | TypeScript, Zod, tsup (CJS + ESM + d.ts) |
| Импорт данных | csv-parse, fast-xml-parser, fetch (встроенный), файловая система |
| Инфраструктура | Docker Compose (только PostgreSQL), Vite dev-proxy, npm workspaces |
| Инструменты | TypeScript, tsup, tsx, concurrently, oxlint (конфиг), Git |

---

## 2. Runtime и платформа

| Технология | Версия / требование | Назначение |
|---|---|---|
| Node.js | README: 24+; фактически установлено 26.15.0 | Среда выполнения API, сборки и инструментов |
| npm | 11+ (установлено 11.21.3) | Пакетный менеджер, workspaces, скрипты |
| npm workspaces | — | Монорепозиторий: `apps/*`, `packages/*` |
| Docker Desktop | — | Локальный запуск PostgreSQL через Compose |
| Git | — | Версионирование, ветка `main` |

Вспомогательные runtime-компоненты: `reflect-metadata` 0.2.2 и `rxjs` 7.8.2 — обязательны для декораторов и реактивной модели NestJS.

---

## 3. Frontend (`apps/web`)

### Ядро
| Технология | Версия | Роль в проекте |
|---|---|---|
| React | 19.3.1 | UI-библиотека, функциональные компоненты и хуки |
| React DOM | 19.3.1 | Рендеринг в браузере (`createRoot`) |
| TypeScript | 7.0.2 (`^7.0.2`), локально в `apps/web/node_modules` | Типизация, `strict: true`, `jsx: react-jsx`, `noEmit` |
| Vite | 8.4.2 | Dev-сервер (порт 5173), HMR, production-сборка |
| @vitejs/plugin-react | 6.3.1 | React Fast Refresh и JSX-трансформация |

### Маршрутизация и состояние
| Технология | Версия | Роль |
|---|---|---|
| React Router DOM | 7.18.7 | SPA-маршруты (`BrowserRouter`, `Routes`, `Navigate`, `NavLink`, `Outlet`) |
| @tanstack/react-query | 5.108.7 | Серверное состояние: кэш, загрузка, ошибки, инвалидация (`useQuery`, `useMutation`, `useQueryClient`) |

Локальное состояние — только встроенные хуки React (`useState`, `useMemo`, `useEffect`, Context). Отдельного state-менеджера (Redux, Zustand, MobX) нет.

### Формы и валидация на клиенте
| Технология | Версия | Роль |
|---|---|---|
| React Hook Form | 7.93.0 | Управление формами |
| @hookform/resolvers | 7.0.12 | Мост между RHF и Zod |
| Zod | 4.6.7 | Схемы валидации из `@tvia/contracts` |

### Стили и визуал
| Технология | Версия | Роль |
|---|---|---|
| Tailwind CSS | 4.3.5 | Утилитарные классы в JSX |
| @tailwindcss/vite | 4.3.5 | Плагин Vite, конфигурация через `@import "tailwindcss"` (без `tailwind.config`) |
| CSS-переменные + собственные классы | `apps/web/src/index.css` (895 строк) | Дизайн-система: палитра, типографика, `.card`, `.btn`, `.input`, `.badge`, `.progress-*`, `.app-shell`, `.public-*` |
| Tinkoff Sans | локальные `.ttf` (Regular, Medium, Bold) | Фирменный шрифт, подключён через `@font-face` |

Сторонней UI-библиотеки (MUI, Ant Design, shadcn/ui) нет — только собственный набор компонентов в `apps/web/src/components/ui.tsx`.

### Прочее
| Технология | Роль |
|---|---|
| Fetch API | HTTP-клиент в `lib/api.ts` (без axios) |
| localStorage | Хранение JWT под ключом `tvia_token` |
| Intl.DateTimeFormat | Форматирование дат `ru-RU` |
| Vite proxy `/api` → `http://localhost:3000` | Обход CORS в dev |

---

## 4. Backend (`apps/api`)

### Ядро
| Технология | Версия | Роль |
|---|---|---|
| NestJS `@nestjs/core`, `@nestjs/common` | 12.6.3 | Модульная архитектура, DI, контроллеры, guard-ы, pipes |
| `@nestjs/platform-express` | 12.6.3 | HTTP-адаптер на Express 5 |
| `@nestjs/config` | 12.1.1 | Конфигурация из `.env` (`ConfigModule.forRoot({ isGlobal: true })`) |
| `@nestjs/jwt` | 12.0.5 | Подпись и проверка JWT (12 часов) |
| `@nestjs/cli` | 12.0.15 (dev) | `nest start --watch`, `nest build` |
| TypeScript | 6.0.3 | `target: ES2022`, `module: commonjs`, декораторы, `strict: true` |
| reflect-metadata | 0.2.2 | Метаданные для декораторов Nest |

### Данные
| Технология | Версия | Роль |
|---|---|---|
| PostgreSQL | 17 (`postgres:17-alpine`) | Основная БД, порт контейнера 5432 → хоста 6432 |
| Prisma ORM | `prisma` 6.19.3, `@prisma/client` 6.19.3 | Схема, миграции, типизированный клиент |
| Prisma Migrate | 4 миграции в `apps/api/prisma/migrations` | Версионирование схемы |
| JSONB (`Json` в Prisma) | — | Payload staging-записей, детали аудита, снимки рекомендаций |

### Аутентификация и безопасность
| Технология | Версия | Роль |
|---|---|---|
| jsonwebtoken (через `@nestjs/jwt`) | — | Bearer-токен, `expiresIn: 12h` |
| argon2 | 0.45.2 | Хеширование и проверка паролей |
| cookie-parser | 1.4.7 | Парсинг cookie (подключён; сессия на токене, не на cookie) |
| JWT + ролевые guard-ы | собственная реализация | `JwtAuthGuard`, `RolesGuard`, `@Roles()`, `@CurrentUser()` |
| CORS | встроенный Nest/Express | Источники из `APP_ORIGIN` через запятую, `credentials: true` |

### Валидация и обработка данных
| Технология | Версия | Роль |
|---|---|---|
| Zod | 4.6.7 | Схемы входных DTO в `@tvia/contracts` |
| Собственный `ZodPipe` | — | Валидация тела запроса, 400 с `errors: issues` |
| csv-parse | 7.0.3 | Разбор CSV при импорте |
| fast-xml-parser | 5.12.1 | Разбор RSS/Atom |
| Node `fetch` | встроенный | Загрузка источников по HTTP(S) |
| Node `fs/promises` | встроенный | Чтение `sample://` и локальных файлов |

### Служебное
| Технология | Роль |
|---|---|
| `setInterval` (Node timers) | Плановый импорт: проверка источников раз в час |
| Health-эндпоинты `/health`, `/health/live`, `/health/ready` | Проверка живости (без проверки БД) |
| Логирование | `console.log` в `main.ts`, системный лог Nest |

---

## 5. Общие контракты (`packages/contracts`)

| Технология | Версия | Роль |
|---|---|---|
| TypeScript | 6.0.3 | Исходники схем и типов |
| Zod | 4.6.7 | Схемы: регистрация, вход, профиль, навыки, экзамены, достижения, проекты, цели, задачи, возможности, источники, календарь |
| tsup | 9.0.0 | Сборка в `dist/index.js` (ESM), `dist/index.cjs` (CJS), `dist/index.d.ts` |
| @typescript/typescript6 | 6.0.2 (dev) | Совместимость типов TS 6 |

Пакет подключён как workspace-зависимость `"@tvia/contracts": "*"` в API и Web; `exports` описывает `types` / `import` / `require`.

---

## 6. Инфраструктура и эксплуатация

| Технология | Конфигурация | Роль |
|---|---|---|
| Docker Compose | `docker-compose.yml`, сервис `db` | PostgreSQL 17-alpine, healthcheck `pg_isready`, том `tvia_pg` |
| Vite dev-server | порт 5173, proxy `/api` | Локальная разработка фронтенда |
| NestJS HTTP | порт 3000, префикс `api/v1` | API |
| `.env` | `DATABASE_URL`, `JWT_SECRET`, `PORT`, `APP_ORIGIN` | Конфигурация API |
| concurrently | 10.1.0 | Параллельный запуск contracts watch + API + Web |
| npm scripts | 9 корневых, 6 API, 4 Web, 2 contracts | Единые команды сборки, БД и запуска |

Production-развёртывания, reverse-proxy, CI/CD, оркестратора и облачной инфраструктуры в репозитории нет: Compose поднимает только БД, приложения запускаются локально.

---

## 7. Инструменты разработки

| Инструмент | Версия | Использование |
|---|---|---|
| TypeScript | 6.0.3 (API, contracts), 7.0.2 (Web) | Компиляция и проверка типов; в Web есть скрипт `typecheck` |
| tsup | 9.0.0 | Сборка contracts (esbuild под капотом) |
| tsx | 4.23.15 | Запуск `prisma/seed.ts` без отдельной компиляции |
| concurrently | 10.1.0 | Параллельные dev-процессы |
| oxlint | — | Конфиг `.oxlintrc.json` (плагины react, typescript, oxc) присутствует, но пакет не установлен и скрипт линта не подключён |
| Git | — | История, ветка `main`, `.gitignore`, `.gitattributes` |

Тестового фреймворка нет: ни Jest, ни Vitest, ни Playwright не установлены.

---

## 8. Внешние данные и интеграции

| Источник / формат | Технология получения | Примечание |
|---|---|---|
| Официальные страницы Т-Банка (6 URL) | Ручной сбор, данные в `apps/api/prisma/data/tbank.ts` | 48 возможностей, у каждой `sourceUrl` |
| CSV | `csv-parse` + `sample://` или HTTP | Пример: `apps/api/samples/opportunities.csv` |
| JSON | `JSON.parse` | Массив или `{ items: [...] }` |
| RSS / Atom | `fast-xml-parser` | Извлечение title, description/summary/content, link/@href, guid |
| HTTP(S) | встроенный `fetch` | Без ретраев и таймаутов |
| Локальные файлы | `fs/promises` | Путь как URL источника |

Внешних SaaS-интеграций нет: ни email-провайдера, ни платёжных систем, ни аналитики, ни Sentry, ни Redis/очередей.

---

## 9. Версии: декларация и факт

| Пакет | В `package.json` | Установлено |
|---|---|---|
| react / react-dom | ^19.3.1 | 19.3.1 |
| react-router-dom | ^7.18.7 | 7.18.7 |
| @tanstack/react-query | ^5.108.7 | 5.108.7 |
| vite | ^8.4.2 | 8.4.2 |
| tailwindcss / @tailwindcss/vite | ^4.3.5 | 4.3.5 |
| react-hook-form | ^7.93.0 | 7.93.0 |
| @hookform/resolvers | ^7.0.12 | 7.0.12 |
| @nestjs/core, common, platform-express | ^12.6.3 | 12.6.3 |
| @nestjs/config | ^12.1.1 | 12.1.1 |
| @nestjs/jwt | ^12.0.5 | 12.0.5 |
| @nestjs/cli | ^12.0.15 | 12.0.15 |
| prisma / @prisma/client | ^6.19.3 | 6.19.3 |
| zod | ^4.6.7 | 4.6.7 |
| argon2 | ^0.45.2 | 0.45.2 |
| csv-parse | ^7.0.3 | 7.0.3 |
| fast-xml-parser | ^5.12.1 | 5.12.1 |
| cookie-parser | ^1.4.7 | 1.4.7 |
| reflect-metadata | ^0.2.2 | 0.2.2 |
| rxjs | ^7.8.2 | 7.8.2 |
| tsup | ^9.0.0 | 9.0.0 |
| tsx | ^4.23.15 | 4.23.15 |
| concurrently | ^10.1.0 | 10.1.0 |
| typescript (API, contracts) | ^6.0.3 | 6.0.3 |
| typescript (Web) | ^7.0.2 | 7.0.2 (nested в `apps/web/node_modules`) |

Замечания:
- В монорепозитории две разные мажорные версии TypeScript: 6.x для API/contracts и 7.x для Web. Это влияет на поведение типов и на `tsup` при сборке contracts.
- `oxlint` указан в конфиге, но отсутствует в зависимостях — конфиг фактически неактивен.
- `@typescript/typescript6` в contracts — вспомогательный пакет типов, не замена компилятору.
- Версии NestJS 12, Prisma 6, React 19, Vite 8, Tailwind 4, Zod 4, TypeScript 6/7 — актуальные мажоры на момент снимка; при обновлении нужно проверять совместимость `@nestjs/*` между собой и `tsup` с TS 7.

---

## 10. Чего в стеке нет

| Отсутствует | Следствие |
|---|---|
| Тестовые фреймворки (Jest/Vitest/Playwright) | Нет автоматической проверки регрессий |
| Swagger / OpenAPI | Нет машинно-читаемого описания API |
| Email-провайдер | Нет подтверждения адреса и сброса пароля |
| Redis / очередь сообщений | Импорт и напоминания работают в процессе API |
| State-менеджер (Redux/Zustand) | Состояние на React Query и локальных хуках |
| UI-библиотека | Всё на собственном UI-kit и CSS |
| i18n-библиотека | Русский захардкожен в компонентах и метках |
| axios / ky | HTTP через `fetch` |
| ESLint / Prettier | Только конфиг oxlint без зависимостей |
| CI/CD, Dockerfile для приложений | Сборка и запуск только локально |
| Мониторинг и трейсинг | Только health-эндпоинты и console-логи |
| ORM/query builder кроме Prisma | — |

---

## 11. Обоснование выбора (по документации)

- **Модульный монолит NestJS** вместо микросервисов — малый масштаб MVP, единая транзакционная модель, простота сопровождения (`docs/04-system-architecture.md`).
- **PostgreSQL + Prisma** — реляционная модель с большим числом связей, типобезопасный клиент, миграции «из коробки».
- **React + Vite + TypeScript** — SPA с быстрой сборкой и строгой типизацией; Vite выбран вместо CRA/Next из-за отсутствия SSR-требований.
- **Zod в общих контрактах** — единые схемы валидации на клиенте и сервере, один источник истины для входных данных.
- **Tailwind CSS 4** — быстрая реализация фирменной палитры Т-Банка без внешней UI-библиотеки.
- **Детерминированные правила рекомендаций** — объяснимость и воспроизводимость результата вместо ML-модели на этапе MVP.
