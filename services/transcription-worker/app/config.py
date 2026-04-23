import os
from dotenv import load_dotenv

load_dotenv()


class Settings:
    port: int = int(os.getenv("WORKER_PORT", "8321"))
    whisper_model: str = os.getenv("WHISPER_MODEL", "large-v3")
    whisper_device: str = os.getenv("WHISPER_DEVICE", "cuda")
    whisper_compute_type: str = os.getenv("WHISPER_COMPUTE_TYPE", "float16")
    whisper_batch_size: int = int(os.getenv("WHISPER_BATCH_SIZE", "16"))
    whisper_language: str = os.getenv("WHISPER_LANGUAGE", "en")
    hf_token: str = os.getenv("HF_TOKEN", "")
    min_speakers: int = int(os.getenv("MIN_SPEAKERS", "1"))
    max_speakers: int = int(os.getenv("MAX_SPEAKERS", "10"))


settings = Settings()
