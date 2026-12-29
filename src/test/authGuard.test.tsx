import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { RoleGuard } from '../features/auth/RoleGuard';
import * as AuthContextModule from '../context/AuthContext';

function renderWithAuth(
  user: ReturnType<typeof AuthContextModule.useAuth>['user'],
  initialRoute = '/dashboard'
) {
  vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
    user,
    loading: false,
    authError: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshProfile: vi.fn(),
    clearAuthError: vi.fn(),
  });

  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <Routes>
        <Route path="/login" element={<div>Login View</div>} />
        <Route path="/unauthorized" element={<div>Unauthorized Role View</div>} />
        <Route
          path="/dashboard"
          element={
            <RoleGuard allowedRoles={['STUDENT']}>
              <div>Student Dashboard Content</div>
            </RoleGuard>
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

describe('RoleGuard auth and role redirect handling', () => {
  it('redirects unauthenticated visitors to /login', () => {
    renderWithAuth(null);
    expect(screen.getByText('Login View')).toBeInTheDocument();
  });

  it('redirects non-STUDENT roles (TEACHER) to /unauthorized', () => {
    renderWithAuth({
      id: 't1',
      email: 'dr.chen@edusync.edu',
      full_name: 'Dr. Helena Chen',
      role: 'TEACHER',
      program: 'Biology',
      term: 'Spring 2027',
      created_at: '2026-01-01T00:00:00Z',
    });
    expect(screen.getByText('Unauthorized Role View')).toBeInTheDocument();
  });

  it('renders protected student content when role is STUDENT', () => {
    renderWithAuth({
      id: 's1',
      email: 'maya.patel@edusync.edu',
      full_name: 'Maya Patel',
      role: 'STUDENT',
      program: 'Life Sciences',
      term: 'Spring 2027',
      created_at: '2026-01-01T00:00:00Z',
    });
    expect(screen.getByText('Student Dashboard Content')).toBeInTheDocument();
  });
});
