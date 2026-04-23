import { Router } from 'express';
import { config, paths } from '../config.js';
import { checkFfmpeg } from '../services/mergeService.js';
import { checkWorker } from '../services/transcriptionService.js';
import { checkOllama } from '../services/extractionService.js';
import type { HealthResponse } from '@lazymeet/types';

export const healthRouter = Router();

const startTime = Date.now();

healthRouter.get('/', async (_req, res) => {
  const [ffmpegOk, workerOk, ollamaOk] = await Promise.all([
    checkFfmpeg(),
    checkWorker(),
    checkOllama(),
  ]);

  const allCritical = ffmpegOk && workerOk;
  const status = allCritical ? (ollamaOk ? 'ok' : 'degraded') : 'error';

  const response: HealthResponse = {
    status,
    version: '1.0.0',
    uptime: Math.floor((Date.now() - startTime) / 1000),
    services: {
      api: true,
      worker: workerOk,
      ffmpeg: ffmpegOk,
      ollama: ollamaOk,
    },
    config: {
      dataDir: config.dataDir,
      ffmpegPath: config.ffmpeg.path,
      workerUrl: config.worker.url,
      ollamaUrl: config.ollama.baseUrl,
    },
  };

  res.json(response);
});
