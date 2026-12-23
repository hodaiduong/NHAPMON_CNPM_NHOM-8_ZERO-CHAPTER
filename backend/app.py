import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent / ".env")

from flask import Flask, request
from flask_cors import CORS
from database.supabase_client import get_supabase
from routes.auth.auth import auth_bp
from routes.admin import admin_bp
from routes.favorites import favorites_bp
from routes.history import history_bp
from routes.health import health_bp
from routes.reading import reading

app = Flask(__name__)
app.extensions["supabase"] = get_supabase()

origins = [origin.strip() for origin in os.getenv(
    "FRONTEND_URL", "http://localhost:5500,http://127.0.0.1:5500"
).split(",") if origin.strip()]
CORS(app, resources={r"/api/*": {"origins": origins}})

for blueprint in (health_bp, auth_bp, reading, favorites_bp, history_bp, admin_bp):
    app.register_blueprint(blueprint)


@app.after_request
def private_library(response):
    if request.blueprint in (favorites_bp.name, history_bp.name):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.route("/")
def home():
    return {"project": "ZeroChapter", "message": "Welcome to ZeroChapter Backend!"}


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", 5000)),
            debug=os.getenv("FLASK_DEBUG", "false").lower() == "true")
