
from .supabase_client import supabase, get_supabase


def init_supabase():
    """Lấy Supabase client dùng chung."""
    return get_supabase()
