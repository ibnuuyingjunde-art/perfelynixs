import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { computeFloatingPopoverPosition, GUEST_CHAT_LIMIT, sortSessionsForSidebar } from '../lib/perplexity-utils';
import type { NavView, PerplexityUser, ProjectItem, SessionThread, TeammateItem } from '../types/perplexity';
import { resolveTeammateAvatar } from './TeammatesView';
import {
  ClaudeArtifactTabIcon,
  ClaudeChatTabIcon,
  ClaudeCodeTabIcon,
  ClaudeComposePenIcon,
  ClaudeProjectTabIcon,
  GrokBotGlyphIcon,
  IncognitoIcon,
  PerfelynixLogoMark,
  PerfelynixLogoWord,
  PplxIconClockBolt,
  PplxIconCompass,
  PplxIconDots,
  PplxIconFlask,
  PplxIconFolder,
  PplxIconGavel,
  PplxIconHeart,
  PplxIconLayoutSidebar,
  PplxIconPlug,
  PplxIconPlus,
  PplxIconPlusLarge,
  PplxIconSearch,
  PplxIconTrendingUp,
  PplxIconUserCircle,
  PplxIconX,
  RuneChevronDownIcon as ChevronDown,
  RuneChevronRightIcon as ChevronRight,
  RuneCreditCardIcon as CreditCard,
  RuneHistoryIcon as History,
  RuneLockIcon as Lock,
  RuneLogOutIcon as LogOut,
  RunePencilIcon as Pencil,
  RunePinIcon as Pin,
  RunePlayIcon as Play,
  RuneServerIcon as HardDrive,
  RuneSettingsIcon as Settings,
  RuneShieldCheckIcon as ShieldCheck,
  RuneSlidersIcon as SlidersHorizontal,
  RuneTrashIcon as Trash2,
  RuneUserCogIcon as UserCog,
  RuneUsersIcon as Users,
  TeammatesClusterArt,
} from './PerplexityIcons';

interface SidebarProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  onNewThread: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  width: number;
  onResizeWidth: (w: number) => void;
  incognito?: boolean;
  guestRemainingChats?: number;
  sessions: SessionThread[];
  activeSessionId: string | null;
  streamingSessionIds?: string[];
  onSelectSession: (id: string) => void;
  onTogglePinSession?: (id: string) => void;
  onRenameSession?: (id: string, title: string) => void;
  onAssignSessionProject?: (sessionId: string, projectId: string | undefined) => void;
  onDeleteSession: (id: string) => void;
  projects: ProjectItem[];
  activeProjectId: string | null;
  onSelectProject: (id: string | null) => void;
  onDeleteProject?: (id: string) => void;
  onOpenCreateProject: () => void;
  teammates: TeammateItem[];
  onOpenCreateTeammate: () => void;
  onEditTeammate?: (teammate: TeammateItem) => void;
  onToggleTeammate: (id: string) => void;
  onRunTeammate?: (teammate: TeammateItem) => void;
  user: PerplexityUser | null;
  username?: string;
  onOpenAuth: () => void;
  onOpenPlans: () => void;
  onOpenSettings?: (tab?: 'account' | 'preferences' | 'ai-profile' | 'privacy' | 'menu') => void;
  onOpenSecurityArch?: () => void;
  onSignOut: () => void;
  onOpenSearchSessions: () => void;
}

const PPLX_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function Sidebar({
  activeView,
  onSelectView,
  onNewThread,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  width,
  onResizeWidth,
  incognito = false,
  guestRemainingChats = GUEST_CHAT_LIMIT,
  sessions,
  activeSessionId,
  streamingSessionIds = [],
  onSelectSession,
  onTogglePinSession,
  onRenameSession,
  onAssignSessionProject,
  onDeleteSession,
  projects,
  activeProjectId,
  onSelectProject,
  onDeleteProject,
  onOpenCreateProject,
  teammates,
  onOpenCreateTeammate,
  onToggleTeammate,
  onRunTeammate,
  user,
  username = '',
  onOpenAuth,
  onOpenPlans,
  onOpenSettings,
  onOpenSecurityArch,
  onSignOut,
  onOpenSearchSessions,
}: SidebarProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [collapsedMoreOpen, setCollapsedMoreOpen] = useState(false);
  const [moreCoords, setMoreCoords] = useState<{ top: number; left: number } | null>(null);
  const [collapsedMoreCoords, setCollapsedMoreCoords] = useState<{ top: number; left: number } | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [teammatesOpen, setTeammatesOpen] = useState(true);
  const [projectsOpen, setProjectsOpen] = useState(true);
  const [sessionsOpen, setSessionsOpen] = useState(true);
  const [isResizing, setIsResizing] = useState(false);
  const [sessionMenuId, setSessionMenuId] = useState<string | null>(null);
  const [renamingSessionId, setRenamingSessionId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [assignProjectSessionId, setAssignProjectSessionId] = useState<string | null>(null);

  const moreRef = useRef<HTMLDivElement>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const morePortalRef = useRef<HTMLDivElement>(null);
  const collapsedMoreRef = useRef<HTMLDivElement>(null);
  const collapsedMoreButtonRef = useRef<HTMLButtonElement>(null);
  const collapsedMorePortalRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const collapsedUserMenuRef = useRef<HTMLDivElement>(null);
  const resizingRef = useRef(false);

  const syncMorePosition = useCallback((btn: HTMLButtonElement | null) => {
    if (!btn) return null;
    const rect = btn.getBoundingClientRect();
    return computeFloatingPopoverPosition(
      { top: rect.top, right: rect.right, bottom: rect.bottom },
      { width: window.innerWidth, height: window.innerHeight },
      { width: 184, height: 220 },
      10
    );
  }, []);

  useLayoutEffect(() => {
    if (moreOpen && !mobileOpen) {
      setMoreCoords(syncMorePosition(moreButtonRef.current));
    }
  }, [moreOpen, mobileOpen, width, collapsed, syncMorePosition]);

  useLayoutEffect(() => {
    if (collapsedMoreOpen && collapsed) {
      setCollapsedMoreCoords(syncMorePosition(collapsedMoreButtonRef.current));
    }
  }, [collapsedMoreOpen, collapsed, syncMorePosition]);

  useEffect(() => {
    const handleDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const inMoreTrigger = moreRef.current?.contains(target);
      const inMorePortal = morePortalRef.current?.contains(target);
      if (!inMoreTrigger && !inMorePortal) {
        setMoreOpen(false);
      }
      const inCollapsedTrigger = collapsedMoreRef.current?.contains(target);
      const inCollapsedPortal = collapsedMorePortalRef.current?.contains(target);
      if (!inCollapsedTrigger && !inCollapsedPortal) {
        setCollapsedMoreOpen(false);
      }
      const inExpandedUser = userMenuRef.current?.contains(target);
      const inCollapsedUser = collapsedUserMenuRef.current?.contains(target);
      if (!inExpandedUser && !inCollapsedUser) {
        setUserMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false);
        setCollapsedMoreOpen(false);
        setUserMenuOpen(false);
      }
    };
    const handleResize = () => {
      if (moreOpen && !mobileOpen) setMoreCoords(syncMorePosition(moreButtonRef.current));
      if (collapsedMoreOpen && collapsed) setCollapsedMoreCoords(syncMorePosition(collapsedMoreButtonRef.current));
    };
    document.addEventListener('mousedown', handleDocClick);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    return () => {
      document.removeEventListener('mousedown', handleDocClick);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [moreOpen, collapsedMoreOpen, mobileOpen, collapsed, syncMorePosition]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!resizingRef.current) return;
      const clamped = Math.max(208, Math.min(340, e.clientX));
      onResizeWidth(clamped);
    };
    const onUp = () => {
      resizingRef.current = false;
      setIsResizing(false);
      document.body.style.cursor = '';
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [onResizeWidth]);

  const moreItems: Array<{ view: NavView; label: string; icon: React.ReactNode }> = [
    { view: 'discover', label: 'Discover', icon: <PplxIconCompass className="w-4 h-4" /> },
    { view: 'finance', label: 'Finance', icon: <PplxIconTrendingUp className="w-4 h-4" /> },
    { view: 'health', label: 'Health', icon: <PplxIconHeart className="w-4 h-4" /> },
    { view: 'academic', label: 'Academic', icon: <PplxIconFlask className="w-4 h-4" /> },
    { view: 'patents', label: 'Patents', icon: <PplxIconGavel className="w-4 h-4" /> },
  ];

  const isHubActive = ['discover', 'finance', 'health', 'academic', 'patents'].includes(activeView);
  const visibleSessions = incognito ? [] : sortSessionsForSidebar(sessions.filter((s) => !s.incognito));
  const pinnedSessions = visibleSessions.filter((s) => s.isPinned);
  const recentSessions = visibleSessions.filter((s) => !s.isPinned);

  const commitRename = (sessionId: string) => {
    const trimmed = renameDraft.trim();
    if (trimmed && onRenameSession) {
      onRenameSession(sessionId, trimmed);
    }
    setRenamingSessionId(null);
    setRenameDraft('');
  };

  const renderUserMenuPopover = (positionClass: string) =>
    user && (
      <AnimatePresence>
        {userMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: PPLX_EASE }}
            className={`z-50 rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-xl p-2 ${positionClass}`}
          >
            <div className="px-2.5 py-2 border-b border-[var(--pplx-border)] flex items-center gap-2.5">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName}
                  className="w-8 h-8 rounded-full object-cover shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="w-8 h-8 rounded-full bg-[var(--pplx-accent)] text-white text-[12px] font-semibold flex items-center justify-center shrink-0">
                  {user.displayName.charAt(0).toUpperCase()}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold text-[var(--pplx-ink)] truncate">
                  {user.displayName}
                </div>
                <div className="text-[11px] text-[var(--pplx-ink-muted)] truncate">
                  {username ? `@${username} · ` : ''}
                  {user.email}
                </div>
              </div>
              <span className="text-[10px] font-pplx-mono uppercase px-1.5 py-0.5 rounded bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)] shrink-0">
                {user.plan}
              </span>
            </div>

            <div className="pt-1.5 space-y-0.5">
              {onOpenSettings && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onCloseMobile();
                      onOpenSettings('account');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[13px] text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5 text-[var(--pplx-ink-secondary)]" />
                    <span>All Settings</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onCloseMobile();
                      onOpenSettings('ai-profile');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[13px] text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
                  >
                    <UserCog className="w-3.5 h-3.5 text-[var(--pplx-accent)]" />
                    <span>AI Profile &amp; Personalization</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onCloseMobile();
                      onOpenSettings('preferences');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[13px] text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--pplx-ink-secondary)]" />
                    <span>Preferences &amp; Theme</span>
                  </button>
                </>
              )}

              <div className="my-1 border-t border-[var(--pplx-border)]" />

              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onSelectView('artifacts');
                  onCloseMobile();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[13px] text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
              >
                <HardDrive className="w-3.5 h-3.5 text-[var(--pplx-ink-secondary)]" />
                <span>Artifacts &amp; 512MB Vault</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onSelectView('plugins');
                  onCloseMobile();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[13px] text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
              >
                <PplxIconPlug className="w-3.5 h-3.5 text-[var(--pplx-ink-secondary)]" />
                <span>MCP Plugins &amp; Tools</span>
              </button>
              {onOpenSecurityArch && (
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    onCloseMobile();
                    onOpenSecurityArch();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[13px] text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--pplx-accent)]" />
                  <span>AI &amp; Anti-Jailbreak Security</span>
                </button>
              )}

              <div className="my-1 border-t border-[var(--pplx-border)]" />

              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onCloseMobile();
                  onOpenPlans();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[13px] text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
              >
                <CreditCard className="w-3.5 h-3.5 text-[var(--pplx-ink-secondary)]" />
                <span>Manage Plan ({user.plan.toUpperCase()})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onCloseMobile();
                  onSignOut();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[13px] text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    );

  const navContent = (
    <nav
      aria-label="Sidebar navigation"
      className="flex flex-col h-full min-h-0 bg-[var(--pplx-bg)] text-[var(--pplx-ink)] select-none"
    >
      {/* Top logo & utility icons */}
      <div className="flex items-center justify-between px-3.5 pt-3.5 pb-2.5">
        <button
          type="button"
          onClick={() => {
            onNewThread();
            onCloseMobile();
          }}
          aria-label="perfelyniX's"
          className="text-[var(--pplx-ink)] hover:opacity-80 transition-opacity cursor-pointer"
        >
          <PerfelynixLogoWord />
        </button>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => {
              onOpenSearchSessions();
              onCloseMobile();
            }}
            aria-label="Search sessions"
            title="Search sessions (⌘K)"
            className="p-1.5 rounded-lg text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
          >
            <PplxIconSearch className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={mobileOpen ? onCloseMobile : onToggleCollapse}
            aria-label={mobileOpen ? 'Close sidebar' : 'Collapse sidebar'}
            title="Toggle sidebar (⌘B)"
            className="p-1.5 rounded-lg text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
          >
            {mobileOpen ? <PplxIconX className="w-4 h-4" /> : <PplxIconLayoutSidebar className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Pinned Primary Navigation (Kimi.ai style clean capsule CTA + touch-comfortable rows) */}
      <div
        className={`shrink-0 px-2.5 pt-0.5 pb-2 space-y-1 transition-[border-color] duration-150 ${
          scrolled ? 'border-b border-[var(--pplx-border)]' : 'border-b border-transparent'
        }`}
        role="group"
        aria-label="Main"
      >
        <button
          type="button"
          title="New session (⌘I)"
          onClick={() => {
            onNewThread();
            onCloseMobile();
          }}
          className="w-full min-h-[40px] md:min-h-[34px] flex items-center justify-between gap-2.5 px-3 rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] text-[14px] font-medium text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] shadow-2xs transition-colors cursor-pointer mb-1.5"
        >
          <span className="flex items-center gap-2.5">
            <PplxIconPlusLarge className="w-4 h-4 text-[var(--pplx-accent)]" />
            <span>New chat</span>
          </span>
          {incognito && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#2a2725] text-[#f5f3ef] text-[10px] font-medium">
              <IncognitoIcon className="w-2.5 h-2.5 text-[#d97757]" />
              <span>Private</span>
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectView('projects');
            onCloseMobile();
          }}
          className={`relative w-full min-h-[40px] md:min-h-[32px] flex items-center justify-between gap-2.5 px-2.5 rounded-lg text-[14px] transition-colors cursor-pointer ${
            activeView === 'projects'
              ? 'bg-[var(--pplx-surface-soft)] font-medium text-[var(--pplx-ink)]'
              : 'text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <ClaudeProjectTabIcon active={activeView === 'projects'} className="w-4 h-4 text-[var(--pplx-ink-secondary)]" />
            <span>Proyek</span>
          </span>
          {projects.length > 0 && (
            <span className="text-[11px] font-pplx-mono text-[var(--pplx-ink-muted)]">{projects.length}</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectView('code');
            onCloseMobile();
          }}
          className={`relative w-full min-h-[40px] md:min-h-[32px] flex items-center justify-between gap-2.5 px-2.5 rounded-lg text-[14px] transition-colors cursor-pointer ${
            activeView === 'code'
              ? 'bg-[var(--pplx-surface-soft)] font-medium text-[var(--pplx-ink)]'
              : 'text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <ClaudeCodeTabIcon active={activeView === 'code'} className="w-4 h-4 text-[var(--pplx-ink-secondary)]" />
            <span>Code</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectView('artifacts');
            onCloseMobile();
          }}
          className={`relative w-full min-h-[40px] md:min-h-[32px] flex items-center justify-between gap-2.5 px-2.5 rounded-lg text-[14px] transition-colors cursor-pointer ${
            activeView === 'artifacts'
              ? 'bg-[var(--pplx-surface-soft)] font-medium text-[var(--pplx-ink)]'
              : 'text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <ClaudeArtifactTabIcon active={activeView === 'artifacts'} className="w-4 h-4 text-[var(--pplx-ink-secondary)]" />
            <span>Artefak</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectView('automations');
            onCloseMobile();
          }}
          className={`relative w-full min-h-[40px] md:min-h-[32px] flex items-center justify-between gap-2.5 px-2.5 rounded-lg text-[14px] transition-colors cursor-pointer ${
            activeView === 'automations'
              ? 'bg-[var(--pplx-surface-soft)] font-medium text-[var(--pplx-ink)]'
              : 'text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <PplxIconClockBolt className="w-4 h-4 text-[var(--pplx-ink-secondary)]" />
            <span>Automations</span>
          </span>
          {!user && <Lock className="w-3 h-3 text-[var(--pplx-ink-muted)]" />}
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectView('plugins');
            onCloseMobile();
          }}
          className={`relative w-full min-h-[40px] md:min-h-[32px] flex items-center justify-between gap-2.5 px-2.5 rounded-lg text-[14px] transition-colors cursor-pointer ${
            activeView === 'plugins'
              ? 'bg-[var(--pplx-surface-soft)] font-medium text-[var(--pplx-ink)]'
              : 'text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <PplxIconPlug className="w-4 h-4 text-[var(--pplx-ink-secondary)]" />
            <span>Konektor &amp; MCP</span>
          </span>
          {!user && <Lock className="w-3 h-3 text-[var(--pplx-ink-muted)]" />}
        </button>

        {!incognito && (
          <button
            type="button"
            onClick={() => {
              onSelectView('teammates');
              onCloseMobile();
            }}
            className={`relative w-full min-h-[40px] md:min-h-[32px] flex items-center justify-between gap-2.5 px-2.5 rounded-lg text-[14px] transition-colors cursor-pointer ${
              activeView === 'teammates'
                ? 'bg-[var(--pplx-surface-soft)] font-medium text-[var(--pplx-ink)]'
                : 'text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Users className="w-4 h-4 text-[var(--pplx-ink-secondary)]" strokeWidth={1.75} />
              <span>Teammates</span>
            </span>
            {teammates.filter((t) => t.active).length > 0 && (
              <span className="text-[10.5px] font-pplx-mono px-1.5 py-0.5 rounded bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)]">
                {teammates.filter((t) => t.active).length}
              </span>
            )}
          </button>
        )}

        {/* More Popover Trigger */}
        <div className="relative" ref={moreRef}>
          <button
            ref={moreButtonRef}
            type="button"
            onClick={() => {
              if (!moreOpen && !mobileOpen) {
                setMoreCoords(syncMorePosition(moreButtonRef.current));
              }
              setMoreOpen((v) => !v);
            }}
            aria-expanded={moreOpen}
            className={`w-full h-8 flex items-center justify-between gap-2.5 px-2.5 rounded-lg text-[14px] transition-colors cursor-pointer ${
              moreOpen || isHubActive
                ? 'bg-[var(--pplx-surface-soft)] font-medium text-[var(--pplx-ink)]'
                : 'text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <PplxIconDots className="w-4 h-4 text-[var(--pplx-ink-secondary)]" />
              <span>More</span>
            </span>
            {mobileOpen && (
              <ChevronDown
                className={`w-3.5 h-3.5 text-[var(--pplx-ink-muted)] transition-transform duration-150 ${
                  moreOpen ? 'rotate-180' : ''
                }`}
              />
            )}
          </button>

          {/* Inline accordion items when rendered inside the narrow mobile drawer */}
          <AnimatePresence initial={false}>
            {mobileOpen && moreOpen && (
              <motion.div
                role="menu"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.16, ease: PPLX_EASE }}
                className="overflow-hidden pl-4 pt-1 space-y-0.5"
              >
                {moreItems.map((item) => (
                  <button
                    key={item.view}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectView(item.view);
                      setMoreOpen(false);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13.5px] text-left transition-colors cursor-pointer ${
                      activeView === item.view
                        ? 'bg-[var(--pplx-surface-soft)] font-medium text-[var(--pplx-ink)]'
                        : 'text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                    }`}
                  >
                    <span className="text-[var(--pplx-ink-secondary)]">{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Scrollable Workspace Collections (Teammates, Projects, Sessions) */}
      <div
        onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 4)}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-2.5 pt-2 pb-4 space-y-4 [scrollbar-width:thin]"
      >
        {/* Teammates (Hidden smoothly in Incognito matching live perplexity.ai) */}
        <AnimatePresence initial={false}>
          {!incognito && (
            <motion.section
              key="sidebar-teammates"
              aria-label="Teammates"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: PPLX_EASE }}
              className="pt-1"
            >
              <div className="flex items-center justify-between px-2 py-1">
                <button
                  type="button"
                  onClick={() => setTeammatesOpen((v) => !v)}
                  aria-expanded={teammatesOpen}
                  className="flex items-center gap-1 text-[12px] font-medium text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] transition-colors cursor-pointer"
                >
                  <span>Teammates</span>
                  {teammates.length > 0 &&
                    (teammatesOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />)}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectView('teammates');
                      onCloseMobile();
                    }}
                    className="text-[11px] font-medium text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-accent)] px-1.5 py-0.5 rounded hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
                  >
                    Explore
                  </button>
                  <button
                    type="button"
                    onClick={onOpenCreateTeammate}
                    aria-label="Create teammate"
                    title="Create teammate"
                    className="p-0.5 rounded text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                  >
                    <PplxIconPlus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <AnimatePresence initial={false}>
                {teammatesOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18, ease: PPLX_EASE }}
                    className="overflow-hidden"
                  >
                    <div className="mt-1.5">
                      {teammates.length === 0 ? (
                        <div className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-[12px] font-semibold text-[var(--pplx-ink)] leading-snug">
                                Hire your first teammate
                              </div>
                              <p className="text-[11.5px] text-[var(--pplx-ink-secondary)] mt-0.5 leading-snug">
                                Copy specialist bots or build yours.
                              </p>
                            </div>
                            <TeammatesClusterArt />
                          </div>
                          <div className="mt-2.5 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onSelectView('teammates');
                                onCloseMobile();
                              }}
                              className="flex-1 rounded-lg bg-[var(--pplx-surface-soft)] hover:bg-[var(--pplx-surface-hover)] text-[var(--pplx-ink)] text-[12px] font-medium py-1.5 px-2 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Browse bots
                            </button>
                            <button
                              type="button"
                              onClick={onOpenCreateTeammate}
                              className="rounded-lg border border-[var(--pplx-border)] hover:bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)] text-[12px] font-medium py-1.5 px-2.5 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              New
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          {teammates.map((tm) => {
                            const avatar = resolveTeammateAvatar(tm);
                            return (
                              <div
                                key={tm.id}
                                className="group flex items-center justify-between gap-1 px-2 py-1 rounded-lg text-[13px] hover:bg-[var(--pplx-surface-soft)] transition-colors"
                              >
                                <button
                                  type="button"
                                  onClick={() => onToggleTeammate(tm.id)}
                                  title={tm.role || tm.instructions}
                                  className="flex-1 min-w-0 flex items-center gap-2 py-0.5 text-left cursor-pointer"
                                >
                                  <span
                                    className="w-[22px] h-[22px] rounded-full flex items-center justify-center shrink-0 overflow-hidden border border-[var(--pplx-border)]"
                                    style={{
                                      backgroundColor: avatar.avatarImageUrl
                                        ? 'transparent'
                                        : `${avatar.accentColor}1f`,
                                    }}
                                  >
                                    {avatar.avatarImageUrl ? (
                                      <img
                                        src={avatar.avatarImageUrl}
                                        alt=""
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <GrokBotGlyphIcon
                                        glyphId={avatar.type}
                                        color={avatar.accentColor}
                                        className="w-3.5 h-3.5"
                                      />
                                    )}
                                  </span>
                                  <span className="truncate font-medium">{tm.name}</span>
                                </button>
                                <div className="flex items-center gap-1 shrink-0">
                                  {onRunTeammate && (
                                    <motion.button
                                      type="button"
                                      whileTap={{ scale: 0.9 }}
                                      onClick={() => {
                                        onRunTeammate(tm);
                                        onCloseMobile();
                                      }}
                                      aria-label={`Run teammate ${tm.name}`}
                                      title={`Run ${tm.name} now`}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--pplx-btn-dark)] text-white text-[10.5px] font-medium hover:bg-[var(--pplx-btn-dark-hover)] cursor-pointer"
                                    >
                                      <Play className="w-2.5 h-2.5 fill-current" />
                                      <span>Run</span>
                                    </motion.button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => onToggleTeammate(tm.id)}
                                    className={`text-[10.5px] font-pplx-mono px-1.5 py-0.5 rounded cursor-pointer ${
                                      tm.active
                                        ? 'bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)]'
                                        : 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink-muted)]'
                                    }`}
                                  >
                                    {tm.active ? 'ON' : 'OFF'}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => {
                              onSelectView('teammates');
                              onCloseMobile();
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
                          >
                            <Users className="w-3.5 h-3.5" />
                            <span>Manage &amp; clone bots</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Projects */}
        <section aria-label="Projects" className="pt-1 group/proj">
          <div className="flex items-center justify-between px-2 py-1">
            <button
              type="button"
              onClick={() => setProjectsOpen((v) => !v)}
              aria-expanded={projectsOpen}
              className="flex items-center gap-1 text-[12px] font-medium text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] transition-colors cursor-pointer"
            >
              <span>Projects</span>
              {projects.length > 0 &&
                (projectsOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />)}
            </button>
            <button
              type="button"
              onClick={onOpenCreateProject}
              aria-label="Create project"
              title="Create project"
              className="opacity-65 group-hover/proj:opacity-100 focus-visible:opacity-100 p-0.5 rounded text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-opacity cursor-pointer"
            >
              <PplxIconPlus className="w-3.5 h-3.5" />
            </button>
          </div>

          <AnimatePresence initial={false}>
            {projectsOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.16, ease: PPLX_EASE }}
                className="overflow-hidden"
              >
                <div className="mt-1 space-y-0.5">
                  {projects.length === 0 ? (
                    <p className="px-2 text-[12.5px] text-[var(--pplx-ink-muted)]">No projects</p>
                  ) : (
                    projects.map((proj) => (
                      <div
                        key={proj.id}
                        className={`group flex items-center justify-between rounded-lg transition-colors ${
                          activeProjectId === proj.id
                            ? 'bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)] font-medium'
                            : 'text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectProject(activeProjectId === proj.id ? null : proj.id);
                            onCloseMobile();
                          }}
                          className="flex-1 flex items-center gap-2 min-w-0 px-2.5 py-1.5 text-[13px] text-left cursor-pointer"
                        >
                          <PplxIconFolder className="w-3.5 h-3.5 shrink-0 opacity-75" />
                          <span className="truncate">{proj.name}</span>
                        </button>
                        {onDeleteProject && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteProject(proj.id);
                            }}
                            aria-label={`Delete project ${proj.name}`}
                            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1 mr-1 rounded text-[var(--pplx-ink-muted)] hover:text-red-600 transition-opacity cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Sessions (Disematkan & Terbaru with Claude Android ⋮ context actions) */}
        <section aria-label="Sessions" className="pt-1 pb-4 space-y-2">
          <div className="flex items-center justify-between px-2 py-1">
            <button
              type="button"
              onClick={() => setSessionsOpen((v) => !v)}
              aria-expanded={sessionsOpen}
              className="flex items-center gap-1 text-[12px] font-medium text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] transition-colors cursor-pointer"
            >
              <span>Terbaru</span>
              {visibleSessions.length > 0 &&
                (sessionsOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />)}
            </button>
            {visibleSessions.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onOpenSearchSessions();
                  onCloseMobile();
                }}
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)] cursor-pointer"
              >
                <span>Lihat semua</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            )}
          </div>

          <AnimatePresence initial={false}>
            {sessionsOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.16, ease: PPLX_EASE }}
                className="overflow-visible"
              >
                <div className="mt-1 space-y-2">
                  {visibleSessions.length === 0 ? (
                    <p className="px-2 text-[12.5px] text-[var(--pplx-ink-muted)]">
                      {incognito ? 'Riwayat samaran dijeda' : 'Belum ada percakapan terbaru'}
                    </p>
                  ) : (
                    <>
                      {pinnedSessions.length > 0 && (
                        <div className="space-y-0.5">
                          <div className="px-2.5 py-0.5 text-[10.5px] font-medium uppercase tracking-wider text-[var(--pplx-ink-muted)]">
                            Disematkan
                          </div>
                          {pinnedSessions.map((sess) => {
                            const isSessionStreaming = streamingSessionIds.includes(sess.id);
                            const isMenuOpen = sessionMenuId === sess.id;
                            const isRenaming = renamingSessionId === sess.id;
                            const isAssigning = assignProjectSessionId === sess.id;
                            return (
                              <div key={sess.id} className="relative">
                                <div
                                  className={`group flex items-center justify-between rounded-lg transition-colors ${
                                    activeSessionId === sess.id && activeView === 'thread'
                                      ? 'bg-[var(--pplx-surface-soft)] font-medium text-[var(--pplx-ink)]'
                                      : 'text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                                  }`}
                                >
                                  {isRenaming ? (
                                    <form
                                      className="flex-1 px-2 py-1"
                                      onSubmit={(e) => {
                                        e.preventDefault();
                                        commitRename(sess.id);
                                      }}
                                    >
                                      <input
                                        autoFocus
                                        value={renameDraft}
                                        onChange={(e) => setRenameDraft(e.target.value)}
                                        onBlur={() => commitRename(sess.id)}
                                        className="w-full rounded-md border border-[var(--pplx-accent)] bg-[var(--pplx-surface)] px-2 py-0.5 text-[12.5px] focus:outline-none"
                                      />
                                    </form>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onSelectSession(sess.id);
                                        onCloseMobile();
                                      }}
                                      className="flex-1 min-w-0 flex items-center gap-2 text-left px-2.5 py-1.5 text-[13px] cursor-pointer"
                                    >
                                      {isSessionStreaming && (
                                        <span
                                          title="Analisis sedang berjalan"
                                          className="w-1.5 h-1.5 rounded-full bg-[var(--pplx-accent)] animate-pulse shrink-0"
                                        />
                                      )}
                                      <Pin className="w-3 h-3 text-[var(--pplx-accent)] shrink-0" />
                                      <span className="truncate">{sess.title}</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setAssignProjectSessionId(null);
                                      setSessionMenuId(isMenuOpen ? null : sess.id);
                                    }}
                                    aria-label={`Opsi chat ${sess.title}`}
                                    className="opacity-70 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 p-1.5 mr-0.5 rounded text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)] cursor-pointer"
                                  >
                                    <PplxIconDots className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                {isMenuOpen && (
                                  <div className="mt-1 ml-2 rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-surface)] shadow-lg py-1 text-[12.5px] z-30">
                                    {onTogglePinSession && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onTogglePinSession(sess.id);
                                          setSessionMenuId(null);
                                        }}
                                        className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                                      >
                                        <Pin className="w-3.5 h-3.5" />
                                        <span>Lepas sematan</span>
                                      </button>
                                    )}
                                    {onRenameSession && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setRenameDraft(sess.title);
                                          setRenamingSessionId(sess.id);
                                          setSessionMenuId(null);
                                        }}
                                        className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                        <span>Ganti nama</span>
                                      </button>
                                    )}
                                    {onAssignSessionProject && projects.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => setAssignProjectSessionId(isAssigning ? null : sess.id)}
                                        className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-left hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                                      >
                                        <span className="flex items-center gap-2">
                                          <PplxIconFolder className="w-3.5 h-3.5" />
                                          <span>Tambahkan ke proyek</span>
                                        </span>
                                        <ChevronRight className="w-3 h-3" />
                                      </button>
                                    )}
                                    {isAssigning && onAssignSessionProject && (
                                      <div className="px-2 py-1 border-t border-[var(--pplx-border)] space-y-0.5 bg-[var(--pplx-bg)]">
                                        {projects.map((p) => (
                                          <button
                                            key={p.id}
                                            type="button"
                                            onClick={() => {
                                              onAssignSessionProject(sess.id, p.id);
                                              setAssignProjectSessionId(null);
                                              setSessionMenuId(null);
                                            }}
                                            className="w-full text-left px-2 py-1 rounded text-[12px] hover:bg-[var(--pplx-surface-soft)] truncate cursor-pointer"
                                          >
                                            {p.name}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteSession(sess.id);
                                        setSessionMenuId(null);
                                      }}
                                      className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-red-500 hover:bg-red-500/10 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Hapus</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="space-y-0.5">
                        {recentSessions.map((sess) => {
                          const isSessionStreaming = streamingSessionIds.includes(sess.id);
                          const isMenuOpen = sessionMenuId === sess.id;
                          const isRenaming = renamingSessionId === sess.id;
                          const isAssigning = assignProjectSessionId === sess.id;
                          return (
                            <div key={sess.id} className="relative">
                              <div
                                className={`group flex items-center justify-between rounded-lg transition-colors ${
                                  activeSessionId === sess.id && activeView === 'thread'
                                    ? 'bg-[var(--pplx-surface-soft)] font-medium text-[var(--pplx-ink)]'
                                    : 'text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                                }`}
                              >
                                {isRenaming ? (
                                  <form
                                    className="flex-1 px-2 py-1"
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      commitRename(sess.id);
                                    }}
                                  >
                                    <input
                                      autoFocus
                                      value={renameDraft}
                                      onChange={(e) => setRenameDraft(e.target.value)}
                                      onBlur={() => commitRename(sess.id)}
                                      className="w-full rounded-md border border-[var(--pplx-accent)] bg-[var(--pplx-surface)] px-2 py-0.5 text-[12.5px] focus:outline-none"
                                    />
                                  </form>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onSelectSession(sess.id);
                                      onCloseMobile();
                                    }}
                                    className="flex-1 min-w-0 flex items-center gap-2 text-left px-2.5 py-1.5 text-[13px] cursor-pointer"
                                  >
                                    {isSessionStreaming && (
                                      <span
                                        title="Analisis sedang berjalan"
                                        aria-label="Analisis sedang berjalan"
                                        className="w-1.5 h-1.5 rounded-full bg-[var(--pplx-accent)] animate-pulse shrink-0"
                                      />
                                    )}
                                    <span className="truncate">{sess.title}</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setAssignProjectSessionId(null);
                                    setSessionMenuId(isMenuOpen ? null : sess.id);
                                  }}
                                  aria-label={`Opsi chat ${sess.title}`}
                                  className="opacity-70 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 p-1.5 mr-0.5 rounded text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)] cursor-pointer"
                                >
                                  <PplxIconDots className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {isMenuOpen && (
                                <div className="mt-1 ml-2 rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-surface)] shadow-lg py-1 text-[12.5px] z-30">
                                  {onTogglePinSession && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onTogglePinSession(sess.id);
                                        setSessionMenuId(null);
                                      }}
                                      className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                                    >
                                      <Pin className="w-3.5 h-3.5" />
                                      <span>Sematkan</span>
                                    </button>
                                  )}
                                  {onRenameSession && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRenameDraft(sess.title);
                                        setRenamingSessionId(sess.id);
                                        setSessionMenuId(null);
                                      }}
                                      className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                      <span>Ganti nama</span>
                                    </button>
                                  )}
                                  {onAssignSessionProject && projects.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => setAssignProjectSessionId(isAssigning ? null : sess.id)}
                                      className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-left hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                                    >
                                      <span className="flex items-center gap-2">
                                        <PplxIconFolder className="w-3.5 h-3.5" />
                                        <span>Tambahkan ke proyek</span>
                                      </span>
                                      <ChevronRight className="w-3 h-3" />
                                    </button>
                                  )}
                                  {isAssigning && onAssignSessionProject && (
                                    <div className="px-2 py-1 border-t border-[var(--pplx-border)] space-y-0.5 bg-[var(--pplx-bg)]">
                                      {projects.map((p) => (
                                        <button
                                          key={p.id}
                                          type="button"
                                          onClick={() => {
                                            onAssignSessionProject(sess.id, p.id);
                                            setAssignProjectSessionId(null);
                                            setSessionMenuId(null);
                                          }}
                                          className="w-full text-left px-2 py-1 rounded text-[12px] hover:bg-[var(--pplx-surface-soft)] truncate cursor-pointer"
                                        >
                                          {p.name}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteSession(sess.id);
                                      setSessionMenuId(null);
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-red-500 hover:bg-red-500/10 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Hapus</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </div>

      {/* Bottom Sign In / User Footer + Mobile Drawer Quick Konektor & Settings */}
      <div
        className="shrink-0 border-t border-[var(--pplx-border)] bg-[var(--pplx-bg)] relative"
        ref={userMenuRef}
      >
        {!user && (
          <div className="mx-3 mt-2.5 px-2.5 py-1 rounded-lg bg-[var(--pplx-accent-soft)] border border-[var(--pplx-accent)]/25 text-[11px] font-medium text-[var(--pplx-accent)] flex items-center justify-between">
            <span>Batas tamu</span>
            <span className="font-pplx-mono">{guestRemainingChats}/{GUEST_CHAT_LIMIT} sisa</span>
          </div>
        )}

        <div className="px-3.5 pt-2.5 pb-1 flex md:hidden items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onSelectView('plugins');
              onCloseMobile();
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12.5px] text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
          >
            <PplxIconPlug className="w-3.5 h-3.5" />
            <span>Konektor</span>
          </button>
          <div className="flex items-center gap-1">
            {onOpenSettings && (
              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  onOpenSettings('menu');
                }}
                aria-label="Pengaturan"
                className="p-2 rounded-lg text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onNewThread();
                onCloseMobile();
              }}
              aria-label="Chat baru"
              className="p-2 rounded-lg bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)] hover:opacity-90 cursor-pointer"
            >
              <ClaudeComposePenIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => setUserMenuOpen((v) => !v)}
                className="flex items-center gap-2 min-w-0 flex-1 rounded-lg px-1.5 py-1 hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    className="w-6 h-6 rounded-full object-cover shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-full bg-[var(--pplx-accent)] text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
                    {user.displayName.charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="text-[13px] font-medium truncate">{user.displayName}</span>
              </button>
              {renderUserMenuPopover('absolute bottom-14 left-3 right-3')}
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex items-center gap-2 text-[13.5px] font-medium text-[var(--pplx-ink)] hover:opacity-80 transition-opacity cursor-pointer"
            >
              <span className="w-5 h-5 rounded-full bg-[var(--pplx-accent)] text-white flex items-center justify-center">
                <PplxIconUserCircle className="w-3.5 h-3.5" />
              </span>
              <span>Sign In</span>
            </button>
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            {!user && onOpenSettings && (
              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  onOpenSettings('menu');
                }}
                aria-label="Pengaturan"
                className="hidden md:inline-flex p-1.5 rounded-lg text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenPlans}
              className="px-3 py-1 rounded-full border border-[var(--pplx-border-strong)] bg-transparent hover:bg-[var(--pplx-surface-soft)] text-[12px] font-medium text-[var(--pplx-ink)] transition-colors cursor-pointer shrink-0"
            >
              {user?.plan === 'pro' ? 'Pro' : user?.plan === 'max' ? 'Max' : 'Upgrade'}
            </button>
          </div>
        </div>
      </div>
    </nav>
  );

  return (
    <>
      {/* Desktop Sidebar (single persistent smooth Perplexity/Kimi surface) */}
      <motion.aside
        aria-label={collapsed ? 'Collapsed navigation' : 'Sidebar navigation'}
        initial={false}
        animate={{ width: collapsed ? 55 : width }}
        transition={
          isResizing
            ? { duration: 0 }
            : { duration: 0.22, ease: PPLX_EASE }
        }
        className="hidden md:flex relative shrink-0 h-full min-h-0 border-r border-[var(--pplx-border)] bg-[var(--pplx-bg)] overflow-hidden"
      >
        <AnimatePresence mode="wait" initial={false}>
          {collapsed ? (
            <motion.div
              key="collapsed-desktop-rail"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.1, ease: PPLX_EASE }}
              className="flex flex-col items-center py-3 px-1.5 w-[55px] shrink-0 h-full justify-between relative"
            >
              <div className="flex flex-col items-center gap-1 w-full">
                <button
                  type="button"
                  onClick={onNewThread}
                  aria-label="perfelyniX's Home"
                  title="perfelyniX's"
                  className="w-9 h-9 flex items-center justify-center text-[var(--pplx-ink)] hover:opacity-75 transition-opacity cursor-pointer bg-transparent"
                >
                  <PerfelynixLogoMark className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={onNewThread}
                  aria-label="New session"
                  title="New session (⌘I)"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer mt-2"
                >
                  <PplxIconPlusLarge className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onSelectView('projects')}
                  aria-label="Proyek"
                  title="Proyek"
                  className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    activeView === 'projects'
                      ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
                      : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                  }`}
                >
                  <ClaudeProjectTabIcon active={activeView === 'projects'} className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onSelectView('code')}
                  aria-label="Code"
                  title="Code Sandbox"
                  className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    activeView === 'code'
                      ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
                      : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                  }`}
                >
                  <ClaudeCodeTabIcon active={activeView === 'code'} className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onSelectView('artifacts')}
                  aria-label="Artefak"
                  title="Artefak"
                  className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    activeView === 'artifacts'
                      ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
                      : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                  }`}
                >
                  <ClaudeArtifactTabIcon active={activeView === 'artifacts'} className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onSelectView('automations')}
                  aria-label="Automations"
                  title="Automations"
                  className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    activeView === 'automations'
                      ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
                      : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                  }`}
                >
                  <PplxIconClockBolt className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onSelectView('plugins')}
                  aria-label="Konektor & MCP"
                  title="Konektor & MCP"
                  className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    activeView === 'plugins'
                      ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
                      : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                  }`}
                >
                  <PplxIconPlug className="w-4 h-4" />
                </button>

                <div className="relative" ref={collapsedMoreRef}>
                  <button
                    ref={collapsedMoreButtonRef}
                    type="button"
                    onClick={() => {
                      if (!collapsedMoreOpen) {
                        setCollapsedMoreCoords(syncMorePosition(collapsedMoreButtonRef.current));
                      }
                      setCollapsedMoreOpen((v) => !v);
                    }}
                    aria-label="More navigation"
                    aria-expanded={collapsedMoreOpen}
                    title="More"
                    className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                      collapsedMoreOpen || isHubActive
                        ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
                        : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                    }`}
                  >
                    <PplxIconDots className="w-4 h-4" />
                  </button>
                </div>

                <div className="h-3" aria-hidden="true" />

                {!incognito && (
                  <button
                    type="button"
                    onClick={() => onSelectView('teammates')}
                    aria-label="Teammates"
                    title="Teammates & Specialist Bots"
                    className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                      activeView === 'teammates'
                        ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
                        : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                    }`}
                  >
                    <Users className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={projects.length === 0 ? onOpenCreateProject : onToggleCollapse}
                  aria-label="Projects"
                  title="Projects"
                  className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    activeProjectId
                      ? 'bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)]'
                      : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                  }`}
                >
                  <PplxIconFolder className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onOpenSearchSessions}
                  aria-label="Sessions"
                  title="Search & history sessions (⌘K)"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
                >
                  <History className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>

              <div className="flex flex-col items-center gap-2 relative" ref={collapsedUserMenuRef}>
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  aria-label="Expand sidebar"
                  title="Expand sidebar (⌘B)"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
                >
                  <PplxIconLayoutSidebar className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={user ? () => setUserMenuOpen((v) => !v) : onOpenAuth}
                  aria-label={user ? 'Account menu' : 'Sign In'}
                  title={user ? user.displayName : 'Sign In'}
                  className="p-1 rounded-full hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
                >
                  {user?.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName}
                      className="w-6 h-6 rounded-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="w-6 h-6 rounded-full bg-[var(--pplx-accent)] text-white flex items-center justify-center text-[11px] font-semibold">
                      {user ? user.displayName.charAt(0).toUpperCase() : <PplxIconUserCircle className="w-3.5 h-3.5" />}
                    </span>
                  )}
                </button>
                {renderUserMenuPopover('fixed left-16 bottom-3 w-64')}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="expanded-desktop-sidebar"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14, ease: PPLX_EASE }}
              style={{ width: `${width}px` }}
              className="h-full min-h-0 shrink-0"
            >
              {navContent}
            </motion.div>
          )}
        </AnimatePresence>

        {!collapsed && (
          <div
            role="separator"
            aria-label="Resize sidebar"
            aria-orientation="vertical"
            onMouseDown={() => {
              resizingRef.current = true;
              setIsResizing(true);
              document.body.style.cursor = 'col-resize';
            }}
            className="w-1.5 h-full cursor-col-resize hover:bg-[var(--pplx-accent-soft)] transition-colors absolute right-0 top-0 z-10"
          />
        )}
      </motion.aside>

      {/* Kimi.ai style Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 md:hidden flex"
          >
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: PPLX_EASE }}
              className="w-[84vw] max-w-[300px] h-full min-h-0 flex flex-col shadow-2xl border-r border-[var(--pplx-border)] bg-[var(--pplx-bg)] pt-safe pb-safe"
            >
              {navContent}
            </motion.div>
            <button
              type="button"
              aria-label="Close navigation drawer"
              onClick={onCloseMobile}
              className="flex-1 bg-black/35 backdrop-blur-[2px]"
            />
          </motion.div>
        )}
      </AnimatePresence>
      {/* Portaled Floating More Menus (Desktop Expanded & Collapsed Rail — never clipped by overflow-y) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <>
            <AnimatePresence>
              {moreOpen && !mobileOpen && !collapsed && moreCoords && (
                <motion.div
                  ref={morePortalRef}
                  role="menu"
                  aria-label="More views"
                  style={{ top: moreCoords.top, left: moreCoords.left }}
                  initial={{ opacity: 0, scale: 0.96, x: -6 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.96, x: -6 }}
                  transition={{ duration: 0.16, ease: PPLX_EASE }}
                  className="fixed z-[70] w-44 rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-[0_10px_30px_rgba(31,30,28,0.12)] py-1.5"
                >
                  {moreItems.map((item) => (
                    <button
                      key={item.view}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSelectView(item.view);
                        setMoreOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-[14px] text-left transition-colors cursor-pointer ${
                        activeView === item.view
                          ? 'bg-[var(--pplx-surface-soft)] font-medium text-[var(--pplx-ink)]'
                          : 'text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                      }`}
                    >
                      <span className="text-[var(--pplx-ink-secondary)]">{item.icon}</span>
                      <span>{item.label}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {collapsedMoreOpen && collapsed && collapsedMoreCoords && (
                <motion.div
                  ref={collapsedMorePortalRef}
                  role="menu"
                  aria-label="More views"
                  style={{ top: collapsedMoreCoords.top, left: collapsedMoreCoords.left }}
                  initial={{ opacity: 0, scale: 0.96, x: -6 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.96, x: -6 }}
                  transition={{ duration: 0.16, ease: PPLX_EASE }}
                  className="fixed z-[70] w-44 rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-[0_10px_30px_rgba(31,30,28,0.12)] py-1.5"
                >
                  {moreItems.map((item) => (
                    <button
                      key={item.view}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSelectView(item.view);
                        setCollapsedMoreOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-[14px] text-left transition-colors cursor-pointer ${
                        activeView === item.view
                          ? 'bg-[var(--pplx-surface-soft)] font-medium text-[var(--pplx-ink)]'
                          : 'text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                      }`}
                    >
                      <span className="text-[var(--pplx-ink-secondary)]">{item.icon}</span>
                      <span>{item.label}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </>,
          document.body
        )}
    </>
  );
}
