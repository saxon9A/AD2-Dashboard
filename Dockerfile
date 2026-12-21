# 1) construction du site (React)
FROM node:20-alpine AS front
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# 2) API Python qui sert aussi le site construit
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ backend/
COPY config/ config/
COPY data/ data/
COPY scripts/ scripts/
COPY --from=front /app/frontend/dist frontend/dist
ENV PORT=8000
CMD uvicorn backend.main:app --host 0.0.0.0 --port ${PORT}
