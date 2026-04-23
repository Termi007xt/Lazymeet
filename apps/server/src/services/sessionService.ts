import fs from 'fs/promises';
import path from 'path';
import { nanoid } from 'nanoid';
import { paths } from '../config.js';
import { logger } from '../lib/logger.js';
import type { SessionMeta, SessionStatus, SessionListItem } from '@lazymeet/types';

function generateSessionId(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `${date}-${nanoid(10)}`;
}

function sessionDir(sessionId: string): string {
  return path.join(paths.sessions, sessionId);
}

function metaPath(sessionId: string): string {
  return path.join(sessionDir(sessionId), 'meta.json');
}

export async function createSession(opts: {
  title?: string;
  meetingUrl?: string;
  meetMetadata?: Record<string, unknown>;
}): Promise<SessionMeta> {
  const id = generateSessionId();
  const dir = sessionDir(id);

  await fs.mkdir(path.join(dir, 'chunks'), { recursive: true });
  await fs.mkdir(path.join(dir, 'merged'), { recursive: true });

  const now = new Date().toISOString();
  const meta: SessionMeta = {
    id,
    title: opts.title || `Meeting ${id}`,
    platform: 'google-meet',
    meetingUrl: opts.meetingUrl,
    startTime: now,
    status: 'recording',
    chunkCount: 0,
    warnings: [],
    createdAt: now,
    updatedAt: now,
  };

  await fs.writeFile(metaPath(id), JSON.stringify(meta, null, 2));

  // Store Meet metadata if provided
  if (opts.meetMetadata) {
    await fs.writeFile(
      path.join(dir, 'meet-metadata.json'),
      JSON.stringify(opts.meetMetadata, null, 2)
    );
  }

  logger.info(`Session created: ${id}`);
  return meta;
}

export async function getSession(sessionId: string): Promise<SessionMeta> {
  const raw = await fs.readFile(metaPath(sessionId), 'utf-8');
  return JSON.parse(raw) as SessionMeta;
}

export async function updateSession(
  sessionId: string,
  updates: Partial<SessionMeta>
): Promise<SessionMeta> {
  const meta = await getSession(sessionId);
  const updated = {
    ...meta,
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(metaPath(sessionId), JSON.stringify(updated, null, 2));
  return updated;
}

export async function listSessions(): Promise<SessionListItem[]> {
  try {
    const entries = await fs.readdir(paths.sessions, { withFileTypes: true });
    const sessions: SessionListItem[] = [];

    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name === '.gitkeep') continue;
      try {
        const meta = await getSession(entry.name);
        sessions.push({
          id: meta.id,
          title: meta.title,
          status: meta.status,
          startTime: meta.startTime,
          endTime: meta.endTime,
          durationSeconds: meta.durationSeconds,
          chunkCount: meta.chunkCount,
          createdAt: meta.createdAt,
        });
      } catch {
        logger.warn(`Skipping corrupt session: ${entry.name}`);
      }
    }

    return sessions.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch {
    return [];
  }
}

export async function deleteSession(sessionId: string): Promise<void> {
  const dir = sessionDir(sessionId);
  await fs.rm(dir, { recursive: true, force: true });
  logger.info(`Session deleted: ${sessionId}`);
}

export async function incrementChunkCount(sessionId: string): Promise<number> {
  const meta = await getSession(sessionId);
  const newCount = meta.chunkCount + 1;
  await updateSession(sessionId, { chunkCount: newCount });
  return newCount;
}

export function getSessionDir(sessionId: string): string {
  return sessionDir(sessionId);
}

export function getChunksDir(sessionId: string): string {
  return path.join(sessionDir(sessionId), 'chunks');
}

export function getMergedDir(sessionId: string): string {
  return path.join(sessionDir(sessionId), 'merged');
}
