import json
import re
import sqlite3
from pathlib import Path

from flask import Blueprint, abort, request, session
from werkzeug.security import check_password_hash, generate_password_hash

from database.db import get_db

api = Blueprint("web", __name__, url_prefix="/api")


@api.after_request
def private(response):
    response.headers["Cache-Control"] = "no-store"
    return response


def field(key):
    body = request.get_json()
    value = body.get(key) if isinstance(body, dict) else None
    if not isinstance(value, str) or not value.strip() or len(value) > 256:
        abort(400)
    return value if key.lower().endswith("password") else value.strip()


def name():
    value = field("name")
    if not 2 <= len(value) <= 80:
        abort(400)
    return value


def password():
    value = field("password")
    if len(value) < 8:
        abort(400)
    return generate_password_hash(value)


def user():
    row = get_db().execute(
        "SELECT MaNguoiDung id, HoTen name, TenDangNhap email FROM NGUOIDUNG WHERE MaNguoiDung=?",
        (session.get("uid"),)).fetchone()
    if not row:
        abort(401)
    return dict(row)


@api.post("/auth/register")
def register():
    email = field("email").lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        abort(400)
    try:
        with get_db() as db:
            db.execute("INSERT INTO NGUOIDUNG(TenDangNhap, HoTen, MatKhau) VALUES(?,?,?)",
                       (email, name(), password()))
    except sqlite3.IntegrityError:
        abort(409)
    return {}, 201


@api.post("/auth/login")
def login():
    row = get_db().execute("SELECT * FROM NGUOIDUNG WHERE TenDangNhap=?",
                           (field("email").lower(),)).fetchone()
    if not row or not check_password_hash(row["MatKhau"], field("password")):
        abort(401)
    session.clear()
    session["uid"] = row["MaNguoiDung"]
    return user()


@api.post("/auth/logout")
def logout():
    session.clear()
    return "", 204


@api.get("/auth/me")
@api.get("/profile")
def profile():
    return user()


@api.put("/profile")
def update():
    with get_db() as db:
        db.execute("UPDATE NGUOIDUNG SET HoTen=? WHERE MaNguoiDung=?", (name(), user()["id"]))
    return user()


@api.put("/profile/password")
def change_password():
    uid = user()["id"]
    with get_db() as db:
        old = db.execute("SELECT MatKhau FROM NGUOIDUNG WHERE MaNguoiDung=?", (uid,)).fetchone()[0]
        if not check_password_hash(old, field("oldPassword")):
            abort(403)
        db.execute("UPDATE NGUOIDUNG SET MatKhau=? WHERE MaNguoiDung=?", (password(), uid))
    return "", 204


@api.get("/favorites")
def favorites():
    return [r[0] for r in get_db().execute("SELECT story FROM favorites WHERE uid=?", (user()["id"],))]


@api.post("/favorites")
@api.delete("/favorites/<int:story>")
def favorite(story=None):
    uid = user()["id"]
    with get_db() as db:
        if story is None:
            body = request.get_json()
            story = body.get("storyId") if isinstance(body, dict) else None
            if type(story) is not int or not 0 < story < 2**53:
                abort(400)
            if not db.execute("SELECT 1 FROM TRUYEN WHERE MaTruyen=?", (story,)).fetchone():
                abort(404)
            db.execute("INSERT OR IGNORE INTO favorites VALUES(?,?)", (uid, story))
        else:
            db.execute("DELETE FROM favorites WHERE uid=? AND story=?", (uid, story))
    return "", 204


@api.get("/genres")
def genres():
    return [dict(r) for r in get_db().execute("SELECT TenTheLoai name FROM THELOAI")]


@api.get("/stories")
@api.get("/stories/<int:sid>")
def stories(sid=None):
    db = get_db()
    rows = db.execute("""
        SELECT MaTruyen id, TenTruyen title, MoTa description, AnhBia cover, TrangThai status,
          createdAt, updatedAt, (SELECT count(*) FROM CHUONG c WHERE c.MaTruyen=t.MaTruyen) totalChapters,
          (SELECT json_group_array(ButDanh) FROM TRUYEN_TACGIA JOIN TACGIA USING(MaTacGia)
           WHERE MaTruyen=t.MaTruyen) authors,
          (SELECT json_group_array(TenTheLoai) FROM TRUYEN_THELOAI JOIN THELOAI USING(MaTheLoai)
           WHERE MaTruyen=t.MaTruyen) genres
        FROM TRUYEN t WHERE ? IS NULL OR MaTruyen=? ORDER BY MaTruyen DESC""", (sid, sid))
    data = [dict(r, authors=json.loads(r["authors"]), genres=json.loads(r["genres"])) for r in rows]
    if sid is None:
        return data
    if not data:
        abort(404)
    return data[0]


@api.get("/stories/<int:sid>/chapters")
def chapters(sid):
    return [dict(r) for r in get_db().execute(
        "SELECT MaChuong id, SoChuong number FROM CHUONG WHERE MaTruyen=? ORDER BY SoChuong", (sid,))]


@api.get("/chapters/<int:cid>")
def chapter(cid):
    db = get_db()
    row = db.execute("SELECT NoiDungChu FROM CHUONG WHERE MaChuong=?", (cid,)).fetchone()
    if not row:
        abort(404)
    pages = db.execute("SELECT DuongDanAnh FROM ANH_CHUONG WHERE MaChuong=? ORDER BY SoTrang", (cid,))
    return {"text": row[0], "pages": [r[0] for r in pages]}


def prepare():
    with get_db() as db:
        db.execute("""CREATE TABLE IF NOT EXISTS favorites(
            uid INTEGER REFERENCES NGUOIDUNG(MaNguoiDung) ON DELETE CASCADE,
            story INTEGER REFERENCES TRUYEN(MaTruyen) ON DELETE CASCADE, PRIMARY KEY(uid, story))""")
        columns = {r[1] for r in db.execute("PRAGMA table_info(TRUYEN)")}
        for column in ("createdAt", "updatedAt"):
            if column not in columns:
                db.execute(f"ALTER TABLE TRUYEN ADD COLUMN {column} TEXT")
                db.execute(f"UPDATE TRUYEN SET {column}=CURRENT_TIMESTAMP")
        db.executescript("""
            CREATE TRIGGER IF NOT EXISTS story_created AFTER INSERT ON TRUYEN BEGIN
                UPDATE TRUYEN SET createdAt=coalesce(new.createdAt,CURRENT_TIMESTAMP),
                updatedAt=coalesce(new.updatedAt,CURRENT_TIMESTAMP) WHERE MaTruyen=new.MaTruyen;
            END;
            CREATE TRIGGER IF NOT EXISTS chapter_added AFTER INSERT ON CHUONG BEGIN
                UPDATE TRUYEN SET updatedAt=CURRENT_TIMESTAMP WHERE MaTruyen=new.MaTruyen;
            END;
        """)


def seed():
    source = Path(__file__).resolve().parents[2] / "frontend/giaodien/samples.js"
    with get_db() as db:
        if db.execute("SELECT 1 FROM TRUYEN LIMIT 1").fetchone():
            print("Kho truyện đã có dữ liệu, bỏ qua.")
            return
        for b in json.loads(source.read_text(encoding="utf-8").split("=", 1)[1]):
            sid = db.execute("INSERT INTO TRUYEN(TenTruyen,MoTa,TrangThai,createdAt) VALUES(?,?,?,?)",
                             (b["title"], b["description"], b["status"], b["createdAt"])).lastrowid
            for author in b["authors"]:
                db.execute("INSERT OR IGNORE INTO TACGIA(ButDanh) VALUES(?)", (author,))
                db.execute("INSERT INTO TRUYEN_TACGIA SELECT ?,MaTacGia FROM TACGIA WHERE ButDanh=?", (sid, author))
            for genre in b["genres"]:
                db.execute("INSERT OR IGNORE INTO THELOAI(TenTheLoai) VALUES(?)", (genre,))
                db.execute("INSERT INTO TRUYEN_THELOAI SELECT ?,MaTheLoai FROM THELOAI WHERE TenTheLoai=?", (sid, genre))
            for i, text in enumerate(b["chapters"], 1):
                db.execute("INSERT INTO CHUONG(MaTruyen,SoChuong,NoiDungChu) VALUES(?,?,?)", (sid, i, text))
            db.execute("UPDATE TRUYEN SET updatedAt=? WHERE MaTruyen=?", (b["updatedAt"], sid))

