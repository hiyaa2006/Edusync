import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { DoubtSolverPage } from '../features/doubts/DoubtSolverPage';
import { apiClient } from '../lib/apiClient';
import type { DoubtEntry } from '../types/api';

describe('DoubtSolverPage citations, abstention, and teacher forwarding', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('opens the citation excerpt drawer and forwards an abstained doubt to the teacher queue', async () => {
    const seededGrounded: DoubtEntry = {
      id: 'dbt_1',
      class_id: 'cls_bio201',
      class_code: 'BIO 201',
      subject: 'Biology',
      question: 'Why does Km rise with competitive inhibition?',
      answer: 'Competitive inhibitors compete at the active site, raising apparent Km.',
      abstained: false,
      confidence_level: 'grounded',
      citations: [
        {
          citation_id: 'cit_1',
          document_id: 'doc_1',
          document_title: 'BIO201_Unit2_EnzymeKinetics.pptx',
          class_code: 'BIO 201',
          unit_title: 'Unit 2 · Enzyme Kinetics',
          page_number: 14,
          slide_number: 8,
          excerpt: 'Competitive inhibitors bind reversibly to the enzyme active site.',
          relevance_score: 0.92,
          teacher_approved: true,
        },
      ],
      forwarded_to_teacher: false,
      teacher_queue_status: 'not_forwarded',
      created_at: '2026-12-27T10:00:00Z',
    };

    const abstainedReply: DoubtEntry = {
      id: 'dbt_2',
      class_id: 'cls_bio201',
      class_code: 'BIO 201',
      subject: 'Biology',
      question: 'What is the penalty policy for late exams?',
      answer: 'I cannot reliably answer this question from your teacher’s published notes yet.',
      abstained: true,
      confidence_level: 'insufficient_evidence',
      abstention_reason: 'Insufficient grounded evidence in your published teacher notes.',
      citations: [],
      forwarded_to_teacher: false,
      teacher_queue_status: 'not_forwarded',
      created_at: '2026-12-28T10:00:00Z',
    };

    vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
      if (path === '/classes') {
        return {
          items: [
            {
              id: 'cls_bio201',
              code: 'BIO 201',
              title: 'Cell Biology',
              subject: 'Biology',
              instructor_name: 'Dr. Chen',
              term: 'Spring 2027',
              schedule: 'Mon 10:00',
              progress_percent: 0,
              unit_count: 1,
              published_resource_count: 1,
              units: [],
            },
          ],
          total: 1,
          page: 1,
          page_size: 20,
          has_next: false,
        };
      }
      if (path === '/doubts') return { items: [seededGrounded], total: 1, page: 1, page_size: 30, has_next: false };
      throw new Error(`Unexpected GET ${path}`);
    });

    vi.spyOn(apiClient, 'post').mockImplementation(async (path: string) => {
      if (path === '/doubts/ask') return abstainedReply;
      if (path === '/doubts/dbt_2/forward') {
        return { ...abstainedReply, forwarded_to_teacher: true, teacher_queue_status: 'queued' };
      }
      throw new Error(`Unexpected POST ${path}`);
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <DoubtSolverPage />
      </MemoryRouter>
    );

    // Click citation chip to open excerpt drawer
    const chip = await screen.findByRole('button', {
      name: /BIO201_Unit2_EnzymeKinetics\.pptx · p\. 14 · Slide 8/i,
    });
    await user.click(chip);
    expect(screen.getByText(/Competitive inhibitors bind reversibly/i)).toBeInTheDocument();

    // Close drawer
    await user.click(screen.getByRole('button', { name: /Close drawer/i }));

    // Ask out-of-scope question triggering abstention
    const input = screen.getByPlaceholderText(/Ask a conceptual question/i);
    await user.type(input, 'What is the penalty policy for late exams?');
    await user.click(screen.getByRole('button', { name: /Ask notes/i }));

    expect(await screen.findByText(/Insufficient evidence \(abstained\)/i)).toBeInTheDocument();

    // Forward to teacher doubt queue
    const forwardButtons = screen.getAllByRole('button', {
      name: /Forward to Teacher Doubt Queue/i,
    });
    await user.click(forwardButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/Queued for teacher review/i)).toBeInTheDocument();
    });
  });
});
