# Dockerfile — đóng gói Backend Flask của ZeroChapter
# Image gốc: python:3.12-slim (tương thích đầy đủ với supabase >= 2.34.3 PKCE và Render production)

FROM python:3.12-slim

# Biến môi trường mặc định trong container
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=5000

# Thư mục làm việc bên trong container
WORKDIR /app

# Cài thư viện trước (tận dụng cache của Docker: chỉ cài lại khi requirements.txt đổi)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy toàn bộ mã nguồn backend (bỏ qua venv, .env... nhờ .dockerignore)
COPY . .

# Chạy bằng user thường (không phải root) — an toàn hơn
RUN useradd --create-home appuser && chown -R appuser:appuser /app
USER appuser

# Port mà Flask/Gunicorn lắng nghe
EXPOSE 5000

# Healthcheck: gọi đúng API /api/health có sẵn của backend
# (returncode != 0 nếu backend lỗi hoặc Supabase không trả lời được)
HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
    CMD python -c "import urllib.request,sys;r=urllib.request.urlopen('http://127.0.0.1:5000/api/health',timeout=8);sys.exit(0 if r.status==200 else 1)" || exit 1

# Production: Gunicorn thay cho flask run (Render cũng dùng Gunicorn)
CMD ["gunicorn", "app:app", "--bind", "0.0.0.0:5000", "--workers", "2", "--threads", "4", "--timeout", "60"]
