import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, RefreshCw, SkipForward } from 'lucide-react';
import { apiClient, ApiError } from '../../lib/apiClient';
import { formatShortDate } from '../../lib/domain';
import type { RevisionPlan, RevisionTask } from '../../types/api';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeletonPage,
  PageHeader,
} from '../../components/ui/Primitives';

export const RevisionPlannerPage: React.FC = () => {
  const [plan, setPlan] = useState<RevisionPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadPlan = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<RevisionPlan>('/revision-plans/me');
      setPlan(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to load your revision plan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);

  const updateTaskStatus = async (task: RevisionTask, nextStatus: 'pending' | 'completed' | 'skipped') => {
    setUpdatingTaskId(task.id);
    setError(null);
    try {
      const res = await apiClient.patch<{ task: RevisionTask; plan: RevisionPlan }>(
        `/revision-tasks/${task.id}`,
        { status: nextStatus }
      );
      setPlan(res.plan);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to update task.');
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const handleRecalculate = async () => {
    setRecalculating(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await apiClient.post<RevisionPlan>('/revision-plans/recalculate', {});
      setPlan(updated);
      setNotice('Revision plan recalculated from your latest quiz results and deadlines.');
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not recalculate revision plan.');
    } finally {
      setRecalculating(false);
    }
  };

  if (loading) return <LoadingSkeletonPage />;
  if (error && !plan) return <ErrorBanner message={error} onRetry={loadPlan} />;
  if (!plan || plan.tasks.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Revision Planner"
          subtitle="Your adaptive 7-day schedule prioritized around recent practice evidence and upcoming due dates."
          action={
            <Button variant="secondary" disabled={recalculating} onClick={handleRecalculate}>
              <RefreshCw className={`w-4 h-4 ${recalculating ? 'animate-spin' : ''}`} />
              {recalculating ? 'Recalculating...' : 'Recalculate plan'}
            </Button>
          }
        />
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
        <EmptyState
          title="No revision plan generated yet."
          description="Once you join classes and complete a quiz or assessment, your adaptive 7-day study plan will appear here."
        />
      </div>
    );
  }

  // Group tasks by day_label
  const days: Array<{ label: string; date: string; tasks: RevisionTask[] }> = [];
  for (const task of plan.tasks) {
    let group = days.find((d) => d.date === task.date);
    if (!group) {
      group = { label: task.day_label, date: task.date, tasks: [] };
      days.push(group);
    }
    group.tasks.push(task);
  }

  const pctComplete =
    plan.total_tasks > 0 ? Math.round((plan.completed_tasks / plan.total_tasks) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Revision Planner"
        subtitle="Your adaptive 7-day schedule prioritized around recent practice evidence and upcoming due dates."
        action={
          <Button variant="secondary" disabled={recalculating} onClick={handleRecalculate}>
            <RefreshCw className={`w-4 h-4 ${recalculating ? 'animate-spin' : ''}`} />
            {recalculating ? 'Recalculating...' : 'Recalculate plan'}
          </Button>
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {notice && (
        <div
          role="status"
          className="rounded-xl border border-[#84A98C]/40 bg-[#D5DFC9]/60 px-4 py-3 text-[14px] text-[#24382E]"
        >
          {notice}
        </div>
      )}

      {/* Plan Summary Bar */}
      <Card className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
        <div className="max-w-2xl">
          <p className="text-[12px] text-[#526B5D]">
            Updated {formatShortDate(plan.generated_at)} · Adaptive focus
          </p>
          <p className="mt-1 text-[15px] text-[#344E41] leading-relaxed">
            {plan.focus_summary}
          </p>
        </div>
        <div className="sm:w-52 shrink-0">
          <div className="flex items-center justify-between text-[13px] mb-1.5 tabular-nums">
            <span className="text-[#526B5D]">
              {plan.completed_tasks} / {plan.total_tasks} done
              {plan.skipped_tasks > 0 ? ` · ${plan.skipped_tasks} skipped` : ''}
            </span>
            <span className="font-semibold text-[#344E41]">{pctComplete}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#D5DFC9]/70 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#84A98C]"
              style={{ width: `${pctComplete}%` }}
            />
          </div>
        </div>
      </Card>

      {/* 7-Day Schedule */}
      <div className="space-y-4">
        {days.map((day) => (
          <Card key={day.date} className="p-0 overflow-hidden">
            <div className="bg-[#FAF9F2] border-b border-[#344E41]/10 px-6 py-3 flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-[#344E41]">{day.label}</h2>
              <span className="text-[12px] font-mono text-[#526B5D] tabular-nums">
                {day.tasks.reduce((sum, t) => sum + t.estimated_minutes, 0)} min planned
              </span>
            </div>

            <ul className="divide-y divide-[#344E41]/10">
              {day.tasks.map((task) => {
                const isDone = task.status === 'completed';
                const isSkipped = task.status === 'skipped';
                const busy = updatingTaskId === task.id;
                return (
                  <li
                    key={task.id}
                    className={`px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4 ${
                      isSkipped ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={isDone ? `Mark ${task.title} incomplete` : `Mark ${task.title} complete`}
                        onClick={() => updateTaskStatus(task, isDone ? 'pending' : 'completed')}
                        className="mt-0.5 shrink-0 cursor-pointer"
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-5 h-5 text-[#344E41]" />
                        ) : (
                          <Circle className="w-5 h-5 text-[#84A98C]" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`text-[15px] font-medium leading-snug ${
                            isDone
                              ? 'line-through text-[#6A8374]'
                              : isSkipped
                                ? 'line-through text-[#526B5D]'
                                : 'text-[#344E41]'
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="mt-1 text-[13px] text-[#526B5D]">
                          <span className="font-mono text-[#344E41]">{task.class_code}</span> ·{' '}
                          {task.estimated_minutes} min ·{' '}
                          {isSkipped ? 'Skipped' : isDone ? 'Completed' : task.topic}
                        </p>
                        <p className="mt-1 text-[12px] text-[#526B5D] leading-relaxed">
                          {task.reason}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 md:shrink-0 pl-8 md:pl-0">
                      {task.linked_quiz_id && (
                        <Link
                          to={`/practice?quiz=${task.linked_quiz_id}`}
                          className="rounded-lg border border-[#344E41]/20 bg-white px-3 py-1.5 text-[13px] font-medium text-[#344E41] hover:bg-[#FAF9F2] whitespace-nowrap"
                        >
                          Open retest
                        </Link>
                      )}
                      {task.linked_material_id && !task.linked_quiz_id && (
                        <Link
                          to="/materials"
                          className="rounded-lg border border-[#344E41]/20 bg-white px-3 py-1.5 text-[13px] font-medium text-[#344E41] hover:bg-[#FAF9F2] whitespace-nowrap"
                        >
                          Review notes
                        </Link>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => updateTaskStatus(task, isSkipped ? 'pending' : 'skipped')}
                      >
                        <SkipForward className="w-3.5 h-3.5" />
                        {isSkipped ? 'Restore' : 'Skip'}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
};
