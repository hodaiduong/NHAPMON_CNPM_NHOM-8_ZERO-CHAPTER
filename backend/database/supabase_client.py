import os
from pathlib import Path

from dotenv import load_dotenv
from supabase import create_client, Client

# Xác định đường dẫn file .env
BASE_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BASE_DIR / ".env"

load_dotenv(ENV_PATH)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

if not SUPABASE_URL or not SUPABASE_KEY:
    raise RuntimeError(
        "Thiếu SUPABASE_URL hoặc SUPABASE_KEY trong file .env"
    )

# Client dùng chung
supabase: Client = create_client(
    SUPABASE_URL,
    SUPABASE_KEY
)


def get_supabase() -> Client:
    """Trả về Supabase client dùng chung."""
    return supabase


def create_supabase_client() -> Client:
    """Tạo client mới."""
    return create_client(SUPABASE_URL, SUPABASE_KEY)


def get_user_supabase(token: str) -> Client:
    """Tạo client sử dụng JWT của người dùng."""
    client = create_client(SUPABASE_URL, SUPABASE_KEY)
    client.postgrest.auth(token)
    return client