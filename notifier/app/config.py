from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="NOTIFIER_")

    database_url: str = "postgresql+asyncpg://docflow:docflow@localhost:5432/notifier"
    rabbit_url: str = "amqp://guest:guest@localhost:5672/"
    exchange: str = "docflow.events"
    queue: str = "docflow.notifier"
    dead_letter_exchange: str = "docflow.dead"
    consume_events: bool = True
    # Same key as the backend: tokens issued there are accepted here without a call back.
    jwt_secret: str = "local-development-secret-change-me-0123456789abcdef"
    jwt_issuer: str = "docflow"


settings = Settings()
