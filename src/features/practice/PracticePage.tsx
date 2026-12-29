import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { apiClient, ApiError } from '../../lib/apiClient';
import {
  createIdempotencyKey,
  formatDuration,
  formatRelativeDue,
  getMasteryBand,
} from '../../lib/domain';
import type {
  PaginatedResponse,
  QuizAttemptResult,
  QuizDetail,
  QuizSummary,
} from '../../types/api';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeletonPage,
  MasteryBandLabel,
  PageHeader,
} from '../../components/ui/Primitives';

export const PracticePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [kindFilter, setKindFilter] = useState<'all' | 'practice' | 'assigned_assessment'>('all');
  const [activeQuiz, setActiveQuiz] = useState<QuizDetail | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [stepIndex, setStepIndex] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [startedAt, setStartedAt] = useState<number>(0);
  const [result, setResult] = useState<QuizAttemptResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // One idempotency key per quiz attempt session to prevent duplicate submissions
  const attemptIdempotencyRef = useRef<string>('');

  const loadQuizzes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<PaginatedResponse<QuizSummary>>('/quizzes');
      setQuizzes(res.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to load practice quizzes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQuizzes();
  }, [loadQuizzes]);

  const startQuiz = useCallback(async (quizId: string) => {
    setStarting(true);
    setError(null);
    setResult(null);
    try {
      const detail = await apiClient.get<QuizDetail>(`/quizzes/${quizId}`);
      attemptIdempotencyRef.current = createIdempotencyKey(`quiz_${quizId}`);
      setActiveQuiz(detail);
      setAnswers({});
      setStepIndex(0);
      setRemainingSeconds(detail.time_limit_minutes * 60);
      setStartedAt(Date.now());
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to start this quiz.');
    } finally {
      setStarting(false);
    }
  }, []);

  // Auto-open quiz if ?quiz= param is present
  useEffect(() => {
    const paramQuiz = searchParams.get('quiz');
    if (paramQuiz && !activeQuiz && !result && !starting) {
      startQuiz(paramQuiz);
    }
  }, [searchParams, activeQuiz, result, starting, startQuiz]);

  // Countdown timer during active attempt
  useEffect(() => {
    if (!activeQuiz || result) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeQuiz, result]);

  const handleSubmitAttempt = async () => {
    if (!activeQuiz || submitting) return;
    setSubmitting(true);
    setError(null);
    const elapsedSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
    try {
      const submissionResult = await apiClient.post<QuizAttemptResult>(
        `/quizzes/${activeQuiz.id}/attempts`,
        {
          answers,
          time_taken_seconds: elapsedSeconds,
        },
        {
          idempotencyKey: attemptIdempotencyRef.current || createIdempotencyKey(`quiz_${activeQuiz.id}`),
        }
      );
      setResult(submissionResult);
      loadQuizzes();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not submit your quiz attempt.');
    } finally {
      setSubmitting(false);
    }
  };

  const exitRunner = () => {
    setActiveQuiz(null);
    setResult(null);
    setAnswers({});
    const next = new URLSearchParams(searchParams);
    next.delete('quiz');
    setSearchParams(next);
  };

  if (result) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-[#344E41]/10 pb-5">
          <div>
            <p className="text-[13px] text-[#526B5D]">
              <span className="font-mono text-[#344E41]">{result.class_code}</span> · Attempt #{result.attempt_number} ·{' '}
              <span className="tabular-nums">{formatDuration(result.time_taken_seconds)}</span>
            </p>
            <h1 className="mt-1 text-[28px] font-semibold text-[#344E41]">{result.quiz_title}</h1>
          </div>
          <Button variant="outline" onClick={exitRunner}>
            <ArrowLeft className="w-4 h-4" />
            Back to Practice Centre
          </Button>
        </div>

        <Card className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 bg-[#FAF9F2]">
          <div>
            <p className="text-[13px] text-[#526B5D]">Attempt score</p>
            <p className="mt-1 font-display text-[42px] font-semibold text-[#344E41] leading-none tabular-nums">
              {result.score_percent}%
            </p>
            <p className="mt-2 text-[14px] text-[#526B5D] tabular-nums">
              {result.correct_count} of {result.total_questions} questions correct
            </p>
          </div>
          <div className="sm:text-right space-y-2">
            <MasteryBandLabel band={result.mastery_band} showRange />
            <p className="text-[12px] text-[#526B5D] max-w-xs">
              Single-quiz attempts update your rolling topic estimate and adaptive 7-day revision plan.
            </p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => startQuiz(result.quiz_id)}
            >
              Retake quiz
            </Button>
          </div>
        </Card>

        <section className="space-y-4">
          <h2 className="text-[20px] font-semibold text-[#344E41]">Answer breakdown & explanations</h2>
          {result.breakdown.map((item, idx) => (
            <Card key={item.question_id} className="space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-2.5 min-w-0">
                  {item.is_correct ? (
                    <CheckCircle2 className="w-5 h-5 text-[#344E41] shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-5 h-5 text-[#8C3D2E] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="text-[12px] font-mono text-[#526B5D]">Question {idx + 1}</p>
                    <h3 className="mt-0.5 text-[16px] font-semibold text-[#344E41]">
                      {item.prompt}
                    </h3>
                  </div>
                </div>
                <span
                  className={`text-[12px] font-medium shrink-0 ${
                    item.is_correct ? 'text-[#2F4F3E]' : 'text-[#8C3D2E]'
                  }`}
                >
                  {item.is_correct ? 'Correct' : 'Needs review'}
                </span>
              </div>
              <p className="text-[14px] text-[#344E41] leading-relaxed pl-7">
                {item.explanation}
              </p>
              <p className="text-[12px] font-mono text-[#526B5D] pl-7">
                Source: {item.source_citation}
              </p>
            </Card>
          ))}
        </section>
      </div>
    );
  }

  if (activeQuiz) {
    const q = activeQuiz.questions[stepIndex];
    const answeredCount = Object.keys(answers).length;
    const isLast = stepIndex === activeQuiz.questions.length - 1;

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#344E41]/10 pb-5">
          <div>
            <p className="text-[13px] text-[#526B5D]">
              <span className="font-mono text-[#344E41]">{activeQuiz.class_code}</span> · {activeQuiz.topic}
            </p>
            <h1 className="mt-1 text-[26px] font-semibold text-[#344E41]">{activeQuiz.title}</h1>
          </div>
          <div className="flex items-center gap-4">
            <div
              className={`inline-flex items-center gap-1.5 font-mono text-[14px] font-medium tabular-nums ${
                remainingSeconds < 60 ? 'text-[#8C3D2E]' : 'text-[#344E41]'
              }`}
              aria-label="Time remaining"
            >
              <Clock className="w-4 h-4" />
              <span>{formatDuration(remainingSeconds)}</span>
            </div>
            <Button variant="outline" size="sm" onClick={exitRunner}>
              Exit quiz
            </Button>
          </div>
        </div>

        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        {/* Step Indicator */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2" role="group" aria-label="Question steps">
            {activeQuiz.questions.map((item, i) => {
              const isAnswered = Boolean(answers[item.id]);
              const isCurrent = i === stepIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStepIndex(i)}
                  className={`h-9 w-9 rounded-lg font-mono text-[13px] font-medium border transition-colors cursor-pointer tabular-nums ${
                    isCurrent
                      ? 'bg-[#344E41] text-[#FAF9F2] border-[#344E41]'
                      : isAnswered
                        ? 'bg-[#D5DFC9] text-[#24382E] border-[#84A98C]/60'
                        : 'bg-white text-[#526B5D] border-[#344E41]/15 hover:bg-[#FAF9F2]'
                  }`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <p className="text-[13px] text-[#526B5D] tabular-nums">
            {answeredCount} of {activeQuiz.questions.length} answered
          </p>
        </div>

        <Card className="space-y-6">
          <div>
            <p className="text-[12px] font-mono text-[#526B5D]">
              Question {stepIndex + 1} of {activeQuiz.questions.length}
              {q.source_hint ? ` · Ref: ${q.source_hint}` : ''}
            </p>
            <h2 className="mt-2 text-[22px] font-semibold text-[#344E41] leading-snug">
              {q.prompt}
            </h2>
          </div>

          <fieldset className="space-y-2.5">
            <legend className="sr-only">Answer choices</legend>
            {q.options.map((opt) => {
              const selected = answers[q.id] === opt.id;
              return (
                <label
                  key={opt.id}
                  className={`flex items-start gap-3 rounded-xl border px-4 py-3.5 cursor-pointer transition-colors ${
                    selected
                      ? 'border-[#344E41] bg-[#D5DFC9]/45 text-[#24382E]'
                      : 'border-[#344E41]/15 bg-white text-[#344E41] hover:bg-[#FAF9F2]'
                  }`}
                >
                  <input
                    type="radio"
                    name={`question_${q.id}`}
                    value={opt.id}
                    checked={selected}
                    onChange={() =>
                      setAnswers((prev) => ({
                        ...prev,
                        [q.id]: opt.id,
                      }))
                    }
                    className="mt-1 accent-[#344E41]"
                  />
                  <span className="text-[15px] leading-snug">{opt.text}</span>
                </label>
              );
            })}
          </fieldset>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#344E41]/10">
            <Button
              variant="outline"
              disabled={stepIndex === 0}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            >
              Previous
            </Button>

            {isLast ? (
              <Button
                disabled={submitting || answeredCount === 0}
                onClick={handleSubmitAttempt}
              >
                {submitting ? 'Submitting attempt...' : 'Submit quiz'}
              </Button>
            ) : (
              <Button onClick={() => setStepIndex((i) => Math.min(activeQuiz.questions.length - 1, i + 1))}>
                Next question
              </Button>
            )}
          </div>
        </Card>
      </div>
    );
  }

  const filtered = quizzes.filter((q) => kindFilter === 'all' || q.kind === kindFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Practice Centre"
        subtitle="Topic-wise practice checks and teacher-assigned assessments. Every attempt shows source-backed explanations."
      />

      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#D5DFC9]/45 p-1 w-fit" role="tablist">
        {[
          { key: 'all', label: 'All sets' },
          { key: 'assigned_assessment', label: 'Assigned assessments' },
          { key: 'practice', label: 'Topic practice' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={kindFilter === tab.key}
            onClick={() => setKindFilter(tab.key as typeof kindFilter)}
            className={`rounded-md px-3.5 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
              kindFilter === tab.key
                ? 'bg-white text-[#24382E] shadow-sm'
                : 'text-[#526B5D] hover:text-[#344E41]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadQuizzes} />}

      {loading ? (
        <LoadingSkeletonPage />
      ) : error ? null : filtered.length === 0 ? (
        <EmptyState
          title="No quizzes assigned yet."
          description={
            kindFilter === 'all'
              ? 'Quizzes and topic practice sets published by your teachers will appear here.'
              : 'Switch tabs or check back once your teacher assigns a quiz in this category.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((quiz) => (
            <Card key={quiz.id} className="flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center justify-between gap-2 text-[12px] text-[#526B5D]">
                  <span>
                    <span className="font-mono font-medium text-[#344E41]">{quiz.class_code}</span> ·{' '}
                    {quiz.kind === 'assigned_assessment' ? 'Assigned assessment' : 'Topic practice'}
                  </span>
                  <span className="tabular-nums">{quiz.difficulty}</span>
                </div>
                <h2 className="mt-2 text-[20px] font-semibold text-[#344E41] leading-snug">
                  {quiz.title}
                </h2>
                <p className="mt-1.5 text-[13px] text-[#526B5D] tabular-nums">
                  {quiz.question_count} questions · {quiz.time_limit_minutes} min limit
                  {quiz.due_date ? ` · ${formatRelativeDue(quiz.due_date)}` : ''}
                </p>
              </div>

              <div className="flex items-end justify-between gap-4 border-t border-[#344E41]/10 pt-4">
                <div>
                  {quiz.best_score !== null ? (
                    <div className="space-y-0.5">
                      <p className="text-[12px] text-[#526B5D] tabular-nums">
                        Best: <span className="font-semibold text-[#344E41]">{quiz.best_score}%</span> ({quiz.attempt_count}{' '}
                        attempt{quiz.attempt_count === 1 ? '' : 's'})
                      </p>
                      <MasteryBandLabel band={getMasteryBand(quiz.best_score)} />
                    </div>
                  ) : (
                    <p className="text-[13px] text-[#526B5D]">Not attempted yet</p>
                  )}
                </div>

                <Button
                  size="sm"
                  disabled={starting}
                  onClick={() => startQuiz(quiz.id)}
                >
                  {quiz.attempt_count > 0 ? 'Retake' : 'Start quiz'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
