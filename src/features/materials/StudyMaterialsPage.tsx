import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, RotateCcw, Search } from 'lucide-react';
import { apiClient, ApiError } from '../../lib/apiClient';
import type {
  EnrolledClass,
  FlashcardItem,
  PaginatedResponse,
  StudyMaterial,
} from '../../types/api';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSkeletonPage,
  PageHeader,
  ProvenanceNotice,
} from '../../components/ui/Primitives';

const FlashcardDeckViewer: React.FC<{
  deck: StudyMaterial;
  onRateCard: (cardId: string, confidence: 'review_again' | 'got_it' | 'mastered') => void;
}> = ({ deck, onRateCard }) => {
  const cards: FlashcardItem[] = deck.flashcards || [];
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    setIndex(0);
    setFlipped(false);
  }, [deck.id]);

  if (cards.length === 0) {
    return (
      <p className="text-[14px] text-[#526B5D]">No flashcards have been published in this deck yet.</p>
    );
  }

  const card = cards[index];

  const handleNext = () => {
    setFlipped(false);
    setIndex((prev) => (prev + 1) % cards.length);
  };

  const handlePrev = () => {
    setFlipped(false);
    setIndex((prev) => (prev - 1 + cards.length) % cards.length);
  };

  const handleRate = (level: 'review_again' | 'got_it' | 'mastered') => {
    onRateCard(card.id, level);
    if (index < cards.length - 1) {
      setFlipped(false);
      setIndex((prev) => prev + 1);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#526B5D]">
        <span className="font-mono tabular-nums">
          Card {index + 1} of {cards.length}
        </span>
        <ProvenanceNotice provenance={card.provenance} />
      </div>

      <div className="flashcard-perspective">
        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          aria-label={flipped ? 'Show question side' : 'Reveal answer side'}
          className="relative block w-full min-h-[230px] text-left cursor-pointer focus-visible:outline-2"
        >
          <div className={`flashcard-inner relative w-full min-h-[230px] ${flipped ? 'is-flipped' : ''}`}>
            {/* Front */}
            <div className="flashcard-face absolute inset-0 rounded-xl border border-[#344E41]/15 bg-[#FAF9F2] p-6 sm:p-8 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[12px] text-[#526B5D]">
                <span>Prompt</span>
                <span className="font-mono">
                  {card.source_ref.document_title}
                  {card.source_ref.page_number ? ` · p. ${card.source_ref.page_number}` : ''}
                </span>
              </div>
              <p className="font-display text-[22px] sm:text-[24px] leading-snug text-[#344E41] my-4">
                {card.front}
              </p>
              <span className="text-[13px] font-medium text-[#3D634E]">
                Click card to flip for answer
              </span>
            </div>

            {/* Back */}
            <div className="flashcard-face flashcard-back absolute inset-0 rounded-xl border border-[#84A98C]/50 bg-[#D5DFC9]/35 p-6 sm:p-8 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[12px] text-[#2F4F3E]">
                <span>Reference answer</span>
                <span className="font-mono">
                  {card.source_ref.document_title}
                  {card.source_ref.slide_number ? ` · Slide ${card.source_ref.slide_number}` : ''}
                </span>
              </div>
              <p className="text-[15px] sm:text-[16px] leading-relaxed text-[#24382E] my-4">
                {card.back}
              </p>
              <span className="text-[13px] text-[#2F4F3E]">
                Click to flip back to prompt
              </span>
            </div>
          </div>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handlePrev}>
            <ChevronLeft className="w-4 h-4" />
            Previous
          </Button>
          <Button variant="outline" size="sm" onClick={() => setFlipped((f) => !f)}>
            <RotateCcw className="w-3.5 h-3.5" />
            Flip
          </Button>
          <Button variant="outline" size="sm" onClick={handleNext}>
            Next
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={card.confidence === 'review_again' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => handleRate('review_again')}
          >
            Review again
          </Button>
          <Button
            variant={card.confidence === 'got_it' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => handleRate('got_it')}
          >
            Got it
          </Button>
          <Button
            variant={card.confidence === 'mastered' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => handleRate('mastered')}
          >
            Mastered
          </Button>
        </div>
      </div>
    </div>
  );
};

export const StudyMaterialsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [classes, setClasses] = useState<EnrolledClass[]>([]);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [classFilter, setClassFilter] = useState(searchParams.get('class') || '');
  const [typeFilter, setTypeFilter] = useState(searchParams.get('type') || '');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [clsRes, matRes] = await Promise.all([
        apiClient.get<PaginatedResponse<EnrolledClass>>('/classes'),
        apiClient.get<PaginatedResponse<StudyMaterial>>('/materials', {
          class_id: classFilter || undefined,
          material_type: typeFilter || undefined,
          search: search.trim() || undefined,
        }),
      ]);
      setClasses(clsRes.items);
      setMaterials(matRes.items);
      setActiveId((prev) =>
        matRes.items.some((m) => m.id === prev) ? prev : matRes.items[0]?.id || ''
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to load study materials.');
    } finally {
      setLoading(false);
    }
  }, [classFilter, typeFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRateCard = async (
    cardId: string,
    confidence: 'review_again' | 'got_it' | 'mastered'
  ) => {
    try {
      await apiClient.patch(`/flashcards/${cardId}/confidence`, { confidence });
      setMaterials((prev) =>
        prev.map((m) => ({
          ...m,
          flashcards: m.flashcards?.map((fc) =>
            fc.id === cardId ? { ...fc, confidence } : fc
          ),
        }))
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to save flashcard progress.');
    }
  };

  const activeMaterial = materials.find((m) => m.id === activeId) || materials[0];

  const typeTabs = [
    { value: '', label: 'All materials' },
    { value: 'note', label: 'Teacher notes' },
    { value: 'ai_summary', label: 'AI summaries' },
    { value: 'flashcard_deck', label: 'Flashcards' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Study Materials"
        subtitle="Approved lecture notes, AI revision summaries, and active recall flashcards—each displaying its source document, page, or slide reference."
      />

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center gap-3 justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#D5DFC9]/45 p-1" role="tablist">
          {typeTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={typeFilter === tab.value}
              onClick={() => {
                setTypeFilter(tab.value);
                const next = new URLSearchParams(searchParams);
                if (tab.value) next.set('type', tab.value);
                else next.delete('type');
                setSearchParams(next);
              }}
              className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                typeFilter === tab.value
                  ? 'bg-white text-[#24382E] shadow-sm'
                  : 'text-[#526B5D] hover:text-[#344E41]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by class"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded-lg border border-[#344E41]/20 bg-white px-3 py-2 text-[13px] text-[#344E41]"
          >
            <option value="">All enrolled classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.subject}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-4 h-4 text-[#6A8374] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes..."
              aria-label="Search study materials"
              className="rounded-lg border border-[#344E41]/20 bg-white pl-9 pr-3 py-2 text-[13px] text-[#344E41] placeholder:text-[#6E8477] w-48 sm:w-56"
            />
          </div>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {loading ? (
        <LoadingSkeletonPage />
      ) : error ? null : materials.length === 0 ? (
        <EmptyState
          title="No published materials available yet."
          description={
            classFilter || typeFilter || search
              ? 'No published notes, summaries, or flashcard decks matched your current filters.'
              : 'Once your teacher publishes notes, AI summaries, or flashcard decks for an enrolled class, they will appear here.'
          }
          action={
            classFilter || typeFilter || search ? (
              <Button
                variant="outline"
                onClick={() => {
                  setClassFilter('');
                  setTypeFilter('');
                  setSearch('');
                }}
              >
                Reset filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Material List */}
          <div className="lg:col-span-4 space-y-2.5">
            {materials.map((item) => {
              const selected = activeMaterial?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#D5DFC9]/55 border-[#84A98C]'
                      : 'bg-white border-[#344E41]/10 hover:bg-[#FAF9F2]'
                  }`}
                >
                  <p className="text-[12px] text-[#526B5D]">
                    <span className="font-mono font-medium text-[#344E41]">{item.class_code}</span> ·{' '}
                    {item.material_type === 'note'
                      ? 'Note'
                      : item.material_type === 'ai_summary'
                        ? 'AI summary'
                        : 'Flashcards'}
                  </p>
                  <p className="mt-1 text-[15px] font-semibold text-[#344E41] leading-snug">
                    {item.title}
                  </p>
                  <p className="mt-1.5 text-[12px] text-[#526B5D]">
                    {item.provenance === 'teacher_approved'
                      ? 'Teacher-approved'
                      : 'AI-generated suggestion'}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Active Material Reader / Flashcard Runner */}
          {activeMaterial && (
            <Card className="lg:col-span-8">
              <div className="border-b border-[#344E41]/10 pb-5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[#526B5D]">
                  <span className="font-mono text-[#344E41]">{activeMaterial.class_code}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeMaterial.unit_title}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{activeMaterial.read_time_minutes} min</span>
                </div>
                <h2 className="mt-2 text-[26px] font-semibold text-[#344E41] leading-tight">
                  {activeMaterial.title}
                </h2>
                <div
                  className={`mt-3 rounded-lg px-3.5 py-2.5 text-[13px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
                    activeMaterial.provenance === 'teacher_approved'
                      ? 'bg-[#E9EFE5] text-[#2F4F3E]'
                      : 'bg-[#F7EFE0] text-[#734A17]'
                  }`}
                >
                  <ProvenanceNotice provenance={activeMaterial.provenance} />
                  <span className="font-mono text-[12px]">
                    {activeMaterial.source_ref.document_title}
                    {activeMaterial.source_ref.page_number
                      ? ` · p. ${activeMaterial.source_ref.page_number}`
                      : ''}
                    {activeMaterial.source_ref.slide_number
                      ? ` · Slide ${activeMaterial.source_ref.slide_number}`
                      : ''}
                  </span>
                </div>
              </div>

              <div className="mt-6">
                {activeMaterial.material_type === 'flashcard_deck' ? (
                  <FlashcardDeckViewer deck={activeMaterial} onRateCard={handleRateCard} />
                ) : (
                  <div className="space-y-5">
                    <p className="text-[15.5px] leading-[1.75] text-[#344E41] max-w-[68ch]">
                      {activeMaterial.body}
                    </p>
                    {activeMaterial.key_takeaways && activeMaterial.key_takeaways.length > 0 && (
                      <div className="rounded-xl bg-[#FAF9F2] border border-[#344E41]/10 p-5">
                        <h3 className="text-[16px] font-semibold text-[#344E41]">
                          Key takeaways
                        </h3>
                        <ul className="mt-2.5 space-y-2 text-[14px] text-[#344E41] list-disc pl-5 leading-relaxed">
                          {activeMaterial.key_takeaways.map((point, i) => (
                            <li key={i}>{point}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
};
