# Study AI 2

Бесплатная учебная веб-платформа с ИИ-репетитором.

## Уже реализовано в коде

### Frontend
- React + TypeScript + Vite.
- Адаптивный интерфейс входа и регистрации.
- Личный кабинет.
- ИИ-чат с историей сообщений.
- Конспекты: создание, просмотр и удаление.
- Расписание учебных задач: создание, отметка выполнения и удаление.
- Генерация тестов с вариантами ответа и сохранение результатов.
- Загрузка PDF/TXT в ИИ-репетитор (извлечение текста выполняется backend).
- Счётчики учебной активности.

### Backend
- FastAPI.
- PostgreSQL + SQLAlchemy Async.
- Redis для ограничения частоты запросов.
- Регистрация, вход, JWT и хеширование паролей Argon2.
- Проверка владельца данных для личных конспектов и задач.
- ИИ-адаптеры: OpenAI-compatible API (в том числе DeepSeek, Qwen, OpenRouter, Groq и совместимые сервисы), Gemini и Anthropic.
- Понятные ответы при отсутствии конфигурации, тайм-ауте или исчерпании квоты.
- Извлечение текста из PDF и TXT.
- Проверка состояния API, PostgreSQL и Redis.

## Переменные окружения backend

Скопируй `.env.example` в `.env` и задай значения:

- `DATABASE_URL`
- `REDIS_URL`
- `JWT_SECRET_KEY` — длинный случайный секрет.
- `AI_PROVIDER` — `openai_compatible`, `gemini` или `anthropic`.
- `AI_API_KEY` — ключ провайдера хранится только на сервере.
- `AI_BASE_URL` — адрес совместимого API или кастомный адрес Anthropic.
- `AI_CHAT_MODEL` — модель выбранного провайдера.
- `AI_TIMEOUT` — тайм-аут в секундах.

Для DeepSeek/Qwen/OpenRouter/Groq укажи совместимый endpoint в `AI_BASE_URL` и нужную модель в `AI_CHAT_MODEL`. Квоты и стоимость зависят от провайдера. Автоматического перехода на платную модель нет.

## Локальный запуск

Требуется Docker Desktop.

1. Скопируй `.env.example` в `.env`.
2. Замени локальный пароль PostgreSQL и `JWT_SECRET_KEY`.
3. Выполни:

```bash
docker compose up --build
```

API: http://localhost:8000  
Swagger: http://localhost:8000/docs  
Health: http://localhost:8000/api/health

Frontend в режиме разработки:

```bash
npm install
npm run dev
```

Vite dev server: http://localhost:5173

Для frontend задай `VITE_API_BASE_URL` на адрес backend, например `https://api.example.com`. Значение встраивается в frontend при сборке и не должно содержать секретов.

## Публикация и ограничения

GitHub Pages публикует только статический frontend. Он не запускает FastAPI, PostgreSQL или Redis. Для полноценной работы с регистрацией и ИИ необходим постоянно доступный backend и база данных на облачном сервере/VPS. GitHub Actions проверяет сборку frontend и синтаксис Python backend.

Текущая конфигурация `create_all` предназначена для начального запуска. Перед production нужно подготовить и применять Alembic migrations, настроить HTTPS, резервные копии PostgreSQL, секреты хостинга, мониторинг и политику хранения данных.

**Не коммить `.env`, пароли, JWT secret или AI API keys.**


## Production deployment on a VPS

The repository includes `docker-compose.prod.yml`, `frontend.Dockerfile`, Nginx and Caddy configuration.

1. Prepare a Linux VPS with a public IP and a domain name whose DNS A/AAAA record points to that IP.
2. Allow inbound TCP ports 80 and 443 on the server firewall.
3. Clone this repository on the VPS.
4. Copy `.env.production.example` to `.env.production` and fill in the domain, strong unique database/Redis passwords, a long random JWT secret, and the AI provider settings.
5. Use alphanumeric database and Redis passwords so the connection URLs remain valid.
6. Start the production stack:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
```

Caddy obtains and renews HTTPS certificates automatically when DNS and ports are configured correctly. The API runs migrations before startup. The frontend and API are served under the same domain, so no browser-side AI secrets are needed.

A VPS and domain may have a cost. GitHub Pages remains available as a frontend preview, but it does not host the backend or database. Do not publish the filled `.env.production` file.
