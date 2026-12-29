import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiClient, ApiError } from '../../lib/apiClient';
import { formatShortDate, getMasteryBandStyle } from '../../lib/domain';
import type { MasteryBand, PerformanceOverview } from '../../types/api';
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeletonPage,
  MasteryBandLabel,
  PageHeader,
} from '../../components/ui/Primitives';

const BAND_GUIDE: Array<{ band: MasteryBand; range: string; meaning: string }> = [
  { band: 'Needs attention', range: '0–39%', meaning: 'Review core notes before retesting' },
  { band: 'Weak', range: '40–59%', meaning: 'Targeted recall practice recommended' },
  { band: 'Developing', range: '60–79%', meaning: 'Building consistency across questions' },
  { band: 'Strong', range: '80–100%', meaning: 'Ready for spaced maintenance review' },
];

export const PerformancePage: React.FC = () => {
  const [data, setData] = useState<PerformanceOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPerformance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<PerformanceOverview>('/performance/me');
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to load performance metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPerformance();
  }, [loadPerformance]);

  if (loading) return <LoadingSkeletonPage />;
  if (error && !data) return <ErrorBanner message={error} onRetry={loadPerformance} />;
  if (!data || data.total_attempts === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="My Performance"
          subtitle="Track topic mastery, quiz history, and progress trends grounded in actual attempt counts."
        />
        <EmptyState
          title="No quiz or assessment data yet — complete a quiz to see topic mastery"
          description="Once you submit a quiz or assessment in the Practice Centre, your mastery bands and history will appear here."
          action={
            <Link
              to="/practice"
              className="rounded-lg bg-[#84A98C] px-4 py-2 text-[14px] font-medium text-[#1C2B23] hover:bg-[#739A7C] transition-colors"
            >
              Go to Practice Centre
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <PageHeader
        title="My Performance"
        subtitle="Topic mastery signals, quiz history, and progress trends. Every figure shows its underlying sample size to avoid overstating diagnostic certainty."
      />

      {/* Sample Size Caution Note */}
      <div className="rounded-xl border border-[#84A98C]/40 bg-[#E9EFE5]/70 px-4 py-3 text-[13px] text-[#2F4F3E]">
        {data.sample_size_note}
      </div>

      {/* Overview KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 border border-[#344E41]/10 bg-white rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#344E41]/10">
        <div className="px-6 py-5">
          <p className="text-[13px] text-[#526B5D]">Average mastery estimate</p>
          <div className="mt-1 flex items-baseline gap-3">
            <span className="font-display text-[30px] font-semibold text-[#344E41] tabular-nums">
              {data.overall_mastery}%
            </span>
            <MasteryBandLabel band={data.overall_band} />
          </div>
        </div>
        <div className="px-6 py-5">
          <p className="text-[13px] text-[#526B5D]">Quiz attempts included</p>
          <p className="mt-1 font-display text-[30px] font-semibold text-[#344E41] tabular-nums">
            {data.total_attempts}
          </p>
          <p className="mt-1 text-[12px] text-[#526B5D] tabular-nums">
            {data.total_questions_answered} total questions answered
          </p>
        </div>
        <div className="px-6 py-5">
          <p className="text-[13px] text-[#526B5D]">Topics below 60%</p>
          <p className="mt-1 font-display text-[30px] font-semibold text-[#344E41] tabular-nums">
            {data.weak_topics.length}
          </p>
          <p className="mt-1 text-[12px] text-[#526B5D]">Prioritized in your revision plan</p>
        </div>
      </section>

      {/* Mastery Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <Card className="lg:col-span-7 flex flex-col">
          <div className="mb-4">
            <h2 className="text-[20px] font-semibold text-[#344E41]">Topic mastery by score</h2>
            <p className="text-[13px] text-[#526B5D]">
              Grouped across recorded attempts. Hover any bar for sample count details.
            </p>
          </div>
          <div className="h-[260px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.topic_mastery}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#D5DFC9" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tick={{ fill: '#526B5D', fontSize: 12 }}
                  tickFormatter={(v) => `${v}%`}
                />
                <YAxis
                  type="category"
                  dataKey="topic"
                  width={130}
                  tick={{ fill: '#344E41', fontSize: 12 }}
                />
                <Tooltip
                  formatter={(value, _name, item) => {
                    const row = item?.payload as PerformanceOverview['topic_mastery'][number] | undefined;
                    return [
                      `${value}% (${row?.band || ''} · n=${row?.attempt_count || 0} attempt${row?.attempt_count === 1 ? '' : 's'}, ${row?.question_count || 0} qs)`,
                      'Score',
                    ];
                  }}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid rgba(52,78,65,0.15)',
                    backgroundColor: '#FFFFFF',
                    fontSize: '12px',
                    color: '#344E41',
                  }}
                />
                <Bar dataKey="score" radius={[0, 6, 6, 0]} barSize={24}>
                  {data.topic_mastery.map((entry) => (
                    <Cell
                      key={entry.topic}
                      fill={getMasteryBandStyle(entry.band).bar}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-[20px] font-semibold text-[#344E41]">Attempt trend</h2>
            <p className="text-[13px] text-[#526B5D]">
              Recent quiz percentage scores in chronological order.
            </p>
          </div>
          <div className="h-[260px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data.progress_trend}
                margin={{ top: 8, right: 16, left: -12, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="sageFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#84A98C" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#84A98C" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#D5DFC9" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#526B5D', fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#526B5D', fontSize: 12 }} tickFormatter={(v) => `${v}%`} />
                <Tooltip
                  formatter={(value) => [`${value}%`, 'Score']}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid rgba(52,78,65,0.15)',
                    backgroundColor: '#FFFFFF',
                    fontSize: '12px',
                    color: '#344E41',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="score"
                  stroke="#344E41"
                  strokeWidth={2}
                  fill="url(#sageFill)"
                  activeDot={{ r: 5, fill: '#344E41' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Mastery Band Definitions */}
      <Card>
        <h2 className="text-[18px] font-semibold text-[#344E41] mb-4">Mastery band guide</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {BAND_GUIDE.map((item) => (
            <div
              key={item.band}
              className="rounded-lg bg-[#FAF9F2] border border-[#344E41]/10 p-3.5"
            >
              <MasteryBandLabel band={item.band} showRange />
              <p className="mt-1.5 text-[12px] text-[#526B5D] leading-relaxed">{item.meaning}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Weak Topics Focus */}
      {data.weak_topics.length > 0 && (
        <Card>
          <h2 className="text-[20px] font-semibold text-[#344E41] mb-4">
            Topics needing practice
          </h2>
          <div className="divide-y divide-[#344E41]/10">
            {data.weak_topics.map((topic) => (
              <div
                key={topic.topic}
                className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div>
                  <p className="text-[15px] font-semibold text-[#344E41]">
                    {topic.topic} <span className="font-mono text-[12px] font-normal text-[#526B5D]">({topic.class_code})</span>
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-[#526B5D]">
                    <MasteryBandLabel band={topic.band} />
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{topic.score}% avg</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      n={topic.attempt_count} attempt{topic.attempt_count === 1 ? '' : 's'} ({topic.question_count} questions)
                    </span>
                  </div>
                </div>
                {topic.recommended_quiz_id && (
                  <Link
                    to={`/practice?quiz=${topic.recommended_quiz_id}`}
                    className="inline-flex items-center justify-center rounded-lg bg-[#D5DFC9] px-3.5 py-2 text-[13px] font-medium text-[#24382E] hover:bg-[#C3D2B2] whitespace-nowrap shrink-0"
                  >
                    Retest topic
                  </Link>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Quiz History Table */}
      <Card>
        <h2 className="text-[20px] font-semibold text-[#344E41] mb-4">Quiz history</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[14px]">
            <thead className="border-b border-[#344E41]/15 text-[12px] text-[#526B5D]">
              <tr>
                <th className="py-2.5 pr-4 font-medium">Quiz</th>
                <th className="py-2.5 px-4 font-medium">Class</th>
                <th className="py-2.5 px-4 font-medium">Date</th>
                <th className="py-2.5 px-4 font-medium text-right">Questions</th>
                <th className="py-2.5 px-4 font-medium text-right">Score</th>
                <th className="py-2.5 pl-4 font-medium">Band</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#344E41]/10">
              {data.quiz_history.map((row) => (
                <tr key={row.attempt_id}>
                  <td className="py-3 pr-4 font-medium text-[#344E41]">{row.title}</td>
                  <td className="py-3 px-4 font-mono text-[13px] text-[#526B5D] whitespace-nowrap">
                    {row.class_code}
                  </td>
                  <td className="py-3 px-4 text-[#526B5D] tabular-nums whitespace-nowrap">
                    {formatShortDate(row.submitted_at)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#526B5D]">
                    {row.question_count}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-medium tabular-nums text-[#344E41]">
                    {row.score}%
                  </td>
                  <td className="py-3 pl-4 whitespace-nowrap">
                    <MasteryBandLabel band={row.band} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
