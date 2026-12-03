from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET

from scripts import update_injury_news as news


NOW = datetime(2026, 12, 3, 6, tzinfo=timezone.utc)
SUZUKI = {"id": "zion-suzuki", "name": "鈴木 彩艶"}
DOAN = {"id": "ritsu-doan", "name": "堂安 律"}
SAME_SURNAME = "U-15日本女子代表、GK佐藤次美を追加招集 GK鈴木智菜は怪我のため離脱"
RECYCLED = "鈴木彩艶、骨折で長期離脱の影響は？ 日本代表とパルマのセリエA残留にどう響くのか #エキスパートトピ"
CURRENT = "堂安律が負傷でドルトムント戦欠場"


def feed(*rows):
    root = ET.Element("rss")
    channel = ET.SubElement(root, "channel")
    for index, (title, date) in enumerate(rows):
        item = ET.SubElement(channel, "item")
        ET.SubElement(item, "title").text = title
        ET.SubElement(item, "source").text = "Fixture publisher"
        ET.SubElement(item, "link").text = f"https://news.google.com/rss/articles/fixture-{index}"
        ET.SubElement(item, "pubDate").text = format_datetime(date)
    return ET.tostring(root)


class InjuryNewsTest(unittest.TestCase):
    def test_namesake_and_known_recycled_story_rejected_not_a_new_suzuki_headline(self):
        current_suzuki = "鈴木彩艶が負傷から復帰"
        with patch.object(news, "fetch", return_value=feed(
                (SAME_SURNAME, NOW), (RECYCLED, NOW), (current_suzuki, NOW))):
            rows = news.headlines(SUZUKI, NOW, [], {})
        self.assertEqual([row["title"] for row in rows], [current_suzuki])

    def test_valid_dated_full_name_headline_remains(self):
        with patch.object(news, "fetch", return_value=feed((CURRENT, NOW))):
            rows = news.headlines(DOAN, NOW, [], {})
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["playerId"], "ritsu-doan")
        self.assertEqual(rows[0]["publishedAt"], NOW.isoformat())

    def test_relisted_identical_title_does_not_reset_date(self):
        old = NOW - timedelta(days=20)
        prior = {"items": [{"playerId": DOAN["id"], "publishedAt": old.isoformat(), "title": CURRENT}]}
        history = news.load_history(prior, NOW)
        with patch.object(news, "fetch", return_value=feed((CURRENT, NOW))):
            self.assertEqual(news.headlines(DOAN, NOW, [], history), [])
        self.assertEqual(history[news.headline_key(DOAN["id"], CURRENT)], old.isoformat())

    def test_feed_order_cannot_revive_older_copy(self):
        with patch.object(news, "fetch", return_value=feed(
                (CURRENT, NOW), (CURRENT, NOW - timedelta(days=20)))):
            self.assertEqual(news.headlines(DOAN, NOW, [], {}), [])

    def test_main_writes_filtered_data_and_preserves_earliest_dates(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "news.json"
            output.write_text(json.dumps({"items": []}), encoding="utf-8")
            with patch.object(news, "OUTPUT", output), patch.object(news, "players", return_value=[SUZUKI, DOAN]), \
                    patch.object(news, "fetch", return_value=feed(
                        (SAME_SURNAME, NOW), (RECYCLED, NOW), (CURRENT, NOW))), \
                    patch.object(news, "sleep"), patch.object(news, "datetime", wraps=datetime) as clock:
                clock.now.return_value = NOW
                self.assertEqual(news.main(), 0)
            payload = json.loads(output.read_text(encoding="utf-8"))
        self.assertEqual([row["title"] for row in payload["items"]], [CURRENT])
        self.assertEqual(payload["earliestFeedDates"], {news.headline_key(DOAN["id"], CURRENT): NOW.isoformat()})


if __name__ == "__main__":
    unittest.main()
