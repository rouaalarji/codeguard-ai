"""Configuration lue depuis les variables d'environnement (.env)."""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "CodeGuard AI"
    database_url: str = "postgresql+psycopg2://codeguard:codeguard@localhost:5432/codeguard"
    secret_key: str = "dev-only-secret-key-change-me-in-production-0123456789"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    cors_origins: str = "http://localhost:5173"
    max_code_size_bytes: int = 200_000  # 200 Ko
    analyzer_timeout_seconds: int = 30

    # --- IA (Groq, API compatible OpenAI) ---
    groq_api_key: str = ""  # vide => mode demo (pas d'appel IA)
    # Verifie les modeles actifs: https://console.groq.com/docs/models
    groq_model: str = "openai/gpt-oss-120b"
    groq_base_url: str = "https://api.groq.com/openai/v1"
    ai_timeout_seconds: int = 60
    ai_max_tokens: int = 8000
    ai_max_chars: int = 30_000  # au-dela, l'IA est ignoree (cout/limites du modele)
    ai_output_language: str = "francais"

    # --- Limitation de debit (par utilisateur) ---
    analysis_rate_limit: int = 10
    analysis_rate_window_seconds: int = 600

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
