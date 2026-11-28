import os


class Settings:
    PROJECT_NAME: str = "SAATHI AI Healthcare & Emergency Coordination API"
    VERSION: str = "2.0.0"
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./saathi_ai.db")
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "saathi-ai-dev-secret-change-in-prod")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 12
    CORS_ORIGINS: list[str] = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173"
    ).split(",")
    DEMO_MODE: bool = os.getenv("DEMO_MODE", "true").lower() == "true"


settings = Settings()
