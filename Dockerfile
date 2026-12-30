FROM node:22-alpine AS frontend-build

WORKDIR /frontend

COPY egg_frontend/package*.json ./
RUN npm ci

COPY egg_frontend/ ./
RUN npm run build


FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libxcb1 \
    libglib2.0-0 \
    libgl1 \
    libsm6 \
    libxext6 \
    libxrender1 \
    && rm -rf /var/lib/apt/lists/*

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

COPY --from=frontend-build /frontend/dist /app/egg_frontend/dist

EXPOSE 10000

CMD ["sh", "-c", "uvicorn app_eggs:app --host 0.0.0.0 --port ${PORT:-10000}"]