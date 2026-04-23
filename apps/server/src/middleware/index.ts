import type { Request, Response, NextFunction } from 'express';
import { logger } from '../lib/logger.js';

export function requestLogger(req: Request, _res: Response, next: NextFunction) {
  const start = Date.now();
  const originalEnd = _res.end;

  _res.end = function (...args: Parameters<typeof originalEnd>) {
    const duration = Date.now() - start;
    logger.info(`${req.method} ${req.originalUrl} ${_res.statusCode} ${duration}ms`);
    return originalEnd.apply(_res, args);
  } as typeof originalEnd;

  next();
}

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction) {
  logger.error('Unhandled error:', err.message, err.stack);
  res.status(500).json({
    error: 'Internal server error',
    message: err.message,
  });
}
