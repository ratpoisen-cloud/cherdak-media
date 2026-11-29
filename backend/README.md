# Бэкенд и парсер Telegram для «Чердак Медиа»

## Структура
- `backend/schema.sql` — схема SQLite (таблицы `articles` и `bookshelf`, индексы и дедупликация по `content_hash` и `(source, external_id)`). Совместима с PostgreSQL / Supabase.
- `backend/db.py` — инициализация БД, `upsert_article` с проверкой дублей и экспорт в `data/articles.json`.
- `backend/telegram_parser.py` — парсер Telegram без сторонних библиотек (только стандартная библиотека Python 3).
- `data/cherdak.db` — локальная база данных SQLite.
- `data/articles.json` — выгруженная лента статей в JSON для фронтенда.

## Как запустить парсер

### 1. Публичный Telegram-канал (без токена бота)
```bash
python3 backend/telegram_parser.py --channel your_channel_username
```
Скрипт загрузит ленту `https://t.me/s/your_channel_username`, разобьёт посты на заголовок, анонс и абзацы, автоматически определит рубрику (`Литература`, `История`, `Рецензии`) по ключевым словам/хештегам, сохранит записи в `data/cherdak.db` и обновит `data/articles.json`.

### 2. Через Telegram Bot API (если канал закрытый или нужен поток обновлений)
Добавьте бота администратором в канал, затем запустите:
```bash
TELEGRAM_BOT_TOKEN="123456:ABC..." python3 backend/telegram_parser.py
```

### 3. Тестовое наполнение БД
```bash
python3 backend/telegram_parser.py --seed-demo
```

## Перенос на Supabase (PostgreSQL)
Схема `backend/schema.sql` легко переносится в Supabase SQL Editor: достаточно заменить `INTEGER PRIMARY KEY AUTOINCREMENT` на `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` и `datetime('now')` на `now()`.
