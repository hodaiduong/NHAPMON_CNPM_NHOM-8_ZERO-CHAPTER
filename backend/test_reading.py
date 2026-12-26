"""Offline tests for public reader endpoints."""
import os
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

with patch.dict(os.environ, SUPABASE_URL="https://example.supabase.co", SUPABASE_KEY="test"):
    from flask import Flask
    from routes.reading import asset, reading


class ReaderTest(unittest.TestCase):
    def setUp(self):
        app = Flask(__name__)
        app.register_blueprint(reading)
        self.client = app.test_client()
        self.db = MagicMock()
        self.mock = patch("routes.reading.get_supabase", return_value=self.db)
        self.mock.start()
        self.addCleanup(self.mock.stop)

    def test_chapters_are_ordered_and_filtered(self):
        query = self.db.table.return_value
        query.select.return_value = query
        query.eq.return_value = query
        query.order.return_value = query
        query.execute.return_value = SimpleNamespace(data=[
            {"id": 8, "title": "Mở đầu", "chapter_number": 1}
        ])
        response = self.client.get("/api/stories/3/chapters")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json[0]["storyId"], 3)
        query.eq.assert_any_call("story_id", 3)
        query.eq.assert_any_call("visibility", "published")
        query.order.assert_called_once_with("chapter_number")

    def test_missing_chapter(self):
        query = self.db.table.return_value
        query.select.return_value = query
        query.eq.return_value = query
        query.execute.return_value = SimpleNamespace(data=[])
        self.assertEqual(self.client.get("/api/chapters/99").status_code, 404)

    def test_chapter_content(self):
        chapter = MagicMock()
        pages = MagicMock()
        self.db.table.side_effect = lambda name: chapter if name == "chapters" else pages
        chapter.select.return_value = chapter
        chapter.eq.return_value = chapter
        chapter.execute.return_value = SimpleNamespace(data=[{"id": 8}])
        pages.select.return_value = pages
        pages.eq.return_value = pages
        pages.order.return_value = pages
        pages.execute.return_value = SimpleNamespace(data=[
            {"page_type": "text", "content": "Xin chào", "page_number": 1},
            {"page_type": "image", "content": "https://cdn.example.com/p2.jpg", "page_number": 2},
        ])
        response = self.client.get("/api/chapters/8")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["text"], "Xin chào")
        self.assertEqual(response.json["pages"], ["https://cdn.example.com/p2.jpg"])
        self.assertEqual(len(response.json["items"]), 2)
        self.assertEqual(response.json["items"][1]["page_type"], "image")
        pages.eq.assert_any_call("chapter_id", 8)

    def test_asset_resolves_default_story_covers_bucket_and_aliases(self):
        with patch.dict(os.environ, {"SUPABASE_PUBLIC_BUCKET": ""}, clear=False):
            self.assertIsNone(asset(None))
            self.assertIsNone(asset("   "))
            self.assertEqual(asset("https://cdn.example.com/a.jpg"), "https://cdn.example.com/a.jpg")
            self.assertTrue(asset("sodo.png").endswith("/storage/v1/object/public/story-covers/sodo.png"))
            self.assertTrue(asset("story-covers/sodo.png").endswith("/storage/v1/object/public/story-covers/sodo.png"))
            self.assertTrue(asset("tayduki.png").endswith("/storage/v1/object/public/story-covers/tayduki.jpg"))


if __name__ == "__main__":
    unittest.main()