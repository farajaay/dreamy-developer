# FastAPI backend image.
FROM python:3.11-slim

WORKDIR /app

# System deps kept minimal; psycopg[binary] and reportlab ship wheels.
ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=8000

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000
# Hosts (Render/Fly/Railway) set $PORT; default to 8000 locally.
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
