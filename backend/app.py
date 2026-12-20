
import os
import secrets
from flask import Flask, redirect
from routes.web import api, prepare, seed

from database.db import init_app, init_db
from routes.health import health_bp


app = Flask(__name__, static_folder="../frontend", static_url_path="/frontend")
app.config.update(SECRET_KEY=os.environ.get("ZEROCHAPTER_SECRET") or secrets.token_bytes(32),
                  SESSION_COOKIE_SAMESITE="Lax", SESSION_COOKIE_NAME="zc_session", MAX_CONTENT_LENGTH=16384)

# Cấu hình đường dẫn database
os.makedirs(app.instance_path, exist_ok=True)

app.config["DATABASE"] = os.path.join(
    app.instance_path,
    "zerochapter.db"
)

# Đăng ký quản lý database
init_app(app)

# Đăng ký API
app.register_blueprint(health_bp)
app.register_blueprint(api)
app.cli.command("seed-stories")(seed)

with app.app_context():
    init_db()
    prepare()


@app.route("/frontend/login/<any(login,register,profile):page>.html")
def account_link(page):
    if page == "profile":
        return redirect("/frontend/trang-ca-nhan/trangcanhan.html")
    return redirect("/frontend/giaodien/index.html?access=" + page)


@app.route("/api")


def home():
    return {
        "project": "ZeroChapter",
        "message": "Welcome to ZeroChapter Backend!"
    }


@app.route("/")
def index():
    return redirect("/frontend/giaodien/index.html")


@app.cli.command("init-db")
def initialize_database():
    init_db()
    print("Database initialized successfully!")


if __name__ == "__main__":
    app.run()
