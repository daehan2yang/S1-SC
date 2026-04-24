# FDC Work Portal

React + Flask based internal work portal for FDC, Lafael, Audit, and future business modules.

## Project Structure

```text
backend/   Flask API, module configuration, production static serving
frontend/  Vite React TypeScript app
```

## Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
python run.py
```

The backend serves:

- `GET /api/health`
- `GET /api/modules`

Module tabs are managed in `backend/config/modules.json`.

## Frontend

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

By default, `VITE_API_BASE_URL` is empty so the frontend calls `/api` on the same host.
During Vite development, `/api` is proxied to Flask at `http://127.0.0.1:5000`.

## Internal Network Deployment

Build the frontend and let Flask serve the generated static files:

```powershell
cd frontend
npm run build
cd ..\backend
python run.py
```

In production-like internal network use, leave frontend secrets out of `.env`. API keys and tokens belong only in `backend/.env`.
