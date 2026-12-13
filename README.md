# Study AI 2

Бесплатная учебная платформа с ИИ-помощником. Проект развивается поэтапно.

## Текущая структура

- `src/` — React + TypeScript frontend (публикуется на GitHub Pages).
- `backend/` — FastAPI backend.
- PostgreSQL — основная база данных.
- Redis — кэш и инфраструктура фоновых задач.
- `docker-compose.yml` — локальный запуск backend, PostgreSQL и Redis.

## Локальный запуск backend

Требуется Docker Desktop.

1. Скопируй `.env.example` в `.env`.
2. При необходимости измени локальный пароль в `.env` и в `DATABASE_URL`.
3. Выполни:

```bash
docker compose up --build
```

API: http://localhost:8000  
Документация API: http://localhost:8000/docs  
Проверка состояния: http://localhost:8000/api/health

## Важно

GitHub Pages размещает только статический frontend. Он не запускает FastAPI, PostgreSQL или Redis. Для круглосуточной работы backend потребуется отдельный облачный сервер/VPS. Секреты и AI API-ключи нельзя помещать во frontend или коммитить в Git.

Пока подключены только базовые инфраструктурные компоненты и health-check. Авторизация, модели данных, AI-провайдеры и учебные функции будут добавляться отдельными проверяемыми этапами.
