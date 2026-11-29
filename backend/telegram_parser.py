#!/usr/bin/env python3
"""
Парсер Telegram-канала для агрегатора «Чердак Медиа».

Поддерживает два режима без сторонних зависимостей:
1. Публичный веб-предпросмотр канала: python3 backend/telegram_parser.py --channel your_channel
2. Telegram Bot API (для каналов, где добавлен бот): python3 backend/telegram_parser.py --bot-token <TOKEN>
3. Тестовое наполнение БД: python3 backend/telegram_parser.py --seed-demo
"""

import argparse
import html
import json
import math
import os
import re
import urllib.request
from datetime import datetime
from typing import Any, Dict, List, Optional

from db import export_articles_json, init_db, upsert_article

RUBRIC_KEYWORDS = {
    "Рецензии": ["рецензия", "#рецензия", "обзор книги", "оценка", "прочитал", "новинка"],
    "История": ["история", "#история", "архив", "век", "письма", "хроника", "усадьб"],
    "Литература": ["литература", "#литература", "роман", "поэзия", "стихи", "писатель", "очерк"],
}


def detect_rubric(text: str) -> str:
    """Определяет рубрику статьи по хештегам и ключевым словам."""
    lower = text.lower()
    for rubric, keywords in RUBRIC_KEYWORDS.items():
        if any(kw in lower for kw in keywords):
            return rubric
    return "Литература"


def estimate_read_time(text: str) -> int:
    """Оценивает время чтения в минутах (исходя из ~180 слов в минуту)."""
    words = len(text.split())
    return max(1, math.ceil(words / 180))


def truncate_words(text: str, max_len: int) -> str:
    """Обрезает строку по границе слова без разрыва слов посередине."""
    if len(text) <= max_len:
        return text
    cut = text[:max_len].rsplit(" ", 1)[0].rstrip(" ,;:-—")
    return (cut or text[:max_len]) + "…"


def split_post_content(raw_text: str) -> Dict[str, Any]:
    """
    Умное выделение заголовка, анонса и тела статьи из поста Telegram:
    - Если первая строка короткая (<= 85 симв.) и есть продолжение — это настоящий заголовок.
    - Если первая строка длинная (обычный пост без заголовка) — берём короткий заголовок
      из первого предложения/первых слов, а весь текст целиком оставляем в body.
    """
    cleaned_lines = []
    for line in raw_text.splitlines():
        line = re.sub(r"[\u200b-\u200d\ufeff]", "", line).strip()
        if not line or re.fullmatch(r"[-_=*—–·•\s]+", line):
            continue
        cleaned_lines.append(line)

    if not cleaned_lines:
        return {"title": "Без заголовка", "excerpt": "", "body": []}

    first = re.sub(r"^#+\s*", "", cleaned_lines[0])
    has_more = len(cleaned_lines) > 1

    if has_more and len(first) <= 85:
        # Случай 1: у поста есть явный короткий заголовок
        title = first
        body = cleaned_lines[1:]
    else:
        # Случай 2: пост начинается сразу с основного текста
        first_sentence = re.split(r"(?<=[.!?…])\s+", first, maxsplit=1)[0]
        if 12 <= len(first_sentence) <= 75:
            title = first_sentence
        else:
            title = truncate_words(first, 68)
        body = cleaned_lines

    excerpt = truncate_words(" ".join(body), 165)
    return {"title": title, "excerpt": excerpt, "body": body}


def strip_html_tags(fragment: str) -> str:
    """Преобразует HTML поста Telegram в чистый текст с переносами строк."""
    text = re.sub(r"<br\s*/?>", "\n", fragment, flags=re.IGNORECASE)
    text = re.sub(r"</p>|</div>", "\n", text, flags=re.IGNORECASE)
    text = re.sub(r"<[^>]+>", "", text)
    text = html.unescape(text)
    text = re.sub(r"[\u200b-\u200d\ufeff]", "", text)
    return text.strip()


def fetch_public_channel(channel: str) -> List[Dict[str, Any]]:
    """Скачивает и парсит публичную ленту канала https://t.me/s/<channel>."""
    channel_clean = channel.lstrip("@").strip()
    url = f"https://t.me/s/{channel_clean}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"
        },
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        page_html = resp.read().decode("utf-8", errors="replace")

    post_blocks = re.split(r'(?=<div class="tgme_widget_message_wrap)', page_html)
    articles: List[Dict[str, Any]] = []

    for block in post_blocks:
        post_match = re.search(r'data-post="([^"]+)"', block)
        text_match = re.search(
            r'<div class="tgme_widget_message_text[^"]*"[^>]*>(.*?)</div>',
            block,
            flags=re.DOTALL,
        )
        if not post_match or not text_match:
            continue

        external_id = post_match.group(1)
        clean_text = strip_html_tags(text_match.group(1))
        if len(clean_text) < 40:
            continue

        date_match = re.search(r'datetime="([^"]+)"', block)
        published_at = date_match.group(1) if date_match else datetime.utcnow().isoformat()

        img_match = re.search(
            r"tgme_widget_message_photo_wrap[^>]*style=\"[^\"]*background-image:url\('([^']+)'\)",
            block,
        )
        image_url = img_match.group(1) if img_match else None

        parsed = split_post_content(clean_text)
        articles.append(
            {
                "external_id": external_id,
                "source": "Telegram",
                "source_url": f"https://t.me/{external_id}",
                "rubric": detect_rubric(clean_text),
                "title": parsed["title"],
                "excerpt": parsed["excerpt"],
                "body": parsed["body"],
                "image_url": image_url,
                "read_time_min": estimate_read_time(clean_text),
                "published_at": published_at,
            }
        )

    return articles


def fetch_via_bot_api(bot_token: str) -> List[Dict[str, Any]]:
    """Получает новые посты канала через Telegram Bot API (getUpdates)."""
    url = f"https://api.telegram.org/bot{bot_token}/getUpdates?allowed_updates=[\"channel_post\",\"edited_channel_post\"]"
    with urllib.request.urlopen(url, timeout=15) as resp:
        payload = json.loads(resp.read().decode("utf-8"))

    if not payload.get("ok"):
        raise RuntimeError(f"Ошибка Telegram Bot API: {payload}")

    articles: List[Dict[str, Any]] = []
    for update in payload.get("result", []):
        post = update.get("channel_post") or update.get("edited_channel_post")
        if not post:
            continue

        raw_text = post.get("text") or post.get("caption") or ""
        if len(raw_text.strip()) < 40:
            continue

        chat = post.get("chat", {})
        username = chat.get("username") or str(chat.get("id", "channel"))
        msg_id = post["message_id"]
        external_id = f"{username}/{msg_id}"
        published_at = datetime.utcfromtimestamp(post["date"]).isoformat()

        parsed = split_post_content(raw_text)
        articles.append(
            {
                "external_id": external_id,
                "source": "Telegram",
                "source_url": f"https://t.me/{external_id}" if chat.get("username") else None,
                "rubric": detect_rubric(raw_text),
                "title": parsed["title"],
                "excerpt": parsed["excerpt"],
                "body": parsed["body"],
                "read_time_min": estimate_read_time(raw_text),
                "published_at": published_at,
            }
        )
    return articles


def seed_demo_articles() -> List[Dict[str, Any]]:
    """Возвращает тестовые посты в формате Telegram для локальной проверки БД."""
    return [
        {
            "external_id": "cherdak_media/101",
            "source": "Telegram",
            "source_url": "https://t.me/cherdak_media/101",
            "rubric": "Литература",
            "title": "Забытые черновики Серебряного века: что прятали в сундуках эмигранты первой волны",
            "excerpt": "История чемоданов, перевязанных бечёвкой, тайных дневников и писем, которые вывозили из Петрограда в Берлин и Париж.",
            "body": [
                "Осенью 1922 года на перронах чемоданы проверяли особенно тщательно. Но среди сменного белья почти в каждом багаже лежали тонкие тетради в коленкоровых переплётах.",
                "Для многих уезжавших эта бумажная память была единственным способом не оборвать нить с языком."
            ],
            "quote": "Бумага, пережившая три границы, всегда хранит больше, чем печатное собрание сочинений.",
            "author": "Анна Крылова",
            "image_url": "https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=1000&q=80",
            "read_time_min": 12,
            "published_at": "2026-11-28T18:00:00",
        },
        {
            "external_id": "cherdak_media/102",
            "source": "Telegram",
            "source_url": "https://t.me/cherdak_media/102",
            "rubric": "Рецензии",
            "title": "«Зимнее солнцестояние» — тихий роман о памяти, который хочется читать при свете лампы",
            "excerpt": "Разбираем главную переводную новинку сезона: почему неспешная проза снова побеждает сюжетные триллеры.",
            "body": [
                "Редко встречается роман, в котором внешне почти ничего не происходит, но от каждой страницы невозможно оторваться.",
                "Вместо резких сюжетных поворотов автор предлагает вдумчивое наблюдение за тем, как память сглаживает старые обиды."
            ],
            "rating": "8.9",
            "author": "Дмитрий Орлов",
            "image_url": "https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&w=900&q=80",
            "read_time_min": 7,
            "published_at": "2026-11-21T15:30:00",
        },
    ]


def main() -> None:
    parser = argparse.ArgumentParser(description="Парсер Telegram для Чердак Медиа")
    parser.add_argument("--channel", help="Username публичного канала (например, cherdak_media)")
    parser.add_argument("--bot-token", default=os.getenv("TELEGRAM_BOT_TOKEN"), help="Токен Telegram-бота")
    parser.add_argument("--seed-demo", action="store_true", help="Заполнить БД тестовыми статьями")
    args = parser.parse_args()

    db_path = init_db()
    print(f"База данных инициализирована: {db_path}")

    fetched: List[Dict[str, Any]] = []
    if args.seed_demo:
        fetched = seed_demo_articles()
    elif args.channel:
        fetched = fetch_public_channel(args.channel)
    elif args.bot_token:
        fetched = fetch_via_bot_api(args.bot_token)
    else:
        parser.error("Укажите --channel, --bot-token или --seed-demo")

    saved_count = 0
    for article in fetched:
        if upsert_article(article, db_path=db_path):
            saved_count += 1

    exported_count = export_articles_json(db_path=db_path)
    print(f"Получено постов: {len(fetched)} | Сохранено в SQLite: {saved_count} | Экспортировано в JSON: {exported_count}")


if __name__ == "__main__":
    main()
