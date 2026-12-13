import secrets
from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Vehicle X-Ray 3D Blueprint API"
    app_env: str = "development"
    app_debug: bool = False
    secret_key: str = secrets.token_urlsafe(48)
    access_token_expire_minutes: int = 60
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    database_url: str = "sqlite:///./vehicle_xray.db"

    rate_limit_per_minute: int = 60
    auth_rate_limit_per_minute: int = 10
    max_image_upload_mb: int = 5
    max_model_asset_mb: int = 50
    max_pdf_upload_mb: int = 20
    admin_emails: str = ""
    upload_storage_dir: str = "./storage/uploads"

    llm_provider: str = ""
    llm_api_key: str = ""
    llm_model: str = ""
    llm_timeout_seconds: int = 20

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def admin_email_list(self) -> set[str]:
        return {e.strip().lower() for e in self.admin_emails.split(",") if e.strip()}

    @property
    def max_image_upload_bytes(self) -> int:
        return self.max_image_upload_mb * 1024 * 1024

    @property
    def max_model_asset_bytes(self) -> int:
        return self.max_model_asset_mb * 1024 * 1024

    @property
    def max_pdf_upload_bytes(self) -> int:
        return self.max_pdf_upload_mb * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    return Settings()
