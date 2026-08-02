"""
Application configuration, loaded from environment variables.

This is intentionally minimal for the foundation (Prompt 1) scope — it
grows as later prompts add real dependencies (IndianAPI key, JWT secret,
email provider key, etc.). Don't hardcode any of those here; add them as
typed fields when the prompt that needs them actually runs.
"""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "development"
    database_url: str = "postgresql+psycopg://indiscreener:indiscreener@localhost:5432/indiscreener"
    redis_url: str = "redis://localhost:6379/0"

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


settings = Settings()
