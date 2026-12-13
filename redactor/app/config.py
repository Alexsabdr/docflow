from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="REDACTOR_")

    max_upload_bytes: int = 10 * 1024 * 1024
    max_text_chars: int = 200_000


settings = Settings()
