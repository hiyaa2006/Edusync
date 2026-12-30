import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarCheck2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileText,
  HelpCircle,
  LogOut,
  Menu,
  MessageCircle,
  MessageSquareText,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiClient } from '../../lib/apiClient';
import type {
  AssignmentItem,
  EnrolledClass,
  PaginatedResponse,
  StudyMaterial,
} from '../../types/api';
import { Modal } from '../ui/Primitives';
import { BrandLogo } from '../ui/BrandLogo';

interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  kind: 'Class' | 'Note' | 'Assignment';
  to: string;
}

function getInitials(fullName?: string): string {
  if (!fullName || !fullName.trim()) return 'ST';
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface TopHeaderProps {
  onOpenMobileMenu: () => void;
  onOpenJoinClass: () => void;
  onOpenTeacherChat: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  onOpenMobileMenu,
  onOpenJoinClass,
  onOpenTeacherChat,
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [quickOpen, setQuickOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const [panelMounted, setPanelMounted] = useState(false);
  const [panelVisible, setPanelVisible] = useState(false);
  const [panelQuickOpen, setPanelQuickOpen] = useState(true);

  // Kept strictly at 0 until live backend notification events arrive
  const unreadNotifications = 0;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const openPanel = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    closeAllMenus();
    setPanelMounted(true);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setPanelVisible(true));
    });
  };

  const closePanel = () => {
    setPanelVisible(false);
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setPanelMounted(false);
      closeTimerRef.current = null;
    }, 240);
  };

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  // Close mobile right panel cleanly when navigating to a route
  useEffect(() => {
    if (panelMounted) {
      closePanel();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  const closeAllMenus = () => {
    setQuickOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
    setSearchOpen(false);
  };

  // Click outside closes popovers/dropdowns
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        closeAllMenus();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  // Keyboard shortcuts: Cmd/Ctrl + K focuses search, Escape closes open overlays
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
        setQuickOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      } else if (e.key === 'Escape') {
        closeAllMenus();
        setHelpOpen(false);
        if (panelMounted) {
          closePanel();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [panelMounted]);

  // Live API search across classes, published materials, and assignments (zero mock data)
  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = query.trim().toLowerCase();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const [classesRes, materialsRes, assignmentsRes] = await Promise.all([
          apiClient.get<PaginatedResponse<EnrolledClass>>('/classes'),
          apiClient.get<PaginatedResponse<StudyMaterial>>('/materials', {
            search: trimmed || undefined,
          }),
          apiClient.get<PaginatedResponse<AssignmentItem>>('/assignments'),
        ]);

        const matchedClasses: SearchResultItem[] = (classesRes.items || [])
          .filter(
            (c) =>
              !trimmed ||
              c.code.toLowerCase().includes(trimmed) ||
              c.title.toLowerCase().includes(trimmed) ||
              c.subject.toLowerCase().includes(trimmed)
          )
          .slice(0, 4)
          .map((c) => ({
            id: `cls_${c.id}`,
            title: `${c.code} — ${c.title}`,
            subtitle: c.subject,
            kind: 'Class',
            to: `/subjects?class=${c.id}`,
          }));

        const matchedMaterials: SearchResultItem[] = (materialsRes.items || [])
          .slice(0, 4)
          .map((m) => ({
            id: `mat_${m.id}`,
            title: m.title,
            subtitle: `${m.class_code} · ${m.unit_title}`,
            kind: 'Note',
            to: `/materials?class=${m.class_id}`,
          }));

        const matchedAssignments: SearchResultItem[] = (assignmentsRes.items || [])
          .filter(
            (a) =>
              !trimmed ||
              a.title.toLowerCase().includes(trimmed) ||
              a.class_code.toLowerCase().includes(trimmed)
          )
          .slice(0, 4)
          .map((a) => ({
            id: `asg_${a.id}`,
            title: a.title,
            subtitle: a.class_code,
            kind: 'Assignment',
            to: '/assignments',
          }));

        setResults([...matchedClasses, ...matchedMaterials, ...matchedAssignments]);
      } catch {
        setResults([]);
        setSearchError('Unable to reach the backend right now.');
      } finally {
        setSearching(false);
      }
    }, 180);

    return () => window.clearTimeout(timer);
  }, [query, searchOpen]);

  const initials = useMemo(() => getInitials(user?.full_name), [user?.full_name]);

  const handleLogout = async () => {
    closeAllMenus();
    if (panelMounted) closePanel();
    await logout();
    navigate('/login', { replace: true });
  };

  const renderSearchDropdown = () => (
    <div
      role="listbox"
      aria-label="Search results"
      className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 rounded-xl border border-[#D5DFC9] bg-[#FFFFFF] shadow-lg overflow-hidden"
    >
      {searching ? (
        <div className="px-4 py-4 text-[13px] text-[#526B5D]">Searching enrolled records...</div>
      ) : searchError ? (
        <div className="px-4 py-4 text-[13px] text-[#7A3224]">{searchError}</div>
      ) : results.length === 0 ? (
        <div className="px-4 py-5 text-center text-[13px] text-[#526B5D]">No results yet</div>
      ) : (
        <ul className="divide-y divide-[#D5DFC9]/60 max-h-72 overflow-y-auto">
          {results.map((item) => (
            <li key={item.id}>
              <Link
                to={item.to}
                onClick={() => {
                  setSearchOpen(false);
                  setQuery('');
                }}
                className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-[#FAF9F2] transition-colors"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {item.kind === 'Class' ? (
                    <BookOpen className="w-4 h-4 text-[#84A98C] mt-0.5 shrink-0" />
                  ) : item.kind === 'Note' ? (
                    <FileText className="w-4 h-4 text-[#84A98C] mt-0.5 shrink-0" />
                  ) : (
                    <ClipboardList className="w-4 h-4 text-[#84A98C] mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-medium text-[#344E41]">{item.title}</p>
                    <p className="truncate text-[12px] text-[#526B5D]">{item.subtitle}</p>
                  </div>
                </div>
                <span className="text-[11px] font-medium text-[#526B5D] shrink-0 mt-0.5">
                  {item.kind}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <>
      <header
        ref={containerRef}
        className="sticky top-0 z-30 border-b border-[#D5DFC9] bg-[#FAF9F2]/95 backdrop-blur-sm"
      >
        <div className="flex h-16 items-center justify-between gap-4 sm:gap-6 px-4 sm:pl-5 sm:pr-4 lg:pl-6 lg:pr-5 w-full">
          {/* Left: Mobile Menu + Compact Logo + Global Search */}
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Open navigation menu"
              className="flex lg:hidden h-10 w-10 items-center justify-center rounded-lg text-[#344E41] hover:bg-[#D5DFC9]/45 cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link
              to="/dashboard"
              aria-label="EduSync AI home"
              className="flex lg:hidden items-center shrink-0"
            >
              <BrandLogo size="xs" />
            </Link>

            {/* Global Pill Search (expands gently into freed space on mobile) */}
            <div className="relative flex-1 max-w-[560px] min-w-0">
              <div className="flex items-center gap-2 sm:gap-2.5 rounded-full border border-[#D5DFC9] bg-[#FFFFFF] px-3.5 sm:px-4 py-2 transition-colors focus-within:border-[#84A98C] focus-within:ring-2 focus-within:ring-[#84A98C]/25">
                <Search className="w-4 h-4 text-[#6A8374] shrink-0" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onFocus={() => {
                    setSearchOpen(true);
                    setQuickOpen(false);
                    setNotifOpen(false);
                    setProfileOpen(false);
                  }}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder="Search classes, notes, study materials..."
                  aria-label="Search classes, notes, study materials"
                  className="w-full min-w-0 bg-transparent text-[13.5px] text-[#344E41] placeholder:text-[#6E8477] focus:outline-none truncate"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setQuery('')}
                    className="text-[#6A8374] hover:text-[#344E41] cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {searchOpen && renderSearchDropdown()}
            </div>
          </div>

          {/* Mobile (< 768px): Single opening arrow button */}
          <button
            type="button"
            onClick={openPanel}
            aria-label="Open quick panel"
            aria-expanded={panelVisible}
            className="flex md:hidden h-10 w-10 items-center justify-center rounded-full text-[#344E41] hover:bg-[#D5DFC9]/55 active:bg-[#D5DFC9]/75 transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          {/* Desktop & Tablet (>= 768px): Quick Action, Bell, Help, Profile */}
          <div className="hidden md:flex items-center gap-4 lg:gap-5 shrink-0">
            {/* + Quick Action */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setQuickOpen((v) => !v);
                  setNotifOpen(false);
                  setProfileOpen(false);
                  setSearchOpen(false);
                }}
                aria-expanded={quickOpen}
                aria-haspopup="menu"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#84A98C] px-3 sm:px-3.5 text-[13px] font-medium text-[#FFFFFF] hover:bg-[#344E41] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span className="hidden xs:inline sm:inline">Quick Action</span>
              </button>

              {quickOpen && (
                <div
                  role="menu"
                  aria-label="Quick actions"
                  className="absolute right-0 top-[calc(100%+8px)] z-40 w-60 rounded-xl border border-[#D5DFC9] bg-[#FFFFFF] py-1.5 shadow-lg"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setQuickOpen(false);
                      onOpenJoinClass();
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13.5px] text-[#344E41] hover:bg-[#FAF9F2] cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-[#84A98C] shrink-0" />
                    <span>Join a Class</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setQuickOpen(false);
                      navigate('/doubts');
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13.5px] text-[#344E41] hover:bg-[#FAF9F2] cursor-pointer"
                  >
                    <MessageSquareText className="w-4 h-4 text-[#84A98C] shrink-0" />
                    <span>Ask My Teacher&apos;s Notes</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setQuickOpen(false);
                      onOpenTeacherChat();
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13.5px] text-[#344E41] hover:bg-[#FAF9F2] cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4 text-[#84A98C] shrink-0" />
                    <span>Message Teacher</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setQuickOpen(false);
                      navigate('/revision');
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13.5px] text-[#344E41] hover:bg-[#FAF9F2] cursor-pointer"
                  >
                    <CalendarCheck2 className="w-4 h-4 text-[#84A98C] shrink-0" />
                    <span>Open Revision Planner</span>
                  </button>
                </div>
              )}
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setQuickOpen(false);
                  setProfileOpen(false);
                  setSearchOpen(false);
                }}
                aria-label="Notifications"
                aria-expanded={notifOpen}
                className="relative flex h-9 w-9 items-center justify-center rounded-full text-[#344E41] hover:bg-[#D5DFC9]/50 transition-colors cursor-pointer"
              >
                <Bell className="w-[18px] h-[18px]" />
                {unreadNotifications > 0 && (
                  <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#344E41] px-1 text-[10px] font-semibold text-[#FFFFFF] tabular-nums">
                    {unreadNotifications}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="dialog"
                  aria-label="Notifications"
                  className="absolute right-0 top-[calc(100%+8px)] z-40 w-72 rounded-xl border border-[#D5DFC9] bg-[#FFFFFF] shadow-lg overflow-hidden"
                >
                  <div className="border-b border-[#D5DFC9] bg-[#FAF9F2] px-4 py-2.5">
                    <p className="text-[13px] font-semibold text-[#344E41]">Notifications</p>
                  </div>
                  <div className="px-4 py-7 text-center text-[13px] text-[#526B5D]">
                    No new notifications
                  </div>
                </div>
              )}
            </div>

            {/* Help Icon (?) */}
            <button
              type="button"
              onClick={() => {
                closeAllMenus();
                setHelpOpen(true);
              }}
              aria-label="Help and keyboard shortcuts"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D5DFC9] bg-[#FFFFFF] text-[#344E41] hover:bg-[#D5DFC9]/45 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-[17px] h-[17px]" />
            </button>

            {/* User Profile Avatar & Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setQuickOpen(false);
                  setNotifOpen(false);
                  setSearchOpen(false);
                }}
                aria-label="Open account menu"
                aria-expanded={profileOpen}
                className="flex items-center gap-1 rounded-full p-0.5 hover:bg-[#D5DFC9]/45 transition-colors cursor-pointer"
              >
                <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-[#D5DFC9] bg-[#D5DFC9] text-[13px] font-semibold text-[#344E41]">
                  {user?.avatar_url ? (
                    <img
                      src={user.avatar_url}
                      alt={user.full_name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initials
                  )}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#526B5D] hidden sm:block mr-0.5" />
              </button>

              {profileOpen && (
                <div
                  role="menu"
                  aria-label="Account menu"
                  className="absolute right-0 top-[calc(100%+8px)] z-40 w-60 rounded-xl border border-[#D5DFC9] bg-[#FFFFFF] shadow-lg overflow-hidden"
                >
                  <div className="border-b border-[#D5DFC9] bg-[#FAF9F2] px-4 py-3">
                    <p className="truncate text-[13.5px] font-semibold text-[#344E41]">
                      {user?.full_name || 'Student'}
                    </p>
                    <p className="truncate text-[12px] text-[#526B5D]">{user?.email}</p>
                  </div>
                  <div className="py-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate('/performance');
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13.5px] text-[#344E41] hover:bg-[#FAF9F2] cursor-pointer"
                    >
                      <BarChart3 className="w-4 h-4 text-[#84A98C] shrink-0" />
                      <span>My Performance</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13.5px] text-[#344E41] hover:bg-[#FAF9F2] cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 text-[#526B5D] shrink-0" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile (< 768px) Compact Slide-Out Right Drawer (right-side header items only) */}
      {panelMounted && (
        <div
          className={`fixed inset-0 z-50 flex justify-end md:hidden transition-opacity duration-200 ${
            panelVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
          role="dialog"
          aria-modal="true"
          aria-label="Account and quick actions"
        >
          {/* Dim Backdrop */}
          <div
            className="absolute inset-0 bg-[#24382E]/35"
            onClick={closePanel}
            aria-hidden="true"
          />

          {/* Slide-Out Panel */}
          <aside
            className={`relative z-10 flex h-full w-[296px] max-w-[85vw] flex-col bg-[#FFFFFF] border-l border-[#D5DFC9] shadow-xl transition-transform duration-200 ease-out ${
              panelVisible ? 'translate-x-0' : 'translate-x-full'
            }`}
          >
            <div className="flex h-16 items-center justify-between px-4 border-b border-[#D5DFC9] shrink-0">
              <span className="font-display text-[17px] font-semibold text-[#344E41]">
                Quick Panel
              </span>
              <button
                type="button"
                onClick={closePanel}
                aria-label="Close quick panel"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#344E41] hover:bg-[#D5DFC9]/50 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              {/* 1. Account Section */}
              <section className="rounded-xl border border-[#D5DFC9] bg-[#FAF9F2] p-3.5">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#D5DFC9] bg-[#D5DFC9] text-[13px] font-semibold text-[#344E41]">
                    {user?.avatar_url ? (
                      <img
                        src={user.avatar_url}
                        alt={user.full_name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      initials
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-semibold text-[#344E41]">
                      {user?.full_name || 'Student'}
                    </p>
                    <p className="truncate text-[12px] text-[#526B5D]">{user?.email}</p>
                  </div>
                </div>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      closePanel();
                      navigate('/performance');
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D5DFC9] bg-[#FFFFFF] px-2.5 py-2 text-[12.5px] font-medium text-[#344E41] hover:bg-[#D5DFC9]/40 cursor-pointer"
                  >
                    <BarChart3 className="w-3.5 h-3.5 text-[#84A98C]" />
                    <span>My Performance</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D5DFC9] bg-[#FFFFFF] px-3 py-2 text-[12.5px] font-medium text-[#344E41] hover:bg-[#D5DFC9]/40 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5 text-[#526B5D]" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </section>

              {/* 2. + Quick Action */}
              <section>
                <button
                  type="button"
                  onClick={() => setPanelQuickOpen((v) => !v)}
                  aria-expanded={panelQuickOpen}
                  className="flex w-full items-center justify-between rounded-lg bg-[#84A98C] px-3.5 py-2.5 text-[13px] font-medium text-[#FFFFFF] hover:bg-[#344E41] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Plus className="w-4 h-4 shrink-0" />
                    <span>Quick Action</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-150 ${
                      panelQuickOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {panelQuickOpen && (
                  <div className="mt-2 space-y-1 pl-1">
                    <button
                      type="button"
                      onClick={() => {
                        closePanel();
                        onOpenJoinClass();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] text-[#344E41] hover:bg-[#FAF9F2] cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-[#84A98C] shrink-0" />
                      <span>Join a Class</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        closePanel();
                        navigate('/doubts');
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] text-[#344E41] hover:bg-[#FAF9F2] cursor-pointer"
                    >
                      <MessageSquareText className="w-4 h-4 text-[#84A98C] shrink-0" />
                      <span>Ask My Teacher&apos;s Notes</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        closePanel();
                        onOpenTeacherChat();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] text-[#344E41] hover:bg-[#FAF9F2] cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4 text-[#84A98C] shrink-0" />
                      <span>Message Teacher</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        closePanel();
                        navigate('/revision');
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] text-[#344E41] hover:bg-[#FAF9F2] cursor-pointer"
                    >
                      <CalendarCheck2 className="w-4 h-4 text-[#84A98C] shrink-0" />
                      <span>Open Revision Planner</span>
                    </button>
                  </div>
                )}
              </section>

              {/* 3. Notifications */}
              <section className="border-t border-[#D5DFC9] pt-4">
                <div className="flex items-start gap-2.5 rounded-lg bg-[#FAF9F2] border border-[#D5DFC9]/80 px-3 py-2.5">
                  <div className="relative mt-0.5 shrink-0">
                    <Bell className="w-4 h-4 text-[#344E41]" />
                    {unreadNotifications > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-[#344E41] px-1 text-[9px] font-semibold text-[#FFFFFF] tabular-nums">
                        {unreadNotifications}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-[#344E41]">Notifications</p>
                    <p className="text-[12px] text-[#526B5D]">No new notifications</p>
                  </div>
                </div>
              </section>

              {/* 4. Help */}
              <section>
                <button
                  type="button"
                  onClick={() => {
                    closePanel();
                    setHelpOpen(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg border border-[#D5DFC9] bg-[#FFFFFF] px-3.5 py-2.5 text-left text-[13.5px] font-medium text-[#344E41] hover:bg-[#FAF9F2] cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4 text-[#84A98C] shrink-0" />
                  <span>Portal Tips &amp; Shortcuts</span>
                </button>
              </section>
            </div>
          </aside>
        </div>
      )}

      {/* Help & Keyboard Shortcuts Modal */}
      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Portal Tips & Shortcuts"
      >
        <div className="space-y-4 text-[14px] text-[#344E41]">
          <div>
            <h3 className="font-sans text-[13px] font-semibold text-[#344E41] mb-2">
              Quick navigation tips
            </h3>
            <ul className="space-y-1.5 text-[13px] text-[#526B5D] list-disc pl-5 leading-relaxed">
              <li>Use <span className="font-medium text-[#344E41]">Quick Action</span> to join a class by invite code or open your revision plan from any page.</li>
              <li>Open <span className="font-medium text-[#344E41]">Ask Teacher&apos;s Notes</span> to search published class materials with source citations.</li>
              <li>Use the bottom-right <span className="font-medium text-[#344E41]">Message Teacher</span> bubble to send direct questions once connected.</li>
            </ul>
          </div>

          <div className="border-t border-[#D5DFC9] pt-4">
            <h3 className="font-sans text-[13px] font-semibold text-[#344E41] mb-2">
              Keyboard shortcuts
            </h3>
            <dl className="space-y-2 text-[13px]">
              <div className="flex items-center justify-between">
                <dt className="text-[#526B5D]">Focus global search</dt>
                <dd className="font-mono text-[12px] text-[#344E41] bg-[#FAF9F2] border border-[#D5DFC9] rounded px-2 py-0.5">
                  Ctrl / ⌘ + K
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#526B5D]">Close menus, modals, or chat</dt>
                <dd className="font-mono text-[12px] text-[#344E41] bg-[#FAF9F2] border border-[#D5DFC9] rounded px-2 py-0.5">
                  Esc
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </Modal>
    </>
  );
};
