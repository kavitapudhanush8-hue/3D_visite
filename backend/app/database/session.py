from typing import Generator

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from ..core.config import get_settings

Base = declarative_base()


def create_db_engine(database_url: str | None = None):
    url = database_url or get_settings().database_url
    connect_args = {"check_same_thread": False} if url.startswith("sqlite") else {}
    return create_engine(url, connect_args=connect_args, future=True)


engine = create_db_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


def _add_missing_columns(target_engine, table_name: str, alterations: dict[str, str]) -> None:
    inspector = inspect(target_engine)
    if table_name not in inspector.get_table_names():
        return
    existing_cols = {col["name"] for col in inspector.get_columns(table_name)}
    with target_engine.begin() as conn:
        for col_name, col_def in alterations.items():
            if col_name not in existing_cols:
                conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_def}"))


def ensure_vehicle_columns(target_engine=engine) -> None:
    """Safely add Milestone 2 & 3 columns when upgrading an existing local SQLite DB."""
    _add_missing_columns(
        target_engine,
        "users",
        {"role": "VARCHAR(24) NOT NULL DEFAULT 'user'"},
    )
    _add_missing_columns(
        target_engine,
        "vehicles",
        {
            "sub_category": "VARCHAR(64) NOT NULL DEFAULT 'Concept'",
            "fuel_type": "VARCHAR(40) NOT NULL DEFAULT 'Unavailable'",
            "country": "VARCHAR(80)",
            "short_description": "TEXT NOT NULL DEFAULT ''",
            "thumbnail_url": "VARCHAR(255)",
            "model_available": "BOOLEAN NOT NULL DEFAULT 0",
            "is_published": "BOOLEAN NOT NULL DEFAULT 1",
            "specs_json": "TEXT NOT NULL DEFAULT '{}'",
            "created_at": "DATETIME",
            "updated_at": "DATETIME",
        },
    )
    _add_missing_columns(
        target_engine,
        "components",
        {
            "assembly_id": "INTEGER",
            "mesh_names_json": "TEXT NOT NULL DEFAULT '[]'",
            "working_principle": "TEXT NOT NULL DEFAULT ''",
            "physical_position": "VARCHAR(200) NOT NULL DEFAULT ''",
            "maintenance_info": "TEXT NOT NULL DEFAULT 'Unavailable (OEM service manual required)'",
            "common_failures": "TEXT NOT NULL DEFAULT 'Unavailable (OEM service manual required)'",
            "safety_precautions": "TEXT NOT NULL DEFAULT 'Consult qualified technician and OEM documentation.'",
            "explode_offset_json": "TEXT NOT NULL DEFAULT '[0, 0.35, 0]'",
        },
    )


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
