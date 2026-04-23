import os
import logging
import whisperx
import torch

from .config import settings

logger = logging.getLogger(__name__)

# Lazy-loaded model cache
_model = None
_align_model = None
_align_metadata = None
_diarize_pipeline = None


def _get_device():
    if settings.whisper_device == "cuda" and torch.cuda.is_available():
        return "cuda"
    logger.warning("CUDA not available, falling back to CPU")
    return "cpu"


def _get_compute_type(device: str):
    if device == "cpu":
        return "int8"
    return settings.whisper_compute_type


def _load_model():
    global _model
    if _model is None:
        device = _get_device()
        compute_type = _get_compute_type(device)
        logger.info(f"Loading WhisperX model: {settings.whisper_model} on {device} ({compute_type})")
        _model = whisperx.load_model(
            settings.whisper_model,
            device=device,
            compute_type=compute_type,
            language=settings.whisper_language,
        )
    return _model


def _load_align_model(language_code: str):
    global _align_model, _align_metadata
    device = _get_device()
    if _align_model is None:
        logger.info(f"Loading alignment model for language: {language_code}")
        _align_model, _align_metadata = whisperx.load_align_model(
            language_code=language_code,
            device=device,
        )
    return _align_model, _align_metadata


def _load_diarize_pipeline(hf_token: str):
    global _diarize_pipeline
    if _diarize_pipeline is None:
        if not hf_token:
            logger.warning("No HF token provided, diarization will be skipped")
            return None
        device = _get_device()
        logger.info("Loading diarization pipeline...")
        # Fix: DiarizationPipeline is inside whisperx.diarize in newer versions
        import whisperx.diarize
        _diarize_pipeline = whisperx.diarize.DiarizationPipeline(
            token=hf_token,
            device=device,
        )
    return _diarize_pipeline


def transcribe_audio(audio_path: str, session_id: str, hf_token: str = "") -> dict:
    """
    Run the full WhisperX pipeline:
    1. Transcribe with Whisper
    2. Align timestamps
    3. Diarize speakers (if HF token available)
    4. Normalize output
    """
    if not os.path.exists(audio_path):
        raise FileNotFoundError(f"Audio file not found: {audio_path}")

    warnings = []
    device = _get_device()

    # Step 1: Transcribe
    logger.info(f"[{session_id}] Step 1: Transcribing...")
    model = _load_model()
    audio = whisperx.load_audio(audio_path)
    result = model.transcribe(
        audio,
        batch_size=settings.whisper_batch_size,
        language=settings.whisper_language,
    )

    language = result.get("language", settings.whisper_language)
    logger.info(f"[{session_id}] Detected language: {language}")

    # Step 2: Align
    logger.info(f"[{session_id}] Step 2: Aligning timestamps...")
    try:
        align_model, align_metadata = _load_align_model(language)
        result = whisperx.align(
            result["segments"],
            align_model,
            align_metadata,
            audio,
            device=device,
            return_char_alignments=False,
        )
    except Exception as e:
        logger.warning(f"[{session_id}] Alignment failed: {e}")
        warnings.append(f"Timestamp alignment failed: {str(e)}")

    # Step 3: Diarize
    logger.info(f"[{session_id}] Step 3: Diarizing speakers...")
    diarize_ok = False
    try:
        diarize_pipeline = _load_diarize_pipeline(hf_token)
        if diarize_pipeline is not None:
            diarize_segments = diarize_pipeline(
                audio_path,
                min_speakers=settings.min_speakers,
                max_speakers=settings.max_speakers,
            )
            result = whisperx.assign_word_speakers(diarize_segments, result)
            diarize_ok = True
        else:
            warnings.append("Diarization skipped: no HF token provided")
    except Exception as e:
        logger.warning(f"[{session_id}] Diarization failed: {e}")
        warnings.append(f"Diarization failed: {str(e)}. Transcript will not have speaker labels.")

    # Step 4: Normalize output
    logger.info(f"[{session_id}] Step 4: Normalizing output...")
    segments = result.get("segments", [])

    # Collect unique speakers
    speaker_set = set()
    normalized_segments = []

    for seg in segments:
        speaker_id = seg.get("speaker", "SPEAKER_00")
        speaker_set.add(speaker_id)
        normalized_segments.append({
            "speaker": speaker_id,
            "speakerId": speaker_id,
            "start": round(seg.get("start", 0), 2),
            "end": round(seg.get("end", 0), 2),
            "text": seg.get("text", "").strip(),
        })

    # Build speaker list with friendly labels
    speakers_sorted = sorted(speaker_set)
    speakers = []
    speaker_label_map = {}
    for i, sid in enumerate(speakers_sorted):
        label = f"Speaker {i + 1}"
        speakers.append({"id": sid, "label": label})
        speaker_label_map[sid] = label

    # Apply friendly labels to segments
    for seg in normalized_segments:
        seg["speaker"] = speaker_label_map.get(seg["speakerId"], seg["speaker"])

    # Calculate duration
    duration = 0.0
    if normalized_segments:
        duration = max(s["end"] for s in normalized_segments)

    output = {
        "sessionId": session_id,
        "language": language,
        "durationSeconds": round(duration, 2),
        "speakers": speakers,
        "segments": normalized_segments,
        "warnings": warnings,
    }

    logger.info(
        f"[{session_id}] Transcription complete: "
        f"{len(normalized_segments)} segments, "
        f"{len(speakers)} speakers, "
        f"{duration:.1f}s duration"
    )

    return output
