import { apiClient } from '../../lib/apiClient';
import { createIdempotencyKey } from '../../lib/domain';
import type { EnrolledClass, PaginatedResponse } from '../../types/api';

export interface TeacherDoubtMessage {
  id: string;
  class_id?: string | null;
  class_code?: string | null;
  sender_role: 'STUDENT' | 'TEACHER';
  body: string;
  status: 'queued' | 'in_review' | 'answered';
  created_at: string;
  read?: boolean;
}

export interface SendDoubtMessageInput {
  body: string;
  class_id?: string;
}

export interface DoubtSubscriptionOptions {
  classId?: string;
  onMessage?: (message: TeacherDoubtMessage) => void;
}

/**
 * Service layer mapped to the shared FastAPI Teacher Doubt Queue endpoints (/api/v1/doubts).
 * Ready for live WebSocket or polling updates without modifying the chat UI.
 */
export const doubtChatService = {
  async listEnrolledClasses(): Promise<EnrolledClass[]> {
    const res = await apiClient.get<PaginatedResponse<EnrolledClass>>('/classes');
    return Array.isArray(res.items) ? res.items : [];
  },

  async listMessages(classId?: string): Promise<TeacherDoubtMessage[]> {
    const res = await apiClient.get<PaginatedResponse<TeacherDoubtMessage> | TeacherDoubtMessage[]>(
      '/doubts',
      classId ? { class_id: classId } : undefined
    );
    const rawItems = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : [];
    // Only surface direct teacher-queue messages matching this schema; ignore unrelated records
    return rawItems.filter(
      (item): item is TeacherDoubtMessage =>
        Boolean(item && typeof item.id === 'string' && typeof item.body === 'string' && item.sender_role)
    );
  },

  async sendMessage(input: SendDoubtMessageInput): Promise<TeacherDoubtMessage> {
    return apiClient.post<TeacherDoubtMessage>(
      '/doubts',
      {
        body: input.body,
        class_id: input.class_id || undefined,
      },
      {
        idempotencyKey: createIdempotencyKey('teacher_doubt'),
      }
    );
  },

  /**
   * Placeholder for future real-time sync (WebSocket /ws/doubts or background polling)
   * once the Teacher Portal Doubt Queue backend supports push events.
   */
  subscribeToUpdates(_options: DoubtSubscriptionOptions): () => void {
    // Future: open WebSocket connection or start interval polling here
    return () => {
      // Cleanup handle
    };
  },
};
