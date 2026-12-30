import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TopHeader } from '../components/layout/TopHeader';
import * as AuthContextModule from '../context/AuthContext';
import { apiClient } from '../lib/apiClient';

describe('TopHeader global navigation bar', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: {
        id: 'u1',
        email: 'alex@university.edu',
        full_name: 'Alex Rivera',
        role: 'STUDENT',
        program: '',
        term: '',
        created_at: '2026-01-01T00:00:00Z',
      },
      loading: false,
      authError: null,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshProfile: vi.fn(),
      clearAuthError: vi.fn(),
    });
  });

  it('shows empty search results, Quick Action shortcuts, empty notifications, help modal, and initials profile menu', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      page_size: 20,
      has_next: false,
    });

    const onOpenJoinClass = vi.fn();
    const onOpenTeacherChat = vi.fn();
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <TopHeader
          onOpenMobileMenu={vi.fn()}
          onOpenJoinClass={onOpenJoinClass}
          onOpenTeacherChat={onOpenTeacherChat}
        />
      </MemoryRouter>
    );

    // Search shows clean empty state
    await user.click(screen.getByPlaceholderText(/Search classes, notes, study materials/i));
    expect(await screen.findByText('No results yet')).toBeInTheDocument();

    // Quick Action menu opens shortcuts
    await user.click(screen.getByRole('button', { name: /Quick Action/i }));
    await user.click(screen.getByRole('menuitem', { name: /Join a Class/i }));
    expect(onOpenJoinClass).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Quick Action/i }));
    await user.click(screen.getByRole('menuitem', { name: /Message Teacher/i }));
    expect(onOpenTeacherChat).toHaveBeenCalledTimes(1);

    // Notifications popover shows empty state with zero badge count
    await user.click(screen.getByRole('button', { name: /Notifications/i }));
    expect(screen.getByText('No new notifications')).toBeInTheDocument();

    // Help icon opens shortcuts modal
    await user.click(screen.getByRole('button', { name: /Help and keyboard shortcuts/i }));
    expect(screen.getByText('Portal Tips & Shortcuts')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Close dialog/i }));

    // Initials avatar dropdown renders /api/v1/auth/me student info
    const avatarBtn = screen.getByRole('button', { name: /Open account menu/i });
    expect(avatarBtn).toHaveTextContent('AR');
    await user.click(avatarBtn);
    await waitFor(() => {
      expect(screen.getByText('Alex Rivera')).toBeInTheDocument();
      expect(screen.getByText('alex@university.edu')).toBeInTheDocument();
      expect(screen.getByRole('menuitem', { name: /My Performance/i })).toBeInTheDocument();
      expect(screen.getByRole('menuitem', { name: /Sign Out/i })).toBeInTheDocument();
    });
  });

  it('keeps left hamburger/logo/search intact and opens compact mobile quick panel drawer with right-side controls', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      page_size: 20,
      has_next: false,
    });

    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <TopHeader
          onOpenMobileMenu={vi.fn()}
          onOpenJoinClass={vi.fn()}
          onOpenTeacherChat={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getByRole('button', { name: /Open navigation menu/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /EduSync AI home/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Search classes, notes, study materials/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Open quick panel/i }));

    expect(await screen.findByRole('dialog', { name: /Account and quick actions/i })).toBeInTheDocument();
    expect(screen.getByText('Alex Rivera')).toBeInTheDocument();
    expect(screen.getByText('No new notifications')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Portal Tips & Shortcuts/i })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Account and quick actions/i })).not.toBeInTheDocument();
    });
  });
});
