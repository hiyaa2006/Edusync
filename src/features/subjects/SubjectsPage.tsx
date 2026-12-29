import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { apiClient, ApiError } from '../../lib/apiClient';
import type { EnrolledClass, PaginatedResponse, UnitResource } from '../../types/api';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeletonPage,
  PageHeader,
  ProvenanceNotice,
} from '../../components/ui/Primitives';
import { JoinClassModal } from './JoinClassModal';

function getResourceRoute(resource: UnitResource, classId: string): string {
  switch (resource.type) {
    case 'quiz':
      return `/practice?quiz=${resource.id}`;
    case 'assignment':
      return '/assignments';
    case 'flashcard_deck':
      return `/materials?class=${classId}&type=flashcard_deck`;
    case 'ai_summary':
      return `/materials?class=${classId}&type=ai_summary`;
    default:
      return `/materials?class=${classId}`;
  }
}

function getResourceLabel(type: UnitResource['type']): string {
  switch (type) {
    case 'note':
      return 'Lecture note';
    case 'slide_deck':
      return 'Slide deck';
    case 'ai_summary':
      return 'AI summary';
    case 'flashcard_deck':
      return 'Flashcards';
    case 'quiz':
      return 'Practice check';
    case 'assignment':
      return 'Assignment';
  }
}

export const SubjectsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [classes, setClasses] = useState<EnrolledClass[]>([]);
  const [selectedId, setSelectedId] = useState<string>(searchParams.get('class') || '');
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [joinOpen, setJoinOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<PaginatedResponse<EnrolledClass>>('/classes');
      setClasses(res.items);
      if (res.items.length > 0) {
        const paramId = searchParams.get('class');
        const valid = res.items.find((c) => c.id === paramId) ? paramId! : res.items[0].id;
        setSelectedId(valid);
        const firstUnitId = res.items.find((c) => c.id === valid)?.units[0]?.id;
        if (firstUnitId) {
          setExpandedUnits((prev) => ({ ...prev, [firstUnitId]: true }));
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to load your enrolled subjects.');
    } finally {
      setLoading(false);
    }
  }, [searchParams]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const activeClass = classes.find((c) => c.id === selectedId) || classes[0];

  const handleSelectClass = (cls: EnrolledClass) => {
    setSelectedId(cls.id);
    setSearchParams({ class: cls.id });
    if (cls.units[0]) {
      setExpandedUnits((prev) => ({ ...prev, [cls.units[0].id]: true }));
    }
  };

  if (loading) return <LoadingSkeletonPage />;

  return (
    <div className="space-y-7">
      <PageHeader
        title="My Subjects"
        subtitle="Enrolled classes, course units, and published resources only. Unpublished teacher drafts remain hidden."
        action={
          <Button onClick={() => setJoinOpen(true)}>
            <Plus className="w-4 h-4" />
            Join class
          </Button>
        }
      />

      {error && <ErrorBanner message={error} onRetry={loadClasses} />}
      {notice && (
        <div
          role="status"
          className="rounded-xl border border-[#84A98C]/40 bg-[#D5DFC9]/60 px-4 py-3 text-[14px] text-[#24382E] flex items-center justify-between"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[13px] font-medium underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {error ? null : classes.length === 0 ? (
        <EmptyState
          title="No enrolled subjects yet"
          description="Join a class using your teacher’s invite code to see subjects, units, and published resources."
          action={
            <Button onClick={() => setJoinOpen(true)}>
              <Plus className="w-4 h-4" />
              Join a Class
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Enrolled Classes List */}
          <div className="lg:col-span-4 space-y-2.5">
            {classes.map((cls) => {
              const selected = activeClass?.id === cls.id;
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => handleSelectClass(cls)}
                  className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#D5DFC9]/55 border-[#84A98C]'
                      : 'bg-white border-[#344E41]/10 hover:bg-[#FAF9F2]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[12px] text-[#526B5D]">
                    <span className="font-mono font-medium text-[#344E41]">{cls.code}</span>
                    <span className="tabular-nums">{cls.progress_percent}%</span>
                  </div>
                  <p className="mt-1 text-[16px] font-semibold text-[#344E41] leading-snug">
                    {cls.title}
                  </p>
                  <p className="mt-1 text-[13px] text-[#526B5D]">
                    {cls.instructor_name} · {cls.published_resource_count} published
                  </p>
                </button>
              );
            })}
          </div>

          {/* Active Class Units & Published Resources */}
          {activeClass && (
            <div className="lg:col-span-8 space-y-5">
              <Card>
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-[#344E41]/10">
                  <div>
                    <p className="text-[13px] text-[#526B5D]">
                      <span className="font-mono text-[#344E41]">{activeClass.code}</span> · {activeClass.subject} · {activeClass.schedule}
                    </p>
                    <h2 className="mt-1 text-[24px] font-semibold text-[#344E41]">
                      {activeClass.title}
                    </h2>
                    <p className="mt-1 text-[14px] text-[#526B5D]">
                      Instructor: {activeClass.instructor_name}
                    </p>
                  </div>
                  <Link
                    to={`/doubts?class=${activeClass.id}`}
                    className="inline-flex items-center justify-center rounded-lg bg-[#D5DFC9] px-3.5 py-2 text-[13px] font-medium text-[#24382E] hover:bg-[#C3D2B2] transition-colors whitespace-nowrap shrink-0"
                  >
                    Ask notes in {activeClass.code}
                  </Link>
                </div>

                <div className="mt-5 divide-y divide-[#344E41]/10">
                  {activeClass.units.map((unit) => {
                    const isExpanded = Boolean(expandedUnits[unit.id]);
                    const publishedOnly = unit.resources.filter((r) => r.published);
                    return (
                      <div key={unit.id} className="py-4 first:pt-0 last:pb-0">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedUnits((prev) => ({ ...prev, [unit.id]: !isExpanded }))
                          }
                          className="flex w-full items-start justify-between gap-4 text-left cursor-pointer"
                          aria-expanded={isExpanded}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4 text-[#526B5D] mt-1 shrink-0" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-[#526B5D] mt-1 shrink-0" />
                            )}
                            <div>
                              <h3 className="text-[17px] font-semibold text-[#344E41]">
                                Unit {unit.number}. {unit.title}
                              </h3>
                              <p className="mt-1 text-[13px] text-[#526B5D] leading-relaxed">
                                {unit.summary}
                              </p>
                            </div>
                          </div>
                          <span className="text-[12px] font-mono text-[#526B5D] tabular-nums shrink-0 mt-1">
                            {publishedOnly.length} published
                          </span>
                        </button>

                        {isExpanded && (
                          <div className="mt-4 pl-6 space-y-2">
                            {publishedOnly.length === 0 ? (
                              <p className="text-[13px] text-[#526B5D] py-2">
                                No published resources in this unit yet.
                              </p>
                            ) : (
                              publishedOnly.map((resource) => (
                                <Link
                                  key={resource.id}
                                  to={getResourceRoute(resource, activeClass.id)}
                                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-lg border border-[#344E41]/10 bg-[#FAF9F2]/60 px-4 py-3 hover:border-[#84A98C] hover:bg-white transition-colors"
                                >
                                  <div className="min-w-0">
                                    <p className="text-[14px] font-medium text-[#344E41]">
                                      {resource.title}
                                    </p>
                                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#526B5D]">
                                      <span>{getResourceLabel(resource.type)}</span>
                                      {resource.page_range && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <span className="font-mono">{resource.page_range}</span>
                                        </>
                                      )}
                                      {resource.slide_count && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <span className="font-mono">
                                            {resource.slide_count} slides
                                          </span>
                                        </>
                                      )}
                                      <span aria-hidden="true">·</span>
                                      <ProvenanceNotice provenance={resource.provenance} />
                                    </div>
                                  </div>
                                  <span className="text-[13px] font-medium text-[#344E41] whitespace-nowrap shrink-0">
                                    Open
                                  </span>
                                </Link>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      <JoinClassModal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        onJoined={(msg) => {
          setNotice(msg);
          loadClasses();
        }}
      />
    </div>
  );
};
