# Журнал работ на строительном объекте

full-stack приложение для учёта выполненных работ на объекте. Прораб может добавить запись, отредактировать её, удалить и отфильтровать журнал по диапазону дат.

## Что внутри

- `client` — React + TypeScript + Vite
- `server` — Node.js + Express + TypeScript
- `PostgreSQL` — основное хранилище данных

## Почему такой стек

- `React + TypeScript` быстро даёт аккуратный интерактивный интерфейс и хорошо подходит под требование ТЗ.
- `Express + TypeScript` достаточно лёгкий для тестового задания: без лишней инфраструктуры, но с понятным API и строгой типизацией.
- `PostgreSQL` хорошо подходит для учёта табличных данных.


## Функциональность

- список записей журнала
- фильтр по дате `с` / `по`
- сортировка по дате
- добавление записи с валидацией
- редактирование существующей записи
- удаление записи
- справочник видов работ через выпадающий список

## Быстрый запуск

### Вариант 1. Через Docker Compose

Для Docker-варианта нужен только один `env`-файл: корневой `.env`.

1. В корне проекта создайте `.env` по образцу `.env.example`.
2. Укажите свои значения `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT`, `API_PORT`, `WEB_PORT`, `VITE_API_BASE_URL`.
3. Запустите из корня проекта:

```bash
docker compose up --build
```

`server/.env` и `client/.env` для Docker-варианта не нужны и не используются.

После запуска:

- фронтенд: `http://localhost:<WEB_PORT>`
- API: `http://localhost:<API_PORT>/api`

### Вариант 2. Локально без Docker

1. Подними PostgreSQL. Базу `construction_work_log` backend создаст сам при первом старте, если у пользователя `postgres` есть право на создание БД.
2. В `server` и `client` установи зависимости:

```bash
cd server && npm install
cd ../client && npm install
```

3. При необходимости создай `server/.env` по образцу `server/.env.example` и задай параметры базы и порта API.
4. Запусти backend:

```bash
cd server
npm run dev
```

По умолчанию локальный запуск уже настроен через `server/.env.defaults`, но любые значения можно переопределить в `server/.env`.

Поддерживаются:

- `PORT` — порт backend
- `DB_HOST` — хост PostgreSQL
- `DB_PORT` — порт PostgreSQL
- `DB_NAME` — имя БД
- `DB_USER` — пользователь БД
- `DB_PASSWORD` — пароль БД
- `DATABASE_URL` — полная строка подключения, если удобнее задать её одной переменной

5. В другом терминале при необходимости создай `client/.env` по образцу `client/.env.example` и задайте адрес API.
6. Запусти frontend:

```bash
cd client
npm run dev
```

Поддерживается:

- `VITE_API_BASE_URL` — адрес backend API, например `http://localhost:4000/api`

## Конфигурация

### Docker Compose

Для Docker Compose используется только корневой `.env`.

Через него можно задать:

- `POSTGRES_DB` — имя БД в контейнере PostgreSQL
- `POSTGRES_USER` — пользователь PostgreSQL
- `POSTGRES_PASSWORD` — пароль PostgreSQL
- `POSTGRES_PORT` — внешний порт PostgreSQL
- `API_PORT` — порт backend
- `WEB_PORT` — порт frontend
- `VITE_API_BASE_URL` — URL API, который будет зашит во frontend при docker-сборке

### Локальный backend

`server/.env` нужен только для локального запуска backend без Docker.

Через `server/.env` можно задать:

- `PORT`
- `DB_HOST`
- `DB_PORT`
- `DB_NAME`
- `DB_USER`
- `DB_PASSWORD`
- `DATABASE_URL`

### Локальный frontend

`client/.env` нужен только для локального запуска frontend без Docker.

Через `client/.env` можно задать:

- `VITE_API_BASE_URL`

## API

Основные эндпоинты:

- `GET /api/work-types` — получить справочник видов работ
- `GET /api/work-logs?dateFrom=YYYY-MM-DD&dateTo=YYYY-MM-DD` — получить журнал
- `POST /api/work-logs` — создать запись
- `PUT /api/work-logs/:id` — обновить запись
- `DELETE /api/work-logs/:id` — удалить запись

## Структура данных

Запись журнала содержит:

- дату выполнения
- вид работ
- объём
- единицу измерения
- ФИО исполнителя
- комментарий

При старте API автоматически:

- создаёт таблицы, если их ещё нет
- наполняет справочник базовыми видами работ
