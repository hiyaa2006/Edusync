import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { RevisionPlannerPage } from '../features/revision/RevisionPlannerPage';
import { apiClient } from '../lib/apiClient';
import type { RevisionPlan } from '../types/api';

describe('RevisionPlannerPage task updates and recalculation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('toggles task completion and triggers plan recalculation', async () => {
    const basePlan: RevisionPlan = {
      id: 'plan_1',
      generated_at: '2026-12-28T08:00:00Z',
      focus_summary: 'Focused on Hypothesis Testing (33%).',
      total_tasks: 1,
      completed_tasks: 0,
      skipped_tasks: 0,
      tasks: [
        {
          id: 't1',
          day_index: 0,
          day_label: 'Today · Mon, Dec 28',
          date: '2026-12-28',
          title: 'Review notes: Hypothesis Testing',
          class_code: 'STAT 220',
          topic: 'Hypothesis Testing',
          task_type: 'review_notes',
          estimated_minutes: 15,
          status: 'pending',
          reason: 'Weak mastery signal.',
        },
      ],
    };

    const completedPlan: RevisionPlan = {
      ...basePlan,
      completed_tasks: 1,
      tasks: [{ ...basePlan.tasks[0], status: 'completed' }],
    };

    const recalculatedPlan: RevisionPlan = {
      ...completedPlan,
      focus_summary: 'Recalculated around latest quiz evidence.',
    };

    vi.spyOn(apiClient, 'get').mockResolvedValue(basePlan);
    const patchSpy = vi
      .spyOn(apiClient, 'patch')
      .mockResolvedValue({ task: completedPlan.tasks[0], plan: completedPlan });
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue(recalculatedPlan);

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <RevisionPlannerPage />
      </MemoryRouter>
    );

    const toggleBtn = await screen.findByRole('button', {
      name: /Mark Review notes: Hypothesis Testing complete/i,
    });
    await user.click(toggleBtn);

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/revision-tasks/t1', { status: 'completed' });
    });
    expect(screen.getByText(/1 \/ 1 done/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Recalculate plan/i }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/revision-plans/recalculate', {});
    });
    expect(await screen.findByText(/Recalculated around latest quiz evidence/i)).toBeInTheDocument();
  });
});
