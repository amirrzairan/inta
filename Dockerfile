# syntax=docker/dockerfile:1
FROM python:3.12-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /srv/nexa

# System deps for cryptography wheels
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/*

# requirements layer
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# app
COPY app ./app
COPY bridge ./bridge
COPY VERSION ./
COPY .env.example ./

# non-root user + data volume
RUN groupadd -r nexa && useradd -r -g nexa -u 10001 nexa \
    && mkdir -p /srv/nexa/data \
    && chown -R nexa:nexa /srv/nexa
USER nexa

VOLUME ["/srv/nexa/data"]
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8080/healthz || exit 1

CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080"]
