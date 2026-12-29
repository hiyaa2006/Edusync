import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, BookOpenCheck, Check, Forward, Send } from 'lucide-react';
import { apiClient, ApiError } from '../../lib/apiClient';
import { formatShortDate } from '../../lib/domain';
import type { CitationChunk, DoubtEntry, EnrolledClass, PaginatedResponse } from '../../types/api';
import {
  Button,
  Card,
  Drawer,
  EmptyState,
  ErrorBanner,
  LoadingSkeletonPage,
  PageHeader,
} from '../../components/ui/Primitives';

export const DoubtSolverPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [classes, setClasses] = useState<EnrolledClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState(searchParams.get('class') || '');
  const [doubts, setDoubts] = useState<DoubtEntry[]>([]);
  const [question, setQuestion] = useState('');
  const [activeCitation, setActiveCitation] = useState<CitationChunk | null>(null);
  const [loading, setLoading] = useState(true);
  const [asking, setAsking] = useState(false);
  const [forwardingId, setForwardingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [clsRes, doubtRes] = await Promise.all([
        apiClient.get<PaginatedResponse<EnrolledClass>>('/classes'),
        apiClient.get<PaginatedResponse<DoubtEntry>>('/doubts', {
          class_id: selectedClassId || undefined,
        }),
      ]);
      setClasses(clsRes.items);
      setDoubts(doubtRes.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to load your doubt history.');
    } finally {
      setLoading(false);
    }
  }, [selectedClassId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const askQuestion = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (trimmed.length < 4 || asking || classes.length === 0) return;
    setAsking(true);
    setError(null);
    try {
      const entry = await apiClient.post<DoubtEntry>('/doubts/ask', {
        question: trimmed,
        class_id: selectedClassId || undefined,
      });
      setDoubts((prev) => [entry, ...prev]);
      setQuestion('');
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not retrieve an answer right now.');
    } finally {
      setAsking(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await askQuestion(question);
  };

  const handleForward = async (doubtId: string) => {
    setForwardingId(doubtId);
    setError(null);
    try {
      const updated = await apiClient.post<DoubtEntry>(`/doubts/${doubtId}/forward`, {});
      setDoubts((prev) => prev.map((d) => (d.id === doubtId ? updated : d)));
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not forward question to teacher queue.');
    } finally {
      setForwardingId(null);
    }
  };

  const hasClasses = classes.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ask My Teacher's Notes"
        subtitle="Answers are strictly grounded in your enrolled class’s published notes and slides. If evidence is insufficient, the solver abstains and lets you forward the question to your teacher."
      />

      {error && <ErrorBanner message={error} onRetry={loadData} onDismiss={() => setError(null)} />}

      {loading ? (
        <LoadingSkeletonPage />
      ) : error && !hasClasses && doubts.length === 0 ? null : !hasClasses ? (
        <EmptyState
          title="Join a class to ask about teacher notes"
          description="You are not enrolled in any classes yet. Join a class with your teacher’s invite code before asking a question."
          action={
            <Link
              to="/subjects"
              className="inline-flex items-center justify-center rounded-lg bg-[#84A98C] px-4 py-2 text-[14px] font-medium text-[#1C2B23] hover:bg-[#739A7C] transition-colors"
            >
              Join a Class
            </Link>
          }
        />
      ) : (
        <>
          <Card className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <label htmlFor="doubt-scope" className="text-[13px] font-medium text-[#344E41]">
                Search scope
              </label>
              <select
                id="doubt-scope"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="rounded-lg border border-[#344E41]/20 bg-[#FAF9F2] px-3 py-2 text-[13px] text-[#344E41] sm:w-64"
              >
                <option value="">All enrolled classes</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.code} — {cls.title}
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <textarea
                id="doubt-question"
                rows={3}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a conceptual question about your lecture notes, equations, or slides..."
                className="w-full rounded-xl border border-[#344E41]/20 bg-[#FAF9F2]/50 px-4 py-3 text-[15px] text-[#344E41] placeholder:text-[#6E8477] focus:border-[#84A98C] focus:bg-white resize-y"
              />
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-[12px] text-[#526B5D]">
                  Click any source chip below an answer to inspect the original page excerpt.
                </p>
                <Button type="submit" disabled={asking || question.trim().length < 4}>
                  <Send className="w-4 h-4" />
                  {asking ? 'Searching notes...' : 'Ask notes'}
                </Button>
              </div>
            </form>
          </Card>

          {doubts.length === 0 ? (
            <EmptyState
              title="No questions asked yet"
              description="Ask a question above to retrieve grounded citations from your teacher's published lecture materials."
            />
          ) : (
            <div className="space-y-5">
              {doubts.map((doubt) => (
                <Card key={doubt.id} className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#344E41]/10 pb-3">
                    <div className="min-w-0">
                      <p className="text-[12px] text-[#526B5D]">
                        <span className="font-mono text-[#344E41]">{doubt.class_code}</span> · {doubt.subject} ·{' '}
                        {formatShortDate(doubt.created_at)}
                      </p>
                      <h2 className="mt-1 text-[19px] font-semibold text-[#344E41] leading-snug">
                        {doubt.question}
                      </h2>
                    </div>
                    <span
                      className={`text-[12px] font-medium shrink-0 ${
                        doubt.abstained || doubt.confidence_level === 'partial'
                          ? 'text-[#8A5A1E]'
                          : 'text-[#2F4F3E]'
                      }`}
                    >
                      {doubt.abstained
                        ? 'Insufficient evidence (abstained)'
                        : doubt.confidence_level === 'grounded'
                          ? 'Grounded in published notes'
                          : 'Partial evidence — verify excerpt'}
                    </span>
                  </div>

                  {doubt.abstained && (
                    <div
                      role="status"
                      className="flex items-start gap-2.5 rounded-xl border border-[#C28A38]/40 bg-[#F7EFE0] px-4 py-3 text-[13px] text-[#734A17]"
                    >
                      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                      <p className="leading-relaxed">
                        {doubt.abstention_reason ||
                          'Your teacher’s published notes do not contain enough evidence to answer reliably.'}
                      </p>
                    </div>
                  )}

                  <p className="text-[15px] leading-[1.7] text-[#344E41] max-w-[70ch]">
                    {doubt.answer}
                  </p>

                  {doubt.citations.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <p className="text-[12px] font-medium text-[#526B5D]">Sources cited</p>
                      <div className="flex flex-wrap gap-2">
                        {doubt.citations.map((cit) => (
                          <button
                            key={cit.citation_id}
                            type="button"
                            onClick={() => setActiveCitation(cit)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#84A98C]/60 bg-[#FAF9F2] px-3 py-1.5 text-[12px] font-mono text-[#24382E] hover:bg-[#D5DFC9]/70 transition-colors cursor-pointer"
                          >
                            <BookOpenCheck className="w-3.5 h-3.5 text-[#344E41] shrink-0" />
                            <span>
                              {cit.document_title}
                              {cit.page_number ? ` · p. ${cit.page_number}` : ''}
                              {cit.slide_number ? ` · Slide ${cit.slide_number}` : ''}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#344E41]/10">
                    <p className="text-[12px] text-[#526B5D]">
                      {doubt.forwarded_to_teacher
                        ? 'Sent to your teacher’s doubt queue for review.'
                        : doubt.abstained
                          ? 'Forward this unanswered question directly to your teacher.'
                          : 'Need further clarification beyond this excerpt?'}
                    </p>

                    {doubt.forwarded_to_teacher ? (
                      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2F4F3E]">
                        <Check className="w-4 h-4" />
                        Queued for teacher review
                      </span>
                    ) : (
                      <Button
                        variant={doubt.abstained ? 'primary' : 'outline'}
                        size="sm"
                        disabled={forwardingId === doubt.id}
                        onClick={() => handleForward(doubt.id)}
                      >
                        <Forward className="w-3.5 h-3.5" />
                        {forwardingId === doubt.id
                          ? 'Forwarding...'
                          : 'Forward to Teacher Doubt Queue'}
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      <Drawer
        open={Boolean(activeCitation)}
        onClose={() => setActiveCitation(null)}
        title={activeCitation?.document_title || 'Source excerpt'}
        subtitle={
          activeCitation
            ? `${activeCitation.class_code} · ${activeCitation.unit_title}${
                activeCitation.page_number ? ` · Page ${activeCitation.page_number}` : ''
              }${activeCitation.slide_number ? ` · Slide ${activeCitation.slide_number}` : ''}`
            : undefined
        }
      >
        {activeCitation && (
          <div className="space-y-5">
            <div className="rounded-lg bg-[#E9EFE5] px-3.5 py-2.5 text-[13px] text-[#2F4F3E] flex items-center justify-between gap-2">
              <span>
                {activeCitation.teacher_approved
                  ? 'Teacher-approved published source'
                  : 'Supplementary reference'}
              </span>
              <span className="font-mono text-[12px] tabular-nums">
                Match: {Math.round(activeCitation.relevance_score * 100)}%
              </span>
            </div>

            <div className="rounded-xl border border-[#344E41]/15 bg-[#FAF9F2] p-5">
              <p className="text-[12px] font-medium text-[#526B5D] mb-2">Matched passage excerpt</p>
              <blockquote className="text-[15px] leading-[1.75] text-[#344E41]">
                “{activeCitation.excerpt}”
              </blockquote>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};
