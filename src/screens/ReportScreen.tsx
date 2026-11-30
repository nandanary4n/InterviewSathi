import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  History,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AppConfig, InterviewReport } from '../types';
import { LockedFeature } from '../components/LockedFeature';
import { ScoreCard } from '../components/ScoreCard';
import { buildConversationActionPlan } from '../utils/scoring';

interface ReportScreenProps {
  report: InterviewReport;
  config: AppConfig;
  isSpeaking: boolean;
  pastSessions: InterviewReport[];
  onListenSummary: () => void;
  onStopSpeaking: () => void;
  onPracticeAgain: () => void;
  onChangeRole: () => void;
  onSelectPastSession: (report: InterviewReport) => void;
  onLockedFeatureClick: () => void;
}

export const ReportScreen: React.FC<ReportScreenProps> = ({
  report,
  config,
  isSpeaking,
  pastSessions,
  onListenSummary,
  onStopSpeaking,
  onPracticeAgain,
  onChangeRole,
  onSelectPastSession,
  onLockedFeatureClick,
}) => {
  const isDemo = config.mode === 'demo' || report.mode === 'demo';
  const fillerEntries = Object.entries(report.metrics.fillerBreakdown).sort((a, b) => b[1] - a[1]);
  const maxFillerCount = fillerEntries[0]?.[1] ?? 1;
  const skippedCount = report.perQuestion.filter((q) => !q.userAnswer.trim()).length;
  const actionPlan = buildConversationActionPlan({
    scores: report.scores,
    metrics: report.metrics,
    fumbles: report.fumbles,
    skippedCount,
  });
  const readinessBadgeClass =
    actionPlan.readinessTone === 'good'
      ? 'border-[#22C55E]/40 bg-[#22C55E]/15 text-[#22C55E]'
      : actionPlan.readinessTone === 'warn'
        ? 'border-[#FF9933]/40 bg-[#FF9933]/15 text-[#FF9933]'
        : 'border-rose-400/40 bg-rose-500/15 text-rose-300';

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Report Header + Primary Actions */}
      <section className="flex flex-col justify-between gap-4 rounded-3xl border border-white/10 bg-[#171B36] p-5 sm:p-6 md:flex-row md:items-center">
        <div>
          <p className="text-xs font-medium text-[#FF9933]">
            Mock Interview Report · {report.role} · {report.level}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Great effort, {report.name}!
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
            {report.summary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={isSpeaking ? onStopSpeaking : onListenSummary}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#FF9933]/40 bg-[#FF9933]/15 px-4 py-2.5 text-sm font-semibold text-[#FF9933] hover:bg-[#FF9933]/25 transition-colors focus-visible:outline-2 focus-visible:outline-[#FF9933] cursor-pointer"
          >
            {isSpeaking ? (
              <>
                <VolumeX size={16} aria-hidden="true" />
                <span>Stop audio</span>
              </>
            ) : (
              <>
                <Volume2 size={16} aria-hidden="true" />
                <span>Listen to feedback</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onPracticeAgain}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#FF9933] px-5 py-2.5 text-sm font-bold text-[#0F1226] hover:bg-[#FFA64D] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF9933] cursor-pointer"
          >
            <RotateCcw size={16} aria-hidden="true" />
            <span>Practice again</span>
          </button>

          <button
            type="button"
            onClick={onChangeRole}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-white/12 bg-[#1E2448] px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-[#FF9933] cursor-pointer"
          >
            <RefreshCw size={15} aria-hidden="true" />
            <span>Change role</span>
          </button>
        </div>
      </section>

      {/* 3 Score Cards */}
      <section aria-label="Interview scores" className="grid gap-4 md:grid-cols-3">
        <ScoreCard
          label="Confidence"
          score={report.scores.confidence}
          subtitle="Based on speaking pace, low filler words, and smooth flow."
        />
        <ScoreCard
          label="Clarity"
          score={report.scores.clarity}
          subtitle={`Avg ${report.metrics.avgAnswerWords} words/answer · Ideal 25–180 words.`}
        />
        <ScoreCard
          label="Answer Quality"
          score={report.scores.answerQuality}
          subtitle={`${Math.round(report.metrics.avgKeywordCoverage * 100)}% key interview concepts covered.`}
        />
      </section>

      {/* Delivery Metrics: WPM, Fillers List, Fumble Moments */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-white/8 bg-[#171B36] p-5">
          <h2 className="text-sm font-bold text-white">Speaking Pace &amp; Filler Words</h2>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
            <span>
              Pace:{' '}
              <strong className="font-mono tabular-nums text-white">
                {report.metrics.wordsPerMinute} WPM
              </strong>{' '}
              <span className="text-slate-400">(ideal 110–160)</span>
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>
              Total fillers:{' '}
              <strong className="font-mono tabular-nums text-white">
                {report.metrics.fillerCount}
              </strong>
            </span>
          </div>

          <div className="mt-4 border-t border-white/8 pt-3">
            {fillerEntries.length === 0 ? (
              <p className="flex items-center gap-2 text-xs text-[#22C55E]">
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>Zero filler words detected. Crisp, composed delivery!</span>
              </p>
            ) : (
              <div className="space-y-2">
                {fillerEntries.slice(0, 6).map(([word, count]) => (
                  <div key={word} className="flex items-center gap-3 text-xs">
                    <span className="w-24 truncate font-mono text-slate-200">&ldquo;{word}&rdquo;</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#131730]">
                      <div
                        className="h-full rounded-full bg-[#FF9933]"
                        style={{ width: `${Math.max(12, Math.round((count / maxFillerCount) * 100))}%` }}
                      />
                    </div>
                    <span className="w-8 text-right font-mono tabular-nums text-[#FF9933]">×{count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-white/8 bg-[#171B36] p-5">
          <h2 className="text-sm font-bold text-white">Fumble Moments</h2>
          <p className="mt-1 text-xs text-slate-400">
            Quiet hints triggered during pauses (&gt;4s) or repeated fillers.
          </p>

          <div className="mt-3 space-y-2">
            {report.fumbles.length === 0 ? (
              <p className="flex items-center gap-2 text-xs text-[#22C55E]">
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>No fumble moments recorded during this session.</span>
              </p>
            ) : (
              report.fumbles.map((fumble, idx) => (
                <div
                  key={`${fumble.questionId}-${idx}`}
                  className="flex items-start gap-2 rounded-xl bg-[#1E2448]/70 px-3 py-2 text-xs text-slate-200"
                >
                  <AlertCircle size={14} className="mt-0.5 shrink-0 text-[#FF9933]" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="font-semibold text-white">{fumble.detail}</span>
                    <span className="text-slate-400"> · {fumble.questionText}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Whole-Conversation Analysis & Action Plan */}
      <section
        aria-label="Overall conversation analysis"
        className="rounded-2xl border border-white/10 bg-[#171B36] p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">Overall Conversation Analysis &amp; What to Improve</h2>
          <span className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${readinessBadgeClass}`}>
            {actionPlan.readinessLabel}
          </span>
        </div>
        <ul className="space-y-2 text-sm text-slate-200">
          {actionPlan.improvements.map((point, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF9933]" aria-hidden="true" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* AI Personalised Feedback Card (Locked in Demo Mode, Unlocked in Full Mode) */}
      <section aria-label="AI personalised feedback" className="grid gap-4 md:grid-cols-2">
        {isDemo ? (
          <>
            <LockedFeature
              title="AI personalised feedback"
              description="Deep coaching tailored to your exact answers, strengths, and role expectations."
              badgeText="API key required"
              onClick={onLockedFeatureClick}
            />
            <LockedFeature
              title="AI better answers written for you"
              description="Your own answers rewritten into polished, interview-ready English responses."
              badgeText="API key required"
              onClick={onLockedFeatureClick}
            />
          </>
        ) : (
          <div className="md:col-span-2 rounded-2xl border border-[#FF9933]/35 bg-[#1D203D] p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#FF9933]">
              <Sparkles size={16} aria-hidden="true" />
              <span>AI Personalised Feedback</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-100">
              {report.aiFeedback || report.summary}
            </p>
          </div>
        )}
      </section>

      {/* Question-by-Question Breakdown */}
      <section aria-label="Question breakdown" className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold text-white">Question-by-Question Breakdown</h2>
          <span className="font-mono text-xs tabular-nums text-slate-400">
            {report.perQuestion.length} {report.perQuestion.length === 1 ? 'question' : 'questions'}
          </span>
        </div>

        {report.perQuestion.length === 0 ? (
          <div className="rounded-2xl border border-white/8 bg-[#171B36] p-6 text-center text-sm text-slate-400">
            No questions were answered in this session yet. Tap &ldquo;Practice again&rdquo; to try a full run.
          </div>
        ) : (
          <div className="space-y-4">
            {report.perQuestion.map((item, idx) => (
              <article
                key={`${item.questionId}-${idx}`}
                className="rounded-2xl border border-white/8 bg-[#171B36] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-white">
                    {idx + 1}. {item.question}
                  </h3>
                  <span className="font-mono text-xs tabular-nums text-slate-400">
                    Concept match: {item.keywordCoverage}%
                  </span>
                </div>

                {/* User's Transcript */}
                <div className="space-y-2 border-t border-white/6 pt-3">
                  <p className="text-xs font-semibold text-[#60A5FA]">Your answer</p>
                  <p className="text-sm leading-relaxed text-slate-200">
                    {item.userAnswer || <em className="text-slate-500">(Skipped)</em>}
                  </p>
                  {item.followUpQuestion && (
                    <div className="mt-2 rounded-xl bg-[#131730] p-3 text-xs space-y-1">
                      <p className="font-semibold text-[#FF9933]">
                        Follow-up: {item.followUpQuestion}
                      </p>
                      <p className="text-slate-300">
                        {item.followUpAnswer || <em className="text-slate-500">(No response)</em>}
                      </p>
                    </div>
                  )}
                </div>

                {/* Localized Tip */}
                <div className="rounded-xl border border-[#FF9933]/25 bg-[#231F38] px-4 py-3">
                  <p className="text-xs font-semibold text-[#FF9933]">Coaching tip</p>
                  <p className="mt-1 text-sm leading-relaxed text-amber-100">{item.tip}</p>
                </div>

                {/* Better Answer */}
                <div className="rounded-xl border border-[#22C55E]/20 bg-[#13262A]/60 px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#22C55E]">Better answer</p>
                    {item.isAiBetterAnswer && (
                      <span className="text-xs font-medium text-[#FF9933]">
                        Rewritten by AI
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-slate-100">
                    {item.betterAnswer}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Past Sessions List (last 10 stored in localStorage) */}
      {pastSessions.length > 0 && (
        <section aria-label="Past sessions" className="border-t border-white/10 pt-6">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
            <History size={16} className="text-[#FF9933]" aria-hidden="true" />
            <span>Past sessions</span>
            <span className="font-mono text-xs font-normal tabular-nums text-slate-400">
              ({pastSessions.length} saved in browser)
            </span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {pastSessions.map((past) => {
              const isCurrent = past.id === report.id;
              const avg = (
                (past.scores.confidence + past.scores.clarity + past.scores.answerQuality) /
                3
              ).toFixed(1);
              return (
                <button
                  key={past.id}
                  type="button"
                  onClick={() => onSelectPastSession(past)}
                  className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#FF9933] cursor-pointer ${
                    isCurrent
                      ? 'border-[#FF9933]/50 bg-[#1F2448]'
                      : 'border-white/8 bg-[#171B36] hover:border-white/20'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{past.role}</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {past.name} · {new Date(past.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold tabular-nums text-[#22C55E] shrink-0">
                    {avg}/10
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
};
