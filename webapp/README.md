# Scrapling Studio (Web UI)

Scrapling Studio is an optional web-based UI and FastAPI backend for the Scrapling Python framework. The original Scrapling CLI (`scrapling`), MCP server (`scrapling-mcp`), and `Dockerfile` remain completely unchanged.

## Structure
- `webapp/backend/` — FastAPI + SQLite + SSRF protection wrapping `scrapling`
- `webapp/frontend/` — React + TypeScript + Vite + Tailwind CSS + Recharts
- `Dockerfile.web` & `docker-compose.web.yml` — Optional Docker deployment

## Running Locally

### 1. Start the Backend (Port 8080)
```powershell
cd Scrapling-main\Scrapling-main
pip install -r webapp\backend\requirements.txt
python -m uvicorn webapp.backend.app.main:app --host 127.0.0.1 --port 8080
```
Swagger UI: `http://127.0.0.1:8080/docs`

### 2. Start the Frontend (Port 5173)
```powershell
cd Scrapling-main\Scrapling-main\webapp\frontend
npm install
npm run dev
```
Frontend URL: `http://localhost:5173`

## Docker Compose
```powershell
docker compose -f docker-compose.web.yml up --build
```
