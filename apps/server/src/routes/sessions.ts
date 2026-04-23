import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';
import {
  createSession,
  getSession,
  listSessions,
  deleteSession,
  incrementChunkCount,
  getChunksDir,
  updateSession,
} from '../services/sessionService.js';
import { processSession, getReport, getReportTxt } from '../services/reportService.js';
import { generatePdf } from '../services/pdfService.js';
import { logger } from '../lib/logger.js';

export const sessionRouter = Router();

// Helper to safely extract route params
function paramId(req: Request): string {
  const id = req.params.id;
  return Array.isArray(id) ? id[0] : id;
}

// ── Validation Schemas ──

const startSessionSchema = z.object({
  title: z.string().optional(),
  meetingUrl: z.string().url().optional(),
  meetMetadata: z
    .object({
      meetingTitle: z.string().optional(),
      participants: z.array(z.string()).optional(),
      captions: z.array(z.string()).optional(),
    })
    .optional(),
});

// ── Multer for chunk upload ──

const chunkStorage = multer.diskStorage({
  destination: async (req, _file, cb) => {
    const sessionId = paramId(req);
    const dir = getChunksDir(sessionId);
    try {
      await fs.mkdir(dir, { recursive: true });
      cb(null, dir);
    } catch (err) {
      cb(err as Error, dir);
    }
  },
  filename: async (req, _file, cb) => {
    const sessionId = paramId(req);
    try {
      const count = await incrementChunkCount(sessionId);
      const ext = _file.originalname.split('.').pop() || 'webm';
      cb(null, `chunk-${count.toString().padStart(5, '0')}.${ext}`);
    } catch (err) {
      cb(err as Error, '');
    }
  },
});

const upload = multer({
  storage: chunkStorage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB max per chunk
});

// ── Routes ──

// POST /api/sessions/start
sessionRouter.post('/start', async (req: Request, res: Response) => {
  try {
    const body = startSessionSchema.parse(req.body);
    const session = await createSession({
      title: body.title,
      meetingUrl: body.meetingUrl,
      meetMetadata: body.meetMetadata as Record<string, unknown>,
    });
    res.json({ sessionId: session.id, status: session.status });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: err.errors });
      return;
    }
    throw err;
  }
});

// POST /api/sessions/:id/chunks
sessionRouter.post('/:id/chunks', upload.single('chunk'), async (req: Request, res: Response) => {
  try {
    const id = paramId(req);
    if (!req.file) {
      res.status(400).json({ error: 'No chunk file provided' });
      return;
    }
    const session = await getSession(id);
    logger.info(`Chunk uploaded for session ${id}: ${req.file.filename}`);
    res.json({
      sessionId: session.id,
      chunkCount: session.chunkCount,
      filename: req.file.filename,
    });
  } catch (err) {
    const error = err as Error;
    if (error.message?.includes('ENOENT')) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    throw err;
  }
});

// POST /api/sessions/:id/stop
sessionRouter.post('/:id/stop', async (req: Request, res: Response) => {
  try {
    const id = paramId(req);
    const session = await getSession(id);

    if (session.status !== 'recording') {
      res.status(400).json({
        error: `Session is not recording (current status: ${session.status})`,
      });
      return;
    }

    await updateSession(id, {
      status: 'uploaded',
      endTime: new Date().toISOString(),
    });

    // Start processing asynchronously
    processSession(id).catch((err) => {
      logger.error(`Background processing failed for ${id}:`, err);
    });

    res.json({
      sessionId: session.id,
      status: 'uploaded',
      message: 'Session stopped. Processing started.',
    });
  } catch (err) {
    const error = err as Error;
    if (error.message?.includes('ENOENT')) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    throw err;
  }
});

// GET /api/sessions
sessionRouter.get('/', async (_req: Request, res: Response) => {
  const sessions = await listSessions();
  res.json(sessions);
});

// GET /api/sessions/:id
sessionRouter.get('/:id', async (req: Request, res: Response) => {
  try {
    const session = await getSession(paramId(req));
    res.json(session);
  } catch {
    res.status(404).json({ error: 'Session not found' });
  }
});

// GET /api/sessions/:id/report
sessionRouter.get('/:id/report', async (req: Request, res: Response) => {
  const report = await getReport(paramId(req));
  if (!report) {
    res.status(404).json({ error: 'Report not found or not yet generated' });
    return;
  }
  res.json(report);
});

// GET /api/sessions/:id/report/txt
sessionRouter.get('/:id/report/txt', async (req: Request, res: Response) => {
  const id = paramId(req);
  const txt = await getReportTxt(id);
  if (!txt) {
    res.status(404).json({ error: 'TXT report not found' });
    return;
  }
  const session = await getSession(id);
  const filename = `Lazymeet-${session.startTime.slice(0, 10)}-${session.id}.txt`;
  res.setHeader('Content-Type', 'text/plain');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(txt);
});

// GET /api/sessions/:id/report/pdf
sessionRouter.get('/:id/report/pdf', async (req: Request, res: Response) => {
  try {
    const id = paramId(req);
    const session = await getSession(id);
    const sessionDir = path.join(getChunksDir(id), '..');
    const existingPdf = path.join(sessionDir, 'report.pdf');

    let pdfPath: string;
    try {
      await fs.access(existingPdf);
      pdfPath = existingPdf;
    } catch {
      // Generate PDF on demand
      pdfPath = await generatePdf(id);
    }

    const filename = `Lazymeet-${session.startTime.slice(0, 10)}-${session.id}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    const pdfBuffer = await fs.readFile(pdfPath);
    res.send(pdfBuffer);
  } catch (err) {
    const error = err as Error;
    logger.error('PDF generation failed:', error.message);
    res.status(500).json({ error: 'PDF generation failed', message: error.message });
  }
});

// DELETE /api/sessions/:id
sessionRouter.delete('/:id', async (req: Request, res: Response) => {
  try {
    await deleteSession(paramId(req));
    res.json({ success: true });
  } catch {
    res.status(404).json({ error: 'Session not found' });
  }
});
