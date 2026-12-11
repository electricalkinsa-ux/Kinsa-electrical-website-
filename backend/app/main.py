"""KINSA Python API.

Authentication is delegated to Supabase Auth. Database requests are forwarded
with the caller's JWT so Supabase Row Level Security remains authoritative.
No service-role key is used by this application.
"""
from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import Annotated, Any

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel


SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_PUBLISHABLE_KEY = os.getenv("SUPABASE_PUBLISHABLE_KEY", "")
SUPABASE_TIMEOUT = httpx.Timeout(8.0, connect=4.0)

app = FastAPI(
    title="KINSA Electricals API",
    description="Authenticated business-system API for KINSA Electricals.",
    version="0.2.0",
    docs_url="/docs",
    redoc_url=None,
)

# Bearer-token authentication is used; cookies are deliberately not enabled.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://kinsa-electrical-website.vercel.app"],
    allow_credentials=False,
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "apikey"],
)


class HealthStatus(BaseModel):
    service: str
    status: str
    version: str
    checked_at: datetime


class UserProfile(BaseModel):
    id: str
    full_name: str | None = None
    role: str
    is_active: bool


class InventorySummary(BaseModel):
    products: int
    units_in_stock: int
    low_stock_products: int
    stock_cost_value_ksh: float
    potential_retail_value_ksh: float


class AuthenticatedUser(BaseModel):
    id: str
    email: str | None = None
    profile: UserProfile


def require_supabase_config() -> None:
    if not SUPABASE_URL or not SUPABASE_PUBLISHABLE_KEY:
        raise HTTPException(
            status_code=503,
            detail="The KINSA authentication service is not configured.",
        )


async def authenticated_profile(
    authorization: Annotated[str | None, Header()] = None,
) -> tuple[dict[str, Any], str]:
    """Validate the bearer token with Supabase and load its own RLS-protected profile."""
    require_supabase_config()
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="A valid sign-in is required.")

    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(status_code=401, detail="A valid sign-in is required.")

    headers = {
        "apikey": SUPABASE_PUBLISHABLE_KEY,
        "Authorization": f"Bearer {token}",
    }

    try:
        async with httpx.AsyncClient(timeout=SUPABASE_TIMEOUT) as client:
            user_response = await client.get(
                f"{SUPABASE_URL}/auth/v1/user",
                headers=headers,
            )
            if user_response.status_code in (401, 403):
                raise HTTPException(status_code=401, detail="Your session is invalid or expired.")
            user_response.raise_for_status()
            user = user_response.json()

            user_id = user.get("id")
            if not user_id:
                raise HTTPException(status_code=401, detail="Supabase did not return a valid user.")

            profile_response = await client.get(
                f"{SUPABASE_URL}/rest/v1/profiles",
                headers=headers,
                params={
                    "select": "id,full_name,role,is_active",
                    "id": f"eq.{user_id}",
                    "limit": "1",
                },
            )
            if profile_response.status_code in (401, 403):
                raise HTTPException(status_code=403, detail="Your KINSA profile cannot be accessed.")
            profile_response.raise_for_status()
            profiles = profile_response.json()

    except HTTPException:
        raise
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Authentication service timed out.")
    except httpx.HTTPError:
        raise HTTPException(status_code=502, detail="Authentication service is temporarily unavailable.")
    except (ValueError, TypeError):
        raise HTTPException(status_code=502, detail="Authentication service returned an invalid response.")

    if not profiles:
        raise HTTPException(status_code=403, detail="Your KINSA access profile is not set up.")

    profile = profiles[0]
    if not profile.get("is_active") or profile.get("role") not in {"owner", "admin", "staff"}:
        raise HTTPException(status_code=403, detail="Your KINSA account is inactive or not authorised.")

    return {
        "id": user_id,
        "email": user.get("email"),
        "full_name": profile.get("full_name"),
        "role": profile.get("role"),
        "is_active": profile.get("is_active"),
    }, token


async def require_admin(
    identity: Annotated[tuple[dict[str, Any], str], Depends(authenticated_profile)],
) -> tuple[dict[str, Any], str]:
    user, token = identity
    # Read the profile again from the trusted dependency result's own RLS scope.
    # The profile role is loaded in authenticated_profile and attached below.
    if user.get("role") not in {"owner", "admin"}:
        raise HTTPException(status_code=403, detail="Owner or administrator access is required.")
    return user, token


@app.middleware("http")
async def security_headers(request, call_next):
    response: Response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Cache-Control"] = "no-store"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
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


@app.get("/api/v1/me", response_model=AuthenticatedUser, tags=["account"])
async def get_current_user(
    identity: Annotated[tuple[dict[str, Any], str], Depends(authenticated_profile)],
):
    user, _token = identity
    # The profile is fetched and validated under the caller's JWT above.
    return AuthenticatedUser(
        id=user["id"],
        email=user.get("email"),
        profile=UserProfile(
            id=user["id"],
            full_name=user.get("full_name"),
            role=user["role"],
            is_active=True,
        ),
    )


@app.get(
    "/api/v1/admin/inventory/summary",
    response_model=InventorySummary,
    tags=["inventory"],
)
async def inventory_summary(
    identity: Annotated[tuple[dict[str, Any], str], Depends(authenticated_profile)],
):
    user, token = identity
    if user.get("role") not in {"owner", "admin"}:
        raise HTTPException(status_code=403, detail="Owner or administrator access is required.")

    headers = {
        "apikey": SUPABASE_PUBLISHABLE_KEY,
        "Authorization": f"Bearer {token}",
    }
    try:
        async with httpx.AsyncClient(timeout=SUPABASE_TIMEOUT) as client:
            result = await client.get(
                f"{SUPABASE_URL}/rest/v1/products",
                headers=headers,
                params={
                    "select": "id,stock_quantity,low_stock_threshold,cost_price,selling_price",
                    "limit": "1000",
                },
            )
            if result.status_code in (401, 403):
                raise HTTPException(status_code=403, detail="Supabase denied access to inventory.")
            result.raise_for_status()
            products = result.json()
    except HTTPException:
        raise
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Inventory database request timed out.")
    except httpx.HTTPError:
        raise HTTPException(status_code=502, detail="Inventory database is temporarily unavailable.")

    total_units = 0
    low_stock = 0
    cost_value = 0.0
    retail_value = 0.0

    for product in products:
        quantity = max(0, int(product.get("stock_quantity") or 0))
        threshold = max(0, int(product.get("low_stock_threshold") or 0))
        total_units += quantity
        if quantity <= threshold:
            low_stock += 1
        if product.get("cost_price") is not None:
            cost_value += float(product["cost_price"]) * quantity
        if product.get("selling_price") is not None:
            retail_value += float(product["selling_price"]) * quantity

    return InventorySummary(
        products=len(products),
        units_in_stock=total_units,
        low_stock_products=low_stock,
        stock_cost_value_ksh=round(cost_value, 2),
        potential_retail_value_ksh=round(retail_value, 2),
    )
