import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .api import admin, assistant, auth, health, sessions, vehicles, vision
from .core.config import get_settings
from .core.security import SecurityHeadersMiddleware
from .database.seed import seed_initial_data
from .database.session import Base, SessionLocal, engine, ensure_vehicle_columns

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("vehicle_xray")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    ensure_vehicle_columns(engine)
    db = SessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
        lifespan=lifespan,
    )

    app.add_middleware(SecurityHeadersMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.exception_handler(Exception)
    async def safe_global_exception_handler(request: Request, exc: Exception):
        req_id = getattr(request.state, "request_id", "unknown")
        logger.error("Unhandled error request_id=%s type=%s", req_id, type(exc).__name__)
        return JSONResponse(
            status_code=500,
            content={"detail": "An internal server error occurred.", "request_id": req_id},
        )

    app.include_router(health.router, prefix="/api")
    app.include_router(auth.router, prefix="/api")
    app.include_router(vehicles.router, prefix="/api")
    app.include_router(assistant.router, prefix="/api")
    app.include_router(vision.router, prefix="/api")
    app.include_router(sessions.router, prefix="/api")
    app.include_router(admin.router, prefix="/api")
    app.include_router(admin.assets_router, prefix="/api")

    return app


app = create_app()
