// ── Session Types ──

export type SessionStatus =
  | 'idle'
  | 'recording'
  | 'uploaded'
  | 'processing'
  | 'completed'
  | 'failed';

export interface SessionMeta {
  id: string;
  title: string;
  platform: 'google-meet';
  meetingUrl?: string;
  startTime: string;
  endTime?: string;
  status: SessionStatus;
  chunkCount: number;
  durationSeconds?: number;
  error?: string;
  warnings: string[];
  createdAt: string;
  updatedAt: string;
}

// ── Transcript Types ──

export interface TranscriptSpeaker {
  id: string;
  label: string;
}

export interface TranscriptSegment {
  speaker: string;
  speakerId: string;
  start: number;
  end: number;
  text: string;
}

export interface TranscriptResult {
  sessionId: string;
  language: string;
  durationSeconds: number;
  speakers: TranscriptSpeaker[];
  segments: TranscriptSegment[];
  warnings: string[];
}

// ── Report Types ──

export interface MeetingInfo {
  title: string;
  platform: 'google-meet';
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

export interface Participant {
  label: string;
  displayName: string | null;
  talkTimeSeconds: number;
  turnCount: number;
}

export interface Decision {
  text: string;
  owner: string;
  sourceSpeaker: string;
  timestamp: string;
}

export type ActionItemStatus = 'todo' | 'in-progress' | 'done';
export type ActionItemPriority = 'low' | 'medium' | 'high' | 'critical';

export interface ActionItem {
  task: string;
  owner: string;
  dueDate: string;
  status: ActionItemStatus;
  priority: ActionItemPriority;
  sourceSpeaker: string;
  sourceTimestamp: string;
}

export interface Blocker {
  problem: string;
  owner: string;
  impact: string;
  nextStep: string;
}

export type SolutionStatus = 'open' | 'accepted' | 'rejected';

export interface Solution {
  proposal: string;
  proposedBy: string;
  status: SolutionStatus;
}

export interface WorkStatus {
  completed: string[];
  inProgress: string[];
  pending: string[];
}

export interface ReportMetrics {
  totalSpeakers: number;
  totalTurns: number;
  avgTurnLengthSec: number;
  dominantSpeakerPct: number;
  decisionCount: number;
  actionItemCount: number;
  blockerCount: number;
  openQuestionCount: number;
  completedCount: number;
  inProgressCount: number;
  pendingCount: number;
  ownerlessActionItemCount: number;
}

export interface MeetingReport {
  meeting: MeetingInfo;
  summary: string[];
  minutesOfMeeting: string[];
  participants: Participant[];
  decisions: Decision[];
  actionItems: ActionItem[];
  blockers: Blocker[];
  solutions: Solution[];
  workStatus: WorkStatus;
  openQuestions: string[];
  transcript: TranscriptSegment[];
  metrics: ReportMetrics;
  warnings: string[];
}

// ── API Types ──

export interface StartSessionRequest {
  title?: string;
  meetingUrl?: string;
  meetMetadata?: {
    meetingTitle?: string;
    participants?: string[];
    captions?: string[];
  };
}

export interface StartSessionResponse {
  sessionId: string;
  status: SessionStatus;
}

export interface StopSessionResponse {
  sessionId: string;
  status: SessionStatus;
  message: string;
}

export interface SessionListItem {
  id: string;
  title: string;
  status: SessionStatus;
  startTime: string;
  endTime?: string;
  durationSeconds?: number;
  chunkCount: number;
  createdAt: string;
}

export interface HealthResponse {
  status: 'ok' | 'degraded' | 'error';
  version: string;
  uptime: number;
  services: {
    api: boolean;
    worker: boolean;
    ffmpeg: boolean;
    ollama: boolean;
  };
  config: {
    dataDir: string;
    ffmpegPath: string;
    workerUrl: string;
    ollamaUrl: string;
  };
}

// ── Extension Message Types ──

export type ExtensionMessageType =
  | 'START_CAPTURE'
  | 'STOP_CAPTURE'
  | 'CAPTURE_STATUS'
  | 'CHUNK_READY'
  | 'ERROR'
  | 'MEET_METADATA';

export interface ExtensionMessage {
  type: ExtensionMessageType;
  payload?: unknown;
}

export interface CaptureState {
  isCapturing: boolean;
  sessionId: string | null;
  tabId: number | null;
  chunkCount: number;
  startTime: string | null;
  error: string | null;
}
