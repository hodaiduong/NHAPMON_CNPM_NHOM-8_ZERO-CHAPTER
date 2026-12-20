from database.supabase_client import supabase

try:
    result = supabase.table("stories").select("id").limit(1).execute()

    print("Kết nối Supabase thành công!")
    print("Dữ liệu:", result.data)

except Exception as e:
    print("Kết nối thất bại:")
    print(e)