import puppeteer from 'puppeteer';
import path from 'path';
import fs from 'fs/promises';
import { logger } from '../lib/logger.js';
import { getSessionDir } from './sessionService.js';
import { getReport } from './reportService.js';

/**
 * Generate a PDF report for a session using Puppeteer.
 * Renders an HTML report template and prints to PDF.
 */
export async function generatePdf(sessionId: string): Promise<string> {
  const report = await getReport(sessionId);
  if (!report) {
    throw new Error(`Report not found for session ${sessionId}`);
  }

  const sessionDir = getSessionDir(sessionId);
  const pdfPath = path.join(sessionDir, 'report.pdf');

  const html = buildReportHtml(report);

  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });

    await page.pdf({
      path: pdfPath,
      format: 'A4',
      margin: { top: '20mm', bottom: '20mm', left: '15mm', right: '15mm' },
      printBackground: true,
    });

    logger.info(`PDF generated: ${pdfPath}`);
    return pdfPath;
  } finally {
    if (browser) await browser.close();
  }
}

function buildReportHtml(report: import('@lazymeet/types').MeetingReport): string {
  const css = `
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #1a1a2e; line-height: 1.6; padding: 0; }
    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; margin-bottom: 20px; }
    .header h1 { font-size: 24px; margin-bottom: 5px; }
    .header .meta { font-size: 12px; opacity: 0.9; }
    .section { margin-bottom: 20px; page-break-inside: avoid; }
    .section h2 { font-size: 16px; color: #667eea; border-bottom: 2px solid #667eea; padding-bottom: 5px; margin-bottom: 10px; }
    .section h3 { font-size: 14px; color: #444; margin-bottom: 8px; }
    ul { padding-left: 20px; }
    li { margin-bottom: 4px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 12px; }
    th { background: #f0f0f5; text-align: left; padding: 8px; border: 1px solid #ddd; }
    td { padding: 8px; border: 1px solid #ddd; }
    .metric-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 15px; }
    .metric-card { background: #f8f9ff; border-radius: 8px; padding: 12px; text-align: center; }
    .metric-card .value { font-size: 24px; font-weight: bold; color: #667eea; }
    .metric-card .label { font-size: 11px; color: #666; }
    .speaker-chip { display: inline-block; background: #667eea; color: white; padding: 2px 8px; border-radius: 12px; font-size: 11px; margin-right: 4px; }
    .transcript-entry { margin-bottom: 6px; font-size: 12px; }
    .transcript-entry .time { color: #999; font-size: 11px; }
    .warning { background: #fff3cd; border-left: 4px solid #ffc107; padding: 8px 12px; margin-bottom: 10px; font-size: 12px; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; }
    .badge-todo { background: #e3f2fd; color: #1565c0; }
    .badge-high { background: #fce4ec; color: #c62828; }
    .badge-medium { background: #fff3e0; color: #e65100; }
    .badge-low { background: #e8f5e9; color: #2e7d32; }
    .footer { text-align: center; font-size: 10px; color: #999; margin-top: 30px; padding-top: 10px; border-top: 1px solid #eee; }
  `;

  const metricsHtml = `
    <div class="metric-grid">
      <div class="metric-card"><div class="value">${report.metrics.totalSpeakers}</div><div class="label">Speakers</div></div>
      <div class="metric-card"><div class="value">${report.metrics.totalTurns}</div><div class="label">Turns</div></div>
      <div class="metric-card"><div class="value">${report.metrics.actionItemCount}</div><div class="label">Action Items</div></div>
      <div class="metric-card"><div class="value">${report.metrics.decisionCount}</div><div class="label">Decisions</div></div>
      <div class="metric-card"><div class="value">${report.metrics.blockerCount}</div><div class="label">Blockers</div></div>
      <div class="metric-card"><div class="value">${report.metrics.openQuestionCount}</div><div class="label">Open Questions</div></div>
      <div class="metric-card"><div class="value">${report.meeting.durationMinutes}m</div><div class="label">Duration</div></div>
      <div class="metric-card"><div class="value">${report.metrics.dominantSpeakerPct}%</div><div class="label">Dominant Speaker</div></div>
    </div>
  `;

  const warningsHtml = report.warnings.length > 0
    ? report.warnings.map(w => `<div class="warning">${escapeHtml(w)}</div>`).join('')
    : '';

  const summaryHtml = report.summary.length > 0
    ? `<div class="section"><h2>Executive Summary</h2><ul>${report.summary.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ul></div>`
    : '';

  const momHtml = report.minutesOfMeeting.length > 0
    ? `<div class="section"><h2>Minutes of Meeting</h2><ul>${report.minutesOfMeeting.map(m => `<li>${escapeHtml(m)}</li>`).join('')}</ul></div>`
    : '';

  const decisionsHtml = report.decisions.length > 0
    ? `<div class="section"><h2>Decisions</h2><table><tr><th>Decision</th><th>Owner</th><th>Speaker</th></tr>${report.decisions.map(d => `<tr><td>${escapeHtml(d.text)}</td><td>${escapeHtml(d.owner)}</td><td>${escapeHtml(d.sourceSpeaker)}</td></tr>`).join('')}</table></div>`
    : '';

  const actionItemsHtml = report.actionItems.length > 0
    ? `<div class="section"><h2>Action Items</h2><table><tr><th>Task</th><th>Owner</th><th>Priority</th><th>Status</th><th>Due</th></tr>${report.actionItems.map(a => `<tr><td>${escapeHtml(a.task)}</td><td>${escapeHtml(a.owner)}</td><td><span class="badge badge-${a.priority}">${a.priority}</span></td><td><span class="badge badge-${a.status}">${a.status}</span></td><td>${escapeHtml(a.dueDate || 'N/A')}</td></tr>`).join('')}</table></div>`
    : '';

  const blockersHtml = report.blockers.length > 0
    ? `<div class="section"><h2>Blockers</h2><table><tr><th>Problem</th><th>Owner</th><th>Impact</th><th>Next Step</th></tr>${report.blockers.map(b => `<tr><td>${escapeHtml(b.problem)}</td><td>${escapeHtml(b.owner)}</td><td>${escapeHtml(b.impact)}</td><td>${escapeHtml(b.nextStep)}</td></tr>`).join('')}</table></div>`
    : '';

  const solutionsHtml = report.solutions.length > 0
    ? `<div class="section"><h2>Proposed Solutions</h2><table><tr><th>Proposal</th><th>Proposed By</th><th>Status</th></tr>${report.solutions.map(s => `<tr><td>${escapeHtml(s.proposal)}</td><td>${escapeHtml(s.proposedBy)}</td><td>${s.status}</td></tr>`).join('')}</table></div>`
    : '';

  const workStatusHtml = `<div class="section"><h2>Work Status</h2>
    ${report.workStatus.completed.length > 0 ? `<h3>Completed</h3><ul>${report.workStatus.completed.map(w => `<li>${escapeHtml(w)}</li>`).join('')}</ul>` : ''}
    ${report.workStatus.inProgress.length > 0 ? `<h3>In Progress</h3><ul>${report.workStatus.inProgress.map(w => `<li>${escapeHtml(w)}</li>`).join('')}</ul>` : ''}
    ${report.workStatus.pending.length > 0 ? `<h3>Pending</h3><ul>${report.workStatus.pending.map(w => `<li>${escapeHtml(w)}</li>`).join('')}</ul>` : ''}
  </div>`;

  const questionsHtml = report.openQuestions.length > 0
    ? `<div class="section"><h2>Open Questions</h2><ul>${report.openQuestions.map(q => `<li>${escapeHtml(q)}</li>`).join('')}</ul></div>`
    : '';

  const participantsHtml = `<div class="section"><h2>Participants</h2><table><tr><th>Speaker</th><th>Talk Time</th><th>Turns</th></tr>${report.participants.map(p => `<tr><td>${escapeHtml(p.label)}</td><td>${p.talkTimeSeconds}s</td><td>${p.turnCount}</td></tr>`).join('')}</table></div>`;

  const transcriptHtml = report.transcript.length > 0
    ? `<div class="section"><h2>Transcript</h2>${report.transcript.map(t => {
        const time = formatTimePdf(t.start);
        return `<div class="transcript-entry"><span class="time">[${time}]</span> <span class="speaker-chip">${escapeHtml(t.speaker)}</span> ${escapeHtml(t.text)}</div>`;
      }).join('')}</div>`
    : '';

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>${css}</style></head><body>
  <div class="header">
    <h1>${escapeHtml(report.meeting.title)}</h1>
    <div class="meta">
      ${report.meeting.platform} | ${report.meeting.startTime} | ${report.meeting.durationMinutes} minutes | ${report.metrics.totalSpeakers} speakers
    </div>
  </div>
  ${warningsHtml}
  ${metricsHtml}
  ${summaryHtml}
  ${momHtml}
  ${decisionsHtml}
  ${actionItemsHtml}
  ${blockersHtml}
  ${solutionsHtml}
  ${workStatusHtml}
  ${questionsHtml}
  ${participantsHtml}
  ${transcriptHtml}
  <div class="footer">Generated by Lazymeet | ${new Date().toISOString()}</div>
</body></html>`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTimePdf(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}
