import time
import logging
import traceback
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Optional

from .config import settings
from .transcriber import transcribe_audio

logging.basicConfig(
    level=logging.INFO,
    format="[lazymeet:worker] [%(asctime)s] [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S",
)
logger = logging.getLogger(__name__)

start_time = time.time()


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("━" * 59)
    logger.info("  Lazymeet Transcription Worker")
    logger.info(f"  Port:     {settings.port}")
    logger.info(f"  Model:    {settings.whisper_model}")
    logger.info(f"  Device:   {settings.whisper_device}")
    logger.info(f"  Compute:  {settings.whisper_compute_type}")
    logger.info(f"  Language: {settings.whisper_language}")
    logger.info(f"  HF Token: {'set' if settings.hf_token else 'NOT SET'}")
    logger.info("━" * 59)
    yield


app = FastAPI(title="Lazymeet Transcription Worker", lifespan=lifespan)


class TranscribeRequest(BaseModel):
    session_id: str
    audio_path: str
    hf_token: Optional[str] = None


class SpeakerOut(BaseModel):
    id: str
    label: str


class SegmentOut(BaseModel):
    speaker: str
    speakerId: str
    start: float
    end: float
    text: str


class TranscribeResponse(BaseModel):
    sessionId: str
    language: str
    durationSeconds: float
    speakers: list[SpeakerOut]
    segments: list[SegmentOut]
    warnings: list[str]


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "uptime": int(time.time() - start_time),
        "model": settings.whisper_model,
        "device": settings.whisper_device,
    }


@app.post("/transcribe", response_model=TranscribeResponse)
async def transcribe(req: TranscribeRequest):
    logger.info(f"Transcription request for session {req.session_id}: {req.audio_path}")

    try:
        result = transcribe_audio(
            audio_path=req.audio_path,
            session_id=req.session_id,
            hf_token=req.hf_token or settings.hf_token,
        )
        return result
    except FileNotFoundError as e:
        logger.error(f"Audio file not found: {e}")
        raise HTTPException(status_code=404, detail=f"Audio file not found: {str(e)}")
    except Exception as e:
        logger.error(f"Transcription error: {traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Transcription failed: {str(e)}")
