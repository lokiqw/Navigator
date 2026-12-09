# Диаграммы: последовательности

**Проект:** T-Via
**Фаза:** 2 — системная архитектура

---

## 1. Регистрация, подтверждение email и вход

```mermaid
sequenceDiagram
    autonumber
    actor U as Student
    participant W as Web SPA
    participant API as NestJS API
    participant ID as Identity
    participant DB as PostgreSQL
    participant N as Notification
    participant SMTP as SMTP

    U->>W: Заполняет регистрацию
    W->>API: POST /api/v1/auth/register
    API->>ID: register(email, password, birthDate, consent)
    ID->>DB: INSERT user + consent
    ID->>N: sendVerificationEmail
    N->>SMTP: Отправка письма
    ID-->>API: userId
    API-->>W: 201 Created
    W-->>U: Просим подтвердить email

    U->>W: Переходит по ссылке
    W->>API: POST /api/v1/auth/verify-email
    API->>ID: verifyEmail(token)
    ID->>DB: Подтверждение email
    API-->>W: 200 OK

    U->>W: Вход
    W->>API: POST /api/v1/auth/login
    API->>ID: validateCredentials
    ID->>DB: SELECT user + password hash
    ID->>DB: INSERT refresh session
    ID-->>API: access JWT + refresh cookie
    API-->>W: 200 + Set-Cookie
    W-->>U: Открывает dashboard

    Note over W,API: Access истёк — SPA вызывает refresh
    W->>API: POST /api/v1/auth/refresh
    API->>ID: rotateRefreshSession
    ID->>DB: Проверка и ротация сессии
    ID-->>API: новый access + refresh
    API-->>W: 200 + Set-Cookie
```

**Ошибки:**
- Неверные данные — `401 AUTH_INVALID_CREDENTIALS` без раскрытия существования аккаунта.
- Повторное использование отозванного refresh — отзыв всей цепочки.
- Превышение попыток — `429 RATE_LIMITED`.

---

## 2. Генерация рекомендаций

```mermaid
sequenceDiagram
    autonumber
    actor U as Student
    participant W as Web SPA
    participant API as Recommendation API
    participant P as Profile
    participant G as Goal
    participant C as Catalog
    participant E as RecommendationEngine
    participant DB as PostgreSQL

    U->>W: Открывает рекомендации
    W->>API: GET /api/v1/me/recommendations
    API->>P: getSnapshot(userId)
    P-->>API: ProfileSnapshot + profileVersion
    API->>G: getActiveGoals(userId)
    G-->>API: GoalSnapshot[] + goalVersion
    API->>C: getPublishedCandidates()
    C-->>API: OpportunitySnapshot[] + catalogVersion

    API->>DB: Найти снимок по версиям
    alt Версии совпали
        DB-->>API: Готовый снимок
        API-->>W: 200 + рекомендации
    else Версии изменились
        API->>E: evaluate(profile, goals, opportunities, ruleSet)
        E->>E: Жёсткие фильтры
        E->>E: Оценка требований MET/UNMET/UNKNOWN
        E->>E: Скоринг и объяснения
        E-->>API: Ранжированный результат
        API->>DB: Сохранить снимок с версиями
        API-->>W: 200 + рекомендации
    end

    W-->>U: Карточки с объяснением и пробелами
```

**Правила:**
- `UNMET` обязательного требования не скрывается процентом.
- `UNKNOWN` даёт `INSUFFICIENT_DATA`, а не «подходит».
- Просроченные и архивные возможности не попадают в выдачу.

---

## 3. Генерация индивидуальной траектории

```mermaid
sequenceDiagram
    autonumber
    actor U as Student
    participant W as Web SPA
    participant API as Roadmap API
    participant G as Goal
    participant R as Recommendation
    participant P as Profile
    participant C as Catalog
    participant E as RoadmapEngine
    participant DB as PostgreSQL

    U->>W: Нажимает «Построить траекторию»
    W->>API: POST /api/v1/me/goals/{goalId}/roadmap
    API->>G: getGoal(goalId)
    G-->>API: Goal + version
    API->>R: getGaps(userId, goalId)
    R-->>API: Недостающие требования
    API->>P: getSnapshot(userId)
    P-->>API: ProfileSnapshot
    API->>C: findOpportunitiesForGaps(gaps)
    C-->>API: Кандидаты

    API->>E: generate(goal, gaps, profile, candidates, deadline)
    E->>E: Шаблоны задач
    E->>E: Граф зависимостей
    E->>E: Разложение назад от дедлайна
    E-->>API: Roadmap + tasks + dependencies

    API->>DB: Сохранить траекторию
    API->>DB: Архивировать предыдущую активную
    API-->>W: 201 Created + roadmap
    W-->>U: План по этапам, срокам и зависимостям

    U->>W: Меняет срок задачи
    W->>API: PATCH /me/roadmaps/{id}/tasks/{taskId}
    API->>DB: Обновить задачу + version
    API-->>W: 200 + предупреждение о зависимостях
```

**Правила:**
- Пересборка сохраняет выполненные задачи и требует подтверждения.
- Циклы зависимостей запрещены.
- При нереалистичных сроках система показывает конфликт, а не молча сдвигает план.

---

## 4. Публикация возможности администратором

```mermaid
sequenceDiagram
    autonumber
    actor A as Admin
    participant W as Admin SPA
    participant API as Admin API
    participant Auth as Identity
    participant C as Catalog
    participant DB as PostgreSQL
    participant AUD as Audit

    A->>W: Заполняет карточку возможности
    W->>API: POST /api/v1/admin/opportunities
    API->>Auth: check role Admin
    Auth-->>API: allowed
    API->>C: createOpportunity(dto)
    C->>DB: INSERT opportunity + requirements
    C-->>API: id
    API->>AUD: record(adminId, action, entity)
    API-->>W: 201 Created

    A->>W: Публикует
    W->>API: POST /api/v1/admin/opportunities/{id}/publish
    API->>C: publish(id)
    C->>C: validate required fields
    alt Валидация не пройдена
        C-->>API: 422 VALIDATION_ERROR
        API-->>W: 422 + список полей
    else Валидация пройдена
        C->>DB: status = PUBLISHED
        C->>DB: catalogVersion++
        C-->>API: published
        API->>AUD: record publish
        API-->>W: 200 OK
    end
```

**Следствие:** `catalogVersion` меняется, снимки рекомендаций становятся устаревшими и пересчитываются при следующем запросе.

---

## 5. Изменение профиля и инвалидация рекомендаций

```mermaid
sequenceDiagram
    autonumber
    actor U as Student
    participant W as Web SPA
    participant API as Profile API
    participant P as Profile
    participant DB as PostgreSQL
    participant R as Recommendation

    U->>W: Добавляет навык
    W->>API: POST /api/v1/me/skills
    API->>P: addSkill(userId, skillId, level)
    P->>DB: INSERT user_skill
    P->>DB: profileVersion++
    P-->>API: skill
    API-->>W: 201 Created

    U->>W: Открывает рекомендации
    W->>API: GET /api/v1/me/recommendations
    API->>R: getRecommendations(userId)
    R->>DB: Сравнить profileVersion снимка
    alt Версия изменилась
        R->>R: Пересчитать рекомендации
    end
    R-->>API: Актуальный результат
    API-->>W: 200 OK
```

**Принцип:** версии — единственный механизм инвалидации; точечные флаги и ручные сбросы не нужны.
