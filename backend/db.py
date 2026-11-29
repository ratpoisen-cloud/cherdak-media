"""Модуль инициализации и работы с SQLite базой данных Чердак Медиа."""

import hashlib
import json
import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT_DIR = Path(__file__).resolve().parent.parent
DB_PATH = ROOT_DIR / "data" / "cherdak.db"
SCHEMA_PATH = Path(__file__).resolve().parent / "schema.sql"
EXPORT_JSON_PATH = ROOT_DIR / "data" / "articles.json"


def get_connection(db_path: Path = DB_PATH) -> sqlite3.Connection:
    """Возвращает подключение к SQLite с включённым Row-фабрикатором."""
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    return conn


def init_db(db_path: Path = DB_PATH) -> Path:
    """Создаёт таблицы в SQLite по схеме schema.sql."""
    schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")
    with get_connection(db_path) as conn:
        conn.executescript(schema_sql)
    return db_path


def compute_content_hash(title: str, paragraphs: List[str]) -> str:
    """Вычисляет нормализованный SHA-256 хеш текста для поиска дублей между ТГ и IG."""
    normalized = " ".join([title] + paragraphs).lower().strip()
    normalized = " ".join(normalized.split())
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def upsert_article(article: Dict[str, Any], db_path: Path = DB_PATH) -> bool:
    """
    Добавляет или обновляет статью в БД.
    Возвращает True, если запись добавлена/обновлена, и False, если найден дубль по content_hash.
    """
    paragraphs = article.get("body", [])
    content_hash = compute_content_hash(article["title"], paragraphs)

    with get_connection(db_path) as conn:
        existing_hash = conn.execute(
            "SELECT id, source, external_id FROM articles WHERE content_hash = ?",
            (content_hash,),
        ).fetchone()

        if existing_hash and (
            existing_hash["source"] != article["source"]
            or existing_hash["external_id"] != article["external_id"]
        ):
            # Дубль с другой площадки уже есть в базе — не плодим копию
            return False

        conn.execute(
            """
            INSERT INTO articles (
                external_id, source, source_url, rubric, title, excerpt,
                body_json, quote, author, image_url, rating, read_time_min,
                published_at, content_hash
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(source, external_id) DO UPDATE SET
                title = excluded.title,
                excerpt = excluded.excerpt,
                body_json = excluded.body_json,
                quote = excluded.quote,
                rubric = excluded.rubric,
                image_url = excluded.image_url,
                read_time_min = excluded.read_time_min,
                content_hash = excluded.content_hash
            """,
            (
                article["external_id"],
                article["source"],
                article.get("source_url"),
                article.get("rubric", "Литература"),
                article["title"],
                article["excerpt"],
                json.dumps(paragraphs, ensure_ascii=False),
                article.get("quote"),
                article.get("author", "Редакция Чердака"),
                article.get("image_url"),
                article.get("rating"),
                int(article.get("read_time_min", 5)),
                article["published_at"],
                content_hash,
            ),
        )
    return True


BRAND_FALLBACK_IMAGES = [
    "brand/Vintage_Victorian_ink_engraving_illustration_fine_dark_charc.jpg",
    "brand/Vintage_19th-century_book_engraving_illustration_fine_dark_c.jpg",
    "brand/Wide_minimalist_editorial_illustration_of_a_cozy_Victorian_a (1).jpg",
    "brand/Minimalist_flat_editorial_illustration_of_an_open_antique_Vi (1).jpg",
    "brand/Minimalist_flat_editorial_illustration_of_an_ornate_antique (1).jpg",
]


def export_articles_json(
    db_path: Path = DB_PATH, output_path: Path = EXPORT_JSON_PATH, limit: int = 50
) -> int:
    """Экспортирует статьи из SQLite в data/articles.json для фронтенда."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with get_connection(db_path) as conn:
        rows = conn.execute(
            """
            SELECT id, external_id, source, source_url, rubric, title, excerpt,
                   body_json, quote, author, image_url, rating, read_time_min, published_at
            FROM articles
            ORDER BY published_at DESC, id DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()

    items = []
    for idx, row in enumerate(rows):
        fallback_img = BRAND_FALLBACK_IMAGES[idx % len(BRAND_FALLBACK_IMAGES)]
        items.append(
            {
                "id": f"db-{row['id']}",
                "externalId": row["external_id"],
                "source": row["source"],
                "sourceUrl": row["source_url"],
                "rubric": row["rubric"],
                "title": row["title"],
                "excerpt": row["excerpt"],
                "body": json.loads(row["body_json"]),
                "quote": row["quote"],
                "author": row["author"],
                "image": row["image_url"] or fallback_img,
                "rating": row["rating"],
                "readTime": f"{row['read_time_min']} мин",
                "date": row["published_at"][:10],
            }
        )

    output_path.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
    return len(items)
