import { config } from '../config.js';
import { logger } from '../lib/logger.js';
import type { TranscriptResult } from '@lazymeet/types';

/**
 * Send merged audio to the Python transcription worker for processing.
 */
export async function transcribe(
  sessionId: string,
  audioPath: string,
  hfToken?: string
): Promise<TranscriptResult> {
  const workerUrl = `${config.worker.url}/transcribe`;

  logger.info(`Sending transcription request to worker: ${workerUrl}`);

  try {
    const response = await fetch(workerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: sessionId,
        audio_path: audioPath,
        hf_token: hfToken || config.hfToken,
      }),
      signal: AbortSignal.timeout(600000), // 10 min timeout
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Worker returned ${response.status}: ${errorText}`);
    }

    const result = (await response.json()) as TranscriptResult;
    logger.info(
      `Transcription complete: ${result.segments.length} segments, ${result.speakers.length} speakers`
    );
    return result;
  } catch (err: unknown) {
    const error = err as Error;
    logger.error('Transcription failed:', error.message);
    throw new Error(`Transcription failed: ${error.message}`);
  }
}

/**
 * Check if the transcription worker is available
 */
export async function checkWorker(): Promise<boolean> {
  try {
    const response = await fetch(`${config.worker.url}/health`, {
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
