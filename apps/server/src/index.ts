import express from 'express';
import cors from 'cors';
import fs from 'fs/promises';
import { config, paths } from './config.js';
import { logger, setLogLevel } from './lib/logger.js';
import { requestLogger, errorHandler } from './middleware/index.js';
import { sessionRouter } from './routes/sessions.js';
import { healthRouter } from './routes/health.js';

async function ensureDirectories() {
  await fs.mkdir(paths.sessions, { recursive: true });
  await fs.mkdir(paths.temp, { recursive: true });
}

async function main() {
  // Set log level from config
  setLogLevel(config.logLevel as 'debug' | 'info' | 'warn' | 'error');

  // Ensure data directories exist
  await ensureDirectories();

  const app = express();

  // Middleware
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(requestLogger);

  // Routes
  app.use('/api/sessions', sessionRouter);
  app.use('/api/health', healthRouter);

  // Error handler
  app.use(errorHandler);

  // Start server
  const port = config.port;
  app.listen(port, () => {
    logger.info(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    logger.info(`  ${config.appName} API Server`);
    logger.info(`  Port:     ${port}`);
    logger.info(`  Data:     ${config.dataDir}`);
    logger.info(`  Worker:   ${config.worker.url}`);
    logger.info(`  Ollama:   ${config.ollama.baseUrl} (${config.ollama.enabled ? 'enabled' : 'disabled'})`);
    logger.info(`  FFmpeg:   ${config.ffmpeg.path}`);
    logger.info(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  });
}

main().catch((err) => {
  logger.error('Failed to start server:', err);
  process.exit(1);
});
