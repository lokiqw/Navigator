# Диаграммы: компоненты и модули

**Проект:** T-Via
**Фаза:** 2 — системная архитектура

---

## 1. Карта модулей backend

```mermaid
flowchart TB
    subgraph Entry["Точка входа"]
        App["AppModule<br/>NestJS"]
    end

    subgraph Foundation["Фундамент"]
        Platform["Platform<br/>config, Prisma, logging, errors"]
        Audit["Audit<br/>append-only журнал"]
        Notification["Notification<br/>SMTP, шаблоны"]
    end

    subgraph Identity["Identity"]
        Auth["AuthService<br/>registration, login, tokens"]
        Users["UserDirectory<br/>профиль аккаунта"]
        Consent["ConsentService<br/>согласия и возраст"]
    end

    subgraph Profile["Profile"]
        ProfileSvc["ProfileService<br/>CRUD и полнота"]
        ProfileSnap["ProfileQueryService<br/>снимок для рекомендаций"]
    end

    subgraph Catalog["Catalog"]
        CatalogQ["CatalogQueryService<br/>поиск и карточки"]
        CatalogA["CatalogAdminService<br/>CRUD и публикация"]
        Dict["DictionaryService<br/>справочники"]
    end

    subgraph Goal["Goal"]
        GoalSvc["GoalService<br/>цели и основная цель"]
    end

    subgraph Recommendation["Recommendation"]
        RecSvc["RecommendationService<br/>оркестрация"]
        RecEngine["RecommendationEngine<br/>чистые правила"]
        Gap["GapAnalysisService<br/>разрывы"]
    end

    subgraph Roadmap["Roadmap"]
        RoadSvc["RoadmapService<br/>генерация и пересборка"]
        RoadEngine["RoadmapEngine<br/>задачи и зависимости"]
        Progress["ProgressService<br/>прогресс"]
    end

    subgraph ReadModels["Read models"]
        Dashboard["Dashboard<br/>сводка"]
        AdminOverview["Admin Overview<br/>метрики"]
    end

    subgraph Ops["Операции"]
        Account["Account Lifecycle<br/>экспорт и удаление"]
        Jobs["Jobs<br/>архивация, purge, пересчёт"]
    end

    App --> Identity
    App --> Profile
    App --> Catalog
    App --> Goal
    App --> Recommendation
    App --> Roadmap
    App --> Dashboard
    App --> AdminOverview
    App --> Account
    App --> Jobs

    Identity --> Platform
    Identity --> Audit
    Identity --> Notification
    Profile --> Platform
    Profile --> Audit
    Profile --> Identity
    Profile --> Catalog
    Catalog --> Platform
    Catalog --> Audit
    Catalog --> Identity
    Goal --> Platform
    Goal --> Audit
    Goal --> Identity
    Goal --> Catalog
    Recommendation --> Platform
    Recommendation --> Profile
    Recommendation --> Catalog
    Recommendation --> Goal
    Roadmap --> Platform
    Roadmap --> Audit
    Roadmap --> Identity
    Roadmap --> Goal
    Roadmap --> Profile
    Roadmap --> Catalog
    Roadmap --> Recommendation
    Dashboard --> Platform
    Dashboard --> Goal
    Dashboard --> Roadmap
    Dashboard --> Recommendation
    Dashboard --> Catalog
    Dashboard --> Profile
    AdminOverview --> Platform
    AdminOverview --> Catalog
    AdminOverview --> Identity
    AdminOverview --> Recommendation
    Account --> Platform
    Account --> Identity
    Account --> Profile
    Account --> Goal
    Account --> Roadmap
    Account --> Recommendation
    Jobs --> Platform
    Jobs --> Catalog
    Jobs --> Identity
    Jobs --> Recommendation
```

Стрелка означает «зависит от». Циклов нет; модули нижнего уровня не знают о модулях верхнего.

---

## 2. Слои внутри модуля

```mermaid
flowchart TB
    subgraph API["API layer"]
        Controller["Controllers<br/>HTTP, guards, DTO"]
        Presenter["Presenters<br/>domain → response"]
    end

    subgraph Application["Application layer"]
        UseCase["Application services<br/>use cases, transactions"]
        Policy["Access policy<br/>ownership, roles"]
    end

    subgraph Domain["Domain layer"]
        Entity["Entities and value objects"]
        DomainService["Domain services<br/>pure rules"]
    end

    subgraph Infra["Infrastructure"]
        Repo["Prisma repositories"]
        Adapter["Adapters<br/>SMTP, clock, id"]
    end

    Controller --> UseCase
    Presenter --> Controller
    UseCase --> Policy
    UseCase --> Entity
    UseCase --> DomainService
    UseCase --> Repo
    Repo --> DB[("PostgreSQL")]
    UseCase --> Adapter
```

**Правило:** доменный слой не импортирует NestJS, Prisma и переменные окружения. Это позволяет тестировать рекомендации и траектории на чистых данных.

---

## 3. Frontend-компоненты верхнего уровня

```mermaid
flowchart TB
    subgraph Shell["App shell"]
        Router["React Router<br/>protected routes"]
        Session["SessionProvider<br/>текущий пользователь"]
        Layout["AppLayout / AdminLayout"]
    end

    subgraph Data["Работа с данными"]
        Query["TanStack Query<br/>server state"]
        ApiClient["Typed API client<br/>ошибки, requestId"]
        Contracts["packages/contracts<br/>Zod-схемы"]
    end

    subgraph Features["Функциональные модули"]
        AuthUI["Auth"]
        ProfileUI["Profile"]
        CatalogUI["Catalog"]
        RecUI["Recommendations"]
        RoadmapUI["Roadmap"]
        ProgressUI["Dashboard"]
        AdminUI["Admin"]
    end

    subgraph Design["Дизайн-система"]
        Tokens["CSS variables<br/>#FFDD2D / #FFFFFF / #000000"]
        UIKit["UI kit<br/>Button, Input, Card, Table"]
        Tailwind["Tailwind CSS"]
    end

    Router --> Layout
    Layout --> Features
    Features --> Query
    Query --> ApiClient
    ApiClient --> Contracts
    Features --> UIKit
    UIKit --> Tokens
    UIKit --> Tailwind
    Session --> Router
```

**Решения:**
- Серверное состояние — TanStack Query; глобального клиентского стора нет.
- Сессия — React Context; access-токен хранится в памяти.
- Формы — React Hook Form + Zod из общего пакета контрактов.
- UI-библиотека своя, на Tailwind и design tokens, без MUI/AntD.

---

## 4. Поток запроса рекомендаций

```mermaid
flowchart LR
    UI["Recommendations page"]
    API["RecommendationController"]
    Cache{"Снимок актуален?"}
    Snap["Сохранённый снимок"]
    Engine["RecommendationEngine"]
    P["Profile snapshot"]
    G["Goal snapshots"]
    C["Catalog candidates"]
    DB[("PostgreSQL")]

    UI --> API
    API --> Cache
    Cache -->|"да"| Snap
    Cache -->|"нет"| P
    API --> P
    API --> G
    API --> C
    P --> Engine
    G --> Engine
    C --> Engine
    Engine --> DB
    Engine --> UI
    Snap --> UI
```

**Ключ актуальности:** `profileVersion + goalVersion + catalogVersion + ruleVersion`. Если все совпали — расчёт не выполняется.
