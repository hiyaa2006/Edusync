import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Circle, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiClient, ApiError } from '../../lib/apiClient';
import { formatRelativeDue, formatShortDate } from '../../lib/domain';
import type { DashboardSummary, RevisionTask } from '../../types/api';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeletonPage,
} from '../../components/ui/Primitives';
import { JoinClassModal } from '../subjects/JoinClassModal';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [joinOpen, setJoinOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<DashboardSummary>('/dashboard/me');
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to load your dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const toggleTodayTask = async (task: RevisionTask) => {
    setTogglingId(task.id);
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      await apiClient.patch(`/revision-tasks/${task.id}`, { status: nextStatus });
      setData((prev) =>
        prev
          ? {
              ...prev,
              today_tasks: prev.today_tasks.map((t) =>
                t.id === task.id ? { ...t, status: nextStatus } : t
              ),
            }
          : prev
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Could not update task status.');
    } finally {
      setTogglingId(null);
    }
  };

  if (loading) return <LoadingSkeletonPage />;

  if (error && !data) {
    return (
      <div className="space-y-6">
        <ErrorBanner message={error} onRetry={loadDashboard} />
      </div>
    );
  }

  const studentName = data?.student_name || user?.full_name || 'Student';
  const firstName = studentName.split(' ')[0];

  if (!data || data.classes_count === 0) {
    return (
      <div className="space-y-8">
        {error && <ErrorBanner message={error} onRetry={loadDashboard} onDismiss={() => setError(null)} />}
        {toast && (
          <div
            role="status"
            className="rounded-xl border border-[#84A98C]/40 bg-[#D5DFC9]/60 px-4 py-3 text-[14px] text-[#24382E] flex items-center justify-between"
          >
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-[13px] font-medium underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <section className="relative overflow-hidden rounded-xl border border-[#344E41]/10 bg-white">
          <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
            <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
              <div>
                <h1 className="text-[30px] sm:text-[34px] font-semibold tracking-tight text-[#344E41] leading-tight">
                  Welcome, {firstName}.
                </h1>
                <p className="mt-2.5 text-[15px] text-[#526B5D] max-w-lg leading-relaxed">
                  Once you join a class using your teacher’s invite code, your tasks, deadlines, study materials, and progress will appear here.
                </p>
              </div>
              <div>
                <Button onClick={() => setJoinOpen(true)}>
                  <Plus className="w-4 h-4" />
                  Join a Class
                </Button>
              </div>
            </div>
            <div className="hidden md:block md:col-span-5 relative min-h-[200px] bg-[#FAF9F2]">
              <img
                src="/src/assets/images/hero_botanical_desk_1798550001986.jpg"
                alt="Open study books and pressed sage leaves"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-right"
              />
            </div>
          </div>
        </section>

        <EmptyState
          title="No classes joined yet"
          description="Enter an invite code from your instructor to enroll in a class and unlock your dashboard."
          action={
            <Button onClick={() => setJoinOpen(true)}>
              <Plus className="w-4 h-4" />
              Join a Class
            </Button>
          }
        />

        <JoinClassModal
          open={joinOpen}
          onClose={() => setJoinOpen(false)}
          onJoined={(msg) => {
            setToast(msg);
            loadDashboard();
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {toast && (
        <div
          role="status"
          className="rounded-xl border border-[#84A98C]/40 bg-[#D5DFC9]/60 px-4 py-3 text-[14px] text-[#24382E] flex items-center justify-between"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[13px] font-medium underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <section className="relative overflow-hidden rounded-xl border border-[#344E41]/10 bg-white">
        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              {data.term && <p className="text-[13px] text-[#526B5D]">{data.term}</p>}
              <h1 className="mt-1.5 text-[30px] sm:text-[34px] font-semibold tracking-tight text-[#344E41] leading-tight">
                Welcome, {firstName}.
              </h1>
              <p className="mt-2.5 text-[15px] text-[#526B5D] max-w-lg leading-relaxed">
                Track today’s learning tasks, upcoming due dates, and enrolled class progress in one calm view.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={() => setJoinOpen(true)}>
                <Plus className="w-4 h-4" />
                Join a Class
              </Button>
              <Link
                to="/doubts"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-[14px] font-medium text-[#344E41] rounded-lg border border-[#344E41]/20 hover:bg-[#FAF9F2] transition-colors whitespace-nowrap"
              >
                Ask Teacher's Notes
              </Link>
            </div>
          </div>
          <div className="hidden md:block md:col-span-5 relative min-h-[210px] bg-[#FAF9F2]">
            <img
              src="/src/assets/images/hero_botanical_desk_1798550001986.jpg"
              alt="Open study books and pressed sage leaves"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-right"
            />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-3 border border-[#344E41]/10 divide-y sm:divide-y-0 sm:divide-x divide-[#344E41]/10 bg-white rounded-xl">
        <div className="px-6 py-5">
          <p className="text-[13px] text-[#526B5D]">Overall course progress</p>
          <p className="mt-1 font-display text-[28px] font-semibold text-[#344E41] tabular-nums">
            {data.overall_progress}%
          </p>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-[#D5DFC9]/60 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#84A98C]"
              style={{ width: `${data.overall_progress}%` }}
            />
          </div>
        </div>
        <div className="px-6 py-5">
          <p className="text-[13px] text-[#526B5D]">Enrolled classes</p>
          <p className="mt-1 font-display text-[28px] font-semibold text-[#344E41] tabular-nums">
            {data.classes_count}
          </p>
          <p className="mt-2 text-[12px] text-[#526B5D]">Published resources scoped only</p>
        </div>
        <div className="px-6 py-5">
          <p className="text-[13px] text-[#526B5D]">Practice attempts recorded</p>
          <p className="mt-1 font-display text-[28px] font-semibold text-[#344E41] tabular-nums">
            {data.total_attempts}
          </p>
          <p className="mt-2 text-[12px] text-[#526B5D]">Used to calibrate your revision plan</p>
        </div>
      </section>

      {data.recommended_action && (
        <section className="rounded-xl bg-[#D5DFC9]/45 border border-[#84A98C]/35 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <div className="max-w-2xl">
            <p className="text-[12px] font-medium text-[#2F4F3E]">
              Recommended next action · {data.recommended_action.basis_note}
            </p>
            <h2 className="mt-1 text-[21px] font-semibold text-[#24382E]">
              {data.recommended_action.title}
            </h2>
            <p className="mt-1.5 text-[14px] text-[#344E41]/90 leading-relaxed">
              {data.recommended_action.description}
            </p>
          </div>
          <Link
            to={data.recommended_action.route}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#84A98C] px-4 py-2.5 text-[14px] font-medium text-[#1C2B23] hover:bg-[#739A7C] transition-colors whitespace-nowrap shrink-0"
          >
            <span>{data.recommended_action.cta_label}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#344E41]/10">
            <h2 className="text-[20px] font-semibold text-[#344E41]">Today’s learning tasks</h2>
            <Link to="/revision" className="text-[13px] font-medium text-[#3D634E] hover:underline whitespace-nowrap">
              Open 7-day plan
            </Link>
          </div>
          {data.today_tasks.length === 0 ? (
            <p className="py-8 text-center text-[14px] text-[#526B5D]">
              No tasks scheduled for today yet.
            </p>
          ) : (
            <ul className="divide-y divide-[#344E41]/10">
              {data.today_tasks.map((task) => {
                const done = task.status === 'completed';
                return (
                  <li key={task.id} className="py-4 flex items-start justify-between gap-4">
                    <button
                      type="button"
                      disabled={togglingId === task.id}
                      onClick={() => toggleTodayTask(task)}
                      className="flex items-start gap-3 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      {done ? (
                        <CheckCircle2 className="w-5 h-5 text-[#344E41] shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-5 h-5 text-[#84A98C] shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <p
                          className={`text-[15px] font-medium leading-snug ${
                            done ? 'line-through text-[#6A8374]' : 'text-[#344E41]'
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="mt-1 text-[13px] text-[#526B5D]">
                          {task.class_code} · {task.estimated_minutes} min · {task.topic}
                        </p>
                      </div>
                    </button>
                    {task.linked_quiz_id && (
                      <Link
                        to={`/practice?quiz=${task.linked_quiz_id}`}
                        className="text-[13px] font-medium text-[#344E41] underline underline-offset-2 shrink-0"
                      >
                        Practice
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-5">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#344E41]/10">
            <h2 className="text-[20px] font-semibold text-[#344E41]">Upcoming due dates</h2>
            <Link to="/assignments" className="text-[13px] font-medium text-[#3D634E] hover:underline whitespace-nowrap">
              View all
            </Link>
          </div>
          {data.upcoming_deadlines.length === 0 ? (
            <p className="py-8 text-center text-[14px] text-[#526B5D]">
              No upcoming due dates right now.
            </p>
          ) : (
            <ul className="divide-y divide-[#344E41]/10">
              {data.upcoming_deadlines.map((item) => (
                <li key={item.id} className="py-4">
                  <Link to={item.route} className="group flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-[#344E41] group-hover:underline truncate">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#526B5D]">
                        {item.class_code} · {item.kind === 'assignment' ? 'Assignment' : 'Assessment'} · {item.status}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[13px] font-medium text-[#344E41] tabular-nums">
                        {formatRelativeDue(item.due_date)}
                      </p>
                      <p className="text-[12px] text-[#526B5D] tabular-nums">
                        {formatShortDate(item.due_date)}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {data.recent_classes.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[20px] font-semibold text-[#344E41]">Your active classes</h2>
            <Link to="/subjects" className="text-[13px] font-medium text-[#3D634E] hover:underline">
              Browse subjects
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {data.recent_classes.map((cls) => (
              <Link
                key={cls.id}
                to={`/subjects?class=${cls.id}`}
                className="rounded-xl bg-white border border-[#344E41]/10 p-5 hover:border-[#84A98C] transition-colors flex flex-col justify-between gap-4"
              >
                <div>
                  <p className="font-mono text-[12px] text-[#526B5D]">{cls.code}</p>
                  <h3 className="mt-1 text-[17px] font-semibold text-[#344E41] leading-snug">
                    {cls.title}
                  </h3>
                  <p className="mt-1 text-[13px] text-[#526B5D]">
                    {cls.published_resource_count} published resources
                  </p>
                </div>
                <div>
                  <div className="flex items-center justify-between text-[12px] text-[#526B5D] mb-1.5 tabular-nums">
                    <span>Progress</span>
                    <span className="font-medium text-[#344E41]">{cls.progress_percent}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#D5DFC9]/60 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#84A98C]"
                      style={{ width: `${cls.progress_percent}%` }}
                    />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <JoinClassModal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        onJoined={(msg) => {
          setToast(msg);
          loadDashboard();
        }}
      />
    </div>
  );
};
