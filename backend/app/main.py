"""KINSA Python API — initial health-check service.

This service is intentionally read-only and does not connect to the database yet.
Supabase integration will be added after the API deployment and authentication
boundary have been reviewed. Never place privileged Supabase credentials here.
"""
from datetime import datetime, timezone

from fastapi import FastAPI, Response
from pydantic import BaseModel


class HealthStatus(BaseModel):
    service: str
    status: str
    version: str
    checked_at: datetime


app = FastAPI(
    title="KINSA Electricals API",
    description="Private business-system API for KINSA Electricals.",
    version="0.1.0",
    docs_url="/docs",
    redoc_url=None,
)


@app.middleware("http")
async def security_headers(request, call_next):
    response: Response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/", include_in_schema=False)
async def root():
    return {
        "service": "KINSA Electricals API",
        "status": "running",
        "health": "/healthz",
        "api_health": "/api/v1/health",
    }


@app.get("/healthz", include_in_schema=False)
async def healthz():
    return {"status": "ok"}


@app.get("/api/v1/health", response_model=HealthStatus, tags=["system"])
async def api_health():
    return HealthStatus(
        service="kinsa-python-api",
        status="ok",
        version=app.version,
        checked_at=datetime.now(timezone.utc),
    )
