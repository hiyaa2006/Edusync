import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { PracticePage } from '../features/practice/PracticePage';
import { apiClient } from '../lib/apiClient';
import type { QuizAttemptResult, QuizDetail, QuizSummary } from '../types/api';

describe('PracticePage quiz attempt submission flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('starts a quiz, submits answers with an Idempotency-Key header, and renders results', async () => {
    const summary: QuizSummary = {
      id: 'q_test',
      class_id: 'cls_bio201',
      class_code: 'BIO 201',
      subject: 'Biology',
      unit_title: 'Unit 2',
      topic: 'Enzyme Kinetics',
      title: 'Enzyme Check',
      kind: 'practice',
      time_limit_minutes: 10,
      question_count: 1,
      attempt_count: 0,
      best_score: null,
      last_attempted_at: null,
      difficulty: 'Standard',
    };

    const detail: QuizDetail = {
      ...summary,
      instructions: 'Answer carefully.',
      questions: [
        {
          id: 'q1',
          topic: 'Enzyme Kinetics',
          prompt: 'What happens to Vmax in competitive inhibition?',
          options: [
            { id: 'a', text: 'Vmax stays unchanged' },
            { id: 'b', text: 'Vmax drops to zero' },
          ],
        },
      ],
    };

    const attemptResult: QuizAttemptResult = {
      attempt_id: 'att_1',
      quiz_id: 'q_test',
      quiz_title: 'Enzyme Check',
      class_code: 'BIO 201',
      score_percent: 100,
      correct_count: 1,
      total_questions: 1,
      time_taken_seconds: 12,
      submitted_at: '2026-12-28T12:00:00Z',
      mastery_band: 'Strong',
      attempt_number: 1,
      breakdown: [
        {
          question_id: 'q1',
          prompt: 'What happens to Vmax in competitive inhibition?',
          selected_option_id: 'a',
          correct_option_id: 'a',
          is_correct: true,
          explanation: 'High substrate concentration outcompetes the inhibitor.',
          source_citation: 'BIO201_Unit2_EnzymeKinetics.pptx · Slide 8',
          topic: 'Enzyme Kinetics',
        },
      ],
    };

    vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
      if (path === '/quizzes') return { items: [summary], total: 1, page: 1, page_size: 20, has_next: false };
      if (path === '/quizzes/q_test') return detail;
      throw new Error(`Unexpected GET ${path}`);
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue(attemptResult);

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <PracticePage />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole('button', { name: /Start quiz/i }));
    await user.click(await screen.findByLabelText(/Vmax stays unchanged/i));
    await user.click(screen.getByRole('button', { name: /Submit quiz/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/quizzes/q_test/attempts',
        expect.objectContaining({ answers: { q1: 'a' } }),
        expect.objectContaining({ idempotencyKey: expect.stringMatching(/^quiz_q_test_/) })
      );
    });

    expect(await screen.findByText('100%')).toBeInTheDocument();
    expect(screen.getByText(/High substrate concentration outcompetes the inhibitor/i)).toBeInTheDocument();
    expect(screen.getByText('Strong')).toBeInTheDocument();
  });
});
