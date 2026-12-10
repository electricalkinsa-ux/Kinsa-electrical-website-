# KINSA Python API

This is the first, isolated Python backend service for KINSA V3.

## Current scope

- FastAPI application with a root endpoint and health checks.
- No database writes, customer data, product data, authentication bypass, or privileged credentials.
- No changes to the existing HTML/CSS/JavaScript storefront or Supabase schema.

## Local run

From this directory:

```bash
python -m venv .venv
# Activate the virtual environment for your operating system.
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Open `/healthz`, `/api/v1/health`, or `/docs`.

## Render

- Runtime: Python
- Root directory: `backend`
- Build command: `pip install -r requirements.txt`
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`

The initial health service requires no environment secrets.

## Next integration stage

The next stage will validate Supabase user access tokens and forward requests using the caller's JWT and a publishable key, so existing Row Level Security remains in force. A Supabase service-role key must never be added to the frontend, committed to Git, or used as a shortcut around RLS.
