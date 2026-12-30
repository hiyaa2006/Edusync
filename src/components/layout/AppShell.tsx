import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  CalendarCheck2,
  ClipboardList,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { JoinClassModal } from '../../features/subjects/JoinClassModal';
import { TeacherDoubtChatBubble } from '../../features/doubts/TeacherDoubtChatBubble';
import { TopHeader } from './TopHeader';
import { BrandLogo } from '../ui/BrandLogo';

export const NAV_ITEMS = [
  { to: '/dashboard', label: 'My Dashboard', icon: LayoutDashboard },
  { to: '/subjects', label: 'My Subjects', icon: BookOpen },
  { to: '/materials', label: 'Study Materials', icon: FileText },
  { to: '/practice', label: 'Practice Centre', icon: GraduationCap },
  { to: '/doubts', label: "Ask Teacher's Notes", icon: MessageSquareText },
  { to: '/assignments', label: 'Assignments', icon: ClipboardList },
  { to: '/performance', label: 'My Performance', icon: BarChart3 },
  { to: '/revision', label: 'Revision Planner', icon: CalendarCheck2 },
] as const;

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [joinNotice, setJoinNotice] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const renderNavLinks = (onSelect?: () => void) => (
    <nav aria-label="Student portal navigation" className="flex flex-col gap-1">
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onSelect}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] transition-colors whitespace-nowrap shrink-0 ${
              isActive
                ? 'bg-[#D5DFC9]/75 text-[#24382E] font-semibold'
                : 'text-[#526B5D] hover:bg-[#D5DFC9]/35 hover:text-[#344E41] font-medium'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Icon
                className={`w-[18px] h-[18px] shrink-0 ${
                  isActive ? 'text-[#344E41]' : 'text-[#6A8374]'
                }`}
                strokeWidth={isActive ? 2.1 : 1.75}
              />
              <span className="truncate">{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#FAF9F2] text-[#344E41] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[252px] lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#344E41]/10 bg-white">
        <div className="flex h-16 items-center px-6 border-b border-[#344E41]/10">
          <NavLink
            to="/dashboard"
            aria-label="EduSync AI home"
            className="inline-flex items-center shrink-0"
          >
            <BrandLogo size="sm" showWordmark />
          </NavLink>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-5">{renderNavLinks()}</div>

        <div className="border-t border-[#344E41]/10 p-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-[#D5DFC9] border border-[#344E41]/10">
              {user?.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.full_name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[13px] font-semibold text-[#24382E]">
                  {user?.full_name.slice(0, 1) || 'S'}
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-[#344E41]">
                {user?.full_name}
              </p>
              <p className="truncate text-[12px] text-[#526B5D]">{user?.term}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-[#344E41]/15 bg-[#FAF9F2] px-3 py-2 text-[13px] font-medium text-[#344E41] hover:bg-[#D5DFC9]/50 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>


      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-[#24382E]/35"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="flex h-full w-72 max-w-[85vw] flex-col bg-white border-r border-[#344E41]/15 shadow-xl">
            <div className="flex h-14 items-center justify-between px-4 border-b border-[#344E41]/10">
              <BrandLogo size="sm" showWordmark wordmarkClassName="text-[19px]" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#526B5D] hover:bg-[#FAF9F2] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4">
              {renderNavLinks(() => setMobileOpen(false))}
            </div>
            <div className="border-t border-[#344E41]/10 p-4">
              <p className="text-[13px] font-semibold text-[#344E41]">{user?.full_name}</p>
              <p className="text-[12px] text-[#526B5D]">{user?.email}</p>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-[#344E41]/15 bg-[#FAF9F2] px-3 py-2 text-[13px] font-medium text-[#344E41] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area with Sticky Top Navigation Header */}
      <div className="flex-1 lg:pl-[252px] min-w-0 flex flex-col min-h-screen">
        <TopHeader
          onOpenMobileMenu={() => setMobileOpen(true)}
          onOpenJoinClass={() => setJoinOpen(true)}
          onOpenTeacherChat={() => setChatOpen(true)}
        />
        <main className="flex-1 min-w-0">
          <div className="mx-auto w-full max-w-[1160px] px-4 pt-6 pb-24 sm:px-8 sm:pt-8 sm:pb-24">
            {joinNotice && (
              <div
                role="status"
                className="mb-5 rounded-xl border border-[#84A98C]/40 bg-[#D5DFC9]/60 px-4 py-3 text-[14px] text-[#24382E] flex items-center justify-between"
              >
                <span>{joinNotice}</span>
                <button
                  type="button"
                  onClick={() => setJoinNotice(null)}
                  className="text-[13px] font-medium underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}
            {children}
          </div>
        </main>
      </div>

      {/* Persistent Join Class Modal triggered from TopHeader Quick Action */}
      <JoinClassModal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        onJoined={(msg) => setJoinNotice(msg)}
      />

      {/* Persistent Floating Teacher Doubt Chat Bubble (authenticated student routes only) */}
      <TeacherDoubtChatBubble open={chatOpen} onOpenChange={setChatOpen} />
    </div>
  );
};
