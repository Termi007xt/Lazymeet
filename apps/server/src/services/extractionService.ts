import { config } from '../config.js';
import { logger } from '../lib/logger.js';
import type {
  TranscriptResult,
  MeetingReport,
  ActionItem,
  Decision,
  Blocker,
  Solution,
  Participant,
  ReportMetrics,
} from '@lazymeet/types';

// ── Ollama-based extraction ──

const EXTRACTION_PROMPT = `You are a meeting analysis AI. Given a meeting transcript, extract the following information in JSON format.

Rules:
- Only assign an owner if explicitly stated or strongly inferable
- If owner is unclear, set owner to "Unclear"
- Do not invent due dates. If not mentioned, leave blank
- Keep outputs concise and bulletable
- Preserve source speaker attribution where possible

Return ONLY valid JSON with this exact structure:
{
  "summary": ["bullet point summaries"],
  "minutesOfMeeting": ["chronological key discussion points"],
  "decisions": [{"text": "", "owner": "", "sourceSpeaker": ""}],
  "actionItems": [{"task": "", "owner": "", "dueDate": "", "status": "todo", "priority": "medium", "sourceSpeaker": ""}],
  "blockers": [{"problem": "", "owner": "", "impact": "", "nextStep": ""}],
  "solutions": [{"proposal": "", "proposedBy": "", "status": "open"}],
  "workStatus": {"completed": [], "inProgress": [], "pending": []},
  "openQuestions": []
}

Transcript:
`;

async function extractWithOllama(
  transcript: TranscriptResult
): Promise<Partial<MeetingReport> | null> {
  if (!config.ollama.enabled) return null;

  const transcriptText = transcript.segments
    .map((s) => `[${s.speaker}] ${s.text}`)
    .join('\n');

  const prompt = EXTRACTION_PROMPT + transcriptText;

  try {
    logger.info('Attempting Ollama extraction...');
    const response = await fetch(`${config.ollama.baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.ollama.model,
        prompt,
        stream: false,
        format: 'json',
        options: {
          temperature: 0.1,
          num_predict: 4096,
        },
      }),
      signal: AbortSignal.timeout(300000), // 5 min
    });

    if (!response.ok) {
      logger.warn(`Ollama returned ${response.status}`);
      return null;
    }

    const data = (await response.json()) as { response: string };
    let parsed: Record<string, unknown>;

    try {
      parsed = JSON.parse(data.response);
    } catch {
      // Try to repair JSON by finding first { and last }
      const text = data.response;
      const start = text.indexOf('{');
      const end = text.lastIndexOf('}');
      if (start >= 0 && end > start) {
        try {
          parsed = JSON.parse(text.slice(start, end + 1));
        } catch {
          logger.warn('Failed to parse Ollama JSON response even after repair');
          return null;
        }
      } else {
        return null;
      }
    }

    logger.info('Ollama extraction successful');
    return parsed as Partial<MeetingReport>;
  } catch (err: unknown) {
    const error = err as Error;
    logger.warn('Ollama extraction failed:', error.message);
    return null;
  }
}

// ── Rule-based fallback extraction ──

const ACTION_PATTERNS = [
  /(?:will|should|need to|must|going to|has to|plan to|assigned to)\s+(.+)/i,
  /(?:action item|todo|task):\s*(.+)/i,
  /(?:please|pls)\s+(.+)/i,
];

const DECISION_PATTERNS = [
  /(?:decided|decision|agreed|we'll go with|let's go with|approved|we will)\s+(.+)/i,
  /(?:the plan is|we're going to)\s+(.+)/i,
];

const BLOCKER_PATTERNS = [
  /(?:blocked|blocker|blocking|stuck|bottleneck|impediment|can't proceed)\s*(?:on|by|because)?\s*(.+)/i,
  /(?:problem|issue|challenge):\s*(.+)/i,
];

const QUESTION_PATTERNS = [
  /(?:question|wondering|unclear|not sure|don't know|anyone know)\s*(?:about|if|whether|how|what|why|when)?\s*(.+)\??/i,
];

const COMPLETED_PATTERNS = [
  /(?:completed|finished|done|shipped|deployed|released|merged)\s+(.+)/i,
];

const IN_PROGRESS_PATTERNS = [
  /(?:working on|in progress|started|developing|currently)\s+(.+)/i,
];

const PENDING_PATTERNS = [
  /(?:pending|waiting|not started|upcoming|next|backlog)\s+(.+)/i,
];

const SOLUTION_PATTERNS = [
  /(?:solution|propose|suggestion|could|we could|maybe we|how about)\s+(.+)/i,
];

function extractWithRules(transcript: TranscriptResult): Partial<MeetingReport> {
  logger.info('Using rule-based extraction fallback');

  const actionItems: ActionItem[] = [];
  const decisions: Decision[] = [];
  const blockers: Blocker[] = [];
  const solutions: Solution[] = [];
  const openQuestions: string[] = [];
  const completed: string[] = [];
  const inProgress: string[] = [];
  const pending: string[] = [];
  const momPoints: string[] = [];

  for (const segment of transcript.segments) {
    const text = segment.text.trim();
    if (!text) continue;

    // Always add to MOM
    if (text.length > 20) {
      momPoints.push(`[${segment.speaker}] ${text}`);
    }

    // Check patterns
    for (const pattern of ACTION_PATTERNS) {
      const match = text.match(pattern);
      if (match) {
        actionItems.push({
          task: match[1].trim(),
          owner: segment.speaker,
          dueDate: '',
          status: 'todo',
          priority: 'medium',
          sourceSpeaker: segment.speaker,
          sourceTimestamp: segment.start.toFixed(2),
        });
        break;
      }
    }

    for (const pattern of DECISION_PATTERNS) {
      const match = text.match(pattern);
      if (match) {
        decisions.push({
          text: match[1].trim(),
          owner: segment.speaker,
          sourceSpeaker: segment.speaker,
          timestamp: segment.start.toFixed(2),
        });
        break;
      }
    }

    for (const pattern of BLOCKER_PATTERNS) {
      const match = text.match(pattern);
      if (match) {
        blockers.push({
          problem: match[1].trim(),
          owner: segment.speaker,
          impact: 'Unclear',
          nextStep: 'To be determined',
        });
        break;
      }
    }

    for (const pattern of SOLUTION_PATTERNS) {
      const match = text.match(pattern);
      if (match) {
        solutions.push({
          proposal: match[1].trim(),
          proposedBy: segment.speaker,
          status: 'open',
        });
        break;
      }
    }

    for (const pattern of QUESTION_PATTERNS) {
      const match = text.match(pattern);
      if (match) {
        openQuestions.push(`[${segment.speaker}] ${match[1].trim()}`);
        break;
      }
    }

    for (const pattern of COMPLETED_PATTERNS) {
      const match = text.match(pattern);
      if (match) {
        completed.push(match[1].trim());
        break;
      }
    }

    for (const pattern of IN_PROGRESS_PATTERNS) {
      const match = text.match(pattern);
      if (match) {
        inProgress.push(match[1].trim());
        break;
      }
    }

    for (const pattern of PENDING_PATTERNS) {
      const match = text.match(pattern);
      if (match) {
        pending.push(match[1].trim());
        break;
      }
    }
  }

  // Generate summary from first/last segments
  const summarySegments = transcript.segments.filter((s) => s.text.length > 30);
  const summary =
    summarySegments.length > 0
      ? summarySegments.slice(0, 5).map((s) => s.text.trim())
      : ['Meeting transcript processed with rule-based extraction.'];

  return {
    summary,
    minutesOfMeeting: momPoints.slice(0, 30),
    decisions,
    actionItems,
    blockers,
    solutions,
    workStatus: { completed, inProgress, pending },
    openQuestions,
  };
}

// ── Main extraction function ──

export async function extractMeetingIntelligence(
  transcript: TranscriptResult,
  sessionMeta: { title: string; startTime: string; endTime?: string }
): Promise<MeetingReport> {
  // Try Ollama first, fall back to rules
  let extracted = await extractWithOllama(transcript);
  const warnings = [...transcript.warnings];

  if (!extracted) {
    extracted = extractWithRules(transcript);
    warnings.push('Used rule-based extraction (Ollama unavailable). Quality may be reduced.');
  }

  // Compute participant metrics
  const speakerMap = new Map<string, { talkTime: number; turns: number }>();
  for (const seg of transcript.segments) {
    const key = seg.speaker;
    const existing = speakerMap.get(key) || { talkTime: 0, turns: 0 };
    existing.talkTime += seg.end - seg.start;
    existing.turns += 1;
    speakerMap.set(key, existing);
  }

  const participants: Participant[] = transcript.speakers.map((s) => {
    const stats = speakerMap.get(s.label) || { talkTime: 0, turns: 0 };
    return {
      label: s.label,
      displayName: null,
      talkTimeSeconds: Math.round(stats.talkTime * 100) / 100,
      turnCount: stats.turns,
    };
  });

  const totalTurns = transcript.segments.length;
  const totalTalkTime = participants.reduce((acc, p) => acc + p.talkTimeSeconds, 0);
  const maxTalkTime = Math.max(...participants.map((p) => p.talkTimeSeconds), 1);

  const durationMinutes = Math.round(transcript.durationSeconds / 60);
  const actionItems = (extracted.actionItems || []) as ActionItem[];
  const blockersList = (extracted.blockers || []) as Blocker[];
  const decisionsList = (extracted.decisions || []) as Decision[];
  const solutionsList = (extracted.solutions || []) as Solution[];
  const workStatus = (extracted.workStatus || {
    completed: [],
    inProgress: [],
    pending: [],
  }) as MeetingReport['workStatus'];
  const openQuestions = (extracted.openQuestions || []) as string[];

  const metrics: ReportMetrics = {
    totalSpeakers: participants.length,
    totalTurns,
    avgTurnLengthSec:
      totalTurns > 0 ? Math.round((totalTalkTime / totalTurns) * 100) / 100 : 0,
    dominantSpeakerPct:
      totalTalkTime > 0 ? Math.round((maxTalkTime / totalTalkTime) * 10000) / 100 : 0,
    decisionCount: decisionsList.length,
    actionItemCount: actionItems.length,
    blockerCount: blockersList.length,
    openQuestionCount: openQuestions.length,
    completedCount: workStatus.completed.length,
    inProgressCount: workStatus.inProgress.length,
    pendingCount: workStatus.pending.length,
    ownerlessActionItemCount: actionItems.filter(
      (a) => !a.owner || a.owner === 'Unclear'
    ).length,
  };

  const report: MeetingReport = {
    meeting: {
      title: sessionMeta.title,
      platform: 'google-meet',
      startTime: sessionMeta.startTime,
      endTime: sessionMeta.endTime || new Date().toISOString(),
      durationMinutes,
    },
    summary: (extracted.summary || []) as string[],
    minutesOfMeeting: (extracted.minutesOfMeeting || []) as string[],
    participants,
    decisions: decisionsList,
    actionItems,
    blockers: blockersList,
    solutions: solutionsList,
    workStatus,
    openQuestions,
    transcript: transcript.segments,
    metrics,
    warnings,
  };

  return report;
}

/**
 * Check if Ollama is available
 */
export async function checkOllama(): Promise<boolean> {
  if (!config.ollama.enabled) return false;
  try {
    const response = await fetch(`${config.ollama.baseUrl}/api/version`, {
      signal: AbortSignal.timeout(3000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
