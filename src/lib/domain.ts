import type { MasteryBand } from '../types/api';

export function getMasteryBand(score: number): MasteryBand {
  if (score <= 39) return 'Needs attention';
  if (score <= 59) return 'Weak';
  if (score <= 79) return 'Developing';
  return 'Strong';
}

export function getMasteryBandStyle(band: MasteryBand): {
  text: string;
  bar: string;
  surface: string;
  range: string;
  symbol: string;
} {
  switch (band) {
    case 'Needs attention':
      return {
        text: 'text-[#8C3D2E]',
        bar: '#B85C49',
        surface: 'bg-[#F8EAE6] text-[#7A3224]',
        range: '0–39',
        symbol: '!',
      };
    case 'Weak':
      return {
        text: 'text-[#8A5A1E]',
        bar: '#C28A38',
        surface: 'bg-[#F7EFE0] text-[#734A17]',
        range: '40–59',
        symbol: '△',
      };
    case 'Developing':
      return {
        text: 'text-[#3D634E]',
        bar: '#84A98C',
        surface: 'bg-[#E9EFE5] text-[#2F4F3E]',
        range: '60–79',
        symbol: '◐',
      };
    case 'Strong':
      return {
        text: 'text-[#24382E]',
        bar: '#344E41',
        surface: 'bg-[#D5DFC9] text-[#24382E]',
        range: '80–100',
        symbol: '●',
      };
  }
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatRelativeDue(iso: string): string {
  const now = new Date();
  const due = new Date(iso);
  if (Number.isNaN(due.getTime())) return iso;
  const diffDays = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return `${Math.abs(diffDays)}d ago`;
  if (diffDays === 0) return 'Due today';
  if (diffDays === 1) return 'Due tomorrow';
  return `Due in ${diffDays}d`;
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function createIdempotencyKey(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
