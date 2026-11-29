FROM node:22-bookworm-slim AS frontend
WORKDIR /build

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/index.html frontend/vite.config.js ./
COPY frontend/src ./src
RUN npm run build

FROM python:3.10-slim-bookworm
ARG WITH_QWEN=1

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PORT=8080

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates libgomp1 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --uid 1000 app

WORKDIR /app
COPY requirements.txt requirements-web.txt ./
RUN if [ "$WITH_QWEN" = "1" ]; then \
      sed '/^streamlit==/d' requirements.txt > /tmp/requirements-runtime.txt; \
    elif [ "$WITH_QWEN" = "0" ]; then \
      grep -E '^(Faker|filelock|langgraph|langchain-core|pydantic)==' \
        requirements.txt > /tmp/requirements-runtime.txt; \
    else \
      echo 'WITH_QWEN must be 0 or 1' >&2; exit 1; \
    fi \
    && python -m pip install --no-cache-dir \
       -r /tmp/requirements-runtime.txt -r requirements-web.txt \
    && rm /tmp/requirements-runtime.txt

COPY sahayak ./sahayak
COPY policies ./policies
COPY prompts ./prompts
COPY schema.sql ./
COPY data/splits/few_shot_exemplars.json ./data/splits/
COPY results ./results
COPY figures ./figures
COPY --from=frontend /build/dist ./frontend/dist

RUN install -d -o app -g app /app/.runtime
USER app
EXPOSE 8080
CMD ["sh", "-c", "exec python -m uvicorn sahayak.web:app --host 0.0.0.0 --port \"$PORT\" --workers 1"]
