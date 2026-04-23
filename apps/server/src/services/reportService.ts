import fs from 'fs/promises';
import path from 'path';
import { logger } from '../lib/logger.js';
import { getSessionDir, getSession, updateSession } from './sessionService.js';
import { mergeChunks, getAudioDuration } from './mergeService.js';
import { transcribe } from './transcriptionService.js';
import { extractMeetingIntelligence } from './extractionService.js';
import { generateTxt } from './exportService.js';
import type { MeetingReport, TranscriptResult } from '@lazymeet/types';

/**
 * Run the full processing pipeline for a session:
 * 1. Merge audio chunks
 * 2. Transcribe with WhisperX
 * 3. Extract structured meeting intelligence
 * 4. Save report
 * 5. Generate TXT export
 */
export async function processSession(sessionId: string): Promise<void> {
  const sessionDir = getSessionDir(sessionId);

  try {
    await updateSession(sessionId, { status: 'processing' });

    // Step 1: Merge chunks
    logger.info(`[${sessionId}] Step 1/5: Merging audio chunks...`);
    const audioPath = await mergeChunks(sessionId);
    const duration = await getAudioDuration(audioPath);
    await updateSession(sessionId, { durationSeconds: duration });

    // Step 2: Transcribe
    logger.info(`[${sessionId}] Step 2/5: Transcribing audio...`);
    let transcript: TranscriptResult;
    try {
      transcript = await transcribe(sessionId, audioPath);
    } catch (err) {
      const error = err as Error;
      logger.error(`[${sessionId}] Transcription failed: ${error.message}`);

      // Create a minimal transcript so we can still generate a report
      transcript = {
        sessionId,
        language: 'unknown',
        durationSeconds: duration,
        speakers: [],
        segments: [],
        warnings: [`Transcription failed: ${error.message}`],
      };
    }

    // Save transcript
    await fs.writeFile(
      path.join(sessionDir, 'transcript.json'),
      JSON.stringify(transcript, null, 2)
    );

    // Step 3: Extract intelligence
    logger.info(`[${sessionId}] Step 3/5: Extracting meeting intelligence...`);
    const session = await getSession(sessionId);
    const report = await extractMeetingIntelligence(transcript, {
      title: session.title,
      startTime: session.startTime,
      endTime: session.endTime,
    });

    // Step 4: Save report
    logger.info(`[${sessionId}] Step 4/5: Saving report...`);
    await fs.writeFile(
      path.join(sessionDir, 'report.json'),
      JSON.stringify(report, null, 2)
    );

    // Step 5: Generate TXT
    logger.info(`[${sessionId}] Step 5/5: Generating TXT export...`);
    const txt = generateTxt(report);
    await fs.writeFile(path.join(sessionDir, 'report.txt'), txt);

    await updateSession(sessionId, {
      status: 'completed',
      endTime: session.endTime || new Date().toISOString(),
    });

    logger.info(`[${sessionId}] Processing complete!`);
  } catch (err: unknown) {
    const error = err as Error;
    logger.error(`[${sessionId}] Processing pipeline failed: ${error.message}`);
    await updateSession(sessionId, {
      status: 'failed',
      error: error.message,
    });
  }
}

/**
 * Get the report for a session
 */
export async function getReport(sessionId: string): Promise<MeetingReport | null> {
  try {
    const reportPath = path.join(getSessionDir(sessionId), 'report.json');
    const raw = await fs.readFile(reportPath, 'utf-8');
    return JSON.parse(raw) as MeetingReport;
  } catch {
    return null;
  }
}

/**
 * Get TXT report for a session
 */
export async function getReportTxt(sessionId: string): Promise<string | null> {
  try {
    const txtPath = path.join(getSessionDir(sessionId), 'report.txt');
    return await fs.readFile(txtPath, 'utf-8');
  } catch {
    return null;
  }
}
