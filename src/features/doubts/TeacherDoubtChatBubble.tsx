import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, MessageCircle, Minus, RotateCcw, Send, X } from 'lucide-react';
import { useDoubtChat } from './useDoubtChat';

export interface TeacherDoubtChatBubbleProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export const TeacherDoubtChatBubble: React.FC<TeacherDoubtChatBubbleProps> = ({
  open: controlledOpen,
  onOpenChange,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const value = typeof next === 'function' ? next(open) : next;
    if (onOpenChange) onOpenChange(value);
    if (controlledOpen === undefined) setInternalOpen(value);
  };
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const {
    classes,
    selectedClass,
    selectedClassId,
    setSelectedClassId,
    messages,
    unreadCount,
    loading,
    sending,
    error,
    failedDraft,
    setError,
    sendMessage,
  } = useDoubtChat(open);

  useEffect(() => {
    if (!open) return;
    if (typeof endRef.current?.scrollIntoView === 'function') {
      endRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    const ok = await sendMessage(text);
    if (ok) {
      setDraft('');
    }
  };

  const handleRetry = async () => {
    if (!failedDraft || sending) return;
    const ok = await sendMessage(failedDraft);
    if (ok) {
      setDraft('');
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {/* Expandable Chat Panel */}
      {open && (
        <section
          role="dialog"
          aria-label="Message Teacher"
          className="mb-3 flex flex-col w-[calc(100vw-2rem)] sm:w-[368px] max-w-[380px] h-[min(520px,calc(100vh-7.5rem))] rounded-2xl overflow-hidden border border-[#D5DFC9] bg-[#FFFFFF] shadow-2xl"
        >
          {/* Light Olive Header with Deep Green Contrast */}
          <header className="flex items-start justify-between gap-3 bg-[#D5DFC9] border-b border-[#84A98C]/40 px-4 py-3.5 text-[#344E41] shrink-0">
            <div className="min-w-0">
              <h2 className="font-sans text-[15px] font-semibold leading-tight text-[#344E41]">
                Message Teacher
              </h2>
              <p className="mt-0.5 truncate text-[12px] text-[#344E41]/80">
                {selectedClass
                  ? `${selectedClass.code} — ${selectedClass.subject}`
                  : 'Direct doubt queue — coming soon'}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Minimize chat"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#344E41]/80 hover:bg-[#A3BFA8]/50 hover:text-[#344E41] transition-colors cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setError(null);
                }}
                aria-label="Close chat"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#344E41]/80 hover:bg-[#A3BFA8]/50 hover:text-[#344E41] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Pale Cream Scrollable Body */}
          <div className="flex-1 overflow-y-auto bg-[#FAF9F2] px-4 py-4 space-y-3">
            {loading ? (
              <div className="space-y-2.5" aria-busy="true" aria-label="Loading messages">
                <div className="h-10 w-3/4 rounded-xl bg-[#D5DFC9]/60 animate-pulse" />
                <div className="h-10 w-2/3 ml-auto rounded-xl bg-[#D5DFC9]/60 animate-pulse" />
              </div>
            ) : messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#D5DFC9]/70 text-[#344E41]">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <p className="text-[14px] font-medium text-[#344E41] leading-snug">
                  Have a doubt?
                </p>
                <p className="mt-1.5 text-[13px] text-[#526B5D] leading-relaxed max-w-[260px]">
                  Send a message here to reach your teacher once connected.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isStudent = msg.sender_role === 'STUDENT';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isStudent ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${
                        isStudent
                          ? 'bg-[#D5DFC9] text-[#344E41] rounded-br-md'
                          : 'bg-[#FFFFFF] text-[#344E41] border border-[#D5DFC9] rounded-bl-md'
                      }`}
                    >
                      {msg.body}
                    </div>
                    <span className="mt-1 px-1 text-[11px] text-[#526B5D]">
                      {msg.class_code ? `${msg.class_code} · ` : ''}
                      {isStudent ? 'You' : 'Teacher'} ·{' '}
                      {msg.status === 'answered'
                        ? 'Answered'
                        : msg.status === 'in_review'
                          ? 'In review'
                          : 'Queued'}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          {/* Inline Error Status */}
          {error && (
            <div
              role="alert"
              className="flex items-start justify-between gap-2 border-t border-[#D5DFC9] bg-[#F8EAE6] px-3.5 py-2.5 text-[12px] text-[#7A3224] shrink-0"
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span className="leading-snug">{error}</span>
              </div>
              {failedDraft && (
                <button
                  type="button"
                  onClick={handleRetry}
                  disabled={sending}
                  className="inline-flex items-center gap-1 font-medium underline underline-offset-2 hover:text-[#5B2217] shrink-0 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  Retry
                </button>
              )}
            </div>
          )}

          {/* Warm White Footer Composer */}
          <footer className="border-t border-[#D5DFC9] bg-[#FFFFFF] p-3.5 space-y-2.5 shrink-0">
            <div>
              <label htmlFor="doubt-bubble-class" className="sr-only">
                Class or subject
              </label>
              <select
                id="doubt-bubble-class"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                disabled={classes.length === 0}
                className="w-full rounded-lg border border-[#D5DFC9] bg-[#FAF9F2]/70 px-3 py-1.5 text-[12.5px] text-[#344E41] disabled:text-[#526B5D] disabled:cursor-not-allowed focus:border-[#84A98C] focus:outline-none focus:ring-1 focus:ring-[#84A98C]"
              >
                {classes.length === 0 ? (
                  <option value="">No classes joined yet</option>
                ) : (
                  <>
                    <option value="">Select class or subject (optional)</option>
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.code} — {cls.subject}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Type your doubt..."
                aria-label="Message to teacher"
                className="flex-1 min-w-0 rounded-full border border-[#D5DFC9] bg-[#FFFFFF] px-3.5 py-2 text-[13.5px] text-[#344E41] placeholder:text-[#526B5D]/75 focus:border-[#84A98C] focus:outline-none focus:ring-2 focus:ring-[#84A98C]/35"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                aria-label="Send message to teacher"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#84A98C] text-[#FFFFFF] hover:bg-[#A3BFA8] transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </footer>
        </section>
      )}

      {/* Floating Circular Trigger Button */}
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => {
            const next = !prev;
            if (next) {
              window.setTimeout(() => inputRef.current?.focus(), 60);
            }
            return next;
          });
        }}
        aria-label={open ? 'Close teacher doubt chat' : 'Open teacher doubt chat'}
        aria-expanded={open}
        className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[#84A98C] text-[#FFFFFF] shadow-lg transition-colors duration-150 hover:bg-[#A3BFA8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#344E41] cursor-pointer"
      >
        {open ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}
        {unreadCount > 0 && !open && (
          <span
            aria-label={`${unreadCount} unread teacher repl${unreadCount === 1 ? 'y' : 'ies'}`}
            className="absolute right-0.5 top-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#FAF9F2] bg-[#344E41]"
          />
        )}
      </button>
    </div>
  );
};
