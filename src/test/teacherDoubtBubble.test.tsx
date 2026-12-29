import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TeacherDoubtChatBubble } from '../features/doubts/TeacherDoubtChatBubble';
import { doubtChatService } from '../features/doubts/doubtChatService';
import { ApiError } from '../lib/apiClient';

describe('TeacherDoubtChatBubble widget', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('opens empty panel, hides unread dot when empty, and reports disconnected send error', async () => {
    vi.spyOn(doubtChatService, 'listEnrolledClasses').mockResolvedValue([]);
    vi.spyOn(doubtChatService, 'listMessages').mockResolvedValue([]);
    const sendSpy = vi
      .spyOn(doubtChatService, 'sendMessage')
      .mockRejectedValue(new ApiError(404, 'Not found'));

    const user = userEvent.setup();
    render(<TeacherDoubtChatBubble />);

    // Trigger button visible, unread indicator absent
    const trigger = screen.getByRole('button', { name: /Open teacher doubt chat/i });
    expect(trigger).toBeInTheDocument();
    expect(screen.queryByLabelText(/unread teacher repl/i)).not.toBeInTheDocument();

    // Expand panel
    await user.click(trigger);
    expect(screen.getByRole('dialog', { name: /Message Teacher/i })).toBeInTheDocument();
    expect(
      await screen.findByText(/Send a message here to reach your teacher once connected\./i)
    ).toBeInTheDocument();
    expect(screen.getByText(/No classes joined yet/i)).toBeInTheDocument();

    // Attempt send while backend endpoint is not connected
    await user.type(screen.getByPlaceholderText(/Type your doubt\.\.\./i), 'Could you clarify question 2?');
    await user.click(screen.getByRole('button', { name: /Send message to teacher/i }));

    await waitFor(() => {
      expect(sendSpy).toHaveBeenCalledWith({
        body: 'Could you clarify question 2?',
        class_id: undefined,
      });
    });

    expect(
      await screen.findByText(/Backend not connected — message could not be sent\./i)
    ).toBeInTheDocument();
  });
});
