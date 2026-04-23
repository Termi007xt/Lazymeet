import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';
import { paths } from '../config.js';
import { logger } from '../lib/logger.js';
import { getChunksDir, getMergedDir } from './sessionService.js';

const execAsync = promisify(exec);

/**
 * Merge all audio chunks for a session into a single WAV file.
 * Uses ffmpeg concat demuxer for ordered merge, then converts to 16kHz mono WAV.
 */
export async function mergeChunks(sessionId: string): Promise<string> {
  const chunksDir = getChunksDir(sessionId);
  const mergedDir = getMergedDir(sessionId);
  const outputPath = path.join(mergedDir, 'audio.wav');

  // List and sort chunks
  const files = await fs.readdir(chunksDir);
  const chunkFiles = files
    .filter((f) => f.endsWith('.webm') || f.endsWith('.ogg') || f.endsWith('.wav'))
    .sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10);
      const numB = parseInt(b.replace(/\D/g, ''), 10);
      return numA - numB;
    });

  if (chunkFiles.length === 0) {
    throw new Error(`No audio chunks found for session ${sessionId}`);
  }

  logger.info(`Merging ${chunkFiles.length} chunks for session ${sessionId}`);

  const combinedWebmPath = path.join(paths.temp, `${sessionId}-combined.webm`);
  
  // Binary concatenate all chunks into a single file
  logger.info(`Binary concatenating ${chunkFiles.length} chunks to ${combinedWebmPath}`);
  await fs.writeFile(combinedWebmPath, Buffer.alloc(0)); // Create/clear file
  for (const chunkFile of chunkFiles) {
    const chunkPath = path.join(chunksDir, chunkFile);
    const data = await fs.readFile(chunkPath);
    await fs.appendFile(combinedWebmPath, data);
  }

  const ffmpeg = paths.ffmpegBin;
  const cmd = `"${ffmpeg}" -y -i "${combinedWebmPath}" -ar 16000 -ac 1 -c:a pcm_s16le "${outputPath}"`;

  logger.info(`FFmpeg command: ${cmd}`);

  try {
    const { stdout, stderr } = await execAsync(cmd, { timeout: 300000 });
    if (stderr) logger.debug('FFmpeg stderr:', stderr);
    if (stdout) logger.debug('FFmpeg stdout:', stdout);
  } catch (err: unknown) {
    const error = err as Error;
    logger.error(`FFmpeg merge failed for session ${sessionId}:`, error.message);
    throw new Error(`Audio merge failed: ${error.message}`);
  }

  // Clean up combined webm temp file
  try {
    await fs.unlink(combinedWebmPath);
  } catch {
    // ignore cleanup errors
  }

  // Verify output exists
  try {
    const stat = await fs.stat(outputPath);
    logger.info(`Merged audio: ${outputPath} (${(stat.size / 1024 / 1024).toFixed(2)} MB)`);
  } catch {
    throw new Error(`Merged output file not found: ${outputPath}`);
  }

  return outputPath;
}

/**
 * Get audio duration using ffprobe
 */
export async function getAudioDuration(filePath: string): Promise<number> {
  const ffprobe = paths.ffprobeBin;
  const cmd = `"${ffprobe}" -v error -show_entries format=duration -of csv=p=0 "${filePath}"`;

  try {
    const { stdout } = await execAsync(cmd);
    return parseFloat(stdout.trim()) || 0;
  } catch (err) {
    logger.warn('Could not determine audio duration:', err);
    return 0;
  }
}

/**
 * Check if ffmpeg is available
 */
export async function checkFfmpeg(): Promise<boolean> {
  try {
    await execAsync(`"${paths.ffmpegBin}" -version`);
    return true;
  } catch {
    return false;
  }
}
