import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../../lib/apiClient';
import type { EnrolledClass } from '../../types/api';
import { doubtChatService, type TeacherDoubtMessage } from './doubtChatService';

export function useDoubtChat(isOpen: boolean) {
  const [classes, setClasses] = useState<EnrolledClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [messages, setMessages] = useState<TeacherDoubtMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedDraft, setFailedDraft] = useState<string | null>(null);

  const loadContext = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [clsList, msgList] = await Promise.all([
        doubtChatService.listEnrolledClasses().catch(() => [] as EnrolledClass[]),
        doubtChatService.listMessages(selectedClassId || undefined),
      ]);
      setClasses(clsList);
      setMessages(msgList);
    } catch {
      setMessages([]);
      // Leave messages empty cleanly without showing fabricated history
      setError(null);
    } finally {
      setLoading(false);
    }
  }, [selectedClassId]);

  useEffect(() => {
    if (!isOpen) return;
    loadContext();
    const unsubscribe = doubtChatService.subscribeToUpdates({
      classId: selectedClassId || undefined,
      onMessage: (incoming) => {
        setMessages((prev) =>
          prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
        );
      },
    });
    return unsubscribe;
  }, [isOpen, selectedClassId, loadContext]);

  const sendMessage = useCallback(
    async (rawText: string): Promise<boolean> => {
      const body = rawText.trim();
      if (!body || sending) return false;
      setSending(true);
      setError(null);
      setFailedDraft(null);
      try {
        const created = await doubtChatService.sendMessage({
          body,
          class_id: selectedClassId || undefined,
        });
        setMessages((prev) => [...prev, created]);
        return true;
      } catch (err) {
        const isNotConnected =
          !(err instanceof ApiError) ||
          err.status === 0 ||
          err.status === 404 ||
          err.status === 405 ||
          err.status >= 500;
        setError(
          isNotConnected
            ? 'Backend not connected — message could not be sent.'
            : err.detail
        );
        setFailedDraft(body);
        return false;
      } finally {
        setSending(false);
      }
    },
    [selectedClassId, sending]
  );

  const unreadCount = messages.filter(
    (m) => m.sender_role === 'TEACHER' && m.read === false
  ).length;

  const selectedClass = classes.find((c) => c.id === selectedClassId) || null;

  return {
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
    reload: loadContext,
  };
}
