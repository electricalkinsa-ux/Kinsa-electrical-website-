# KINSA Python API

FastAPI backend for KINSA V3. The API delegates identity validation to Supabase Auth and forwards database requests with the signed-in user's JWT. Supabase Row Level Security remains the database authorisation boundary.

## Endpoints

- `GET /healthz` — platform health check.
- `GET /api/v1/health` — API version and health.
- `GET /api/v1/me` — current authenticated KINSA profile.
- `GET /api/v1/admin/inventory/summary` — owner/admin-only stock totals and indicative stock values.

## Local run

From this directory:

```bash
python -m venv .venv
pip install -r requirements.txt
export SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
export SUPABASE_PUBLISHABLE_KEY="YOUR_SUPABASE_PUBLISHABLE_KEY"
uvicorn app.main:app --reload
```

## Render configuration

- Root directory: repository root
- Build command: `pip install -r backend/requirements.txt`
- Start command: `cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Required environment variables: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`

The publishable key is designed for client use and is not a privileged secret. Never configure a Supabase service-role or secret key in this service.

## Security model

1. Supabase Auth validates every bearer token through `/auth/v1/user`.
2. The API loads the caller's profile using that same JWT and the publishable key.
3. Inactive profiles are rejected. Staff can access their own profile; the inventory summary is restricted to owner/admin.
4. Database reads are made using the caller's JWT, not a service-role key. Existing Supabase RLS policies remain in force.
5. The API currently exposes read-only business endpoints. No stock, price, customer, or order mutation routes are enabled.

The current CORS policy allows cross-origin bearer-token requests but does not allow cookies. Before connecting a production frontend, narrow `allow_origins` to the exact KINSA website origins.

## Operational notes

The Render free instance may sleep when idle. This staging service is not yet a high-availability production deployment.
