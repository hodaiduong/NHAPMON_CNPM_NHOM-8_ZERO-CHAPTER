
import os
from pathlib import Path

from dotenv import load_dotenv
from supabase import create_client, Client, ClientOptions


# Xác định đường dẫn file .env trong thư mục backend
BASE_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BASE_DIR / ".env"

load_dotenv(ENV_PATH)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

# Kiểm tra cấu hình
if not SUPABASE_URL or not SUPABASE_KEY:
    raise RuntimeError(
        "Thiếu SUPABASE_URL hoặc SUPABASE_KEY trong file .env"
    )

# Khởi tạo một Supabase client duy nhất
supabase: Client = create_client(
    SUPABASE_URL,
    SUPABASE_KEY,
    options=ClientOptions(auto_refresh_token=False, persist_session=False)
)


def get_supabase() -> Client:
    """Trả về Supabase client dùng chung."""
    return supabase


def create_supabase_client() -> Client:
    """Tạo client riêng cho từng yêu cầu xác thực."""
    # Trình duyệt chủ động làm mới phiên. Không tạo timer sau mỗi request.
    options = ClientOptions(auto_refresh_token=False, persist_session=False)
    return create_client(SUPABASE_URL, SUPABASE_KEY, options=options)