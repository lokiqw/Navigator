# Реализация demo-scope T-Via (10.12.2026)

**Назначение:** зафиксировать, что реально реализовано к защите, чем demo отличается от целевой архитектуры и какие шаги остаются после 12.12.2026.

## 1. Запуск

```bash
npm install
npm run db:setup
npm run dev
```

`db:setup` поднимает PostgreSQL, применяет миграции и пересоздаёт демо-данные вместе с четырьмя учётными записями. Если данные сбрасывать нельзя, используйте `npm run db:deploy`.

Web: `http://localhost:5173`; API: `http://localhost:3000/api/v1`.

Демо-доступы:
- школьник: `schoolchild@tvia.local` / `schoolchild12345`;
- студент: `student@tvia.local` / `student12345`;
- партнёр: `partner@tvia.local` / `partner12345`;
- администратор: `admin@tvia.local` / `admin12345`.

## 2. Реализованные модули

| Модуль | Что реализовано |
|---|---|
| Auth | Регистрация с 14 лет, согласие для 14–17, акцепт Политики информационной безопасности и Политики пользования, вход, JWT, роли Школьник/Студент/Партнёр/Администратор, блокировка |
| Profile | Основные данные, образование, интересы, свободные навыки, экзамены ЕГЭ/ОГЭ/внутренние, достижения (self-declared и по действию на платформе), проекты, мобильность, целевой уровень (вуз/СПО/оба), форма обучения, заполненность профиля по единому расчёту |
| Onboarding | Однократная настройка на `/onboarding` после регистрации: предпочтения и экзамены, сохранение или пропуск, признак `onboardingCompleted` в профиле |
| Catalog | Публичный доступ без входа; 71 возможность, разделы «Образование»/«Курсы»/«Мероприятия»/«Стажировки»/«Работа», поиск, фильтры типа, вузы/СПО, формата и основы обучения, сортировка, пагинация, карточка, организации, требования трёх уровней, ссылка на первоисточник. Данные Т-Банка — `apps/api/prisma/data/tbank.ts` |
| Partner | Кабинет организации, публикация и редактирование активностей, привязка к своей организации |
| Recommendation | Детерминированный движок, обязательные/желательные/преимущества, объяснения, `INSUFFICIENT_DATA`, ранжирование; приоритеты роли и целевого уровня, мобильность и соседние регионы, сильные результаты экзаменов, тип `kind` (вуз/СПО/курс/…) |
| Planning | До трёх целей, основная цель, генерация и пересборка траектории, статусы задач, удаление задач, прогресс |
| Calendar | Месячная сетка, дедлайны, задачи, in-app напоминания, создание и удаление пользовательских событий |
| Admin | Пользователи, блокировка, просмотр профиля с аудитом, каталог, публикация/архив, статистика, аудит |
| Ingestion | CSV/JSON/RSS, источники, ручной запуск, staging, дедупликация, одобрение/отклонение |
| Audit | `ADMIN_VIEW_PROFILE`, `ADMIN_BLOCK_USER`, `ADMIN_RUN_IMPORT`, `ADMIN_APPROVE_IMPORT`, `ADMIN_REJECT_IMPORT` |

### Источники данных Т-Банка

- мероприятия: `https://education.tbank.ru/activities/events/`;
- вакансии: `https://www.tbank.ru/career/vacancies/all/moscow/`;
- стажировки: `https://education.tbank.ru/start/`;
- школьникам: `https://education.tbank.ru/school/`;
- ИТ-курсы: `https://education.tbank.ru/it-courses/`;
- студентам: `https://education.tbank.ru/academy/`.

Данные собраны 10.12.2026 с официальных страниц; каждая карточка хранит прямую ссылку на свой источник.

## 3. Основные API-эндпоинты

### Auth
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`

### Profile
- `GET /api/v1/me/profile`
- `PATCH /api/v1/me/profile`
- `POST /api/v1/me/profile/onboarding/complete`
- `POST /api/v1/me/profile/skills`
- `DELETE /api/v1/me/profile/skills/:id`
- `POST /api/v1/me/profile/exams`
- `DELETE /api/v1/me/profile/exams/:id`
- `POST /api/v1/me/profile/achievements`
- `POST /api/v1/me/profile/achievements/from-opportunity`
- `DELETE /api/v1/me/profile/achievements/:id`
- `POST /api/v1/me/profile/projects`
- `DELETE /api/v1/me/profile/projects/:id`

### Catalog
- `GET /api/v1/opportunities` — публично (`group=education|course|event|internship|job`, `institution=university|college`, `type`, `funding=FREE|PAID|BOTH`, `format`, `region`, `q`, `sort`, `page`, `limit`; ответ `{ items, total, page, limit, hasMore }`)
- `GET /api/v1/opportunities/:id` — публично
- `GET /api/v1/opportunities/organizations` — публично

### Partner
- `GET /api/v1/partner/opportunities`
- `POST /api/v1/partner/opportunities`
- `PATCH /api/v1/partner/opportunities/:id`

### Recommendations
- `GET /api/v1/me/recommendations`

### Goals / Roadmap
- `GET /api/v1/me/goals`
- `POST /api/v1/me/goals`
- `PATCH /api/v1/me/goals/:id`
- `DELETE /api/v1/me/goals/:id`
- `POST /api/v1/me/goals/:id/roadmap`
- `GET /api/v1/me/roadmaps/:id`
- `PATCH /api/v1/me/roadmaps/:id/tasks/:taskId`
- `DELETE /api/v1/me/roadmaps/:id/tasks/:taskId`
- `GET /api/v1/me/dashboard`

### Calendar
- `GET /api/v1/me/calendar`
- `POST /api/v1/me/calendar/events`
- `DELETE /api/v1/me/calendar/events/:id`
- `POST /api/v1/me/calendar/reminders/:id/read`

### Admin
- `GET /api/v1/admin/users`
- `GET /api/v1/admin/users/:id/profile`
- `POST /api/v1/admin/users/:id/block`
- `POST /api/v1/admin/users/:id/unblock`
- `GET /api/v1/admin/audit`
- `GET /api/v1/admin/stats`
- `GET /api/v1/admin/opportunities`
- `POST /api/v1/admin/opportunities`
- `PATCH /api/v1/admin/opportunities/:id`
- `POST /api/v1/admin/opportunities/:id/publish`
- `POST /api/v1/admin/opportunities/:id/archive`
- `GET /api/v1/admin/sources`
- `POST /api/v1/admin/sources`
- `POST /api/v1/admin/sources/:id/run`
- `GET /api/v1/admin/imports`
- `GET /api/v1/admin/staged`
- `POST /api/v1/admin/staged/:id/approve`
- `POST /api/v1/admin/staged/:id/reject`

## 4. Отличия от целевой архитектуры

| Область | Целевая версия | Demo |
|---|---|---|
| Email | Подтверждение и сброс пароля | Нет; email — логин, сброс через администратора |
| JWT | Access 15 мин + refresh httpOnly | Один access-токен 12 ч в localStorage |
| Рекомендации | Снимки, версии правил, кэш | Расчёт на запросе |
| Поиск | PostgreSQL FTS | `contains` |
| Ingestion | Коннекторы и расписания | CSV/JSON/RSS + ручной запуск |
| Календарь | Полный календарь и напоминания | Месячная сетка + in-app |
| Админ | RBAC и аудит | Реализовано, но без MFA |
| БД | PostgreSQL + Prisma | PostgreSQL + Prisma |
| API docs | OpenAPI 3.1 | Нет Swagger |
| Деплой | Docker Compose (web/api/db) | Docker Compose только для БД, приложения через `npm run dev` |
| Файлы | Запрещены | Запрещены |

## 5. Что дальше

1. Перевести auth на refresh-токен в httpOnly cookie и CSRF.
2. Добавить OpenAPI/Swagger и контрактные тесты.
3. Добавить PostgreSQL FTS и индексы под фильтры.
4. Добавить снимки рекомендаций и версионирование правил.
5. Добавить email-провайдера для подтверждения и сброса пароля.
6. Подготовить Dockerfile для API/Web и production-подобный Compose.
7. Закрыть юридические вопросы: оператор ПДн, согласия, политика, хостинг в РФ.
8. Добавить MFA для администратора перед пилотом с реальными данными.

