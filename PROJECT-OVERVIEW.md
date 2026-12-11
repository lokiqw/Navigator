# T-Via — описание проекта

Документ описывает фактическое состояние репозитория `Navigator` на 10.12.2026: что за продукт, из чего он собран, как работает, что уже реализовано и что нужно учитывать при доработках.

---

## 1. Что это за проект

**T-Via** — навигатор образовательных и карьерных возможностей: школьник или студент заполняет профиль, получает объяснимые рекомендации из каталога, ставит цели и ведёт индивидуальную траекторию; администратор поддерживает каталог и источники данных; партнёр публикует свои активности.

По `README.md` и `docs/demo-implementation.md` это **demo-scope к защите**, а не production-версия. Часть целевой архитектуры сознательно упрощена.

| Параметр | Значение |
|---|---|
| Имя пакета | `t-via` (внутренние пакеты `@tvia/*`) |
| Версия | 0.1.0, private |
| Статус | демо-версия, репозиторий GitHub, ветка `main` |
| Язык интерфейса и документации | русский |
| Аудитория | школьники (с 14 лет), студенты, партнёры-организации, администраторы |
| Дизайн | фирменная палитра Т-Банка: `#FFDD2D`, белый, чёрный, шрифт Tinkoff Sans |

Формула продукта (из бизнес-требований): профиль → каталог → рекомендации → цель → траектория → календарь, с администрированием каталога и импортом данных.

---

## 2. Стек

### Frontend (`apps/web`)
- React 19, TypeScript 7, Vite 8
- React Router 7 (SPA, `BrowserRouter`)
- TanStack React Query 5 — серверное состояние и кэш запросов
- React Hook Form + `@hookform/resolvers`
- Tailwind CSS 4 через `@tailwindcss/vite` (конфигурация в CSS, без `tailwind.config`)
- Собственный UI-kit и CSS-переменные в `apps/web/src/index.css`
- Шрифты Tinkoff Sans подключены локально из `apps/web/public/fonts`

### Backend (`apps/api`)
- NestJS 12 (`@nestjs/common`, `core`, `platform-express`, `config`, `jwt`)
- Prisma 6 + PostgreSQL 17
- `argon2` для хеширования паролей
- `zod` 4 + собственный `ZodPipe` для валидации входных DTO
- `csv-parse` (CSV), `fast-xml-parser` (RSS/Atom)
- `cookie-parser` подключён, но сессия построена на Bearer-токене

### Общие контракты (`packages/contracts`)
- Zod-схемы и общие TypeScript-типы
- Сборка через `tsup` в CJS + ESM + `.d.ts`
- Подключается и в API, и в Web как `@tvia/contracts`

### Инфраструктура
- npm workspaces (`apps/*`, `packages/*`)
- Docker Compose поднимает **только PostgreSQL** (`postgres:17-alpine`, порт `6432`)
- Приложения запускаются локально через `npm run dev`
- Линтер: есть конфиг `.oxlintrc.json`, но скрипт линта не подключён
- Тестов нет (ни unit, ни e2e)

---

## 3. Структура репозитория

```
Navigator/
├─ apps/
│  ├─ api/                 NestJS API
│  │  ├─ prisma/
│  │  │  ├─ schema.prisma  модель данных (23 модели, 11 enum)
│  │  │  ├─ migrations/    4 миграции
│  │  │  ├─ seed.ts        демо-данные и учётные записи (988 строк)
│  │  │  └─ data/tbank.ts  48 реальных возможностей Т-Банка
│  │  ├─ samples/opportunities.csv  пример для импорта
│  │  └─ src/              модули NestJS
│  └─ web/                 React SPA
│     ├─ public/fonts/     Tinkoff Sans
│     └─ src/
│        ├─ pages/         13 страниц
│        ├─ components/    Layout, PublicHeader, ui
│        └─ lib/           api, auth, labels
├─ packages/contracts/     Zod-схемы и типы
├─ docs/                   требования, архитектура, безопасность, диаграммы
├─ docker-compose.yml      PostgreSQL
├─ package.json            корневые скрипты workspaces
└─ README.md
```

### Важно: мусор от начального скаффолда в корне
В корне лежат файлы, не относящиеся к продукту: `index.html` (title `navigator`, в `#root` строка `tsssss`), `src/` (стандартный Vite-шаблон с логотипами React/Vite), `public/`, `src/App.css`, корневой `vite.config.ts`, а также `tsconfig.app.json` / `tsconfig.node.json`, ссылающиеся на этот шаблон. Рабочее приложение — **только** `apps/web`. Эти файлы можно удалить при наведении порядка (проверив, что на них ничего не ссылается).

Также в репозиторий закоммичены артефакты сборки: `apps/api/dist/**`, `apps/api/tsconfig.tsbuildinfo`, `packages/contracts/dist/**`.

---

## 4. Запуск и окружение

### Требования
Node.js 24+, npm 11+, Docker Desktop.

### Быстрый старт
```bash
copy apps/api/.env.example apps/api/.env
npm install
npm run db:setup     # db:up + db:deploy + db:seed
npm run dev          # contracts watch + API + Web
```

- Web: `http://localhost:5173`
- API: `http://localhost:3000/api/v1`
- Health: `http://localhost:3000/api/v1/health`, `/health/live`, `/health/ready`
- Vite проксирует `/api` на `http://localhost:3000`

### Переменные окружения (`apps/api/.env`)
| Переменная | Пример | Комментарий |
|---|---|---|
| `DATABASE_URL` | `postgresql://tvia:tvia@localhost:6432/tvia?schema=public` | порт 6432 — порт Docker-проброса |
| `JWT_SECRET` | `change-me-in-local-env` | в коде есть fallback `t-via-demo-secret` |
| `PORT` | `3000` | |
| `APP_ORIGIN` | `http://localhost:5173` | список origin через запятую |

### Скрипты (`package.json` в корне)
| Скрипт | Действие |
|---|---|
| `dev` | сборка contracts + параллельно contracts watch, API watch, Web |
| `dev:api` / `dev:web` | только API / только Web |
| `build` | сборка contracts → API → Web |
| `db:up` / `db:down` | PostgreSQL в Docker |
| `db:migrate` | `prisma migrate dev` |
| `db:deploy` | `prisma migrate deploy` |
| `db:seed` | пересоздание демо-данных |
| `db:setup` | `db:up && db:deploy && db:seed` |
| `db:reset` | `prisma migrate reset --force` + seed |

---

## 5. Демо-доступы и данные

| Роль | Email | Пароль |
|---|---|---|
| Школьник | `schoolchild@tvia.local` | `schoolchild12345` |
| Студент | `student@tvia.local` | `student12345` |
| Партнёр | `partner@tvia.local` | `partner12345` |
| Администратор | `admin@tvia.local` | `admin12345` |

`seed.ts` полностью очищает таблицы и создаёт:
- 4 пользователя с профилями и согласиями;
- организации (МГУ, ВШЭ, МФТИ, СПбГУ, демо-партнёр «Технопарк Вектор», Т-Банк и др.);
- каталог: демонстрационные возможности из `seed.ts` + 48 записей из `apps/api/prisma/data/tbank.ts`, всего около 71 опубликованной возможности;
- цели, траекторию с задачами, событие календаря, напоминание;
- источник `sample://opportunities` (CSV, ручной запуск);
- запись `CatalogState` с версией 1.

Данные Т-Банка собраны 10.12.2026 с шести официальных страниц (мероприятия, вакансии, стажировки, школьникам, ИТ-курсы, академия); каждая карточка хранит `sourceUrl`.

---

## 6. Модель данных (Prisma)

`apps/api/prisma/schema.prisma`, PostgreSQL.

### Перечисления
`Role` (SCHOOLCHILD, STUDENT, PARTNER, ADMIN), `FundingType` (FREE, PAID, BOTH), `OpportunityType` (OLYMPIAD, CONTEST, HACKATHON, COURSE, PROGRAM, INTERNSHIP, EVENT, JOB), `OpportunityStatus` (DRAFT, PUBLISHED, ARCHIVED), `RequirementImportance` (MANDATORY, DESIRABLE, ADVANTAGE), `RequirementType` (AGE_MIN, AGE_MAX, EDUCATION_LEVEL, SKILL, EXAM, INTEREST), `GoalType` (ADMISSION, INTERNSHIP, COMPETENCE, OTHER), `TaskStatus` (PLANNED, IN_PROGRESS, DONE, SKIPPED), `SourceType` (CSV, JSON, RSS), `ImportItemStatus` (PENDING, APPROVED, REJECTED), `ExamType` (EGE, OGE, INTERNAL), `Mobility` (ONLY_LOCAL, NEARBY, RELOCATE, ANY_REGION, REMOTE_PREFERRED), `TargetEducationLevel` (UNIVERSITY, COLLEGE, BOTH, UNDECIDED, NOT_PLANNING), `StudyForm` (FULL_TIME, PART_TIME, EXTRAMURAL, DISTANCE, MIXED).

### Ключевые модели
| Модель | Назначение | Связи и особенности |
|---|---|---|
| `User` | учётная запись | `role`, `isBlocked`, `organizationId`, профиль, согласия, цели, траектории, события, напоминания, аудит |
| `Consent` | согласия | версия политики, `policyAccepted`, `guardianConsent`, `guardianName` |
| `Profile` | профиль | ФИО, дата рождения, регион, образование, интересы (массив), бюджет, часы в неделю, формат; `mobility`, `targetEducationLevel`, `preferredStudyForm`, `onboardingCompleted`, `onboardingCompletedAt`; `version` для инвалидации рекомендаций |
| `UserSkill` | навык | `normalizedName`, `level` 1–5, уникальность `[profileId, normalizedName]` |
| `ExamResult` | экзамен | предмет, `type` (ЕГЭ/ОГЭ/внутренний), балл, максимум, год |
| `Achievement` | достижение | `source` (`USER` / `PLATFORM_ACTION`), опциональная связь с возможностью, уникальность `[profileId, opportunityId, type]` |
| `Project` | проект | технологии, ссылка |
| `Organization` | организация | тип (UNIVERSITY, COLLEGE, COMPANY, PLATFORM), город |
| `Opportunity` | возможность каталога | тип, статус, основа обучения, стоимость, возрастные рамки, уровень образования, даты, `externalId` (уникальный), `lastVerifiedAt`, `validUntil`; индексы по `[status, type]`, дедлайну, `funding` |
| `OpportunityRequirement` | требование | важность, тип, значение, `skillName`, `minLevel`, вес |
| `Goal` | цель | тип, дедлайн, приоритет 1–5, `isPrimary`, `version`; не более 3 активных (проверка в сервисе) |
| `Roadmap` | траектория | привязана к цели, статус ACTIVE/ARCHIVED |
| `RoadmapTask` | задача | срок, статус, порядок, опциональная связь с возможностью |
| `TaskDependency` | зависимость задач | пара task → dependsOn, уникальная |
| `CalendarEvent` | пользовательское событие | |
| `Reminder` | in-app напоминание | `remindAt`, `isRead` |
| `Source` | источник импорта | тип, URL, расписание (`manual` / `hourly` / `daily`), `lastRunAt`, `lastStatus` |
| `ImportRun` | запуск импорта | статус, счётчики, ошибка |
| `StagedOpportunity` | staging-запись | JSON payload, статус PENDING/APPROVED/REJECTED |
| `AuditLog` | аудит | action, entityType, entityId, details JSON, IP |
| `RecommendationSnapshot` | задел на снимки рекомендаций | таблица есть, в коде не используется |
| `CatalogState` | версия каталога | singleton, инкрементится при изменениях каталога |

### Миграции
1. `20261209093334_init` — базовая схема.
2. `20261210120000_roles_partner_funding_achievements` — роли партнёра, финансирование, достижения.
3. `20261210150000_consent_policy_acceptance` — акцепт политик.
4. `20261210160000_tbank_event_job_types` — типы `EVENT` и `JOB`.
5. `20261210170000_profile_foundation` — типы экзаменов, мобильность, целевой уровень, форма обучения, флаг онбординга.

---

## 7. Backend (NestJS)

Точка входа `apps/api/src/main.ts`: глобальный префикс `api/v1`, CORS по `APP_ORIGIN` (по умолчанию любой origin), `cookie-parser`, порт из `PORT` (3000).

`AppModule` подключает: `ConfigModule` (global), `PrismaModule`, `AuditModule` (global), `AuthModule`, `ProfileModule`, `CatalogModule`, `RecommendationModule`, `PlanningModule`, `CalendarModule`, `AdminModule`, `IngestionModule`. Плюс `HealthController` (`/health`, `/health/live`, `/health/ready`).

### 7.1. Аутентификация и авторизация
- `POST /auth/register` — регистрация; роли SCHOOLCHILD/STUDENT/PARTNER; проверка `policyAccepted`; для партнёра обязательна организация; для остальных — возраст ≥ 14 (по `birthDate`) и согласие законного представителя для 14–17.
- `POST /auth/login` — argon2-проверка, блокировка запрещена; возвращает `accessToken` и публичного пользователя.
- `GET /auth/me` — текущий пользователь.
- `POST /auth/logout` — заглушка `{ ok: true }`.
- JWT: `JwtModule` глобальный, `expiresIn: '12h'`, секрет из `JWT_SECRET` с fallback `t-via-demo-secret`.
- `JwtAuthGuard` проверяет Bearer-токен и **перечитывает пользователя из БД** (учёт блокировки), кладёт `request.user`.
- `RolesGuard` + декоратор `@Roles(...)` — ролевой доступ.
- Партнёр при регистрации создаёт новую `Organization`; администратор создаётся только через seed.

### 7.2. Профиль (`/me/profile`)
`GET`, `PATCH`; CRUD навыков, экзаменов, достижений, проектов; `POST onboarding/complete` фиксирует завершение первичной настройки. Отдельный эндпоинт `POST achievements/from-opportunity`: «Прохождение» доступно для COURSE/INTERNSHIP, «Поступление» — только для PROGRAM; создаётся достижение с `source = PLATFORM_ACTION`, повторный вызов идемпотентен. `GET` возвращает `completeness` (`percent` + `missing`) — единый взвешенный расчёт из `profile-completeness.ts`, используется и в рекомендациях.

### 7.3. Каталог
- `GET /opportunities` — **публично**, только PUBLISHED; фильтры `q` (contains по title/description/category), `type`, `group` (`education` = олимпиады/конкурсы/хакатоны/курсы/программы, `course`, `internship`, `event`, `job`), `institution` (`university`/`college` — программы вузов/СПО), `funding` (FREE → FREE+BOTH, PAID → PAID+BOTH, BOTH → только BOTH), `format`, `maxCost`, `educationLevel`, `region`, сортировка `deadline` / `new` / по названию; пагинация `page`, `limit` (до 60), ответ `{ items, total, page, limit, hasMore }`; выборка по `PUBLIC_CARD_SELECT` без служебных полей.
- `GET /opportunities/:id` — **публично**, карточка с организацией и требованиями.
- `GET /opportunities/organizations` — **публично**.
- Админские `admin/opportunities` (CRUD, publish, archive) и партнёрские `partner/opportunities` (список/создание/редактирование своих) — см. ниже.
- Все изменения каталога инкрементят `CatalogState.version`.

### 7.4. Рекомендации
`GET /me/recommendations` — детерминированный движок `recommendation.engine.ts`:
- вход: снимок профиля (роль, регион, мобильность, целевой уровень, образование, интересы, навыки, экзамены с типом), активные цели, все опубликованные возможности с требованиями и типом организации;
- немедленная дисквалификация: истёкший дедлайн регистрации, возраст вне `ageMin/ageMax`, региональное ограничение при `mobility = ONLY_LOCAL` (кроме онлайн-формата);
- требования проверяются по важности: MANDATORY / DESIRABLE / ADVANTAGE; статусы требований MET / UNMET / UNKNOWN; экзамены сопоставляются по подстроке с приоритетом ЕГЭ;
- статус результата: `ELIGIBLE`, `CONDITIONAL` (есть невыполненные обязательные), `INSUFFICIENT_DATA` (не хватает данных профиля), `INELIGIBLE`;
- персональные приоритеты: роль (школьник — олимпиады/программы, студент — стажировки/курсы), целевой уровень (`UNIVERSITY`/`COLLEGE`), мобильность и близость региона (свой → соседний → другой, `regions.ts`), сильные результаты экзаменов (≥ 80);
- балл 5–99: база 20 + 15 за обязательные + желательные (до 15) + преимущества (до 6) + интерес (6) + цель (5/10) + регион (−8…8) + роль + целевой уровень + экзамены;
- тип результата `kind`: `UNIVERSITY` / `COLLEGE` (только программы вузов и СПО), иначе тип возможности;
- объяснения: `met`, `gaps`, `advantages`, `reasons` (сначала конкретные — роль, целевой уровень, регион, экзамен, интерес, цель; в конце — статус), `goalTitle`, `deadlineDays`;
- сортировка по статусу → баллу → близости дедлайна, top-20; INELIGIBLE отфильтровываются.

### 7.5. Цели и траектории (`/me/*`)
- `GET/POST/PATCH/DELETE /me/goals` — до 3 активных целей; первая цель или `isPrimary` становится основной, остальные снимаются.
- `POST /me/goals/:id/roadmap` — генерация траектории: архивирует прежние активные траектории пользователя, собирает задачи из пробелов рекомендательного движка (до 4), добавляет «изучить требования», «подготовить документы/резюме», «подать документы/откликнуться»; для цели без возможности — задачи на выбор направления. Сроки привязываются к дедлайну цели (или +90 дней) с ограничением «за 7 дней до дедлайна».
- `GET /me/roadmaps/:id` — траектория с задачами и прогрессом.
- `PATCH/DELETE /me/roadmaps/:id/tasks/:taskId` — статус/название/срок, удаление.
- `GET /me/dashboard` — цели, основная цель, суммарный прогресс, счётчики задач, ближайшие 8 задач.

### 7.6. Календарь (`/me/calendar`)
Агрегирует на 90 дней вперёд: дедлайны опубликованных возможностей (до 30), задачи активных траекторий (со статусом), пользовательские события. Возвращает `events` и `reminders`: сохранённые пользовательские + автоматические in-app напоминания на неделю вперёд (до 10). CRUD: создание/удаление своих событий, отметка напоминания прочитанным. Отдельного фонового планировщика напоминаний нет.

### 7.7. Админка (`/admin`, только ADMIN)
- `GET /admin/users` — список с профилем и количеством целей.
- `GET /admin/users/:id/profile` — просмотр профиля, **пишет в аудит** `ADMIN_VIEW_PROFILE`.
- `POST /admin/users/:id/block|unblock` — блокировка (администратора блокировать нельзя), аудит.
- `GET /admin/audit` — последние 100 записей с актором.
- `GET /admin/stats` — пользователи, студенты, возможности, опубликованные, цели, задачи.
- `GET/POST/PATCH /admin/opportunities`, `POST .../publish`, `POST .../archive`.
- Ingestion: `GET/POST /admin/sources`, `POST /admin/sources/:id/run`, `GET /admin/imports`, `GET /admin/staged`, `POST /admin/staged/:id/approve|reject`.

### 7.8. Импорт (Ingestion)
- Источники CSV / JSON / RSS: `sample://` (файлы из `apps/api/samples`), `http(s)://` через `fetch`, локальный путь.
- CSV — `csv-parse` с колонками из первой строки; JSON — массив или `{ items: [...] }`; RSS/Atom — `fast-xml-parser` (title, description/summary/content, link/@href, guid).
- Запуск ручной (админ) и плановый: `setInterval` раз в час проверяет активные источники с расписанием `hourly`/`daily`.
- Каждая запись попадает в `StagedOpportunity` (payload JSON), создаётся `ImportRun` со статусами RUNNING/COMPLETED/FAILED.
- Одобрение: дедупликация по `externalId` или точному `title`; при совпадении запись помечается APPROVED и возвращается `duplicate: true`; иначе создаётся PUBLISHED-возможность, при необходимости — организация, инкремент версии каталога, аудит.
- Отклонение — статус REJECTED, аудит.

### 7.9. Аудит
`AuditService` (глобальный модуль) пишет `AuditLog`: действие, сущность, детали, IP. Используемые действия: `ADMIN_VIEW_PROFILE`, `ADMIN_BLOCK_USER`, `ADMIN_UNBLOCK_USER`, `ADMIN_RUN_IMPORT`, `ADMIN_APPROVE_IMPORT`, `ADMIN_REJECT_IMPORT`.

### 7.10. Валидация и ошибки
`ZodPipe` применяется точечно в контроллерах (`@Body(new ZodPipe(Schema))`), возвращает 400 с `message` и `errors` (issues). Глобального `ValidationPipe` и глобального фильтра ошибок нет.

---

## 8. Frontend (React SPA)

### Маршруты (`apps/web/src/App.tsx`)
| Путь | Страница | Доступ |
|---|---|---|
| `/` | LandingPage | публично |
| `/login`, `/register` | LoginPage, RegisterPage | только без сессии |
| `/security` | SecurityPoliciesPage | публично |
| `/dashboard` | DashboardPage | авторизованные (ADMIN/PARTNER редиректят на свои разделы) |
| `/profile` | ProfilePage | авторизованные |
| `/onboarding` | OnboardingPage | авторизованные; однократная настройка, после регистрации |
| `/catalog`, `/catalog/:id` | CatalogPage, OpportunityPage | **публично**; авторизованным — в общем макете |
| `/recommendations` | RecommendationsPage | авторизованные |
| `/goals`, `/goals/:id` | GoalsPage, GoalDetailPage | авторизованные |
| `/calendar` | CalendarPage | авторизованные |
| `/admin` | AdminPage | только ADMIN |
| `/partner` | PartnerPage | только PARTNER |
| `*` | редирект на `/` | |

`RequireAuth` показывает спиннер во время проверки сессии и редиректит на `/login`; `RequireAdmin` / `RequirePartner` проверяют роль.

### Состояние и API
- `AuthProvider` (`lib/auth.tsx`): токен в `localStorage` под ключом `tvia_token`, при старте вызывает `/auth/me`, хранит `SessionUser`.
- `lib/api.ts`: обёртка над `fetch`, префикс `/api/v1`, `Authorization: Bearer`, разбор `message` из ошибки, методы get/post/patch/del.
- Данные страниц — `@tanstack/react-query` с ключами `dashboard`, `recommendations`, `catalog`, `goals`, `profile`, `calendar`, `admin-*`.
- Метки и форматирование дат — `lib/labels.ts` (роли, типы, статусы, важность, статусы задач, типы целей, `ru-RU`).
- UI-kit — `components/ui.tsx`: Button, Input, Select, Textarea, Card, Badge, ProgressBar, PageHeader, Spinner, EmptyState, ErrorText.
- Навигация — `Layout.tsx`: для ADMIN пункты «Администрирование / Каталог / Календарь», для PARTNER — «Партнёр / Каталог / Календарь», для остальных — личный кабинет, профиль, каталог, рекомендации, цели, календарь.

### Страницы
- **LandingPage** — публичный лендинг с описанием продукта и CTA.
- **LoginPage / RegisterPage** — вход и регистрация с выбором роли; у школьника/студента — дата рождения и согласие представителя для 14–17; акцепт двух политик; у партнёра — название и тип организации; ссылки на `/security`.
- **DashboardPage** — основная цель, прогресс, счётчики задач, ближайшие дедлайны, цели, топ-3 рекомендации.
- **ProfilePage** — основные данные, образование, интересы, навыки, экзамены с типом (ЕГЭ/ОГЭ/внутренний), достижения, проекты, мобильность, целевой уровень, форма обучения; индикатор заполненности с подсказкой недостающих полей.
- **OnboardingPage** — предпочтения (целевой уровень, форма обучения, мобильность, интересы, нагрузка, бюджет) и экзамены; «Сохранить и продолжить» ведёт в рекомендации, «Пропустить» — на дашборд.
- **CatalogPage** — пять групп (образование, курсы, мероприятия, стажировки, работа), поиск, фильтры типа/вузы-СПО/формата/основы обучения, сортировка, «Показать ещё»; доступна без входа в публичном макете.
- **OpportunityPage** — карточка, требования, организация, ссылка на источник; «Поставить цель», «Я прошёл(а)» / «Я поступил(а)»; гостю — CTA входа с возвратом на карточку.
- **RecommendationsPage** — список с баллом, статусом, объяснениями, пробелами, полнотой профиля.
- **GoalsPage** — список до 3 целей, создание, выбор основной, удаление, генерация траектории.
- **GoalDetailPage** — траектория: задачи, сроки, смена статуса, удаление, прогресс, пересборка.
- **CalendarPage** — месячная сетка (неделя с понедельника), события по дням, создание и удаление своих событий, напоминания.
- **AdminPage** — вкладки «Пользователи» (блокировка, просмотр профиля), «Каталог» (создание, публикация, архив), «Источники» (создание, запуск, очередь одобрения, история импортов), «Аудит».
- **PartnerPage** — список своих активностей и форма публикации новой.
- **SecurityPoliciesPage** — публичный просмотр политик безопасности и пользования.

### Стили
`apps/web/src/index.css` (895 строк): `@import "tailwindcss"`, `@font-face` для Tinkoff Sans, CSS-переменные палитры, классы `.card`, `.btn`, `.input`, `.select`, `.textarea`, `.badge*`, `.progress-*`, `.app-shell`, `.public-*`, адаптивность. Часть компонентов дополнительно использует Tailwind-утилиты в JSX.

---

## 9. Контракты (`packages/contracts/src/index.ts`)

Экспортирует:
- enum-схемы и типы: Role, FundingType, OpportunityType, OpportunityStatus, RequirementImportance, RequirementType, GoalType, TaskStatus, SourceType;
- схемы валидации: `RegisterSchema`, `LoginSchema`, `ProfileUpdateSchema`, `SkillInputSchema`, `ExamInputSchema`, `AchievementInputSchema`, `ProjectInputSchema`, `GoalInputSchema`, `TaskUpdateSchema`, `OpportunityInputSchema`, `SourceInputSchema`, `CalendarEventInputSchema`, `AchievementFromOpportunitySchema`;
- интерфейсы `AuthUser`, `ApiError`;
- утилиту `ageFromBirthDate`.

Ограничение: контракты описывают только входные данные; форматов ответов API в контрактах нет — типы ответов объявлены локально в страницах Web.

---

## 10. Документация в `docs/`

| Файл | Содержание |
|---|---|
| `00-approval-questions.md` | вопросы к согласованию (61 КБ) |
| `00-approved-scope-2026-12-09.md` | согласованный объём |
| `01-business-requirements.md` | продукт, аудитория, сценарии, роли, границы MVP, критерии приёмки |
| `02-functional-requirements.md` | модули AUTH, PROFILE, GOAL, CATALOG, RECOMMENDATION, ROADMAP, PROGRESS, APPLICATION, ADMIN, COMMON |
| `03-non-functional-requirements.md` | нагрузка, производительность, безопасность, доступность, тестирование, эксплуатация |
| `04-system-architecture.md` | архитектурный стиль (модульный монолит + SPA), модули, потоки, движки, данные, API, безопасность, развёртывание, ADR |
| `demo-implementation.md` | что реально реализовано к защите и отличия от целевой архитектуры |
| `diagrams/*` | контекст, компоненты, последовательности, пользовательские сценарии |
| `security/*` | Политика информационной безопасности, Политика пользования, матрица соответствия 152-ФЗ / 149-ФЗ / ПП-1119 / приказу ФСТЭК № 21 |

Документы описывают целевую архитектуру; реализация demo-scope от неё отстаёт осознанно (см. раздел 11).

---

## 11. Ограничения текущей версии

Сознательные упрощения demo-scope:
- нет email-интеграции: email — только логин, подтверждение и сброс пароля не реализованы;
- нет MFA;
- JWT (12 часов) хранится в `localStorage`; refresh-токена и httpOnly cookie нет;
- рекомендации считаются на каждый запрос, без снимков и версий правил (модель `RecommendationSnapshot` не используется);
- поиск на `contains` вместо PostgreSQL FTS;
- OpenAPI/Swagger не сгенерирован;
- Docker Compose только для БД;
- внешнего веб-скрапинга нет: CSV/JSON/RSS и `sample://`;
- календарь — месячная сетка и in-app напоминания; email/push нет;
- нет тестов и настроенного линт-скрипта;
- `Application` (отклики/заявки) из функциональных требований не реализован; трекер откликов отсутствует.

Технический долг и риски:
- закоммичены `dist`-артефакты и `tsconfig.tsbuildinfo`;
- мусорный Vite-скаффолд в корне репозитория;
- fallback-секрет JWT и разрешающий CORS по умолчанию при отсутствии `APP_ORIGIN`;
- отсутствие глобального фильтра ошибок и единого формата ответа;
- типы ответов API дублируются на фронтенде вручную;
- `JwtAuthGuard` делает запрос в БД на каждый защищённый запрос;
- `IngestionService` создаёт записи по одной в цикле, без транзакции и без пагинации;
- планировщик импорта живёт в процессе API (`setInterval`), что мешает горизонтальному масштабированию;
- удаление цели каскадно удаляет траектории и задачи (по схеме), восстановления нет;
- ограничение «до трёх целей» проверяется только в сервисе, без БД-констрейнта.

---

## 12. Направления доработок

1. **Безопасность и сессии:** refresh-токен в httpOnly cookie, CSRF, короткий access-токен, обязательный `JWT_SECRET`, строгий CORS, rate limit, MFA для администратора.
2. **Контракты API:** схемы ответов в `@tvia/contracts`, генерация OpenAPI 3.1 и Swagger UI, контрактные тесты.
3. **Тесты и качество:** unit-тесты для `recommendation.engine` и `planning.service`, e2e для ключевых сценариев, подключить `oxlint` и `typecheck` в CI, pre-commit.
4. **Рекомендации:** снимки и версионирование правил (`RecommendationSnapshot`, `CatalogState` уже есть), кэш, веса требований, объяснимость по каждому пункту.
5. **Каталог и поиск:** PostgreSQL FTS и индексы под фильтры, пагинация, нормализация навыков (справочник), дедупликация организаций.
6. **Импорт:** коннекторы и расписание вне процесса API (очередь/cron), транзакционная загрузка, ретраи, отчётность, проверка источников на актуальность.
7. **Продукт:** модуль откликов/заявок, email-уведомления и подтверждение адреса, сброс пароля, экспорт траектории, публичный каталог и SEO.
8. **Эксплуатация:** Dockerfile для API и Web, production-подобный Compose, healthcheck-и, структурные логи, метрики, бэкапы.
9. **Право и ПДн:** оператор ПДн, согласия и сроки хранения, хостинг в РФ, актуализация политик из `docs/security`.
10. **Гигиена репозитория:** удалить корневой скаффолд и `dist` из git, добавить `.editorconfig`, вынести общие UI-типы, описать ADR по текущим отклонениям.

---

## 13. Быстрый справочник

```bash
npm install                 # зависимости
npm run db:setup            # БД + миграции + демо-данные
npm run dev                 # contracts + API + Web
npm run build               # сборка всех пакетов
npm run db:deploy           # только миграции, без сброса
npm run db:seed             # пересоздать демо-данные
npm run db:reset            # сброс схемы и данных
npm run prisma:generate -w @tvia/api   # перегенерация Prisma Client
```

**Ключевые файлы для старта разработки**
- `apps/api/src/app.module.ts` — состав модулей.
- `apps/api/prisma/schema.prisma` — модель данных.
- `apps/api/src/recommendation/recommendation.engine.ts` — логика рекомендаций.
- `apps/api/src/planning/planning.service.ts` — цели, траектории, дашборд.
- `apps/api/src/ingestion/ingestion.service.ts` — импорт и staging.
- `packages/contracts/src/index.ts` — входные контракты.
- `apps/web/src/App.tsx` — маршруты и guard-ы.
- `apps/web/src/lib/api.ts` — HTTP-клиент.
- `apps/web/src/index.css` — дизайн-система.
