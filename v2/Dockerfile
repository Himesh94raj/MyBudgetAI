FROM node:24-alpine AS ui
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html main.jsx domain.mjs style.css vite.config.mjs ./
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt && useradd --system --uid 10001 budget && mkdir /data && chown budget /data
COPY server.py ./
COPY --from=ui /app/dist ./dist
ENV BUDGET_DB=/data/budget.sqlite3 PYTHONUNBUFFERED=1
USER budget
EXPOSE 8000
CMD ["uvicorn","server:app","--host","0.0.0.0","--port","8000"]
