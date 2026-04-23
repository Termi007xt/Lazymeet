import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { formatDate, formatTime, getSpeakerColor, downloadBlob } from '../lib/utils';
import type { MeetingReport } from '@lazymeet/types';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts';

export default function ReportPage() {
  const { id } = useParams<{ id: string }>();

  const { data: report, isLoading, error } = useQuery({
    queryKey: ['report', id],
    queryFn: () => api.getReport(id!),
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="inline-block w-10 h-10 border-2 border-primary-400 border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-surface-700">Loading report...</p>
        </div>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="glass-card p-8 border-l-4 border-red-500">
        <h2 className="text-xl font-semibold text-red-300 mb-2">Report Not Found</h2>
        <p className="text-surface-700">
          {(error as Error)?.message || 'The report may still be processing. Refresh to check.'}
        </p>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6">
      <ReportHeader report={report} sessionId={id!} />
      <WarningsPanel warnings={report.warnings} />
      <MetricsGrid report={report} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TalkTimeChart report={report} />
        <WorkStatusChart report={report} />
      </div>
      <SummarySection report={report} />
      <MomSection report={report} />
      <DecisionsSection report={report} />
      <ActionItemsSection report={report} />
      <BlockersSection report={report} />
      <SolutionsSection report={report} />
      <WorkStatusSection report={report} />
      <OpenQuestionsSection report={report} />
      <TranscriptSection report={report} />
    </div>
  );
}

// ── Report Header ──

function ReportHeader({ report, sessionId }: { report: MeetingReport; sessionId: string }) {
  const handlePdf = async () => {
    try {
      const blob = await api.downloadPdf(sessionId);
      downloadBlob(blob, `Lazymeet-${report.meeting.startTime.slice(0, 10)}-${sessionId}.pdf`);
    } catch (err) {
      alert('PDF download failed. Make sure the server is running.');
    }
  };

  const handleTxt = async () => {
    try {
      const blob = await api.downloadTxt(sessionId);
      downloadBlob(blob, `Lazymeet-${report.meeting.startTime.slice(0, 10)}-${sessionId}.txt`);
    } catch (err) {
      alert('TXT download failed. Make sure the server is running.');
    }
  };

  return (
    <div className="glass-card p-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold gradient-text mb-1">{report.meeting.title}</h1>
          <div className="flex items-center gap-4 text-sm text-surface-700">
            <span>{formatDate(report.meeting.startTime)}</span>
            <span>{report.meeting.durationMinutes} min</span>
            <span>{report.metrics.totalSpeakers} speakers</span>
            <span className="text-surface-700">|</span>
            <span className="capitalize">{report.meeting.platform}</span>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handlePdf}
            className="px-4 py-2 rounded-lg gradient-bg text-white text-sm font-medium hover:opacity-90 transition-opacity"
            id="download-pdf"
          >
            Download PDF
          </button>
          <button
            onClick={handleTxt}
            className="px-4 py-2 rounded-lg bg-surface-200 text-surface-800 text-sm font-medium hover:bg-surface-300 transition-colors"
            id="download-txt"
          >
            Download TXT
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Warnings ──

function WarningsPanel({ warnings }: { warnings: string[] }) {
  if (warnings.length === 0) return null;
  return (
    <div className="glass-card p-4 border-l-4 border-amber-500">
      <h3 className="text-sm font-semibold text-amber-300 mb-2">Warnings</h3>
      <ul className="space-y-1">
        {warnings.map((w, i) => (
          <li key={i} className="text-sm text-amber-200/80 flex items-start gap-2">
            <span className="text-amber-400 mt-0.5">⚠</span>
            {w}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Metrics Grid ──

function MetricsGrid({ report }: { report: MeetingReport }) {
  const m = report.metrics;
  const cards = [
    { label: 'Speakers', value: m.totalSpeakers, color: 'text-primary-400' },
    { label: 'Turns', value: m.totalTurns, color: 'text-blue-400' },
    { label: 'Avg Turn', value: `${m.avgTurnLengthSec}s`, color: 'text-cyan-400' },
    { label: 'Dominant Speaker', value: `${m.dominantSpeakerPct}%`, color: 'text-amber-400' },
    { label: 'Decisions', value: m.decisionCount, color: 'text-emerald-400' },
    { label: 'Action Items', value: m.actionItemCount, color: 'text-violet-400' },
    { label: 'Blockers', value: m.blockerCount, color: 'text-red-400' },
    { label: 'Open Questions', value: m.openQuestionCount, color: 'text-orange-400' },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {cards.map((card) => (
        <div key={card.label} className="glass-card-sm p-4 text-center hover-lift">
          <div className={`text-2xl font-bold ${card.color}`}>{card.value}</div>
          <div className="text-xs text-surface-700 mt-1">{card.label}</div>
        </div>
      ))}
    </div>
  );
}

// ── Talk Time Chart ──

function TalkTimeChart({ report }: { report: MeetingReport }) {
  const data = report.participants.map((p, i) => ({
    name: p.label,
    seconds: Math.round(p.talkTimeSeconds),
    fill: getSpeakerColor(i),
  }));

  return (
    <div className="glass-card p-5">
      <h3 className="text-sm font-semibold text-surface-800 mb-4">Talk Time by Speaker</h3>
      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={data} layout="vertical" margin={{ left: 20, right: 20 }}>
          <XAxis type="number" tick={{ fill: '#9ca3af', fontSize: 11 }} />
          <YAxis type="category" dataKey="name" tick={{ fill: '#d1d5db', fontSize: 12 }} width={80} />
          <Tooltip
            contentStyle={{
              background: 'rgba(255,255,255,0.95)',
              border: '1px solid rgba(0,0,0,0.1)',
              borderRadius: '8px',
              color: '#171717',
            }}
            formatter={(value: number) => [`${value}s`, 'Talk Time']}
          />
          <Bar dataKey="seconds" radius={[0, 6, 6, 0]}>
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Work Status Chart ──

function WorkStatusChart({ report }: { report: MeetingReport }) {
  const data = [
    { name: 'Completed', value: report.metrics.completedCount, fill: '#10b981' },
    { name: 'In Progress', value: report.metrics.inProgressCount, fill: '#f59e0b' },
    { name: 'Pending', value: report.metrics.pendingCount, fill: '#6366f1' },
  ].filter((d) => d.value > 0);

  if (data.length === 0) {
    return (
      <div className="glass-card p-5">
        <h3 className="text-sm font-semibold text-surface-800 mb-4">Work Status</h3>
        <div className="flex items-center justify-center h-[250px] text-surface-700 text-sm">
          No work status items extracted
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card p-5">
      <h3 className="text-sm font-semibold text-surface-800 mb-4">Work Status Distribution</h3>
      <ResponsiveContainer width="100%" height={250}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={90} paddingAngle={4}>
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.fill} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              background: 'rgba(255,255,255,0.95)',
              border: '1px solid rgba(0,0,0,0.1)',
              borderRadius: '8px',
              color: '#171717',
            }}
          />
          <Legend
            formatter={(value) => <span style={{ color: '#d1d5db', fontSize: '12px' }}>{value}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Summary ──

function SummarySection({ report }: { report: MeetingReport }) {
  if (report.summary.length === 0) return null;
  return (
    <div className="glass-card p-5">
      <h2 className="text-lg font-semibold gradient-text mb-3">Executive Summary</h2>
      <ul className="space-y-2">
        {report.summary.map((s, i) => (
          <li key={i} className="flex items-start gap-2 text-sm text-surface-800">
            <span className="text-primary-400 mt-1 text-xs">●</span>
            {s}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Minutes of Meeting ──

function MomSection({ report }: { report: MeetingReport }) {
  if (report.minutesOfMeeting.length === 0) return null;
  return (
    <div className="glass-card p-5">
      <h2 className="text-lg font-semibold gradient-text mb-3">Minutes of Meeting</h2>
      <ol className="space-y-1.5">
        {report.minutesOfMeeting.map((m, i) => (
          <li key={i} className="flex items-start gap-3 text-sm text-surface-800">
            <span className="text-surface-700 text-xs font-mono w-5 shrink-0 text-right">{i + 1}</span>
            {m}
          </li>
        ))}
      </ol>
    </div>
  );
}

// ── Decisions ──

function DecisionsSection({ report }: { report: MeetingReport }) {
  if (report.decisions.length === 0) return null;
  return (
    <div className="glass-card p-5">
      <h2 className="text-lg font-semibold gradient-text mb-3">Decisions</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-surface-200">
              <th className="text-left py-2 px-3 text-surface-700 font-medium">Decision</th>
              <th className="text-left py-2 px-3 text-surface-700 font-medium w-32">Owner</th>
              <th className="text-left py-2 px-3 text-surface-700 font-medium w-32">Speaker</th>
            </tr>
          </thead>
          <tbody>
            {report.decisions.map((d, i) => (
              <tr key={i} className="border-b border-surface-200 hover:bg-surface-100 transition-colors">
                <td className="py-2.5 px-3 text-surface-800">{d.text}</td>
                <td className="py-2.5 px-3 text-surface-700">{d.owner}</td>
                <td className="py-2.5 px-3 text-surface-700">{d.sourceSpeaker}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Action Items ──

function ActionItemsSection({ report }: { report: MeetingReport }) {
  if (report.actionItems.length === 0) return null;

  const priorityColors: Record<string, string> = {
    critical: 'bg-red-500/20 text-red-300',
    high: 'bg-orange-500/20 text-orange-300',
    medium: 'bg-amber-500/20 text-amber-300',
    low: 'bg-emerald-500/20 text-emerald-300',
  };

  const statusColors: Record<string, string> = {
    todo: 'bg-blue-500/20 text-blue-300',
    'in-progress': 'bg-amber-500/20 text-amber-300',
    done: 'bg-emerald-500/20 text-emerald-300',
  };

  return (
    <div className="glass-card p-5">
      <h2 className="text-lg font-semibold gradient-text mb-3">
        Action Items <span className="text-surface-700 text-sm font-normal">({report.actionItems.length})</span>
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-surface-200">
              <th className="text-left py-2 px-3 text-surface-700 font-medium">Task</th>
              <th className="text-left py-2 px-3 text-surface-700 font-medium w-28">Owner</th>
              <th className="text-left py-2 px-3 text-surface-700 font-medium w-24">Priority</th>
              <th className="text-left py-2 px-3 text-surface-700 font-medium w-24">Status</th>
              <th className="text-left py-2 px-3 text-surface-700 font-medium w-28">Due</th>
            </tr>
          </thead>
          <tbody>
            {report.actionItems.map((a, i) => (
              <tr key={i} className="border-b border-surface-200 hover:bg-surface-100 transition-colors">
                <td className="py-2.5 px-3 text-surface-800">{a.task}</td>
                <td className="py-2.5 px-3 text-surface-700">{a.owner}</td>
                <td className="py-2.5 px-3">
                  <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${priorityColors[a.priority] || ''}`}>
                    {a.priority}
                  </span>
                </td>
                <td className="py-2.5 px-3">
                  <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${statusColors[a.status] || ''}`}>
                    {a.status}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-surface-700 text-xs">{a.dueDate || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Blockers ──

function BlockersSection({ report }: { report: MeetingReport }) {
  if (report.blockers.length === 0) return null;
  return (
    <div className="glass-card p-5 border-l-4 border-red-500/50">
      <h2 className="text-lg font-semibold text-red-300 mb-3">
        Blockers <span className="text-surface-700 text-sm font-normal">({report.blockers.length})</span>
      </h2>
      <div className="space-y-3">
        {report.blockers.map((b, i) => (
          <div key={i} className="glass-card-sm p-4">
            <p className="text-sm font-medium text-surface-900 mb-2">{b.problem}</p>
            <div className="grid grid-cols-3 gap-2 text-xs text-surface-700">
              <div><span className="text-surface-700">Owner:</span> {b.owner}</div>
              <div><span className="text-surface-700">Impact:</span> {b.impact}</div>
              <div><span className="text-surface-700">Next:</span> {b.nextStep}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Solutions ──

function SolutionsSection({ report }: { report: MeetingReport }) {
  if (report.solutions.length === 0) return null;
  return (
    <div className="glass-card p-5">
      <h2 className="text-lg font-semibold gradient-text mb-3">Proposed Solutions</h2>
      <div className="space-y-2">
        {report.solutions.map((s, i) => (
          <div key={i} className="flex items-start gap-3 glass-card-sm p-3">
            <span className="text-emerald-400 mt-0.5">💡</span>
            <div className="flex-1">
              <p className="text-sm text-surface-800">{s.proposal}</p>
              <p className="text-xs text-surface-700 mt-1">
                By: {s.proposedBy} &middot;
                <span className={`ml-1 ${s.status === 'accepted' ? 'text-emerald-400' : s.status === 'rejected' ? 'text-red-400' : 'text-amber-400'}`}>
                  {s.status}
                </span>
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Work Status ──

function WorkStatusSection({ report }: { report: MeetingReport }) {
  const { completed, inProgress, pending } = report.workStatus;
  if (completed.length === 0 && inProgress.length === 0 && pending.length === 0) return null;

  return (
    <div className="glass-card p-5">
      <h2 className="text-lg font-semibold gradient-text mb-4">Work Status</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <WorkList title="Completed" items={completed} color="text-emerald-400" icon="✓" />
        <WorkList title="In Progress" items={inProgress} color="text-amber-400" icon="◎" />
        <WorkList title="Pending" items={pending} color="text-violet-400" icon="○" />
      </div>
    </div>
  );
}

function WorkList({ title, items, color, icon }: { title: string; items: string[]; color: string; icon: string }) {
  if (items.length === 0) return null;
  return (
    <div className="glass-card-sm p-4">
      <h4 className={`text-sm font-semibold ${color} mb-2`}>{title} ({items.length})</h4>
      <ul className="space-y-1">
        {items.map((item, i) => (
          <li key={i} className="text-xs text-surface-800 flex items-start gap-2">
            <span className={`${color} mt-0.5`}>{icon}</span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Open Questions ──

function OpenQuestionsSection({ report }: { report: MeetingReport }) {
  if (report.openQuestions.length === 0) return null;
  return (
    <div className="glass-card p-5">
      <h2 className="text-lg font-semibold gradient-text mb-3">Open Questions</h2>
      <ul className="space-y-2">
        {report.openQuestions.map((q, i) => (
          <li key={i} className="flex items-start gap-2 text-sm text-surface-800">
            <span className="text-orange-400 mt-0.5">?</span>
            {q}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Transcript ──

function TranscriptSection({ report }: { report: MeetingReport }) {
  if (report.transcript.length === 0) return null;

  const speakerIndex = new Map<string, number>();
  report.participants.forEach((p, i) => speakerIndex.set(p.label, i));

  return (
    <div className="glass-card p-5">
      <h2 className="text-lg font-semibold gradient-text mb-4">
        Transcript <span className="text-surface-700 text-sm font-normal">({report.transcript.length} segments)</span>
      </h2>
      <div className="space-y-2 max-h-[600px] overflow-y-auto pr-2">
        {report.transcript.map((seg, i) => {
          const idx = speakerIndex.get(seg.speaker) ?? 0;
          const color = getSpeakerColor(idx);
          return (
            <div key={i} className="flex items-start gap-3 py-1 hover:bg-surface-100 px-2 rounded transition-colors">
              <span className="text-[11px] text-surface-700 font-mono w-12 shrink-0 pt-0.5">
                {formatTime(seg.start)}
              </span>
              <span
                className="px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0"
                style={{ backgroundColor: `${color}20`, color }}
              >
                {seg.speaker}
              </span>
              <span className="text-sm text-surface-800 leading-relaxed">{seg.text}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

