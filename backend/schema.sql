-- Схема базы данных для агрегатора «Чердак Медиа» (SQLite)
-- Совместима по структуре с PostgreSQL / Supabase

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS articles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    external_id TEXT NOT NULL,           -- ID поста в Telegram (например, "cherdak_media/142") или Instagram
    source TEXT NOT NULL CHECK (source IN ('Telegram', 'Instagram')),
    source_url TEXT,                     -- Прямая ссылка на оригинальный пост
    rubric TEXT NOT NULL DEFAULT 'Литература' CHECK (rubric IN ('Литература', 'История', 'Рецензии')),
    title TEXT NOT NULL,
    excerpt TEXT NOT NULL,
    body_json TEXT NOT NULL,             -- JSON-массив абзацев статьи
    quote TEXT,
    author TEXT NOT NULL DEFAULT 'Редакция Чердака',
    image_url TEXT,
    rating TEXT,                         -- Оценка редакции для рецензий (например, "8.9")
    read_time_min INTEGER NOT NULL DEFAULT 5,
    published_at TEXT NOT NULL,          -- ISO 8601 дата публикации
    content_hash TEXT NOT NULL,          -- SHA-256 хеш текста для дедупликации между ТГ и IG
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (source, external_id)
);

CREATE INDEX IF NOT EXISTS idx_articles_rubric ON articles (rubric);
CREATE INDEX IF NOT EXISTS idx_articles_published_at ON articles (published_at DESC);
CREATE INDEX IF NOT EXISTS idx_articles_content_hash ON articles (content_hash);

CREATE TABLE IF NOT EXISTS bookshelf (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    rating TEXT NOT NULL,
    cover_bg TEXT NOT NULL DEFAULT '#FFFFFF',
    cover_text TEXT NOT NULL DEFAULT '#222021',
    accent_line TEXT NOT NULL DEFAULT '#D8B4B8',
    article_id INTEGER REFERENCES articles(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
