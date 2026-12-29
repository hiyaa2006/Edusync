import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import { apiClient, ApiError } from '../../lib/apiClient';
import { createIdempotencyKey, formatRelativeDue, formatShortDate } from '../../lib/domain';
import type { AssignmentItem, PaginatedResponse } from '../../types/api';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeletonPage,
  PageHeader,
} from '../../components/ui/Primitives';

export const AssignmentsPage: React.FC = () => {
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [draftText, setDraftText] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<PaginatedResponse<AssignmentItem>>('/assignments');
      setAssignments(res.items);
      setSelectedId((prev) =>
        res.items.some((a) => a.id === prev) ? prev : res.items[0]?.id || ''
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to load assignments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  const active = assignments.find((a) => a.id === selectedId) || assignments[0];

  useEffect(() => {
    setDraftText('');
    setNotice(null);
  }, [active?.id]);

  const handleSubmitText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || submitting) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiClient.post<{ assignment: AssignmentItem }>(
        `/assignments/${active.id}/submissions`,
        { content: draftText.trim() },
        { idempotencyKey: createIdempotencyKey(`asg_${active.id}`) }
      );
      setAssignments((prev) =>
        prev.map((a) => (a.id === active.id ? res.assignment : a))
      );
      setDraftText('');
      setNotice('Submission received. Marks remain pending until reviewed and approved by your teacher.');
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to submit assignment.');
    } finally {
      setSubmitting(false);
    }
  };

  const wordCount = draftText.trim() ? draftText.trim().split(/\s+/).filter(Boolean).length : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assignments"
        subtitle="Review instructions and grading rubrics, submit written responses, and see clearly whether feedback is pending teacher review or officially approved."
      />

      {error && <ErrorBanner message={error} onRetry={loadAssignments} />}
      {notice && (
        <div
          role="status"
          className="rounded-xl border border-[#84A98C]/40 bg-[#D5DFC9]/60 px-4 py-3 text-[14px] text-[#24382E]"
        >
          {notice}
        </div>
      )}

      {loading ? (
        <LoadingSkeletonPage />
      ) : error ? null : assignments.length === 0 ? (
        <EmptyState
          title="No assignments posted yet."
          description="Instructions, rubrics, and submission forms for your enrolled classes will appear here once posted."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Assignments List */}
          <div className="lg:col-span-4 space-y-2.5">
            {assignments.map((item) => {
              const selected = active?.id === item.id;
              const statusLabel =
                item.status === 'graded'
                  ? 'Approved grade'
                  : item.status === 'pending_review'
                    ? 'Pending teacher review'
                    : 'Not submitted';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#D5DFC9]/55 border-[#84A98C]'
                      : 'bg-white border-[#344E41]/10 hover:bg-[#FAF9F2]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[12px] text-[#526B5D]">
                    <span className="font-mono font-medium text-[#344E41]">{item.class_code}</span>
                    <span className="tabular-nums">{formatShortDate(item.due_date)}</span>
                  </div>
                  <p className="mt-1 text-[15px] font-semibold text-[#344E41] leading-snug">
                    {item.title}
                  </p>
                  <p className="mt-1.5 text-[12px] text-[#526B5D]">{statusLabel}</p>
                </button>
              );
            })}
          </div>

          {/* Active Assignment Details */}
          {active && (
            <Card className="lg:col-span-8 space-y-6">
              <div className="border-b border-[#344E41]/10 pb-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#526B5D]">
                  <span>
                    <span className="font-mono text-[#344E41]">{active.class_code}</span> · {active.unit_title}
                  </span>
                  <span className="tabular-nums">
                    {formatRelativeDue(active.due_date)} · {active.max_score} pts max
                  </span>
                </div>
                <h2 className="mt-2 text-[25px] font-semibold text-[#344E41] leading-tight">
                  {active.title}
                </h2>
                <p className="mt-3 text-[15px] leading-[1.7] text-[#344E41]">
                  {active.instructions}
                </p>
                {active.source_ref_note && (
                  <p className="mt-2 text-[12px] font-mono text-[#526B5D]">
                    {active.source_ref_note}
                  </p>
                )}
              </div>

              {/* Rubric Matrix */}
              <div>
                <h3 className="text-[18px] font-semibold text-[#344E41] mb-3">Grading rubric</h3>
                <div className="overflow-x-auto rounded-xl border border-[#344E41]/10">
                  <table className="w-full text-left border-collapse text-[13px]">
                    <thead className="bg-[#FAF9F2] border-b border-[#344E41]/10 text-[#526B5D]">
                      <tr>
                        <th className="py-2.5 px-4 font-medium">Criterion</th>
                        <th className="py-2.5 px-4 font-medium">Expectation</th>
                        <th className="py-2.5 px-4 font-medium text-right whitespace-nowrap">Points</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#344E41]/10 bg-white">
                      {(active.submission?.rubric_evaluations || active.rubric).map((row) => (
                        <tr key={row.id}>
                          <td className="py-3 px-4 font-medium text-[#344E41] align-top whitespace-nowrap">
                            {row.criterion}
                          </td>
                          <td className="py-3 px-4 text-[#526B5D] align-top leading-relaxed">
                            <p>{row.description}</p>
                            {row.comment && (
                              <p className="mt-1 text-[12px] text-[#344E41]">{row.comment}</p>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums align-top whitespace-nowrap text-[#344E41]">
                            {active.submission?.review_status === 'approved' && row.awarded_points !== null
                              ? `${row.awarded_points} / ${row.max_points}`
                              : row.ai_draft_points !== undefined && row.ai_draft_points !== null
                                ? `Draft ${row.ai_draft_points} / ${row.max_points}`
                                : `— / ${row.max_points}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Submission or Feedback Panel */}
              {active.submission ? (
                <div className="space-y-4 border-t border-[#344E41]/10 pt-5">
                  <div
                    className={`rounded-xl px-4 py-3.5 text-[14px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
                      active.submission.review_status === 'approved'
                        ? 'bg-[#D5DFC9]/60 text-[#24382E]'
                        : 'bg-[#F7EFE0] text-[#734A17]'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-medium">
                      {active.submission.review_status === 'approved' ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>Marks approved by teacher</span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-4 h-4 shrink-0" />
                          <span>Pending teacher review — marks not yet official</span>
                        </>
                      )}
                    </div>
                    <span className="font-mono text-[14px] font-semibold tabular-nums">
                      {active.submission.review_status === 'approved' && active.submission.final_score !== null
                        ? `${active.submission.final_score} / ${active.submission.max_score} pts`
                        : `Awaiting approval`}
                    </span>
                  </div>

                  {active.submission.teacher_feedback && (
                    <div className="rounded-xl bg-[#FAF9F2] border border-[#344E41]/10 p-4">
                      <p className="text-[12px] font-medium text-[#2F4F3E]">
                        Approved teacher feedback
                      </p>
                      <p className="mt-1.5 text-[14px] text-[#344E41] leading-relaxed">
                        {active.submission.teacher_feedback}
                      </p>
                    </div>
                  )}

                  {active.submission.review_status === 'pending_teacher_review' &&
                    active.submission.ai_draft_feedback && (
                      <div className="rounded-xl bg-[#FAF9F2] border border-[#C28A38]/30 p-4">
                        <p className="text-[12px] font-medium text-[#734A17]">
                          Preliminary AI draft note (not final mark)
                        </p>
                        <p className="mt-1.5 text-[14px] text-[#344E41] leading-relaxed">
                          {active.submission.ai_draft_feedback}
                        </p>
                      </div>
                    )}

                  <div>
                    <p className="text-[12px] text-[#526B5D] mb-1.5 tabular-nums">
                      Your submitted response · {active.submission.word_count} words ·{' '}
                      {formatShortDate(active.submission.submitted_at)}
                    </p>
                    <div className="rounded-xl border border-[#344E41]/10 bg-[#FAF9F2]/60 p-4 text-[14px] leading-relaxed text-[#344E41]">
                      {active.submission.content}
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitText} className="space-y-3 border-t border-[#344E41]/10 pt-5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="assignment-text" className="text-[14px] font-semibold text-[#344E41]">
                      Your typed response
                    </label>
                    <span className="text-[12px] font-mono text-[#526B5D] tabular-nums">
                      {wordCount} word{wordCount === 1 ? '' : 's'}
                    </span>
                  </div>
                  <textarea
                    id="assignment-text"
                    rows={6}
                    required
                    minLength={20}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    placeholder="Write your clear, evidence-based response referencing your lecture notes..."
                    className="w-full rounded-xl border border-[#344E41]/20 bg-[#FAF9F2]/50 px-4 py-3 text-[15px] leading-relaxed text-[#344E41] placeholder:text-[#6E8477] focus:border-[#84A98C] focus:bg-white resize-y"
                  />
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <p className="text-[12px] text-[#526B5D]">
                      Submissions enter the teacher review queue. Final marks are published only after approval.
                    </p>
                    <Button type="submit" disabled={submitting || draftText.trim().length < 20}>
                      {submitting ? 'Submitting...' : 'Submit assignment'}
                    </Button>
                  </div>
                </form>
              )}
            </Card>
          )}
        </div>
      )}
    </div>
  );
};
