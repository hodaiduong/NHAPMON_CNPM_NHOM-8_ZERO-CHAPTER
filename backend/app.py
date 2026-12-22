
import os

from routes.auth.auth import auth_bp
from pathlib import Path
from dotenv import load_dotenv
from flask import Flask, request
from flask_cors import CORS
from routes.favorites import favorites_bp
from routes.history import history_bp
from routes.admin import admin_bp

# Đọc cấu hình từ file .env
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

# Import các module sau khi nạp môi trường
from database.supabase_client import get_supabase
from routes.health import health_bp
from routes.stories import stories_bp


app = Flask(__name__)

# Đưa Supabase client vào Flask application
app.extensions["supabase"] = get_supabase()

# Cấu hình CORS
CORS(
    app,
    resources={
        r"/api/*": {
            "origins": os.getenv(
                "FRONTEND_URL",
                ["http://localhost:5500", "http://127.0.0.1:5500"]
            )
        }
    }
)

# Đăng ký API
app.register_blueprint(health_bp)
app.register_blueprint(auth_bp)
app.register_blueprint(stories_bp)
app.register_blueprint(favorites_bp)
app.register_blueprint(history_bp)
app.register_blueprint(admin_bp)


@app.after_request
def private_library(response):
    if request.blueprint in (favorites_bp.name, history_bp.name):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.route("/")
def home():
    return {
        "project": "ZeroChapter",
        "message": "Welcome to ZeroChapter Backend!"
    }


if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=int(os.getenv("PORT", 5000)),
        debug=os.getenv("FLASK_DEBUG", "false").lower() == "true"
    )
