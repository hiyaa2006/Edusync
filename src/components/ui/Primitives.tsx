import React from 'react';
import { AlertCircle, X } from 'lucide-react';
import { getMasteryBandStyle } from '../../lib/domain';
import type { MasteryBand } from '../../types/api';

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}> = ({ title, subtitle, action }) => (
  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#344E41]/10 pb-6">
    <div className="min-w-0">
      <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight text-[#344E41] leading-tight">
        {title}
      </h1>
      {subtitle && (
        <p className="mt-1.5 text-[15px] text-[#526B5D] max-w-2xl leading-relaxed">
          {subtitle}
        </p>
      )}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`bg-white border border-[#344E41]/10 rounded-xl p-6 ${className}`}
  >
    {children}
  </div>
);

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
    size?: 'sm' | 'md';
  }
> = ({ variant = 'primary', size = 'md', className = '', type = 'button', ...props }) => {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
  const sizing = size === 'sm' ? 'px-3 py-1.5 text-[13px] min-h-[36px]' : 'px-4 py-2 text-[14px] min-h-[40px]';
  const styles = {
    primary: 'bg-[#84A98C] text-[#1C2B23] hover:bg-[#739A7C]',
    secondary: 'bg-[#D5DFC9] text-[#24382E] hover:bg-[#C3D2B2]',
    outline: 'bg-white border border-[#344E41]/20 text-[#344E41] hover:bg-[#FAF9F2]',
    ghost: 'bg-transparent text-[#344E41] hover:bg-[#D5DFC9]/50',
  };
  return (
    <button
      type={type}
      className={`${base} ${sizing} ${styles[variant]} ${className}`}
      {...props}
    />
  );
};

export const ErrorBanner: React.FC<{
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
}> = ({ message, onRetry, onDismiss }) => (
  <div
    role="alert"
    className="flex items-start justify-between gap-4 rounded-xl border border-[#B85C49]/30 bg-[#F8EAE6] px-4 py-3.5 text-[14px] text-[#7A3224]"
  >
    <div className="flex items-start gap-2.5 min-w-0">
      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
      <p className="leading-snug">{message}</p>
    </div>
    <div className="flex items-center gap-2 shrink-0">
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="text-[13px] font-medium underline underline-offset-2 hover:text-[#5B2217] cursor-pointer whitespace-nowrap"
        >
          Retry
        </button>
      )}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss alert"
          className="p-1 rounded hover:bg-[#B85C49]/15 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="rounded-xl border border-dashed border-[#344E41]/20 bg-white/70 px-6 py-12 text-center">
    <h3 className="text-[18px] font-semibold text-[#344E41]">{title}</h3>
    <p className="mt-1.5 text-[14px] text-[#526B5D] max-w-md mx-auto leading-relaxed">
      {description}
    </p>
    {action && <div className="mt-5 flex justify-center">{action}</div>}
  </div>
);

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`animate-pulse rounded-lg bg-[#D5DFC9]/55 ${className}`}
  />
);

export const LoadingSkeletonPage: React.FC = () => (
  <div className="space-y-6" aria-busy="true" aria-label="Loading content">
    <div className="space-y-2 border-b border-[#344E41]/10 pb-6">
      <SkeletonBlock className="h-8 w-56" />
      <SkeletonBlock className="h-4 w-96 max-w-full" />
    </div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      <SkeletonBlock className="h-28" />
      <SkeletonBlock className="h-28" />
      <SkeletonBlock className="h-28" />
    </div>
    <SkeletonBlock className="h-64" />
  </div>
);

export const MasteryBandLabel: React.FC<{
  band: MasteryBand;
  showRange?: boolean;
}> = ({ band, showRange = false }) => {
  const style = getMasteryBandStyle(band);
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium ${style.text}`}>
      <span aria-hidden="true" className="font-mono text-[11px]">{style.symbol}</span>
      <span>{band}</span>
      {showRange && (
        <span className="font-mono text-[12px] text-[#526B5D] tabular-nums">
          ({style.range}%)
        </span>
      )}
    </span>
  );
};

export const ProvenanceNotice: React.FC<{
  provenance: 'teacher_approved' | 'ai_suggested';
}> = ({ provenance }) => {
  if (provenance === 'teacher_approved') {
    return (
      <span className="text-[12px] font-medium text-[#2F4F3E]">
        Teacher-approved source
      </span>
    );
  }
  return (
    <span className="text-[12px] font-medium text-[#734A17]">
      AI-generated suggestion — verify against source
    </span>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, children }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24382E]/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl bg-white border border-[#344E41]/15 p-6 shadow-lg">
        <div className="flex items-center justify-between gap-4 border-b border-[#344E41]/10 pb-3.5">
          <h2 className="text-[20px] font-semibold text-[#344E41]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-[#526B5D] hover:bg-[#FAF9F2] hover:text-[#344E41] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
};

export const Drawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, children }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#24382E]/30"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="flex h-full w-full max-w-lg flex-col bg-white border-l border-[#344E41]/15 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#344E41]/10 px-6 py-5">
          <div className="min-w-0">
            <h2 className="text-[20px] font-semibold text-[#344E41] truncate">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 text-[13px] text-[#526B5D] font-mono">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-[#526B5D] hover:bg-[#FAF9F2] hover:text-[#344E41] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </aside>
    </div>
  );
};
