# Локальный запуск полной версии

На этом ПК развёрнута полная версия T-Via: React-сайт, NestJS API, PostgreSQL и локальный ИИ на Ollama.

## Быстрый старт

Дважды щёлкните `start-navigator.bat` или выполните:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-local.ps1
```

Сайт будет доступен на **http://localhost:8080/**. Первый запуск занимает до минуты: ИИ-сервис прогревает модель.

Остановка:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\stop-local.ps1
```

## Демо-доступы

| Роль | Email | Пароль |
|---|---|---|
| Школьник | `schoolchild@tvia.local` | `schoolchild12345` |
| Студент | `student@tvia.local` | `student12345` |
| Партнёр | `partner@tvia.local` | `partner12345` |
| Администратор | `admin@tvia.local` | `admin12345` |

## Что где работает

| Сервис | Адрес |
|---|---|
| Сайт (Vite preview) | http://localhost:8080/ |
| API | http://127.0.0.1:3000/api/v1 |
| ИИ-сервис | http://127.0.0.1:8010 |
| PostgreSQL | 127.0.0.1:6432, база `tvia` |

Данные PostgreSQL лежат в `.pgdata/`, логи и PID-файлы — в `.local/`. Обе папки исключены из Git.

## ИИ на странице рекомендаций

Страница «Рекомендации» запрашивает `POST /api/v1/ai/recommendation`.
NestJS берёт интересы из профиля пользователя и обращается к Python-сервису `ai-model/ai_service.py`,
который использует движок T-Via (60 правил, каталог, 1000 примеров, кэш) и модель `qwen2.5:1.5b` через Ollama.

Если Ollama или AI-сервис не запущены, страница продолжает работать и показывает рекомендации без ИИ-подсказки.

## Пересборка после изменений кода

```powershell
npm ci
npm run build -w @tvia/contracts
npm run build -w @tvia/api
npm run build -w @tvia/web
```

База:

```powershell
npm run prisma:deploy -w @tvia/api
npm run prisma:seed -w @tvia/api
npm run prisma:regions -w @tvia/api
```

## Если venv переехал

Путь к Python venv и PostgreSQL можно зафиксировать в `.local/settings.ps1`:

```powershell
$AiPython = 'C:\путь\к\venv\Scripts\python.exe'
$PgBin = 'C:\Program Files\PostgreSQL\17\bin'
```

Без этого файла скрипт сам ищет PostgreSQL 17 и Python из проекта.
На этом ПК файл `.local/settings.ps1` уже создан и указывает на существующий venv.
