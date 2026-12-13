import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Kbd } from '@/components/ui/kbd';
import { NotificationBell } from '@/components/ui/notification-bell';
import {
  PplxIconPlug as Plug,
  RuneCheckIcon as CheckCheck,
  RuneKeyboardIcon as Keyboard,
  RuneLayoutGridIcon as LayoutGrid,
  RuneSettingsIcon as SettingsIcon,
  RuneShieldCheckIcon as ShieldCheck,
  RuneThumbsDownIcon,
  RuneThumbsUpIcon,
} from './components/PerplexityIcons';
import {
  buildContinuationPrompt,
  clearSessionStreamState,
  commitPartialStreamToMessage,
  createInitialSessionStreamState,
  getActiveStreamingSessionIds,
  sanitizeCalmInterruptionText,
  type SessionStreamState,
  updateSessionStreamMap,
} from './lib/stream-session';
import { getClaudeTimeGreeting } from './lib/claude-settings';
import {
  auth,
  createSharedSnapshotInFirestore,
  deleteArtifactInFirestore,
  deleteProjectInFirestore,
  deleteSessionInFirestore,
  deleteTeammateInFirestore,
  detectFirebaseProvider,
  ensureUserProfile,
  loadSharedSnapshotFromFirestore,
  loadUserWorkspace,
  resetPasswordWithEmailFirebase,
  saveArtifactToFirestore,
  saveAutomationToFirestore,
  saveProjectToFirestore,
  saveSessionAndMessageToFirestore,
  saveTeammateToFirestore,
  signInWithEmailFirebase,
  signInWithGitHubPopup,
  signInWithGooglePopup,
  signOutFirebase,
  signUpWithEmailFirebase,
  testFirestoreConnection,
  toggleSessionPinInFirestore,
  updateMessageFeedbackInFirestore,
  updateUserPlanInFirestore,
} from './lib/firebase';
import {
  AUTO_CONVERT_HARD_LIMIT,
  canonicalizePerfelynixOrigin,
  CONNECTORS,
  convertLongTextToTxtAttachment,
  DEFAULT_USER_SETTINGS,
  formatAuthErrorMessage,
  getHomeHeroState,
  GUEST_CHAT_LIMIT,
  isAuthRoutePath,
  isGuestChatLimitReached,
  mapStepToAiStatus,
} from './lib/perplexity-utils';
import { createStarterWorkspaceProject } from './lib/response-protocol';
import { ToastStack } from './components/BenchoBlocks';
import {
  AuthModal,
  CommandSearchModal,
  CreateProjectModal,
  CreateTeammateModal,
  FloatingAuthCard,
  KeyboardShortcutsModal,
  PlansModal,
  SecurityArchitectureModal,
  SettingsModal,
  type SettingsTabId,
  ShareModal,
  type TeammateDraftPayload,
  VoiceModeModal,
} from './components/Modals';
import {
  ClaudeArtifactTabIcon,
  ClaudeChatTabIcon,
  ClaudeCodeTabIcon,
  ClaudeDrawerMenuIcon,
  ClaudeProjectTabIcon,
  ClaudeStarburstIcon,
  IncognitoIcon,
  KimiSidebarRailIcon,
  PerfelynixLogoMark,
  PplxIconCompass,
  PplxIconComputer,
  PplxIconComputerMark,
  PplxIconFlask,
  PplxIconGavel,
  PplxIconHeart,
  PplxIconSearch,
  PplxIconTrendingUp,
  PplxIconX,
} from './components/PerplexityIcons';
import {
  ClaudeArtifactsView,
  CodeWorkspaceView,
  ProjectsView,
} from './components/ProyekAndCodeViews';
import { SearchComposer } from './components/SearchComposer';
import { Sidebar } from './components/Sidebar';
import { TeammatesView, type TeammateBotTemplate } from './components/TeammatesView';
import { ThreadView } from './components/ThreadView';
import {
  AutomationsView,
  type ComposerBridgeProps,
  HubFeedView,
  PluginsView,
} from './components/WorkspaceViews';
import type {
  AppToast,
  ArtifactCommentItem,
  ArtifactItem,
  AttachedFile,
  AutomationItem,
  CapabilityId,
  ComputerEffort,
  ConnectorId,
  CustomMcpServerItem,
  ElementInspectorSelection,
  GeneratedMediaItem,
  HermesClusterStatus,
  ModelId,
  NavView,
  PerplexityUser,
  PlanTier,
  PluginConnectionState,
  PluginItem,
  ProjectItem,
  PublicActivityItem,
  RichBlock,
  RichCodeBlock,
  SearchMode,
  SearchPlan,
  SessionMessage,
  SessionThread,
  StorageQuotaStatus,
  TeammateItem,
  UserSettingsProfile,
  WebImageItem,
  WorkspaceActionItem,
  WorkspaceProject,
} from './types/perplexity';

const ACTIVE_JOB_STORAGE_KEY = 'lynix_active_job';

function persistActiveJobMeta(
  meta: { jobId: string; lastSeq: number; sessionId: string; query: string } | null
) {
  try {
    if (!meta) {
      sessionStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
    } else {
      sessionStorage.setItem(ACTIVE_JOB_STORAGE_KEY, JSON.stringify(meta));
    }
  } catch {
    // ignore storage restriction
  }
}

function readActiveJobMeta(): {
  jobId: string;
  lastSeq: number;
  sessionId: string;
  query: string;
} | null {
  try {
    const raw = sessionStorage.getItem(ACTIVE_JOB_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<{
      jobId: string;
      lastSeq: number;
      sessionId: string;
      query: string;
    }>;
    if (parsed.jobId && parsed.sessionId) {
      return {
        jobId: parsed.jobId,
        lastSeq: typeof parsed.lastSeq === 'number' ? parsed.lastSeq : 0,
        sessionId: parsed.sessionId,
        query: parsed.query || 'Resuming request',
      };
    }
  } catch {
    // ignore
  }
  return null;
}

const INITIAL_PLUGINS: PluginItem[] = CONNECTORS.map((c) => ({
  id: c.id,
  name: c.label,
  category: c.badge,
  description: c.description,
  enabled: c.id === 'web' || c.id === 'academic' || c.id === 'code',
  requiresAtTrigger: true,
}));

export default function App() {
  const [user, setUser] = useState<PerplexityUser | null>(null);
  const [activeView, setActiveView] = useState<NavView>('home');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(264);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [incognito, setIncognito] = useState(false);
  const [appsMenuOpen, setAppsMenuOpen] = useState(false);
  const [usageMenuOpen, setUsageMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [floatingAuthDismissed, setFloatingAuthDismissed] = useState(false);

  const [notifications, setNotifications] = useState<
    Array<{
      id: string;
      title: string;
      detail: string;
      time: string;
      read: boolean;
      targetView?: NavView;
    }>
  >([
    {
      id: 'notif-welcome',
      title: "perfelyniX's workspace ready",
      detail: 'Press ⌘K to jump between sessions, projects, and Computer workflows.',
      time: 'Just now',
      read: false,
      targetView: 'home',
    },
    {
      id: 'notif-automations',
      title: 'Scheduled Automations available',
      detail: 'Hold the Send button in Automations to pick Daily, Hourly, or Weekly cadence.',
      time: '2m ago',
      read: false,
      targetView: 'automations',
    },
  ]);

  // Workspace collections
  const [sessions, setSessions] = useState<SessionThread[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [teammates, setTeammates] = useState<TeammateItem[]>([]);
  const [automations, setAutomations] = useState<AutomationItem[]>([]);
  const [artifacts, setArtifacts] = useState<ArtifactItem[]>([]);
  const [plugins, setPlugins] = useState<PluginItem[]>(INITIAL_PLUGINS);
  const [storageStatus, setStorageStatus] = useState<StorageQuotaStatus | null>(null);
  const [quotaAlert, setQuotaAlert] = useState<string | null>(null);
  const [pluginStates, setPluginStates] = useState<Record<string, PluginConnectionState>>({});
  const [customMcpServers, setCustomMcpServers] = useState<CustomMcpServerItem[]>([]);
  const [hermesCluster, setHermesCluster] = useState<HermesClusterStatus | null>(null);
  const [pluginsInitialTab, setPluginsInitialTab] = useState<'plugins' | 'skills'>('plugins');

  // Composer state
  const [homeQuery, setHomeQuery] = useState('');
  const [followUpQuery, setFollowUpQuery] = useState('');
  const [mode, setMode] = useState<SearchMode>('search');
  const [model, setModel] = useState<ModelId>('best');
  const [capability, setCapability] = useState<CapabilityId>('auto');
  const [effort, setEffort] = useState<ComputerEffort>('light');
  const [connector, setConnector] = useState<ConnectorId | null>(null);
  const [attachments, setAttachments] = useState<AttachedFile[]>([]);

  // Per-session Streaming state (persists when switching between sessions or views)
  const [streamStatesBySessionId, setStreamStatesBySessionId] = useState<
    Record<string, SessionStreamState>
  >({});
  const [workspacePaneOpen, setWorkspacePaneOpen] = useState(false);
  const abortControllersBySessionRef = useRef<Map<string, AbortController>>(new Map());
  const activeJobsBySessionRef = useRef<
    Map<string, { jobId: string; lastSeq: number; sessionId: string; query: string }>
  >(new Map());
  const sessionsRef = useRef<SessionThread[]>(sessions);
  const workspaceHydratedRef = useRef(false);
  const [sessionsHydrated, setSessionsHydrated] = useState(false);
  const resumedActiveJobRef = useRef(false);

  const updateSessionStream = useCallback(
    (
      sessionId: string,
      updater: (prev: SessionStreamState | undefined) => SessionStreamState | undefined
    ) => {
      setStreamStatesBySessionId((prev) => updateSessionStreamMap(prev, sessionId, updater));
    },
    []
  );

  const activeStreamState = activeSessionId ? streamStatesBySessionId[activeSessionId] : undefined;
  const streamingSessionIds = useMemo(
    () => getActiveStreamingSessionIds(streamStatesBySessionId),
    [streamStatesBySessionId]
  );
  const isStreaming = Boolean(activeStreamState?.isStreaming);
  const streamingQuery = activeStreamState?.query ?? null;
  const streamingAnswer = activeStreamState?.answer ?? '';
  const streamingThoughts = activeStreamState?.thoughts ?? '';
  const streamingActivities = activeStreamState?.activities ?? [];
  const streamingMedia = activeStreamState?.media ?? [];
  const streamingAttachments = activeStreamState?.attachments ?? [];
  const streamingSteps = activeStreamState?.steps ?? [];
  const streamingSources = activeStreamState?.sources ?? [];
  const streamingSearchPlan = activeStreamState?.searchPlan ?? null;
  const streamingWorkspaceActions = activeStreamState?.workspaceActions ?? [];
  const streamingWebImages = activeStreamState?.webImages ?? [];
  const streamingRichBlocks = activeStreamState?.richBlocks ?? [];
  const streamingModelMeta = activeStreamState?.modelMeta ?? null;
  const streamingError = activeStreamState?.error ?? null;

  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);

  // Toast & Guest quota state
  const [toasts, setToasts] = useState<AppToast[]>([]);
  const [guestChatCount, setGuestChatCount] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('pplx_guest_chat_count') || '0');
      return Number.isFinite(saved) ? saved : 0;
    } catch {
      return 0;
    }
  });

  // User Settings & Theme
  const [userSettings, setUserSettings] = useState<UserSettingsProfile>(() => {
    try {
      const raw = localStorage.getItem('pplx_user_settings');
      if (raw) {
        return { ...DEFAULT_USER_SETTINGS, ...(JSON.parse(raw) as Partial<UserSettingsProfile>) };
      }
    } catch {
      // ignore invalid storage cache
    }
    return DEFAULT_USER_SETTINGS;
  });
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  // Modals
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? isAuthRoutePath(window.location.pathname, window.location.search)
      : false
  );
  const [authPrefillEmail, setAuthPrefillEmail] = useState('');
  const [plansModalOpen, setPlansModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTabId>('account');
  const [commandModalOpen, setCommandModalOpen] = useState(false);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [createTeammateOpen, setCreateTeammateOpen] = useState(false);
  const [editingTeammate, setEditingTeammate] = useState<TeammateItem | null>(null);
  const [securityArchOpen, setSecurityArchOpen] = useState(false);
  const [shareMessage, setShareMessage] = useState<SessionMessage | null>(null);
  const [postVoiceBanner, setPostVoiceBanner] = useState<{
    durationSec: number;
    feedback?: 'up' | 'down';
  } | null>(null);

  const canSyncFirestore = Boolean(
    user && (user.provider === 'google' || user.provider === 'github' || auth.currentUser?.uid === user.uid)
  );

  const homeInputRef = useRef<HTMLTextAreaElement>(null);
  const appsMenuRef = useRef<HTMLDivElement>(null);

  const getAuthHeaders = useCallback(async (extra: Record<string, string> = {}) => {
    const headers: Record<string, string> = { ...extra };
    const currentFb = auth.currentUser;
    if (currentFb) {
      try {
        const idToken = await currentFb.getIdToken();
        if (idToken) {
          headers.Authorization = `Bearer ${idToken}`;
        }
      } catch {
        // fallback to session/guest cookie when token retrieval fails transiently
      }
    }
    return headers;
  }, []);

  const pushNotification = useCallback(
    (title: string, detail: string, targetView?: NavView) => {
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          detail,
          time: 'Just now',
          read: false,
          targetView,
        },
        ...prev.slice(0, 14),
      ]);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, description?: string, variant: AppToast['variant'] = 'info') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [{ id, title, description, variant }, ...prev].slice(0, 4));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const playCompletionChime = useCallback(() => {
    if (userSettings.notificationSoundEnabled === false) return;
    if (typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.055, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      gain.connect(ctx.destination);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(523.25, now);
      osc1.connect(gain);
      osc1.start(now);
      osc1.stop(now + 0.14);

      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(659.25, now + 0.11);
      osc2.connect(gain);
      osc2.start(now + 0.11);
      osc2.stop(now + 0.34);

      window.setTimeout(() => {
        ctx.close().catch(() => {});
      }, 450);
    } catch {
      // ignore audio autoplay restrictions
    }
  }, [userSettings.notificationSoundEnabled]);

  const syncWorkspaceNow = useCallback(
    async (
      nextSessions: SessionThread[],
      nextProjects: ProjectItem[] = projects,
      nextTeammates: TeammateItem[] = teammates,
      nextAutomations: AutomationItem[] = automations
    ) => {
      const nonIncognitoSessions = nextSessions.filter((s) => !s.incognito);
      const cacheKey = `pplx_ws_${user?.uid || 'guest'}`;
      try {
        localStorage.setItem(
          cacheKey,
          JSON.stringify({
            sessions: nonIncognitoSessions,
            projects: nextProjects,
            teammates: nextTeammates,
            automations: nextAutomations,
            artifacts,
          })
        );
      } catch {
        // ignore storage quota errors
      }

      if (incognito) return;
      try {
        const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
        await fetch('/api/workspace/sync', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            sessions: nonIncognitoSessions,
            projects: nextProjects,
            teammates: nextTeammates,
            automations: nextAutomations,
          }),
        });
      } catch {
        // non-blocking sync
      }
    },
    [user?.uid, incognito, projects, teammates, automations, artifacts, getAuthHeaders]
  );

  const requireAuthForFeature = useCallback(
    (featureName: string): boolean => {
      if (user) return true;
      pushToast(
        'Login diperlukan',
        `Silakan login terlebih dahulu untuk mengakses fitur ${featureName}.`,
        'warning'
      );
      setAuthModalOpen(true);
      return false;
    },
    [user, pushToast]
  );

  // Listen to OS dark/light preference changes when theme === 'system'
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    setSystemPrefersDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Close apps/usage/notifications dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (appsMenuRef.current && !appsMenuRef.current.contains(e.target as Node)) {
        setAppsMenuOpen(false);
        setUsageMenuOpen(false);
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Load shared snapshot (?share=<id>) and handle ?oauth_error= redirects cleanly
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get('oauth_error');
    if (oauthError) {
      setAuthModalOpen(true);
      pushToast('Autentikasi Google', oauthError, 'error');
      params.delete('oauth_error');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }

    const shareId = params.get('share');
    if (shareId) {
      loadSharedSnapshotFromFirestore(shareId)
        .then((sharedMsg) => {
          if (sharedMsg) {
            const sharedThread: SessionThread = {
              id: sharedMsg.sessionId,
              title: sharedMsg.query.slice(0, 80),
              mode: 'search',
              model: 'best',
              isPinned: false,
              messages: [sharedMsg],
              createdAt: sharedMsg.createdAt,
              updatedAt: sharedMsg.createdAt,
            };
            setSessions([sharedThread]);
            setActiveSessionId(sharedThread.id);
            setActiveView('thread');
          }
        })
        .catch(() => {});
    }
  }, [pushToast]);

  const refreshVaultAndCluster = useCallback(
    async (firestoreArtifacts?: ArtifactItem[]) => {
      try {
        const headers = await getAuthHeaders();
        const [artRes, pluginRes, mcpRes, hermesRes, quotaRes, settingsRes] = await Promise.all([
          fetch('/api/artifacts', { headers }),
          fetch('/api/plugins', { headers }),
          fetch('/api/mcp/servers', { headers }),
          fetch('/api/hermes/status', { headers }),
          fetch('/api/auth/guest-quota', { headers }),
          fetch('/api/user/settings', { headers }),
        ]);

        if (mcpRes.ok) {
          const mcpData = (await mcpRes.json()) as { servers?: CustomMcpServerItem[] };
          if (Array.isArray(mcpData.servers)) {
            setCustomMcpServers(mcpData.servers);
          }
        }

        if (settingsRes.ok) {
          const sData = (await settingsRes.json()) as {
            settings?: UserSettingsProfile | null;
          };
          if (sData.settings) {
            setUserSettings(sData.settings);
            try {
              localStorage.setItem('pplx_user_settings', JSON.stringify(sData.settings));
            } catch {
              // ignore storage quota errors
            }
          }
        }

        if (quotaRes.ok) {
          const qData = (await quotaRes.json()) as { used?: number; authenticated?: boolean };
          if (!qData.authenticated && typeof qData.used === 'number') {
            setGuestChatCount((prev) => Math.max(prev, qData.used!));
          }
        }

        if (artRes.ok) {
          const artData = (await artRes.json()) as {
            artifacts?: ArtifactItem[];
            storage?: StorageQuotaStatus;
          };
          if (artData.storage) {
            setStorageStatus(artData.storage);
          }
          if (Array.isArray(artData.artifacts)) {
            if (firestoreArtifacts) {
              const merged = new Map<string, ArtifactItem>();
              for (const item of firestoreArtifacts) merged.set(item.id, item);
              for (const item of artData.artifacts) merged.set(item.id, item);
              setArtifacts(Array.from(merged.values()));
            } else {
              setArtifacts(artData.artifacts);
            }
          }
        }

        if (pluginRes.ok) {
          const pluginData = (await pluginRes.json()) as {
            plugins?: Array<PluginConnectionState & { enabled?: boolean }>;
          };
          if (Array.isArray(pluginData.plugins)) {
            const stateMap: Record<string, PluginConnectionState> = {};
            const enabledMap = new Map<string, PluginConnectionState & { enabled?: boolean }>();
            for (const entry of pluginData.plugins) {
              stateMap[entry.id] = entry;
              enabledMap.set(entry.id, entry);
            }
            setPluginStates((prev) => {
              const merged: Record<string, PluginConnectionState> = {};
              for (const [id, item] of Object.entries(stateMap)) {
                merged[id] = {
                  ...prev[id],
                  ...item,
                  sampleResults: prev[id]?.sampleResults,
                };
              }
              return merged;
            });
            setPlugins((prev) =>
              prev.map((p) => {
                const remote = enabledMap.get(p.id);
                if (!remote) return p;
                return {
                  ...p,
                  enabled: typeof remote.enabled === 'boolean' ? remote.enabled : p.enabled,
                  connected: remote.connected,
                  latencyMs: remote.latencyMs,
                  endpointLabel: remote.endpointLabel,
                };
              })
            );
          }
        }

        if (hermesRes.ok) {
          const hermesData = (await hermesRes.json()) as { cluster?: HermesClusterStatus };
          if (hermesData.cluster) {
            setHermesCluster(hermesData.cluster);
          }
        }
      } catch {
        // non-blocking telemetry/vault refresh
      }
    },
    [getAuthHeaders]
  );

  // Enforce canonical https://perfelynix.com domain in production
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const host = window.location.hostname.toLowerCase();
    if (host === 'www.perfelynix.com' || host === 'perfelynixs.ynlx.eu.cc' || host === 'ynlx.eu.cc') {
      const target = `https://perfelynix.com${window.location.pathname}${window.location.search}${window.location.hash}`;
      window.location.replace(target);
    }
  }, []);

  // Hydrate auth, Firestore, & VPS workspace
  useEffect(() => {
    testFirestoreConnection().catch(() => {});

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const plan = await ensureUserProfile(
            fbUser.uid,
            fbUser.email || '',
            fbUser.displayName || fbUser.email || 'User',
            fbUser.photoURL || undefined
          );
          setUser({
            uid: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || fbUser.email || 'User',
            photoURL: fbUser.photoURL || undefined,
            plan,
            provider: detectFirebaseProvider(fbUser),
          });
          const ws = await loadUserWorkspace(fbUser.uid);
          if (ws.sessions.length > 0) {
            setSessions(ws.sessions);
            setProjects(ws.projects);
            setTeammates(ws.teammates);
            setAutomations(ws.automations);
            setArtifacts(ws.artifacts);
          } else {
            const cached = localStorage.getItem(`pplx_ws_${fbUser.uid}`);
            if (cached) {
              try {
                const parsed = JSON.parse(cached) as {
                  sessions?: SessionThread[];
                  projects?: ProjectItem[];
                  teammates?: TeammateItem[];
                  automations?: AutomationItem[];
                };
                if (parsed.sessions?.length) setSessions(parsed.sessions);
              } catch {
                // ignore corrupt cache
              }
            }
            setProjects(ws.projects);
            setTeammates(ws.teammates);
            setAutomations(ws.automations);
            setArtifacts(ws.artifacts);
          }
          await refreshVaultAndCluster(ws.artifacts);
        } catch (err) {
          console.error('Failed loading Firestore workspace:', err);
          const cached = localStorage.getItem(`pplx_ws_${fbUser.uid}`);
          if (cached) {
            try {
              const parsed = JSON.parse(cached) as {
                sessions?: SessionThread[];
                projects?: ProjectItem[];
                teammates?: TeammateItem[];
                automations?: AutomationItem[];
                artifacts?: ArtifactItem[];
              };
              if (parsed.sessions?.length) setSessions(parsed.sessions);
              if (parsed.projects?.length) setProjects(parsed.projects);
              if (parsed.teammates?.length) setTeammates(parsed.teammates);
              if (parsed.automations?.length) setAutomations(parsed.automations);
              if (parsed.artifacts?.length) setArtifacts(parsed.artifacts);
            } catch {
              // ignore corrupt cache
            }
          }
          await refreshVaultAndCluster();
        } finally {
          workspaceHydratedRef.current = true;
          setSessionsHydrated(true);
        }
        return;
      }

      // Check Express email session cookie & VPS workspace (supports guests via cookie + localStorage fallback)
      try {
        const res = await fetch('/api/auth/me');
        const data = (await res.json()) as { user: PerplexityUser | null };
        if (data.user) {
          setUser(data.user);
        } else {
          setUser(null);
        }

        const wsRes = await fetch('/api/workspace');
        let hydratedFromServer = false;
        if (wsRes.ok) {
          const wsData = (await wsRes.json()) as {
            snapshot?: {
              sessions?: SessionThread[];
              projects?: ProjectItem[];
              teammates?: TeammateItem[];
              automations?: AutomationItem[];
            };
            artifacts?: ArtifactItem[];
            storage?: StorageQuotaStatus;
          };
          if (wsData.storage) {
            setStorageStatus(wsData.storage);
          }
          if (Array.isArray(wsData.artifacts) && wsData.artifacts.length > 0) {
            setArtifacts(wsData.artifacts);
          }
          const snap = wsData.snapshot;
          if (
            snap &&
            ((snap.sessions && snap.sessions.length > 0) ||
              (snap.projects && snap.projects.length > 0) ||
              (snap.teammates && snap.teammates.length > 0) ||
              (snap.automations && snap.automations.length > 0))
          ) {
            hydratedFromServer = true;
            setSessions(snap.sessions || []);
            setProjects(snap.projects || []);
            setTeammates(snap.teammates || []);
            setAutomations(snap.automations || []);
          }
        }

        if (!hydratedFromServer) {
          const cached = localStorage.getItem(`pplx_ws_${data.user?.uid || 'guest'}`);
          if (cached) {
            try {
              const parsed = JSON.parse(cached) as {
                sessions?: SessionThread[];
                projects?: ProjectItem[];
                teammates?: TeammateItem[];
                automations?: AutomationItem[];
                artifacts?: ArtifactItem[];
              };
              setSessions(parsed.sessions || []);
              setProjects(parsed.projects || []);
              setTeammates(parsed.teammates || []);
              setAutomations(parsed.automations || []);
              if (parsed.artifacts?.length) {
                setArtifacts((prev) => (prev.length > 0 ? prev : parsed.artifacts!));
              }
            } catch {
              // ignore corrupt local cache
            }
          }
        }
        await refreshVaultAndCluster();
      } catch {
        setUser(null);
        await refreshVaultAndCluster();
      } finally {
        workspaceHydratedRef.current = true;
        setSessionsHydrated(true);
      }
    });

    return () => unsub();
  }, [refreshVaultAndCluster]);

  // Resume unfinished background SSE job cleanly after page reload / reconnect
  useEffect(() => {
    if (!sessionsHydrated || resumedActiveJobRef.current) return;
    resumedActiveJobRef.current = true;
    const jobMeta = readActiveJobMeta();
    if (!jobMeta) return;
    if (abortControllersBySessionRef.current.has(jobMeta.sessionId)) return;

    const existingSession = sessionsRef.current.find((s) => s.id === jobMeta.sessionId);
    if (
      existingSession &&
      existingSession.messages.some(
        (m) => m.query === jobMeta.query && Date.now() - Date.parse(m.createdAt) < 120_000
      )
    ) {
      persistActiveJobMeta(null);
      return;
    }

    let cancelled = false;
    const targetSessionId = jobMeta.sessionId;
    const controller = new AbortController();
    abortControllersBySessionRef.current.set(targetSessionId, controller);
    activeJobsBySessionRef.current.set(targetSessionId, { ...jobMeta });

    (async () => {
      let accAnswer = '';
      let accThoughts = '';
      let accActivities: PublicActivityItem[] = [];
      let accMedia: GeneratedMediaItem[] = [];
      let accSources: SessionMessage['sources'] = [];
      let accRelated: string[] = [];
      let accDiagram: string | undefined;
      let accSearchPlan: SearchPlan | undefined;
      let accWorkspaceActions: WorkspaceActionItem[] = [];
      let accWebImages: WebImageItem[] = [];
      let accRichBlocks: RichBlock[] = [];
      let accWorkspaceSummary: SessionMessage['workspaceSummary'] | undefined;
      const accModelMetaBox: { current: { modelUsed: string; providerUsed: string } | null } = {
        current: null,
      };
      let generatedTitle: string | undefined;
      let durationMs = 0;
      let finishedCleanly = false;
      let interruptedNote: string | undefined;

      const pushPublicActivity = (item: PublicActivityItem) => {
        const existingIdx = accActivities.findIndex((a) => a.id === item.id);
        if (existingIdx >= 0) {
          accActivities = accActivities.map((a, idx) => (idx === existingIdx ? item : a));
        } else {
          const last = accActivities[accActivities.length - 1];
          if (last && last.label === item.label && last.stage === item.stage && !item.domains?.length) {
            return;
          }
          accActivities = [...accActivities, item].slice(-24);
        }
        updateSessionStream(targetSessionId, (prev) =>
          prev ? { ...prev, activities: accActivities } : prev
        );
      };

      const consumeResumeStream = async (res: Response) => {
        if (!res.body) throw new Error('Response stream missing.');
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done || cancelled) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split('\n\n');
          buffer = events.pop() || '';
          for (const rawEv of events) {
            const line = rawEv.split('\n').find((l) => l.startsWith('data: '));
            if (!line) continue;
            const payload = JSON.parse(line.slice(6)) as {
              type: string;
              seq?: number;
              id?: string;
              step?: string;
              text?: string;
              message?: string;
              sources?: SessionMessage['sources'];
              media?: GeneratedMediaItem;
              questions?: string[];
              svg?: string;
              durationMs?: number;
              error?: string;
              plan?: SearchPlan;
              action?: WorkspaceActionItem;
              webImages?: WebImageItem[];
              images?: WebImageItem[];
              blocks?: RichBlock[];
              project?: WorkspaceProject;
              modelUsed?: string;
              providerUsed?: string;
              title?: string;
            };
            const currentJob = activeJobsBySessionRef.current.get(targetSessionId);
            if (typeof payload.seq === 'number' && currentJob) {
              const updatedJob = { ...currentJob, lastSeq: Math.max(currentJob.lastSeq, payload.seq) };
              activeJobsBySessionRef.current.set(targetSessionId, updatedJob);
              persistActiveJobMeta(updatedJob);
            }
            if (payload.type === 'status' && payload.step) {
              const stepText = payload.step;
              updateSessionStream(targetSessionId, (prev) =>
                prev && !prev.steps.includes(stepText)
                  ? { ...prev, steps: [...prev.steps, stepText] }
                  : prev
              );
              pushPublicActivity({
                id: `act-step-${stepText.toLowerCase().replace(/\W+/g, '-').slice(0, 32)}`,
                stage: mapStepToAiStatus(stepText, true, false),
                label: stepText,
                timestamp: Date.now(),
              });
            } else if (payload.type === 'search_plan' && payload.plan) {
              accSearchPlan = payload.plan;
              updateSessionStream(targetSessionId, (prev) =>
                prev ? { ...prev, searchPlan: payload.plan ?? null } : prev
              );
            } else if (payload.type === 'workspace_action' && payload.action) {
              const incoming = payload.action;
              const idx = accWorkspaceActions.findIndex((a) => a.id === incoming.id);
              accWorkspaceActions =
                idx >= 0
                  ? accWorkspaceActions.map((a, i) => (i === idx ? incoming : a))
                  : [...accWorkspaceActions, incoming];
              updateSessionStream(targetSessionId, (prev) =>
                prev ? { ...prev, workspaceActions: accWorkspaceActions } : prev
              );
            } else if (payload.type === 'web_images' && Array.isArray(payload.webImages || payload.images)) {
              const incomingImages = (payload.webImages || payload.images)!;
              const seen = new Set(accWebImages.map((i) => i.url));
              const merged = [...accWebImages];
              for (const img of incomingImages) {
                if (img?.url && !seen.has(img.url)) {
                  seen.add(img.url);
                  merged.push(img);
                }
              }
              accWebImages = merged.slice(0, 12);
              updateSessionStream(targetSessionId, (prev) =>
                prev ? { ...prev, webImages: accWebImages } : prev
              );
            } else if (payload.type === 'meta' && payload.modelUsed) {
              accModelMetaBox.current = {
                modelUsed: payload.modelUsed,
                providerUsed: payload.providerUsed || "perfelyniX's",
              };
              updateSessionStream(targetSessionId, (prev) =>
                prev ? { ...prev, modelMeta: accModelMetaBox.current } : prev
              );
            } else if (payload.type === 'title' && payload.title) {
              generatedTitle = payload.title;
            } else if (payload.type === 'chunk' && payload.text) {
              accAnswer += payload.text;
              updateSessionStream(targetSessionId, (prev) =>
                prev ? { ...prev, answer: accAnswer } : prev
              );
            } else if (payload.type === 'replace_answer' && typeof payload.text === 'string') {
              accAnswer = payload.text;
              updateSessionStream(targetSessionId, (prev) =>
                prev ? { ...prev, answer: accAnswer } : prev
              );
            } else if (payload.type === 'thought' && payload.text) {
              accThoughts += payload.text;
              updateSessionStream(targetSessionId, (prev) =>
                prev ? { ...prev, thoughts: accThoughts } : prev
              );
            } else if (payload.type === 'replace_thoughts' && typeof payload.text === 'string') {
              accThoughts = payload.text;
              updateSessionStream(targetSessionId, (prev) =>
                prev ? { ...prev, thoughts: accThoughts } : prev
              );
            } else if (payload.type === 'media_pending' && payload.media) {
              const pendingItem: GeneratedMediaItem = { ...payload.media, status: 'generating' };
              const idx = accMedia.findIndex((m) => m.id === pendingItem.id);
              accMedia = idx >= 0 ? accMedia.map((m, i) => (i === idx ? pendingItem : m)) : [...accMedia, pendingItem];
              updateSessionStream(targetSessionId, (prev) =>
                prev ? { ...prev, media: accMedia } : prev
              );
            } else if (payload.type === 'media' && payload.media) {
              const readyItem: GeneratedMediaItem = { ...payload.media, status: payload.media.status || 'ready' };
              const idx = accMedia.findIndex((m) => m.id === readyItem.id);
              accMedia = idx >= 0 ? accMedia.map((m, i) => (i === idx ? readyItem : m)) : [...accMedia, readyItem];
              updateSessionStream(targetSessionId, (prev) =>
                prev ? { ...prev, media: accMedia } : prev
              );
            } else if (payload.type === 'media_error' && payload.id) {
              accMedia = accMedia.map((m) =>
                m.id === payload.id
                  ? { ...m, status: 'error', errorMessage: payload.error || 'Gagal memuat media.' }
                  : m
              );
              updateSessionStream(targetSessionId, (prev) =>
                prev ? { ...prev, media: accMedia } : prev
              );
            } else if (payload.type === 'rich_blocks' && Array.isArray(payload.blocks)) {
              accRichBlocks = payload.blocks;
              updateSessionStream(targetSessionId, (prev) =>
                prev ? { ...prev, richBlocks: accRichBlocks } : prev
              );
            } else if (payload.type === 'workspace_project' && payload.project) {
              const incomingProject = payload.project;
              accWorkspaceSummary = {
                projectId: incomingProject.id,
                projectName: incomingProject.name,
                editedCount: incomingProject.editedFilesCount || incomingProject.files.length,
                readCount: incomingProject.readFilesCount || incomingProject.files.length,
              };
              const withWorkspace = sessionsRef.current.map((s) =>
                s.id === targetSessionId ? { ...s, workspace: incomingProject } : s
              );
              sessionsRef.current = withWorkspace;
              setSessions(withWorkspace);
              setWorkspacePaneOpen(true);
            } else if (payload.type === 'sources' && payload.sources) {
              accSources = payload.sources;
              updateSessionStream(targetSessionId, (prev) =>
                prev ? { ...prev, sources: accSources } : prev
              );
              pushPublicActivity({
                id: 'act-sources',
                stage: 'researching',
                label: `Telah membaca ${payload.sources.length} sumber web`,
                sourceCount: payload.sources.length,
                domains: payload.sources.slice(0, 6).map((s) => s.domain),
                timestamp: Date.now(),
              });
            } else if (payload.type === 'diagram' && payload.svg) {
              accDiagram = payload.svg;
            } else if (payload.type === 'related' && payload.questions) {
              accRelated = payload.questions;
            } else if (payload.type === 'partial_interrupted') {
              interruptedNote = sanitizeCalmInterruptionText(payload.message);
            } else if (payload.type === 'done') {
              durationMs = payload.durationMs || 0;
              finishedCleanly = true;
            } else if (payload.type === 'error') {
              finishedCleanly = true;
              throw new Error(sanitizeCalmInterruptionText(payload.error));
            }
          }
        }
      };

      try {
        const headers = await getAuthHeaders();
        const firstRes = await fetch(
          `/api/search/${encodeURIComponent(jobMeta.jobId)}/events?afterSeq=0`,
          { headers, signal: controller.signal }
        );
        if (!firstRes.ok || !firstRes.body) {
          persistActiveJobMeta(null);
          activeJobsBySessionRef.current.delete(targetSessionId);
          abortControllersBySessionRef.current.delete(targetSessionId);
          return;
        }

        if (!existingSession) {
          const nowIso = new Date().toISOString();
          const placeholder: SessionThread = {
            id: targetSessionId,
            title: jobMeta.query.slice(0, 64),
            mode,
            model,
            capability,
            isPinned: false,
            incognito,
            messages: [],
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          const withPlaceholder = [placeholder, ...sessionsRef.current];
          sessionsRef.current = withPlaceholder;
          setSessions(withPlaceholder);
        }

        setActiveSessionId(targetSessionId);
        setActiveView('thread');
        updateSessionStream(targetSessionId, () =>
          createInitialSessionStreamState({
            sessionId: targetSessionId,
            query: jobMeta.query,
            initialStep: 'Menyambung kembali ke analisis yang sedang berjalan…',
          })
        );

        await consumeResumeStream(firstRes);

        let attempts = 0;
        while (
          !finishedCleanly &&
          !controller.signal.aborted &&
          activeJobsBySessionRef.current.get(targetSessionId)?.jobId &&
          attempts < 3
        ) {
          attempts++;
          await new Promise((r) => setTimeout(r, 1200));
          if (controller.signal.aborted) break;
          const jobSnap = activeJobsBySessionRef.current.get(targetSessionId);
          if (!jobSnap) break;
          const retryHeaders = await getAuthHeaders();
          const retryRes = await fetch(
            `/api/search/${encodeURIComponent(jobSnap.jobId)}/events?afterSeq=${jobSnap.lastSeq}`,
            { headers: retryHeaders, signal: controller.signal }
          );
          if (!retryRes.ok) break;
          await consumeResumeStream(retryRes);
        }

        persistActiveJobMeta(null);
        activeJobsBySessionRef.current.delete(targetSessionId);

        if (accAnswer || accThoughts.trim() || accRichBlocks.length > 0 || accMedia.length > 0) {
          const settledMedia = accMedia.filter(
            (m) => m.status !== 'generating' || Boolean(m.dataUrl) || Boolean(m.videoUrl)
          );
          const finalMsg: SessionMessage = {
            id: `msg-${Date.now()}`,
            sessionId: targetSessionId,
            query: jobMeta.query,
            answer: accAnswer,
            thoughts: accThoughts.trim() || undefined,
            publicActivities: accActivities.length > 0 ? accActivities : undefined,
            generatedMedia: settledMedia.length > 0 ? settledMedia : undefined,
            webImages: accWebImages.length > 0 ? accWebImages : undefined,
            richBlocks: accRichBlocks.length > 0 ? accRichBlocks : undefined,
            searchPlan: accSearchPlan,
            workspaceActions: accWorkspaceActions.length > 0 ? accWorkspaceActions : undefined,
            workspaceSummary: accWorkspaceSummary,
            mode,
            model,
            capability,
            modelUsed: accModelMetaBox.current?.modelUsed,
            providerUsed: accModelMetaBox.current?.providerUsed,
            connector: 'web',
            durationMs,
            feedback: 'none',
            sources: accSources,
            relatedQuestions: accRelated,
            diagramSvg: accDiagram,
            ...(interruptedNote ? { interrupted: true, interruptionNote: interruptedNote } : {}),
            createdAt: new Date().toISOString(),
          };
          const completedAt = new Date().toISOString();
          let updatedSessionSnapshot: SessionThread | null = null;
          const nextSessionsSnapshot = sessionsRef.current.map((s) => {
            if (s.id !== targetSessionId) return s;
            updatedSessionSnapshot = {
              ...s,
              title: generatedTitle || s.title,
              updatedAt: completedAt,
              messages: [...s.messages, finalMsg],
            };
            return updatedSessionSnapshot;
          });
          sessionsRef.current = nextSessionsSnapshot;
          setSessions(nextSessionsSnapshot);
          if (canSyncFirestore && user && !incognito && updatedSessionSnapshot) {
            saveSessionAndMessageToFirestore(user.uid, updatedSessionSnapshot, finalMsg).catch(() => {});
          }
          if (!incognito) {
            syncWorkspaceNow(nextSessionsSnapshot).catch(() => {});
          }
          playCompletionChime();
        }
        setStreamStatesBySessionId((prev) => clearSessionStreamState(prev, targetSessionId));
      } catch (err) {
        persistActiveJobMeta(null);
        activeJobsBySessionRef.current.delete(targetSessionId);
        const partialMsg = commitPartialStreamToMessage({
          sessionId: targetSessionId,
          query: jobMeta.query,
          answer: accAnswer,
          thoughts: accThoughts,
          activities: accActivities,
          media: accMedia,
          webImages: accWebImages,
          richBlocks: accRichBlocks,
          searchPlan: accSearchPlan,
          workspaceActions: accWorkspaceActions,
          workspaceSummary: accWorkspaceSummary,
          attachments: [],
          mode,
          model,
          capability,
          modelUsed: accModelMetaBox.current?.modelUsed,
          providerUsed: accModelMetaBox.current?.providerUsed,
          connector: 'web',
          sources: accSources,
          interruptionNote:
            err instanceof Error
              ? sanitizeCalmInterruptionText(err.message)
              : undefined,
        });
        if (partialMsg) {
          const nextSnapshot = sessionsRef.current.map((s) =>
            s.id === targetSessionId ? { ...s, messages: [...s.messages, partialMsg] } : s
          );
          sessionsRef.current = nextSnapshot;
          setSessions(nextSnapshot);
        }
        setStreamStatesBySessionId((prev) => clearSessionStreamState(prev, targetSessionId));
      } finally {
        abortControllersBySessionRef.current.delete(targetSessionId);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    sessionsHydrated,
    getAuthHeaders,
    mode,
    model,
    capability,
    incognito,
    canSyncFirestore,
    user,
    syncWorkspaceNow,
    playCompletionChime,
    updateSessionStream,
  ]);

  // Sync non-incognito workspace to VPS vault (+ localStorage fallback for guests & email accounts)
  useEffect(() => {
    if (!workspaceHydratedRef.current) return;
    const nonIncognitoSessions = sessions.filter((s) => !s.incognito);
    try {
      localStorage.setItem(
        `pplx_ws_${user?.uid || 'guest'}`,
        JSON.stringify({
          sessions: nonIncognitoSessions,
          projects,
          teammates,
          automations,
          artifacts,
        })
      );
    } catch {
      // ignore local storage failures
    }

    if (incognito) return;
    if (
      nonIncognitoSessions.length === 0 &&
      projects.length === 0 &&
      teammates.length === 0 &&
      automations.length === 0
    ) {
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
        await fetch('/api/workspace/sync', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            sessions: nonIncognitoSessions,
            projects,
            teammates,
            automations,
          }),
        });
      } catch {
        // non-blocking background sync
      }
    }, 600);

    return () => window.clearTimeout(timer);
  }, [user, incognito, sessions, projects, teammates, automations, artifacts, getAuthHeaders]);

  // Starting a new thread switches to Home without aborting active background session streams
  const handleNewThread = useCallback(() => {
    setWorkspacePaneOpen(false);
    setActiveSessionId(null);
    setActiveView('home');
    setHomeQuery('');
    window.requestAnimationFrame(() => homeInputRef.current?.focus());
  }, []);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      const mod = e.metaKey || e.ctrlKey;

      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandModalOpen((v) => !v);
        return;
      }

      if (mod && e.shiftKey && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setIncognito((v) => !v);
        return;
      }

      if (mod && !e.shiftKey && (e.key.toLowerCase() === 'i' || e.key.toLowerCase() === 'j')) {
        e.preventDefault();
        handleNewThread();
        return;
      }

      if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarCollapsed((v) => !v);
        return;
      }

      if (mod && e.key === '.') {
        e.preventDefault();
        setMode((m) => (m === 'search' ? 'computer' : 'search'));
        return;
      }

      if (!isTyping && e.key === '?') {
        e.preventDefault();
        setShortcutsModalOpen((v) => !v);
        return;
      }

      if (e.key === 'Escape') {
        setAppsMenuOpen(false);
        setUsageMenuOpen(false);
        setNotificationsOpen(false);
        setAuthModalOpen(false);
        setPlansModalOpen(false);
        setSettingsModalOpen(false);
        setCommandModalOpen(false);
        setShortcutsModalOpen(false);
        setVoiceModalOpen(false);
        setCreateProjectOpen(false);
        setCreateTeammateOpen(false);
        setSecurityArchOpen(false);
        setShareMessage(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNewThread]);

  const triggerServerGoogleOAuth = async (): Promise<'ok' | 'cancelled' | 'not_configured'> => {
    const popup = window.open('about:blank', 'lynix_google_oauth', 'width=540,height=660');
    if (!popup) {
      throw new Error('Popup login Google diblokir oleh browser. Izinkan popup lalu coba lagi.');
    }
    const canonicalOrigin =
      canonicalizePerfelynixOrigin(window.location.origin) || window.location.origin;
    try {
      const resp = await fetch(
        `/api/auth/google/url?origin=${encodeURIComponent(canonicalOrigin)}`
      );
      const data = (await resp.json()) as { configured?: boolean; url?: string; error?: string };
      if (!resp.ok || !data.url) {
        popup.close();
        if (resp.status === 503 || data.configured === false) {
          return 'not_configured';
        }
        throw new Error(data.error || 'Gagal menyiapkan login Google.');
      }
      popup.location.href = data.url;
    } catch (err) {
      try {
        popup.close();
      } catch {
        // ignore
      }
      if (err instanceof Error && err.message && !err.message.includes('Failed to fetch')) {
        throw err;
      }
      return 'not_configured';
    }

    return await new Promise<'ok' | 'cancelled' | 'not_configured'>((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        window.removeEventListener('message', onMsg);
        window.clearInterval(pollTimer);
        window.clearTimeout(timeoutTimer);
      };

      const finishSuccess = async (payloadUser?: PerplexityUser | null) => {
        if (settled) return;
        settled = true;
        cleanup();
        try {
          const meRes = await fetch('/api/auth/me');
          const meData = (await meRes.json()) as { user: PerplexityUser | null };
          const resolvedUser = meData.user || payloadUser || null;
          if (resolvedUser) {
            setUser(resolvedUser);
            const wsRes = await fetch('/api/workspace');
            if (wsRes.ok) {
              const wsData = (await wsRes.json()) as {
                snapshot?: {
                  sessions?: SessionThread[];
                  projects?: ProjectItem[];
                  teammates?: TeammateItem[];
                  automations?: AutomationItem[];
                };
                artifacts?: ArtifactItem[];
                storage?: StorageQuotaStatus;
              };
              if (wsData.storage) setStorageStatus(wsData.storage);
              if (wsData.artifacts) setArtifacts(wsData.artifacts);
              if (wsData.snapshot) {
                setSessions(wsData.snapshot.sessions || []);
                setProjects(wsData.snapshot.projects || []);
                setTeammates(wsData.snapshot.teammates || []);
                setAutomations(wsData.snapshot.automations || []);
              }
            }
            await refreshVaultAndCluster();
            resolve('ok');
            return;
          }
          resolve('cancelled');
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Gagal memuat profil Google.'));
        }
      };

      const onMsg = (ev: MessageEvent) => {
        if (
          ev.origin !== window.location.origin &&
          ev.origin !== canonicalOrigin &&
          ev.origin !== 'https://perfelynix.com'
        ) {
          return;
        }
        if (ev.data?.type === 'GOOGLE_OAUTH_SUCCESS') {
          void finishSuccess((ev.data.user as PerplexityUser | undefined) || null);
        } else if (ev.data?.type === 'GOOGLE_OAUTH_ERROR') {
          if (settled) return;
          settled = true;
          cleanup();
          reject(new Error(typeof ev.data.error === 'string' ? ev.data.error : 'Login Google gagal.'));
        }
      };

      window.addEventListener('message', onMsg);
      const pollTimer = window.setInterval(() => {
        if (popup.closed && !settled) {
          settled = true;
          cleanup();
          resolve('cancelled');
        }
      }, 450);

      const timeoutTimer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          cleanup();
          try {
            popup.close();
          } catch {
            // ignore
          }
          resolve('cancelled');
        }
      }, 180_000);
    });
  };

  const handleGoogleSignIn = async (): Promise<boolean> => {
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    const isFirebasePreviewHost =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.endsWith('.run.app') ||
      host.endsWith('.firebaseapp.com') ||
      host.endsWith('.web.app');

    if (!isFirebasePreviewHost) {
      const serverOutcome = await triggerServerGoogleOAuth();
      if (serverOutcome === 'ok') return true;
      if (serverOutcome === 'cancelled') return false;
    }

    try {
      const cred = await signInWithGooglePopup();
      if (cred.user) {
        const plan = await ensureUserProfile(
          cred.user.uid,
          cred.user.email || '',
          cred.user.displayName || cred.user.email || 'User',
          cred.user.photoURL || undefined
        );
        setUser({
          uid: cred.user.uid,
          email: cred.user.email || '',
          displayName: cred.user.displayName || cred.user.email || 'User',
          photoURL: cred.user.photoURL || undefined,
          plan,
          provider: 'google',
        });
        return true;
      }
      return false;
    } catch (err) {
      const errCode = typeof err === 'object' && err && 'code' in err ? String((err as { code?: string }).code || '') : '';
      if (
        isFirebasePreviewHost &&
        (errCode === 'auth/unauthorized-domain' ||
          errCode === 'auth/operation-not-allowed' ||
          errCode === 'auth/internal-error')
      ) {
        const serverOutcome = await triggerServerGoogleOAuth();
        if (serverOutcome === 'ok') return true;
        if (serverOutcome === 'cancelled') return false;
      }
      const parsed = formatAuthErrorMessage(err);
      if (parsed.cancelled) {
        return false;
      }
      throw new Error(parsed.message || 'Google sign-in failed.');
    }
  };

  const handleGitHubSignIn = async (): Promise<boolean> => {
    try {
      const cred = await signInWithGitHubPopup();
      if (cred.user) {
        const fallbackName =
          cred.user.displayName ||
          cred.user.email?.split('@')[0] ||
          'GitHub User';
        const plan = await ensureUserProfile(
          cred.user.uid,
          cred.user.email || '',
          fallbackName,
          cred.user.photoURL || undefined
        );
        setUser({
          uid: cred.user.uid,
          email: cred.user.email || '',
          displayName: fallbackName,
          photoURL: cred.user.photoURL || undefined,
          plan,
          provider: 'github',
        });
        return true;
      }
      return false;
    } catch (err) {
      const parsed = formatAuthErrorMessage(err);
      if (parsed.cancelled) {
        return false;
      }
      throw new Error(parsed.message || 'GitHub sign-in failed.');
    }
  };

  const handleEmailAuth = async (
    email: string,
    password: string,
    authMode: 'signin' | 'signup',
    displayName?: string
  ) => {
    try {
      const cred =
        authMode === 'signup'
          ? await signUpWithEmailFirebase(email, password, displayName)
          : await signInWithEmailFirebase(email, password);
      if (cred.user) {
        const resolvedName =
          (displayName || '').trim() ||
          cred.user.displayName ||
          cred.user.email?.split('@')[0] ||
          'User';
        const plan = await ensureUserProfile(
          cred.user.uid,
          cred.user.email || email,
          resolvedName,
          cred.user.photoURL || undefined
        );
        setUser({
          uid: cred.user.uid,
          email: cred.user.email || email,
          displayName: resolvedName,
          photoURL: cred.user.photoURL || undefined,
          plan,
          provider: 'email',
        });
      }
    } catch (err) {
      const parsed = formatAuthErrorMessage(err);
      throw new Error(parsed.message || 'Autentikasi email gagal.');
    }
  };

  const handlePasswordReset = async (email: string) => {
    try {
      await resetPasswordWithEmailFirebase(email);
    } catch (err) {
      const parsed = formatAuthErrorMessage(err);
      throw new Error(parsed.message || 'Gagal mengirim tautan reset kata sandi.');
    }
  };

  const handleSignOut = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    await signOutFirebase().catch(() => {});
    setUser(null);
    setSessions([]);
    setProjects([]);
    setTeammates([]);
    setAutomations([]);
    setArtifacts([]);
    setCustomMcpServers([]);
    setStorageStatus(null);
    setQuotaAlert(null);
    setActiveSessionId(null);
    setActiveView('home');
    await refreshVaultAndCluster();
  };

  const handleSaveUserSettings = async (next: UserSettingsProfile) => {
    setUserSettings(next);
    try {
      localStorage.setItem('pplx_user_settings', JSON.stringify(next));
    } catch {
      // ignore local storage failures
    }
    if (!user) return;
    const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
    const res = await fetch('/api/user/settings', {
      method: 'POST',
      headers,
      body: JSON.stringify(next),
    });
    if (res.ok) {
      const data = (await res.json()) as { settings?: UserSettingsProfile };
      if (data.settings) {
        setUserSettings(data.settings);
        try {
          localStorage.setItem('pplx_user_settings', JSON.stringify(data.settings));
        } catch {
          // ignore
        }
      }
    }
    if (next.displayName.trim() && next.displayName.trim() !== user.displayName) {
      setUser((prev) => (prev ? { ...prev, displayName: next.displayName.trim() } : prev));
    }
    pushToast('Settings saved', 'Account preferences and AI Profile synced to Cloud Vault.', 'info');
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    const headers = await getAuthHeaders();
    await fetch('/api/user/delete-account', { method: 'POST', headers });
    if (canSyncFirestore) {
      await signOutFirebase().catch(() => {});
    }
    try {
      localStorage.removeItem(`pplx_ws_${user.uid}`);
      localStorage.removeItem('pplx_user_settings');
    } catch {
      // ignore
    }
    setUser(null);
    setUserSettings(DEFAULT_USER_SETTINGS);
    setSessions([]);
    setProjects([]);
    setTeammates([]);
    setAutomations([]);
    setArtifacts([]);
    setCustomMcpServers([]);
    setStorageStatus(null);
    setQuotaAlert(null);
    setActiveSessionId(null);
    setActiveView('home');
    await refreshVaultAndCluster();
    pushToast('Account deleted', 'Your account and Cloud vault data were removed.', 'info');
  };

  const handleSelectPlan = async (plan: PlanTier) => {
    if (!user) {
      setPlansModalOpen(false);
      setAuthModalOpen(true);
      return;
    }
    if (canSyncFirestore) {
      await updateUserPlanInFirestore(user.uid, plan);
    }
    const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
    const res = await fetch('/api/auth/plan', {
      method: 'POST',
      headers,
      body: JSON.stringify({ plan }),
    });
    if (res.ok) {
      const data = (await res.json()) as { storage?: StorageQuotaStatus };
      if (data.storage) {
        setStorageStatus(data.storage);
      }
    }
    setUser({ ...user, plan });
    setQuotaAlert(null);
    pushNotification('Plan updated', `Active workspace tier is now ${plan.toUpperCase()}.`, 'artifacts');
  };

  const runSearch = async (
    queryText: string,
    existingSessionId: string | null,
    overrides?: {
      mode?: SearchMode;
      connector?: ConnectorId | null;
      speakLang?: string;
      keepAsPlainText?: boolean;
    }
  ) => {
    const trimmed = queryText.trim();
    if (!trimmed && attachments.length === 0) return;

    if (!user && isGuestChatLimitReached(guestChatCount)) {
      pushToast(
        'Batas 2 chat tamu tercapai',
        'Pengguna tanpa login dibatasi 2x chat. Silakan login untuk melanjutkan chat.',
        'warning'
      );
      setAuthModalOpen(true);
      return;
    }

    const effectiveMode = overrides?.mode ?? mode;
    const effectiveConnector = overrides?.connector !== undefined ? overrides.connector : connector;
    if (overrides?.mode) setMode(overrides.mode);
    if (overrides?.connector !== undefined) setConnector(overrides.connector);

    const primaryAtt = attachments[0];
    const defaultAttachmentPrompt = primaryAtt
      ? primaryAtt.kind === 'image'
        ? 'Analisis gambar yang saya lampirkan.'
        : primaryAtt.kind === 'video'
        ? 'Analisis isi video yang saya lampirkan.'
        : primaryAtt.kind === 'folder'
        ? 'Analisis struktur dan kode dari folder proyek yang saya lampirkan.'
        : primaryAtt.kind === 'zip'
        ? 'Bedah struktur arsitektur dan isi arsip ZIP yang saya lampirkan.'
        : 'Analisis dokumen lampiran berikut.'
      : '';
    const effectiveQuery = trimmed || defaultAttachmentPrompt;
    const effectiveAttachments = [...attachments];

    const nowIso = new Date().toISOString();
    const targetSessionId = existingSessionId || `sess-${Date.now()}`;
    const existingSession = sessionsRef.current.find((s) => s.id === targetSessionId);
    const createdFreshSession = !existingSession;

    if (!existingSession) {
      const createdSession: SessionThread = {
        id: targetSessionId,
        title: effectiveQuery.slice(0, 64),
        mode: effectiveMode,
        model,
        capability,
        projectId: activeProjectId || undefined,
        isPinned: false,
        incognito,
        messages: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const withCreated = [createdSession, ...sessionsRef.current];
      sessionsRef.current = withCreated;
      setSessions(withCreated);
    }

    setActiveSessionId(targetSessionId);
    setActiveView('thread');
    setHomeQuery('');
    setFollowUpQuery('');
    setAttachments([]);
    updateSessionStream(targetSessionId, () => ({
      ...createInitialSessionStreamState({
        sessionId: targetSessionId,
        query: effectiveQuery,
        attachments: effectiveAttachments,
        initialStep: "Connecting to perfelyniX's",
      }),
    }));

    const activeProj = projects.find((p) => p.id === activeProjectId);
    const activeTeammatesList = teammates.filter((t) => t.active);
    const activeTeammatePrompt = activeTeammatesList
      .map((t) => `Teammate (${t.name} - ${t.role}): ${t.instructions}`)
      .join('\n');
    const combinedSystemPrompt = [activeProj?.systemPrompt, activeTeammatePrompt]
      .filter(Boolean)
      .join('\n\n');

    const history = (existingSession?.messages || []).map((m) => ({
      query: m.query,
      answer: m.answer,
    }));

    abortControllersBySessionRef.current.get(targetSessionId)?.abort();
    const controller = new AbortController();
    abortControllersBySessionRef.current.set(targetSessionId, controller);

    let accAnswer = '';
    let accThoughts = '';
    let accActivities: PublicActivityItem[] = [];
    let accMedia: GeneratedMediaItem[] = [];
    let accSources: SessionMessage['sources'] = [];
    let accRelated: string[] = [];
    let accDiagram: string | undefined;
    let accSearchPlan: SearchPlan | undefined;
    let accWorkspaceActions: WorkspaceActionItem[] = [];
    let accWebImages: WebImageItem[] = [];
    let accRichBlocks: RichBlock[] = [];
    let accWorkspaceSummary: SessionMessage['workspaceSummary'] | undefined;
    const accModelMetaBox: { current: { modelUsed: string; providerUsed: string } | null } = {
      current: null,
    };
    let generatedTitle: string | undefined;
    let durationMs = 0;
    let finishedCleanly = false;
    let interruptedNote: string | undefined;

    const pushPublicActivity = (item: PublicActivityItem) => {
      const existingIdx = accActivities.findIndex((a) => a.id === item.id);
      if (existingIdx >= 0) {
        accActivities = accActivities.map((a, idx) => (idx === existingIdx ? item : a));
      } else {
        const last = accActivities[accActivities.length - 1];
        if (last && last.label === item.label && last.stage === item.stage && !item.domains?.length) {
          return;
        }
        accActivities = [...accActivities, item].slice(-24);
      }
      updateSessionStream(targetSessionId, (prev) =>
        prev ? { ...prev, activities: accActivities } : prev
      );
    };

    const consumeSseResponse = async (res: Response) => {
      if (!res.body) throw new Error('Response stream missing.');
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const rawEv of events) {
          const line = rawEv
            .split('\n')
            .find((l) => l.startsWith('data: '));
          if (!line) continue;
          const payload = JSON.parse(line.slice(6)) as {
            type: string;
            seq?: number;
            jobId?: string;
            id?: string;
            step?: string;
            text?: string;
            used?: number;
            sources?: SessionMessage['sources'];
            media?: GeneratedMediaItem;
            questions?: string[];
            svg?: string;
            durationMs?: number;
            error?: string;
            message?: string;
            partial?: boolean;
            plan?: SearchPlan;
            action?: WorkspaceActionItem;
            webImages?: WebImageItem[];
            images?: WebImageItem[];
            blocks?: RichBlock[];
            project?: WorkspaceProject;
            modelUsed?: string;
            providerUsed?: string;
            title?: string;
          };

          const existingJob = activeJobsBySessionRef.current.get(targetSessionId);
          if (typeof payload.seq === 'number' && existingJob) {
            const updatedJob = {
              ...existingJob,
              lastSeq: Math.max(existingJob.lastSeq, payload.seq),
            };
            activeJobsBySessionRef.current.set(targetSessionId, updatedJob);
            persistActiveJobMeta(updatedJob);
          }

          if (payload.type === 'job' && payload.jobId) {
            const nextJob = {
              jobId: payload.jobId,
              lastSeq: typeof payload.seq === 'number' ? payload.seq : 0,
              sessionId: targetSessionId,
              query: effectiveQuery,
            };
            activeJobsBySessionRef.current.set(targetSessionId, nextJob);
            persistActiveJobMeta(nextJob);
          } else if (payload.type === 'guest_quota' && typeof payload.used === 'number') {
            setGuestChatCount(payload.used);
            try {
              localStorage.setItem('pplx_guest_chat_count', String(payload.used));
            } catch {
              // ignore storage failure
            }
          } else if (payload.type === 'status' && payload.step) {
            const stepText = payload.step;
            updateSessionStream(targetSessionId, (prev) =>
              prev
                ? {
                    ...prev,
                    steps: prev.steps.includes(stepText)
                      ? prev.steps
                      : [...prev.steps, stepText],
                  }
                : prev
            );
            pushPublicActivity({
              id: `act-step-${stepText.toLowerCase().replace(/\W+/g, '-').slice(0, 32)}`,
              stage: mapStepToAiStatus(stepText, true, false),
              label: stepText,
              timestamp: Date.now(),
            });
          } else if (payload.type === 'search_plan' && payload.plan) {
            accSearchPlan = payload.plan;
            updateSessionStream(targetSessionId, (prev) =>
              prev ? { ...prev, searchPlan: payload.plan! } : prev
            );
            if (payload.plan.shouldSearchWeb && payload.plan.subQueries.length > 0) {
              pushPublicActivity({
                id: 'act-search-plan',
                stage: 'researching',
                label: `Menelusuri web · ${payload.plan.subQueries[0]}`,
                detail:
                  payload.plan.subQueries.length > 1
                    ? `${payload.plan.subQueries.length} kueri paralel`
                    : undefined,
                timestamp: Date.now(),
              });
            }
          } else if (payload.type === 'workspace_action' && payload.action) {
            const incoming = payload.action;
            const idx = accWorkspaceActions.findIndex((a) => a.id === incoming.id);
            if (idx >= 0) {
              accWorkspaceActions = accWorkspaceActions.map((a, i) => (i === idx ? incoming : a));
            } else {
              accWorkspaceActions = [...accWorkspaceActions, incoming];
            }
            updateSessionStream(targetSessionId, (prev) =>
              prev ? { ...prev, workspaceActions: accWorkspaceActions } : prev
            );
            pushPublicActivity({
              id: `act-wa-${incoming.id}`,
              stage: incoming.kind === 'code-exec' || incoming.kind === 'workspace' ? 'writing' : 'analyzing',
              label: incoming.title,
              detail: incoming.detail,
              timestamp: Date.now(),
            });
          } else if (
            payload.type === 'web_images' &&
            Array.isArray(payload.webImages || payload.images)
          ) {
            const incomingImages = (payload.webImages || payload.images)!;
            const seen = new Set(accWebImages.map((i) => i.url));
            const merged = [...accWebImages];
            for (const img of incomingImages) {
              if (img?.url && !seen.has(img.url)) {
                seen.add(img.url);
                merged.push(img);
              }
            }
            accWebImages = merged.slice(0, 12);
            updateSessionStream(targetSessionId, (prev) =>
              prev ? { ...prev, webImages: accWebImages } : prev
            );
            pushPublicActivity({
              id: 'act-web-images',
              stage: 'researching',
              label: `Mengumpulkan ${accWebImages.length} referensi visual`,
              timestamp: Date.now(),
            });
          } else if (payload.type === 'meta' && payload.modelUsed) {
            accModelMetaBox.current = {
              modelUsed: payload.modelUsed,
              providerUsed: payload.providerUsed || "perfelyniX's",
            };
            updateSessionStream(targetSessionId, (prev) =>
              prev ? { ...prev, modelMeta: accModelMetaBox.current } : prev
            );
          } else if (payload.type === 'title' && payload.title) {
            generatedTitle = payload.title;
            const updatedTitles = sessionsRef.current.map((s) =>
              s.id === targetSessionId ? { ...s, title: payload.title! } : s
            );
            sessionsRef.current = updatedTitles;
            setSessions(updatedTitles);
          } else if (payload.type === 'chunk' && payload.text) {
            accAnswer += payload.text;
            updateSessionStream(targetSessionId, (prev) =>
              prev ? { ...prev, answer: accAnswer } : prev
            );
          } else if (payload.type === 'replace_answer' && typeof payload.text === 'string') {
            accAnswer = payload.text;
            updateSessionStream(targetSessionId, (prev) =>
              prev ? { ...prev, answer: accAnswer } : prev
            );
          } else if (payload.type === 'thought' && payload.text) {
            accThoughts += payload.text;
            updateSessionStream(targetSessionId, (prev) =>
              prev ? { ...prev, thoughts: accThoughts } : prev
            );
          } else if (payload.type === 'replace_thoughts' && typeof payload.text === 'string') {
            accThoughts = payload.text;
            updateSessionStream(targetSessionId, (prev) =>
              prev ? { ...prev, thoughts: accThoughts } : prev
            );
          } else if (payload.type === 'media_pending' && payload.media) {
            const pendingItem: GeneratedMediaItem = {
              ...payload.media,
              status: 'generating',
            };
            const existingIdx = accMedia.findIndex((m) => m.id === pendingItem.id);
            accMedia =
              existingIdx >= 0
                ? accMedia.map((m, i) => (i === existingIdx ? pendingItem : m))
                : [...accMedia, pendingItem];
            updateSessionStream(targetSessionId, (prev) =>
              prev ? { ...prev, media: accMedia } : prev
            );
            pushPublicActivity({
              id: `act-media-${pendingItem.id}`,
              stage: 'writing',
              label: `Merender media (${pendingItem.model})`,
              timestamp: Date.now(),
            });
          } else if (payload.type === 'media' && payload.media) {
            const readyItem: GeneratedMediaItem = {
              ...payload.media,
              status: payload.media.status || 'ready',
            };
            const existingIdx = accMedia.findIndex((m) => m.id === readyItem.id);
            accMedia =
              existingIdx >= 0
                ? accMedia.map((m, i) => (i === existingIdx ? readyItem : m))
                : [...accMedia, readyItem];
            updateSessionStream(targetSessionId, (prev) =>
              prev ? { ...prev, media: accMedia } : prev
            );
          } else if (payload.type === 'media_error' && payload.id) {
            accMedia = accMedia.map((m) =>
              m.id === payload.id
                ? {
                    ...m,
                    status: 'error',
                    errorMessage: payload.error || 'Gagal memuat media dari web scrape.',
                  }
                : m
            );
            updateSessionStream(targetSessionId, (prev) =>
              prev ? { ...prev, media: accMedia } : prev
            );
          } else if (payload.type === 'rich_blocks' && Array.isArray(payload.blocks)) {
            accRichBlocks = payload.blocks;
            updateSessionStream(targetSessionId, (prev) =>
              prev ? { ...prev, richBlocks: accRichBlocks } : prev
            );
          } else if (payload.type === 'workspace_project' && payload.project) {
            const incomingProject = payload.project;
            accWorkspaceSummary = {
              projectId: incomingProject.id,
              projectName: incomingProject.name,
              editedCount: incomingProject.editedFilesCount || incomingProject.files.length,
              readCount: incomingProject.readFilesCount || incomingProject.files.length,
            };
            const withWorkspace = sessionsRef.current.map((s) =>
              s.id === targetSessionId ? { ...s, workspace: incomingProject } : s
            );
            sessionsRef.current = withWorkspace;
            setSessions(withWorkspace);
            setWorkspacePaneOpen(true);
          } else if (payload.type === 'sources' && payload.sources) {
            accSources = payload.sources;
            updateSessionStream(targetSessionId, (prev) =>
              prev ? { ...prev, sources: accSources } : prev
            );
            pushPublicActivity({
              id: 'act-sources',
              stage: 'researching',
              label: `Telah membaca ${payload.sources.length} sumber web`,
              sourceCount: payload.sources.length,
              domains: payload.sources.slice(0, 6).map((s) => s.domain),
              timestamp: Date.now(),
            });
          } else if (payload.type === 'diagram' && payload.svg) {
            accDiagram = payload.svg;
            pushPublicActivity({
              id: 'act-diagram',
              stage: 'writing',
              label: 'Menyusun diagram skematik',
              timestamp: Date.now(),
            });
          } else if (payload.type === 'related' && payload.questions) {
            accRelated = payload.questions;
          } else if (payload.type === 'partial_interrupted') {
            interruptedNote = sanitizeCalmInterruptionText(payload.message);
          } else if (payload.type === 'done') {
            durationMs = payload.durationMs || 0;
            finishedCleanly = true;
          } else if (payload.type === 'error') {
            finishedCleanly = true;
            throw new Error(sanitizeCalmInterruptionText(payload.error));
          }
        }
      }
    };

    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const response = await fetch('/api/search', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          query: effectiveQuery,
          mode: effectiveMode,
          model,
          capability,
          effort,
          connector: effectiveConnector || 'web',
          history,
          projectSystemPrompt: combinedSystemPrompt,
          activeTeammates: activeTeammatesList.map((t) => ({
            id: t.id,
            name: t.name,
            role: t.role,
            instructions: t.instructions,
          })),
          activeWorkspace: existingSession?.workspace || null,
          attachments: effectiveAttachments,
          userSettings,
        }),
        signal: controller.signal,
      });

      if (response.status === 401) {
        const errData = (await response.json().catch(() => ({}))) as {
          error?: string;
          message?: string;
          used?: number;
        };
        if (typeof errData.used === 'number') {
          setGuestChatCount(errData.used);
          try {
            localStorage.setItem('pplx_guest_chat_count', String(errData.used));
          } catch {
            // ignore storage failure
          }
        }
        if (createdFreshSession) {
          const rolledBack = sessionsRef.current.filter((s) => s.id !== targetSessionId);
          sessionsRef.current = rolledBack;
          setSessions(rolledBack);
          setActiveSessionId(null);
          setActiveView('home');
        }
        setStreamStatesBySessionId((prev) => clearSessionStreamState(prev, targetSessionId));
        pushToast(
          'Login diperlukan',
          errData.message || 'Batas 2 chat tamu telah habis. Silakan login untuk melanjutkan.',
          'warning'
        );
        setAuthModalOpen(true);
        return;
      }

      if (!response.ok || !response.body) {
        const errText = await response.text();
        throw new Error(sanitizeCalmInterruptionText(errText || 'Permintaan belum dapat diproses.'));
      }

      await consumeSseResponse(response);

      // Transparent automatic reconnect if SSE dropped mid-job before 'done'
      let resumeAttempt = 0;
      while (
        !finishedCleanly &&
        !controller.signal.aborted &&
        activeJobsBySessionRef.current.get(targetSessionId)?.jobId &&
        resumeAttempt < 3
      ) {
        resumeAttempt++;
        await new Promise((r) => setTimeout(r, 1200));
        if (controller.signal.aborted) break;
        const jobSnapshot = activeJobsBySessionRef.current.get(targetSessionId);
        if (!jobSnapshot) break;
        const resumeHeaders = await getAuthHeaders();
        const resumeRes = await fetch(
          `/api/search/${encodeURIComponent(jobSnapshot.jobId)}/events?afterSeq=${jobSnapshot.lastSeq}`,
          { headers: resumeHeaders, signal: controller.signal }
        );
        if (!resumeRes.ok) break;
        await consumeSseResponse(resumeRes);
      }

      persistActiveJobMeta(null);
      activeJobsBySessionRef.current.delete(targetSessionId);

      const settledMedia = accMedia.filter(
        (m) => m.status !== 'generating' || Boolean(m.dataUrl) || Boolean(m.videoUrl)
      );

      const finalMsg: SessionMessage = {
        id: `msg-${Date.now()}`,
        sessionId: targetSessionId,
        query: effectiveQuery,
        answer: accAnswer,
        thoughts: accThoughts.trim() || undefined,
        publicActivities: accActivities.length > 0 ? accActivities : undefined,
        generatedMedia: settledMedia.length > 0 ? settledMedia : undefined,
        webImages: accWebImages.length > 0 ? accWebImages : undefined,
        richBlocks: accRichBlocks.length > 0 ? accRichBlocks : undefined,
        searchPlan: accSearchPlan,
        workspaceActions: accWorkspaceActions.length > 0 ? accWorkspaceActions : undefined,
        workspaceSummary: accWorkspaceSummary,
        attachments: effectiveAttachments.length > 0 ? effectiveAttachments : undefined,
        mode: effectiveMode,
        model,
        capability,
        modelUsed: accModelMetaBox.current?.modelUsed,
        providerUsed: accModelMetaBox.current?.providerUsed,
        connector: effectiveConnector || 'web',
        durationMs,
        feedback: 'none',
        sources: accSources,
        relatedQuestions: accRelated,
        diagramSvg: accDiagram,
        ...(interruptedNote ? { interrupted: true, interruptionNote: interruptedNote } : {}),
        createdAt: new Date().toISOString(),
      };

      const completedAt = new Date().toISOString();
      let updatedSessionSnapshot: SessionThread | null = null;
      const nextSessionsSnapshot = sessionsRef.current.map((s) => {
        if (s.id !== targetSessionId) return s;
        updatedSessionSnapshot = {
          ...s,
          title: generatedTitle || s.title,
          updatedAt: completedAt,
          messages: [...s.messages, finalMsg],
        };
        return updatedSessionSnapshot;
      });
      sessionsRef.current = nextSessionsSnapshot;
      setSessions(nextSessionsSnapshot);
      setStreamStatesBySessionId((prev) => clearSessionStreamState(prev, targetSessionId));

      if (canSyncFirestore && user && !incognito && updatedSessionSnapshot) {
        saveSessionAndMessageToFirestore(user.uid, updatedSessionSnapshot, finalMsg).catch(
          (err) => console.error('Firestore session save failed:', err)
        );
      }
      if (!incognito) {
        syncWorkspaceNow(nextSessionsSnapshot).catch(() => {});
      }
      playCompletionChime();

      if (overrides?.speakLang && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const spokenText = accAnswer.replace(/\[[^\]]*\]|\*\*|`|#|>|\n+/g, ' ').trim().slice(0, 320);
          if (spokenText) {
            const utter = new SpeechSynthesisUtterance(spokenText);
            utter.lang = overrides.speakLang;
            window.speechSynthesis.speak(utter);
          }
        } catch {
          // ignore speech synthesis availability errors
        }
      }
    } catch (err) {
      persistActiveJobMeta(null);
      activeJobsBySessionRef.current.delete(targetSessionId);
      const isAbort = (err as { name?: string })?.name === 'AbortError';
      const calmReason = isAbort
        ? 'Dihentikan oleh pengguna — progres sejauh ini tetap disimpan.'
        : sanitizeCalmInterruptionText(
            err instanceof Error ? err.message : 'Koneksi analisis sempat jeda.'
          );

      const partialMsg = commitPartialStreamToMessage({
        sessionId: targetSessionId,
        query: effectiveQuery,
        answer: accAnswer,
        thoughts: accThoughts,
        activities: accActivities,
        media: accMedia,
        webImages: accWebImages,
        richBlocks: accRichBlocks,
        searchPlan: accSearchPlan,
        workspaceActions: accWorkspaceActions,
        workspaceSummary: accWorkspaceSummary,
        attachments: effectiveAttachments,
        mode: effectiveMode,
        model,
        capability,
        modelUsed: accModelMetaBox.current?.modelUsed,
        providerUsed: accModelMetaBox.current?.providerUsed,
        connector: effectiveConnector || 'web',
        sources: accSources,
        interruptionNote: calmReason,
      });

      if (partialMsg) {
        const snapshotWithPartial = sessionsRef.current.map((s) =>
          s.id === targetSessionId ? { ...s, messages: [...s.messages, partialMsg] } : s
        );
        sessionsRef.current = snapshotWithPartial;
        setSessions(snapshotWithPartial);
        if (!incognito) {
          syncWorkspaceNow(snapshotWithPartial).catch(() => {});
        }
        setStreamStatesBySessionId((prev) => clearSessionStreamState(prev, targetSessionId));
      } else if (isAbort) {
        setStreamStatesBySessionId((prev) => clearSessionStreamState(prev, targetSessionId));
      } else {
        updateSessionStream(targetSessionId, (prev) =>
          prev
            ? {
                ...prev,
                isStreaming: false,
                interrupted: true,
                error: calmReason,
              }
            : prev
        );
      }
    } finally {
      abortControllersBySessionRef.current.delete(targetSessionId);
    }
  };

  const activeSession = sessions.find((s) => s.id === activeSessionId) || null;

  const handleUpdateWorkspace = useCallback(
    (updated: WorkspaceProject) => {
      if (!activeSessionId) return;
      const nextSessions = sessionsRef.current.map((s) =>
        s.id === activeSessionId
          ? { ...s, workspace: updated, updatedAt: new Date().toISOString() }
          : s
      );
      sessionsRef.current = nextSessions;
      setSessions(nextSessions);
      if (!incognito) {
        syncWorkspaceNow(nextSessions).catch(() => {});
      }
    },
    [activeSessionId, incognito, syncWorkspaceNow]
  );

  const handleOpenWorkspaceStarter = useCallback(() => {
    if (!activeSession) return;
    if (!activeSession.workspace) {
      const starter = createStarterWorkspaceProject(activeSession.title || 'LYNIX Workspace');
      handleUpdateWorkspace(starter);
    }
    setWorkspacePaneOpen(true);
  }, [activeSession, handleUpdateWorkspace]);

  const handleOpenCodeInWorkspace = useCallback(
    (block: RichCodeBlock) => {
      if (!activeSession) return;
      const base =
        activeSession.workspace ||
        createStarterWorkspaceProject(
          block.title || activeSession.title || 'Workspace Code',
          block.language === 'html' ? block.code : undefined
        );
      const extMap: Record<string, string> = {
        html: 'html',
        css: 'css',
        javascript: 'js',
        typescript: 'ts',
        json: 'json',
        markdown: 'md',
      };
      const ext = extMap[block.language.toLowerCase()] || 'txt';
      const targetPath =
        block.filename ||
        (block.language.toLowerCase() === 'html'
          ? 'index.html'
          : `snippet-${Date.now().toString(36).slice(-4)}.${ext}`);
      const lang: WorkspaceProject['files'][number]['language'] =
        block.language === 'html' ||
        block.language === 'css' ||
        block.language === 'javascript' ||
        block.language === 'typescript' ||
        block.language === 'json' ||
        block.language === 'markdown'
          ? block.language
          : 'text';
      const existsIdx = base.files.findIndex((f) => f.path === targetPath);
      const nextFiles =
        existsIdx >= 0
          ? base.files.map((f, idx) =>
              idx === existsIdx ? { ...f, language: lang, content: block.code } : f
            )
          : [{ path: targetPath, language: lang, content: block.code }, ...base.files];

      handleUpdateWorkspace({
        ...base,
        files: nextFiles,
        editedFilesCount: (base.editedFilesCount || 0) + 1,
        versions: [
          {
            id: `ver-${Date.now()}`,
            label: `Import ${targetPath}`,
            timestamp: new Date().toISOString(),
            files: nextFiles,
          },
          ...(base.versions || []),
        ].slice(0, 15),
      });
      setWorkspacePaneOpen(true);
    },
    [activeSession, handleUpdateWorkspace]
  );

  const handleCreateWorkspaceTab = useCallback(() => {
    if (!activeSession) return;
    const starter = createStarterWorkspaceProject(`${activeSession.title || 'LYNIX'} · Varian`);
    handleUpdateWorkspace(starter);
    setWorkspacePaneOpen(true);
    pushToast('Tab workspace baru dibuat', 'Proyek starter baru siap dikustomisasi.', 'info');
  }, [activeSession, handleUpdateWorkspace, pushToast]);

  const handleDuplicateWorkspaceToNewTask = useCallback(
    (proj: WorkspaceProject) => {
      const nowIso = new Date().toISOString();
      const newId = `sess-ws-${Date.now()}`;
      const cloned: WorkspaceProject = {
        ...proj,
        id: `ws-${Date.now()}`,
        name: `${proj.name} (Salinan)`,
        published: false,
      };
      const newThread: SessionThread = {
        id: newId,
        title: cloned.name,
        mode: 'computer',
        model,
        capability,
        isPinned: false,
        incognito,
        workspace: cloned,
        messages: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const next = [newThread, ...sessionsRef.current];
      sessionsRef.current = next;
      setSessions(next);
      setActiveSessionId(newId);
      setActiveView('thread');
      setWorkspacePaneOpen(true);
      if (!incognito) syncWorkspaceNow(next).catch(() => {});
      pushToast('Tugas baru dibuat', `"${cloned.name}" siap dilanjutkan.`, 'success');
    },
    [model, capability, incognito, syncWorkspaceNow, pushToast]
  );

  const handleEditElementWithAi = useCallback(
    async (
      proj: WorkspaceProject,
      selectedEl: ElementInspectorSelection | null,
      instruction: string
    ): Promise<{ project: WorkspaceProject; summary: string }> => {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/workspace/edit-element', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          project: proj,
          selectedElement: selectedEl,
          instruction,
          model,
        }),
      });
      const data = (await res.json()) as {
        project?: WorkspaceProject;
        summary?: string;
        error?: string;
      };
      if (!res.ok || !data.project) {
        throw new Error(data.error || 'Gagal menerapkan perubahan AI pada workspace.');
      }
      handleUpdateWorkspace(data.project);
      return {
        project: data.project,
        summary: data.summary || 'Perubahan visual diterapkan.',
      };
    },
    [getAuthHeaders, model, handleUpdateWorkspace]
  );

  const handleRetryMedia = useCallback(
    async (item: GeneratedMediaItem) => {
      try {
        const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
        const res = await fetch('/api/media/retry-image', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            prompt: item.prompt,
            model: 'scrape-flux',
          }),
        });
        const data = (await res.json()) as {
          dataUrl?: string;
          model?: string;
          provider?: string;
          error?: string;
        };
        if (!res.ok || !data.dataUrl) {
          throw new Error(data.error || 'Gagal membuat ulang gambar AI.');
        }

        const applyUpdate = (m: GeneratedMediaItem): GeneratedMediaItem =>
          m.id === item.id
            ? {
                ...m,
                status: 'ready',
                dataUrl: data.dataUrl,
                model: data.model || m.model,
                provider: data.provider || m.provider,
                errorMessage: undefined,
              }
            : m;

        setStreamStatesBySessionId((prev) => {
          let changed = false;
          const next: Record<string, SessionStreamState> = {};
          for (const [sid, entry] of Object.entries(prev)) {
            if (entry.media.some((m) => m.id === item.id)) {
              changed = true;
              next[sid] = { ...entry, media: entry.media.map(applyUpdate) };
            } else {
              next[sid] = entry;
            }
          }
          return changed ? next : prev;
        });
        const nextSessions = sessionsRef.current.map((s) => ({
          ...s,
          messages: s.messages.map((msg) =>
            msg.generatedMedia
              ? { ...msg, generatedMedia: msg.generatedMedia.map(applyUpdate) }
              : msg
          ),
        }));
        sessionsRef.current = nextSessions;
        setSessions(nextSessions);
        if (!incognito) syncWorkspaceNow(nextSessions).catch(() => {});
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal membuat ulang gambar AI.';
        pushToast('Retry gambar gagal', msg, 'error');
      }
    },
    [getAuthHeaders, incognito, syncWorkspaceNow, pushToast]
  );

  const handleFeedback = async (messageId: string, feedback: 'up' | 'down') => {
    if (!activeSession) return;
    const nextFeedback =
      activeSession.messages.find((m) => m.id === messageId)?.feedback === feedback
        ? 'none'
        : feedback;

    setSessions((prev) =>
      prev.map((s) =>
        s.id !== activeSession.id
          ? s
          : {
              ...s,
              messages: s.messages.map((m) =>
                m.id === messageId ? { ...m, feedback: nextFeedback } : m
              ),
            }
      )
    );

    if (canSyncFirestore && user && !activeSession.incognito) {
      updateMessageFeedbackInFirestore(user.uid, activeSession.id, messageId, nextFeedback).catch(
        () => {}
      );
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    if (activeSessionId === sessionId) {
      setActiveSessionId(null);
      setActiveView('home');
    }
    if (canSyncFirestore && user) {
      deleteSessionInFirestore(user.uid, sessionId).catch(() => {});
    }
  };

  const handleTogglePinSession = async (sessionId: string) => {
    const target = sessions.find((s) => s.id === sessionId);
    if (!target) return;
    const nextPinned = !target.isPinned;
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, isPinned: nextPinned } : s))
    );
    if (canSyncFirestore && user && !target.incognito) {
      toggleSessionPinInFirestore(user.uid, sessionId, nextPinned).catch(() => {});
    }
  };

  const handleUpdateSessionTitle = async (sessionId: string, title: string) => {
    const clean = title.trim();
    if (!clean) return;
    const next = sessionsRef.current.map((s) =>
      s.id === sessionId ? { ...s, title: clean, updatedAt: new Date().toISOString() } : s
    );
    sessionsRef.current = next;
    setSessions(next);
    if (!incognito) syncWorkspaceNow(next).catch(() => {});
  };

  const handleAssignSessionProject = async (sessionId: string, projectId: string | undefined) => {
    const next = sessionsRef.current.map((s) =>
      s.id === sessionId ? { ...s, projectId, updatedAt: new Date().toISOString() } : s
    );
    sessionsRef.current = next;
    setSessions(next);
    if (!incognito) syncWorkspaceNow(next).catch(() => {});
  };

  const handleCreateProject = async (name: string, description: string, systemPrompt: string) => {
    const item: ProjectItem = {
      id: `proj-${Date.now()}`,
      name,
      description,
      systemPrompt,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const nextProjects = [item, ...projects];
    setProjects(nextProjects);
    setActiveProjectId(item.id);
    if (canSyncFirestore && user) {
      await saveProjectToFirestore(user.uid, item).catch(() => {});
    }
    syncWorkspaceNow(sessionsRef.current, nextProjects, teammates, automations).catch(() => {});
  };

  const handleUpdateProject = async (projectId: string, patch: Partial<ProjectItem>) => {
    let updatedItem: ProjectItem | null = null;
    const nextProjects = projects.map((p) => {
      if (p.id !== projectId) return p;
      updatedItem = { ...p, ...patch, updatedAt: new Date().toISOString() };
      return updatedItem;
    });
    setProjects(nextProjects);
    if (updatedItem && canSyncFirestore && user) {
      await saveProjectToFirestore(user.uid, updatedItem).catch(() => {});
    }
    syncWorkspaceNow(sessionsRef.current, nextProjects, teammates, automations).catch(() => {});
  };

  const handleDeleteProject = async (projectId: string) => {
    const nextProjects = projects.filter((p) => p.id !== projectId);
    setProjects(nextProjects);
    if (activeProjectId === projectId) {
      setActiveProjectId(null);
    }
    if (canSyncFirestore && user) {
      deleteProjectInFirestore(user.uid, projectId).catch(() => {});
    }
    syncWorkspaceNow(sessionsRef.current, nextProjects, teammates, automations).catch(() => {});
  };

  const handleCreateTeammate = async (
    name: string,
    role: string,
    instructions: string,
    extra?: Partial<TeammateDraftPayload>
  ) => {
    const nowIso = new Date().toISOString();
    const item: TeammateItem = {
      id: `tm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      role,
      instructions,
      avatarType: extra?.avatarType,
      avatarSeed: extra?.avatarSeed,
      accentColor: extra?.accentColor,
      avatarImageUrl: extra?.avatarImageUrl,
      category: extra?.category,
      tagline: extra?.tagline,
      starterPrompts: extra?.starterPrompts,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const nextList = [item, ...teammates];
    setTeammates(nextList);
    if (canSyncFirestore && user) {
      await saveTeammateToFirestore(user.uid, item);
    }
    syncWorkspaceNow(sessionsRef.current, projects, nextList, automations).catch(() => {});
    pushToast('Bot siap digunakan', `${item.name} ditambahkan ke daftar Teammates Anda.`, 'info');
  };

  const handleSaveTeammate = async (id: string, payload: TeammateDraftPayload) => {
    const nowIso = new Date().toISOString();
    let updatedItem: TeammateItem | null = null;
    const nextList = teammates.map((t) => {
      if (t.id !== id) return t;
      updatedItem = {
        ...t,
        name: payload.name,
        role: payload.role,
        instructions: payload.instructions,
        avatarType: payload.avatarType,
        avatarSeed: payload.avatarSeed,
        accentColor: payload.accentColor,
        avatarImageUrl: payload.avatarImageUrl,
        category: payload.category,
        tagline: payload.tagline,
        starterPrompts: payload.starterPrompts,
        updatedAt: nowIso,
      };
      return updatedItem;
    });
    setTeammates(nextList);
    if (updatedItem && canSyncFirestore && user) {
      await saveTeammateToFirestore(user.uid, updatedItem);
    }
    syncWorkspaceNow(sessionsRef.current, projects, nextList, automations).catch(() => {});
    pushToast('Bot diperbarui', `Perubahan pada ${payload.name} telah disimpan.`, 'info');
  };

  const handleCloneTemplate = async (tpl: TeammateBotTemplate) => {
    const nowIso = new Date().toISOString();
    const existingCopies = teammates.filter((t) => t.templateId === tpl.id).length;
    const suffix = existingCopies > 0 ? ` #${existingCopies + 1}` : '';
    const item: TeammateItem = {
      id: `tm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${tpl.name}${suffix}`,
      role: tpl.role,
      instructions: tpl.instructions,
      avatarType: tpl.avatarType,
      avatarSeed: tpl.avatarSeed + existingCopies * 13,
      accentColor: tpl.accentColor,
      category: tpl.category,
      tagline: tpl.tagline,
      starterPrompts: [...tpl.starterPrompts],
      templateId: tpl.id,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const nextList = [item, ...teammates];
    setTeammates(nextList);
    if (canSyncFirestore && user) {
      saveTeammateToFirestore(user.uid, item).catch(() => {});
    }
    syncWorkspaceNow(sessionsRef.current, projects, nextList, automations).catch(() => {});
    pushToast('Template disalin', `${item.name} telah disalin ke tim Anda.`, 'info');
  };

  const handleDuplicateTeammate = async (tm: TeammateItem) => {
    const nowIso = new Date().toISOString();
    const item: TeammateItem = {
      ...tm,
      id: `tm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${tm.name} (Copy)`,
      avatarSeed: ((tm.avatarSeed || 17) + 41) % 997,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const nextList = [item, ...teammates];
    setTeammates(nextList);
    if (canSyncFirestore && user) {
      saveTeammateToFirestore(user.uid, item).catch(() => {});
    }
    syncWorkspaceNow(sessionsRef.current, projects, nextList, automations).catch(() => {});
    pushToast('Bot diduplikasi', `${item.name} siap disesuaikan.`, 'info');
  };

  const handleDeleteTeammate = (id: string) => {
    const target = teammates.find((t) => t.id === id);
    const nextList = teammates.filter((t) => t.id !== id);
    setTeammates(nextList);
    if (canSyncFirestore && user) {
      deleteTeammateInFirestore(user.uid, id).catch(() => {});
    }
    syncWorkspaceNow(sessionsRef.current, projects, nextList, automations).catch(() => {});
    if (target) {
      pushToast('Bot dihapus', `${target.name} dihapus dari daftar Teammates.`, 'info');
    }
  };

  const handleToggleTeammate = (id: string) => {
    setTeammates((prev) => {
      const next = prev.map((t) => {
        if (t.id !== id) return t;
        const updated = { ...t, active: !t.active, updatedAt: new Date().toISOString() };
        if (canSyncFirestore && user) {
          saveTeammateToFirestore(user.uid, updated).catch(() => {});
        }
        return updated;
      });
      syncWorkspaceNow(sessionsRef.current, projects, next, automations).catch(() => {});
      return next;
    });
  };

  const handleRunTeammate = async (teammate: TeammateItem, customTaskPrompt?: string) => {
    if (!requireAuthForFeature('Teammates')) return;
    pushToast('Running Teammate', `${teammate.name} (${teammate.role}) sedang bekerja…`, 'info');
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const taskPrompt =
        customTaskPrompt?.trim() ||
        `Execute specialist briefing and actionable deliverables as ${teammate.name} (${teammate.role}).`;
      const res = await fetch('/api/teammates/run', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: teammate.name,
          role: teammate.role,
          instructions: teammate.instructions,
          taskPrompt,
          model,
        }),
      });
      const data = (await res.json()) as {
        output?: string;
        answer?: string;
        sources?: SessionMessage['sources'];
        modelUsed?: string;
        providerUsed?: string;
        durationMs?: number;
        error?: string;
      };
      const resolvedAnswer = data.output || data.answer || '';
      if (!res.ok || !resolvedAnswer) {
        throw new Error(data.error || 'Teammate execution failed.');
      }

      const nowIso = new Date().toISOString();
      const sessionId = `sess-tm-${Date.now()}`;
      const msg: SessionMessage = {
        id: `msg-${Date.now()}`,
        sessionId,
        query: `[Teammate · ${teammate.name}] ${customTaskPrompt?.trim() || teammate.role}`,
        answer: resolvedAnswer,
        mode: 'computer',
        model,
        capability: 'auto',
        modelUsed: data.modelUsed,
        providerUsed: data.providerUsed,
        connector: 'web',
        durationMs: data.durationMs,
        feedback: 'none',
        sources: data.sources || [],
        relatedQuestions: [],
        createdAt: nowIso,
      };
      const newThread: SessionThread = {
        id: sessionId,
        title: `${teammate.name} · ${teammate.role}`.slice(0, 54),
        mode: 'computer',
        model,
        capability: 'auto',
        isPinned: false,
        incognito: false,
        messages: [msg],
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const nextSessions = [newThread, ...sessionsRef.current];
      sessionsRef.current = nextSessions;
      setSessions(nextSessions);
      setActiveSessionId(sessionId);
      setActiveView('thread');

      if (canSyncFirestore && user) {
        saveSessionAndMessageToFirestore(user.uid, newThread, msg).catch(() => {});
      }
      syncWorkspaceNow(nextSessions).catch(() => {});
      playCompletionChime();
      pushNotification(`Teammate ${teammate.name} selesai`, 'Hasil brief teammate siap dibaca.', 'thread');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menjalankan Teammate.';
      pushToast('Teammate error', msg, 'error');
    }
  };

  const handleCreateAutomation = async (
    title: string,
    prompt: string,
    cadence: 'hourly' | 'daily' | 'weekly'
  ) => {
    const item: AutomationItem = {
      id: `auto-${Date.now()}`,
      title,
      prompt,
      cadence,
      enabled: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setAutomations((prev) => [item, ...prev]);
    if (canSyncFirestore && user) {
      await saveAutomationToFirestore(user.uid, item);
    }
  };

  const handleToggleAutomation = (id: string) => {
    setAutomations((prev) =>
      prev.map((a) => {
        if (a.id !== id) return a;
        const updated = { ...a, enabled: !a.enabled, updatedAt: new Date().toISOString() };
        if (canSyncFirestore && user) {
          saveAutomationToFirestore(user.uid, updated).catch(() => {});
        }
        return updated;
      })
    );
  };

  const handleRunAutomation = async (id: string) => {
    const target = automations.find((a) => a.id === id);
    if (!target) return;
    const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
    const res = await fetch('/api/automations/run', {
      method: 'POST',
      headers,
      body: JSON.stringify({ prompt: target.prompt }),
    });
    const data = (await res.json()) as { output?: string; error?: string };
    if (!res.ok) throw new Error(data.error || 'Automation failed');

    setAutomations((prev) =>
      prev.map((a) => {
        if (a.id !== id) return a;
        const updated = {
          ...a,
          lastOutput: data.output || '',
          updatedAt: new Date().toISOString(),
        };
        if (canSyncFirestore && user) {
          saveAutomationToFirestore(user.uid, updated).catch(() => {});
        }
        return updated;
      })
    );
    pushNotification(`Automation finished: ${target.title}`, 'Briefing output is ready to inspect.', 'automations');
  };

  const saveArtifactToVault = async (input: {
    id?: string;
    title: string;
    kind: ArtifactItem['kind'];
    content: string;
    sizeBytes?: number;
    sessionId?: string;
  }): Promise<boolean> => {
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/artifacts', {
        method: 'POST',
        headers,
        body: JSON.stringify(input),
      });
      const data = (await res.json()) as {
        artifact?: ArtifactItem;
        storage?: StorageQuotaStatus;
        error?: string;
        message?: string;
      };
      if (data.storage) {
        setStorageStatus(data.storage);
      }

      if (res.status === 413 || data.error === 'QUOTA_EXCEEDED') {
        const msg =
          data.message ||
          'Penyimpanan Cloud 512 MB penuh. Hapus artifact lama terlebih dahulu atau upgrade plan untuk kapasitas lebih besar.';
        setQuotaAlert(msg);
        pushNotification('Storage Quota Exceeded (512 MB)', msg, 'artifacts');
        setActiveView('artifacts');
        return false;
      }

      if (!res.ok || !data.artifact) {
        throw new Error(data.error || 'Failed to save artifact.');
      }

      const savedArtifact = data.artifact;
      setQuotaAlert(null);
      setArtifacts((prev) => [savedArtifact, ...prev.filter((a) => a.id !== savedArtifact.id)]);

      if (canSyncFirestore && user && savedArtifact.content.length < 75000) {
        saveArtifactToFirestore(user.uid, savedArtifact).catch(() => {});
      }

      pushNotification('Artifact saved', `Saved "${savedArtifact.title}" to your Cloud vault.`, 'artifacts');
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed saving artifact to Cloud vault.';
      pushNotification('Artifact error', msg, 'artifacts');
      return false;
    }
  };

  const handleSaveDiagramArtifact = async (title: string, svg: string, sessionId: string) => {
    await saveArtifactToVault({
      title,
      kind: 'diagram',
      content: svg,
      sessionId,
    });
  };

  const handleSaveTextArtifact = async (title: string, content: string, sessionId: string) => {
    await saveArtifactToVault({
      title,
      kind: 'document',
      content,
      sessionId,
    });
  };

  const handleUpdateArtifactMeta = async (
    id: string,
    patch: { title?: string; comments?: ArtifactCommentItem[] }
  ) => {
    setArtifacts((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`/api/artifacts/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const data = (await res.json()) as { artifact?: ArtifactItem };
        if (data.artifact) {
          setArtifacts((prev) => prev.map((a) => (a.id === id ? data.artifact! : a)));
        }
      }
    } catch {
      // optimistic UI kept
    }
  };

  const handleDeleteArtifact = async (id: string) => {
    setArtifacts((prev) => prev.filter((a) => a.id !== id));
    if (canSyncFirestore && user) {
      deleteArtifactInFirestore(user.uid, id).catch(() => {});
    }
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/artifacts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
      if (res.ok) {
        const data = (await res.json()) as { storage?: StorageQuotaStatus };
        if (data.storage) {
          setStorageStatus(data.storage);
          if (data.storage.usedBytes < data.storage.quotaBytes) {
            setQuotaAlert(null);
          }
        }
      }
    } catch {
      // non-blocking cleanup
    }
  };

  const handleCreateShareLink = async (msg: SessionMessage): Promise<string | null> => {
    if (!canSyncFirestore || !user) return null;
    const shareId = `s_${Date.now().toString(36)}`;
    await createSharedSnapshotInFirestore(user.uid, shareId, msg);
    return `${window.location.origin}/?share=${shareId}`;
  };

  const togglePlugin = async (id: string) => {
    const current = plugins.find((p) => p.id === id);
    const nextEnabled = !(current?.enabled ?? false);
    setPlugins((prev) =>
      prev.map((p) => (p.id === id ? { ...p, enabled: nextEnabled } : p))
    );
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`/api/plugins/${encodeURIComponent(id)}/config`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ enabled: nextEnabled }),
      });
      if (res.ok) {
        const data = (await res.json()) as { plugin?: PluginConnectionState };
        if (data.plugin) {
          setPluginStates((prev) => ({
            ...prev,
            [id]: { ...prev[id], ...data.plugin! },
          }));
        }
      }
    } catch {
      // keep optimistic toggle
    }
  };

  const handleTestPlugin = async (id: string) => {
    const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
    const res = await fetch(`/api/plugins/${encodeURIComponent(id)}/test`, {
      method: 'POST',
      headers,
      body: JSON.stringify({}),
    });
    const data = (await res.json()) as { state?: PluginConnectionState; error?: string };
    if (data.state) {
      const liveState = data.state;
      setPluginStates((prev) => ({ ...prev, [id]: liveState }));
      setPlugins((prev) =>
        prev.map((p) =>
          p.id === id
            ? {
                ...p,
                connected: liveState.connected,
                latencyMs: liveState.latencyMs,
                endpointLabel: liveState.endpointLabel,
              }
            : p
        )
      );
      pushNotification(
        `${liveState.name}: ${liveState.connected ? 'Live' : 'Error'}`,
        liveState.statusText,
        'plugins'
      );
    }
  };

  const handleSavePluginConfig = async (
    id: string,
    cfg: { customEndpoint?: string; apiToken?: string }
  ) => {
    const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
    const res = await fetch(`/api/plugins/${encodeURIComponent(id)}/config`, {
      method: 'POST',
      headers,
      body: JSON.stringify(cfg),
    });
    const data = (await res.json()) as { plugin?: PluginConnectionState; error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Failed to save connector settings.');
    }
    if (data.plugin) {
      const updated = data.plugin;
      setPluginStates((prev) => ({
        ...prev,
        [id]: { ...prev[id], ...updated },
      }));
      setPlugins((prev) =>
        prev.map((p) => (p.id === id ? { ...p, endpointLabel: updated.endpointLabel } : p))
      );
    }
    await handleTestPlugin(id);
  };

  const handleSaveCustomMcp = async (payload: {
    name: string;
    endpointUrl: string;
    transport: 'http' | 'sse';
    apiToken?: string;
  }) => {
    const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
    const res = await fetch('/api/mcp/servers', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { server?: CustomMcpServerItem; error?: string };
    if (!res.ok || !data.server) {
      throw new Error(data.error || 'Failed saving MCP server.');
    }
    const saved = data.server;
    setCustomMcpServers((prev) => [saved, ...prev.filter((s) => s.id !== saved.id)]);
    pushNotification(
      `MCP: ${saved.name}`,
      saved.statusText || (saved.connected ? 'Handshake succeeded' : 'Saved configuration'),
      'plugins'
    );
  };

  const handleToggleCustomMcp = async (id: string, enabled: boolean) => {
    setCustomMcpServers((prev) => prev.map((s) => (s.id === id ? { ...s, enabled } : s)));
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/mcp/servers', {
        method: 'POST',
        headers,
        body: JSON.stringify({ id, enabled }),
      });
      if (res.ok) {
        const data = (await res.json()) as { server?: CustomMcpServerItem };
        if (data.server) {
          setCustomMcpServers((prev) =>
            prev.map((s) => (s.id === id ? data.server! : s))
          );
        }
      }
    } catch {
      // keep optimistic toggle
    }
  };

  const handleTestCustomMcp = async (id: string) => {
    const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
    const res = await fetch(`/api/mcp/servers/${encodeURIComponent(id)}/test`, {
      method: 'POST',
      headers,
      body: JSON.stringify({}),
    });
    const data = (await res.json()) as { server?: CustomMcpServerItem; error?: string };
    if (data.server) {
      const tested = data.server;
      setCustomMcpServers((prev) => prev.map((s) => (s.id === id ? tested : s)));
      pushNotification(
        `MCP ${tested.name}: ${tested.connected ? 'Connected' : 'Error'}`,
        tested.statusText || '',
        'plugins'
      );
    }
  };

  const handleDeleteCustomMcp = async (id: string) => {
    setCustomMcpServers((prev) => prev.filter((s) => s.id !== id));
    try {
      const headers = await getAuthHeaders();
      await fetch(`/api/mcp/servers/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
    } catch {
      // non-blocking cleanup
    }
  };

  const navigateWithAuthGuard = useCallback(
    (view: NavView, pluginTab?: 'plugins' | 'skills') => {
      if (view === 'automations') {
        if (!requireAuthForFeature('Automations')) return;
      }
      if (view === 'plugins' && pluginTab) {
        setPluginsInitialTab(pluginTab);
      } else if (view === 'plugins') {
        setPluginsInitialTab('plugins');
      }
      setActiveView(view);
    },
    [requireAuthForFeature]
  );

  const isHubView = ['discover', 'finance', 'health', 'academic', 'patents'].includes(activeView);
  const heroState = getHomeHeroState(mode, incognito);
  const resolvedDark =
    userSettings.theme === 'dark' || (userSettings.theme === 'system' && systemPrefersDark);

  const composerBridge: ComposerBridgeProps = {
    mode,
    onModeChange: setMode,
    model,
    onModelChange: setModel,
    capability,
    onCapabilityChange: setCapability,
    effort,
    onEffortChange: setEffort,
    incognito,
    connector,
    onConnectorChange: setConnector,
    attachments,
    onAttachmentsChange: setAttachments,
    projects,
    activeProjectId,
    onSelectProject: setActiveProjectId,
    onOpenCreateProject: () => {
      if (requireAuthForFeature('Projects')) setCreateProjectOpen(true);
    },
    plugins,
    onTogglePlugin: (id) => {
      if (requireAuthForFeature('Plugins & Connectors')) togglePlugin(id);
    },
    onOpenPlans: () => setPlansModalOpen(true),
    onOpenVoiceMode: () => {
      if (requireAuthForFeature('Voice Mode')) setVoiceModalOpen(true);
    },
    isAuthenticated: Boolean(user),
    onRequireAuth: requireAuthForFeature,
    isStreaming,
    onSubmitQuery: (queryText, overrides) => runSearch(queryText, null, overrides),
  };

  const renderTopRightControls = (allowUsage = false) => (
    <div className="flex items-center gap-1.5 relative" ref={appsMenuRef}>
      <AnimatePresence>
        {allowUsage && activeView === 'home' && mode === 'computer' && !incognito && (
          <motion.div
            initial={{ opacity: 0, x: 6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 6 }}
            transition={{ duration: 0.16 }}
            className="relative"
          >
            <button
              type="button"
              onClick={() => {
                setUsageMenuOpen((v) => !v);
                setAppsMenuOpen(false);
              }}
              className="px-2.5 py-1 rounded-lg text-[13px] font-medium text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
            >
              Usage
            </button>

            <AnimatePresence>
              {usageMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.16 }}
                  className="absolute right-0 top-10 z-50 w-72 rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-xl p-4 text-left"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-[13.5px] font-semibold text-[var(--pplx-ink)]">
                      Computer runs on credits
                    </div>
                    <button
                      type="button"
                      onClick={() => setUsageMenuOpen(false)}
                      aria-label="Close usage info"
                      className="p-0.5 text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)] cursor-pointer"
                    >
                      <PplxIconX className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] mt-1 leading-relaxed">
                    Computer uses reasoning effort and live grounding to execute deliverables.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setUsageMenuOpen(false);
                        setPlansModalOpen(true);
                      }}
                      className="text-[var(--pplx-accent)] hover:underline cursor-pointer"
                    >
                      Learn more
                    </button>{' '}
                    about plan limits.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => {
          setIncognito((v) => !v);
          setUsageMenuOpen(false);
          setNotificationsOpen(false);
        }}
        aria-label="Toggle Incognito"
        aria-pressed={incognito}
        title="Incognito mode (⌘⇧I)"
        className={`w-8 h-8 rounded-full flex items-center justify-center transition-[background-color,color,transform] duration-200 cursor-pointer ${
          incognito
            ? 'bg-[#2a2725] text-[#d97757] ring-1 ring-[#d97757]/50 shadow-xs scale-100'
            : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
        }`}
      >
        <IncognitoIcon className="w-4 h-4" />
      </button>

      <div className="relative">
        <NotificationBell
          count={notifications.filter((n) => !n.read).length}
          size={32}
          color="orange"
          onClick={() => {
            setNotificationsOpen((v) => !v);
            setAppsMenuOpen(false);
            setUsageMenuOpen(false);
          }}
          aria-expanded={notificationsOpen}
          className="cursor-pointer bg-transparent hover:bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)]"
        />

        <AnimatePresence>
          {notificationsOpen && (
            <motion.div
              role="dialog"
              aria-label="Workspace notifications"
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.97 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="absolute right-0 top-10 z-50 w-[300px] sm:w-[320px] rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[var(--pplx-border)]">
                <span className="text-[13px] font-semibold text-[var(--pplx-ink)]">Notifications</span>
                {notifications.some((n) => !n.read) && (
                  <button
                    type="button"
                    onClick={() =>
                      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
                    }
                    className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--pplx-accent)] hover:underline cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Mark all read</span>
                  </button>
                )}
              </div>
              <div className="max-h-[280px] overflow-y-auto divide-y divide-[var(--pplx-border)]">
                {notifications.length === 0 ? (
                  <p className="px-3.5 py-5 text-center text-[12.5px] text-[var(--pplx-ink-muted)]">
                    All caught up.
                  </p>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setNotifications((prev) =>
                          prev.map((item) => (item.id === n.id ? { ...item, read: true } : item))
                        );
                        if (n.targetView) setActiveView(n.targetView);
                        setNotificationsOpen(false);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer ${
                        !n.read ? 'bg-[var(--pplx-accent-soft)]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-medium text-[var(--pplx-ink)] truncate">
                          {n.title}
                        </span>
                        <span className="text-[10.5px] text-[var(--pplx-ink-muted)] shrink-0">
                          {n.time}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-[var(--pplx-ink-secondary)] mt-0.5 line-clamp-2 leading-snug">
                        {n.detail}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <button
        type="button"
        onClick={() => {
          setAppsMenuOpen((v) => !v);
          setUsageMenuOpen(false);
          setNotificationsOpen(false);
        }}
        aria-label="Apps and more"
        aria-expanded={appsMenuOpen}
        className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
          appsMenuOpen
            ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
            : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
        }`}
      >
        <LayoutGrid className="w-4 h-4" />
      </button>

      <AnimatePresence>
        {appsMenuOpen && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 top-10 z-50 w-48 rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-xl py-1.5"
          >
            {(
              [
                { view: 'discover', label: 'Discover', icon: <PplxIconCompass className="w-4 h-4" /> },
                { view: 'finance', label: 'Finance', icon: <PplxIconTrendingUp className="w-4 h-4" /> },
                { view: 'health', label: 'Health', icon: <PplxIconHeart className="w-4 h-4" /> },
                { view: 'academic', label: 'Academic', icon: <PplxIconFlask className="w-4 h-4" /> },
                { view: 'patents', label: 'Patents', icon: <PplxIconGavel className="w-4 h-4" /> },
              ] as const
            ).map((item) => (
              <button
                key={item.view}
                type="button"
                role="menuitem"
                onClick={() => {
                  setActiveView(item.view);
                  setAppsMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13.5px] text-left hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
              >
                <span className="text-[var(--pplx-ink-secondary)]">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
            <div className="my-1 border-t border-[var(--pplx-border)]" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAppsMenuOpen(false);
                setSecurityArchOpen(true);
              }}
              className="w-full flex items-center gap-2 px-3.5 py-2 text-[13px] text-left hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[var(--pplx-accent)]" />
              <span>AI &amp; Security</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAppsMenuOpen(false);
                navigateWithAuthGuard('plugins', 'plugins');
              }}
              className="w-full flex items-center gap-2 px-3.5 py-2 text-[13px] text-left hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
            >
              <Plug className="w-4 h-4 text-[var(--pplx-ink-secondary)]" />
              <span>MCP Plugins &amp; Tools</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAppsMenuOpen(false);
                setShortcutsModalOpen(true);
              }}
              className="w-full flex items-center justify-between px-3.5 py-2 text-[13px] text-left hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-[var(--pplx-ink-secondary)]" />
                <span>Shortcuts</span>
              </span>
              <Kbd keys="?" size="sm" className="text-[var(--pplx-ink-muted)]" />
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAppsMenuOpen(false);
                setSettingsInitialTab('menu');
                setSettingsOpen(true);
              }}
              className="w-full flex items-center gap-2 px-3.5 py-2 text-[13px] text-left hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
            >
              <SettingsIcon className="w-4 h-4 text-[var(--pplx-ink-secondary)]" />
              <span>Pengaturan</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  const resolvedFontStyleClass = userSettings.fontStyle === 'system' ? 'font-style-system' : '';
  const resolvedResponseFontClass =
    userSettings.responseFont === 'serif' ||
    (userSettings.responseFont !== 'sans' && userSettings.answerFont === 'serif')
      ? 'response-font-serif'
      : '';
  const homeGreeting = getClaudeTimeGreeting(
    userSettings.nickname || userSettings.displayName || user?.displayName
  );
  const currentPlanBadgeLabel =
    user?.plan === 'pro'
      ? 'Paket Pro · Kelola'
      : user?.plan === 'max'
      ? 'Paket Max · Aktif'
      : 'Paket Free · Upgrade';

  return (
    <MotionConfig reducedMotion="user">
    <div
      className={`h-dvh overflow-hidden flex bg-[var(--pplx-bg)] text-[var(--pplx-ink)] transition-colors duration-200 ${resolvedFontStyleClass} ${resolvedResponseFontClass} ${
        !incognito && resolvedDark
          ? 'dark [--pplx-bg:#141413] [--pplx-surface:#1E1D1B] [--pplx-surface-soft:#2B2A27] [--pplx-surface-hover:#363430] [--pplx-surface-card:#1B1A18] [--pplx-surface-card-hover:#262522] [--pplx-ink:#F4F2ED] [--pplx-ink-secondary:#B5B1A8] [--pplx-ink-muted:#8C887F] [--pplx-border:rgba(244,242,237,0.11)] [--pplx-border-strong:rgba(244,242,237,0.2)] [--pplx-accent:#D97757] [--pplx-accent-soft:rgba(217,119,87,0.18)] [--pplx-btn-dark:#C96442] [--pplx-btn-dark-hover:#D97757]'
          : ''
      }`}
    >
      {/* Left Sidebar */}
      <Sidebar
        activeView={activeView}
        onSelectView={(view) => navigateWithAuthGuard(view)}
        onNewThread={handleNewThread}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        width={sidebarWidth}
        onResizeWidth={setSidebarWidth}
        sessions={sessions}
        streamingSessionIds={streamingSessionIds}
        activeSessionId={activeSessionId}
        onSelectSession={(id) => {
          setActiveSessionId(id);
          setActiveView('thread');
        }}
        onTogglePinSession={handleTogglePinSession}
        onRenameSession={handleUpdateSessionTitle}
        onAssignSessionProject={handleAssignSessionProject}
        onDeleteSession={handleDeleteSession}
        projects={projects}
        activeProjectId={activeProjectId}
        onSelectProject={setActiveProjectId}
        onDeleteProject={handleDeleteProject}
        onOpenCreateProject={() => setCreateProjectOpen(true)}
        teammates={teammates}
        onOpenCreateTeammate={() => {
          setEditingTeammate(null);
          setCreateTeammateOpen(true);
        }}
        onEditTeammate={(tm) => {
          setEditingTeammate(tm);
          setCreateTeammateOpen(true);
        }}
        onToggleTeammate={handleToggleTeammate}
        onRunTeammate={handleRunTeammate}
        user={user}
        username={userSettings.username}
        incognito={incognito}
        guestRemainingChats={Math.max(0, GUEST_CHAT_LIMIT - guestChatCount)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenPlans={() => setPlansModalOpen(true)}
        onOpenSettings={(tab) => {
          setSettingsInitialTab(tab || 'account');
          setSettingsModalOpen(true);
        }}
        onOpenSecurityArch={() => setSecurityArchOpen(true)}
        onSignOut={handleSignOut}
        onOpenSearchSessions={() => setCommandModalOpen(true)}
      />

      {/* Right Main Canvas */}
      <main className="flex-1 flex flex-col min-w-0 h-full min-h-0 overflow-hidden relative bg-[var(--pplx-bg)]">
        {/* Claude-style light top bar when Incognito ("Chat samaran") is active */}
        {incognito ? (
          <header className="h-12 shrink-0 px-4 flex items-center justify-between bg-[#FAF9F5] text-[#1F1E1C] relative z-20">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open navigation"
                className="md:hidden w-9 h-9 rounded-full flex items-center justify-center text-[#1F1E1C] hover:bg-black/5 cursor-pointer"
              >
                <ClaudeDrawerMenuIcon className="w-5 h-5" />
              </button>
              <span className="inline-flex items-center gap-2 text-[14px] font-medium text-[#1F1E1C]">
                <IncognitoIcon className="w-4 h-4 text-[#1F1E1C]" />
                <span>Chat samaran</span>
              </span>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => setIncognito(false)}
              aria-label="Keluar mode samaran"
              title="Keluar mode samaran (⌘⇧I)"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#1F1E1C] hover:bg-black/5 transition-colors cursor-pointer"
            >
              <PplxIconX className="w-4 h-4" />
            </motion.button>
          </header>
        ) : (
          activeView !== 'thread' &&
          activeView !== 'discover' &&
          activeView !== 'finance' && (
            <header className="h-12 shrink-0 px-3 sm:px-4 flex items-center justify-between relative z-20">
              {/* Mobile Claude-style Top Bar: Circular Drawer (=) Left, Circular Search + Ghost Right */}
              <div className="flex items-center justify-between w-full md:hidden">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  aria-label="Open navigation"
                  className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--pplx-surface-soft)] border border-[var(--pplx-border)] text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-hover)] cursor-pointer"
                >
                  <ClaudeDrawerMenuIcon className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCommandModalOpen(true)}
                    aria-label="Cari riwayat"
                    className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--pplx-surface-soft)] border border-[var(--pplx-border)] text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] cursor-pointer"
                  >
                    <PplxIconSearch className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIncognito((v) => !v)}
                    aria-label="Mode samaran"
                    aria-pressed={incognito}
                    className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--pplx-surface-soft)] border border-[var(--pplx-border)] text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] cursor-pointer"
                  >
                    <IncognitoIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="hidden md:block" />
              <div className="hidden md:flex">{renderTopRightControls(true)}</div>
            </header>
          )
        )}

        {/* Active View Stage (wrapped in Claude rounded dark stage when incognito === true) */}
        <div
          className={
            incognito
              ? 'dark flex-1 min-h-0 flex flex-col overflow-hidden rounded-2xl mx-2 sm:mx-3 mb-2 sm:mb-3 bg-[#141413] text-[#F4F2ED] border border-black/15 shadow-sm [--pplx-bg:#141413] [--pplx-surface:#2B2A27] [--pplx-surface-soft:#353430] [--pplx-surface-hover:#3E3D38] [--pplx-surface-card:#1E1D1B] [--pplx-surface-card-hover:#292824] [--pplx-ink:#F4F2ED] [--pplx-ink-secondary:#B5B1A8] [--pplx-ink-muted:#8C887F] [--pplx-border:rgba(244,242,237,0.11)] [--pplx-border-strong:rgba(244,242,237,0.22)] [--pplx-accent:#d97757] [--pplx-accent-soft:rgba(217,119,87,0.16)]'
              : 'flex-1 min-h-0 flex flex-col overflow-hidden'
          }
        >
        {activeView === 'home' && (
          <motion.div
            key="view-home"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col justify-between px-3 sm:px-8 pb-3 md:pb-5"
          >
            <div className="flex-1 flex flex-col justify-between md:justify-center max-w-[656px] w-full mx-auto md:-mt-8">
              {/* Hero centered cleanly on mobile upper area & desktop center */}
              <div className="flex-1 md:flex-none flex flex-col items-center justify-center">
                {incognito ? (
                  <motion.div
                    key="incognito-hero-row"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="flex flex-col items-center justify-center gap-3 mb-4 md:mb-6"
                  >
                    <ClaudeStarburstIcon className="w-9 h-9 shrink-0 text-[#D97757]" />
                    <h1 className="font-pplx-serif text-[26px] sm:text-[32px] font-normal tracking-[-0.01em] text-[#F4F2ED] text-center">
                      {heroState.headline}
                    </h1>
                  </motion.div>
                ) : (
                  <>
                    <div className="grid place-items-center mb-3 h-9">
                      <AnimatePresence initial={false}>
                        <motion.div
                          key={heroState.iconKind}
                          initial={{ opacity: 0, scale: 0.92 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 1.04 }}
                          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                          className="col-start-1 row-start-1 text-[#D97757]"
                        >
                          {heroState.iconKind === 'computer' ? (
                            <PplxIconComputerMark className="w-8 h-8 text-[var(--pplx-ink)]" />
                          ) : (
                            <ClaudeStarburstIcon className="w-9 h-9" />
                          )}
                        </motion.div>
                      </AnimatePresence>
                    </div>

                    <div className="grid place-items-center mb-3 min-h-[34px]">
                      <AnimatePresence initial={false}>
                        <motion.h1
                          key={mode === 'search' ? homeGreeting : heroState.headline}
                          initial={{ opacity: 0, scale: 0.98 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 1.01 }}
                          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                          className="col-start-1 row-start-1 font-pplx-serif text-[25px] sm:text-[29px] font-normal tracking-[-0.01em] text-[var(--pplx-ink)] text-center"
                        >
                          {mode === 'search' ? homeGreeting : heroState.headline}
                        </motion.h1>
                      </AnimatePresence>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPlansModalOpen(true)}
                      className="mb-5 inline-flex items-center gap-1.5 rounded-full bg-[var(--pplx-surface-soft)] hover:bg-[var(--pplx-surface-hover)] border border-[var(--pplx-border)] px-3.5 py-1 text-[12px] font-medium text-[var(--pplx-ink-secondary)] transition-colors cursor-pointer"
                    >
                      <span>{currentPlanBadgeLabel.split(' · ')[0]}</span>
                      <span className="opacity-50">·</span>
                      <span className="text-[var(--pplx-ink)] font-semibold">
                        {currentPlanBadgeLabel.split(' · ')[1]}
                      </span>
                    </button>
                  </>
                )}
              </div>

              {/* Post-Voice Dismissible Evaluation Banner */}
              {postVoiceBanner && (
                <div
                  data-slot="post-voice-banner"
                  className="mb-2.5 rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] px-3.5 py-2 flex items-center justify-between gap-2 shadow-xs"
                >
                  <span className="text-[12.5px] font-medium text-[var(--pplx-ink)]">
                    Chat suara berakhir · 0:{String(postVoiceBanner.durationSec).padStart(2, '0')}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Suara bagus"
                      onClick={() => {
                        setPostVoiceBanner(null);
                        pushToast('Terima kasih', 'Masukan chat suara disimpan.', 'success');
                      }}
                      className="p-1.5 rounded-lg text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-accent)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                    >
                      <RuneThumbsUpIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Suara kurang tepat"
                      onClick={() => {
                        setPostVoiceBanner(null);
                        pushToast('Terima kasih', 'Kami akan tingkatkan kualitas suara.', 'info');
                      }}
                      className="p-1.5 rounded-lg text-[var(--pplx-ink-secondary)] hover:text-red-500 hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                    >
                      <RuneThumbsDownIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Tutup ringkasan suara"
                      onClick={() => setPostVoiceBanner(null)}
                      className="p-1 rounded-lg text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)] cursor-pointer"
                    >
                      <PplxIconX className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <SearchComposer
                autoFocus
                inputRef={homeInputRef}
                value={homeQuery}
                onChange={setHomeQuery}
                onSubmit={(opts) => runSearch(homeQuery, null, opts)}
                isStreaming={isStreaming}
                mode={mode}
                onModeChange={setMode}
                model={model}
                onModelChange={setModel}
                capability={capability}
                onCapabilityChange={setCapability}
                effort={effort}
                onEffortChange={setEffort}
                incognito={incognito}
                connector={connector}
                onConnectorChange={setConnector}
                attachments={attachments}
                onAttachmentsChange={setAttachments}
                projects={projects}
                activeProjectId={activeProjectId}
                onSelectProject={setActiveProjectId}
                onOpenCreateProject={() => setCreateProjectOpen(true)}
                plugins={plugins}
                onTogglePlugin={(id) => togglePlugin(id)}
                onOpenPlans={() => setPlansModalOpen(true)}
                onOpenVoiceMode={() => {
                  if (requireAuthForFeature('Voice Mode')) setVoiceModalOpen(true);
                }}
                dictationLang={userSettings.voicePrefs?.dictationLanguage || 'id-ID'}
                onOpenVoiceSetup={() => {
                  setSettingsInitialTab('voice');
                  setSettingsModalOpen(true);
                }}
                onOpenPlugins={() => navigateWithAuthGuard('plugins', 'plugins')}
                isAuthenticated={Boolean(user)}
                onRequireAuth={requireAuthForFeature}
              />

              {/* Feature Cards (Desktop) or Incognito Caption */}
              <div className="w-full grid mt-4">
                <AnimatePresence initial={false}>
                  {heroState.incognitoCaption ? (
                    <motion.p
                      key="incognito-caption"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className="col-start-1 row-start-1 text-[13px] text-[#9A968E] text-center max-w-[440px] mx-auto pt-2 leading-relaxed"
                    >
                      {heroState.incognitoCaption}
                    </motion.p>
                  ) : (
                    <motion.div
                      key="feature-cards"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className="col-start-1 row-start-1 hidden md:grid grid-cols-2 gap-3 w-full"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setMode('search');
                          homeInputRef.current?.focus();
                        }}
                        className="rounded-[12px] bg-[var(--pplx-surface-card)] hover:bg-[var(--pplx-surface-card-hover)] p-4 text-left transition-[background-color,transform] duration-150 hover:-translate-y-[1px] cursor-pointer"
                      >
                        <div className="flex items-center gap-2 text-[14px] font-medium text-[var(--pplx-ink)]">
                          <PplxIconSearch className="w-4 h-4 text-[var(--pplx-ink-secondary)]" />
                          <span>Search anything</span>
                        </div>
                        <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] mt-1.5 leading-snug">
                          Get fast and accurate answers from the most trusted sources.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMode('computer');
                          homeInputRef.current?.focus();
                        }}
                        className="rounded-[12px] bg-[var(--pplx-surface-card)] hover:bg-[var(--pplx-surface-card-hover)] p-4 text-left transition-[background-color,transform] duration-150 hover:-translate-y-[1px] cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-[14px] font-medium text-[var(--pplx-ink)] leading-snug">
                            <PplxIconComputer className="w-4 h-4 text-[var(--pplx-ink-secondary)] shrink-0" />
                            <span>Get work done with Computer</span>
                          </span>
                          <span className="text-[11px] font-medium text-[var(--pplx-accent)] shrink-0">
                            Baru
                          </span>
                        </div>
                        <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] mt-1.5 leading-snug">
                          Hand off your projects to get polished, reliable deliverables around the clock.
                        </p>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {!incognito && (
              <footer className="hidden md:block text-center text-[11.5px] text-[var(--pplx-ink-muted)] pt-4">
                <button
                  type="button"
                  onClick={() => setPlansModalOpen(true)}
                  className="underline underline-offset-2 hover:text-[var(--pplx-ink-secondary)] cursor-pointer"
                >
                  Terms of Service
                </button>
                <span className="mx-1.5">·</span>
                <button
                  type="button"
                  onClick={() => setIncognito((v) => !v)}
                  className="underline underline-offset-2 hover:text-[var(--pplx-ink-secondary)] cursor-pointer"
                >
                  Privacy Notice
                </button>
                <span className="mx-1.5">·</span>
                <button
                  type="button"
                  onClick={() => setSecurityArchOpen(true)}
                  className="underline underline-offset-2 hover:text-[var(--pplx-ink-secondary)] cursor-pointer"
                >
                  AI &amp; Security
                </button>
              </footer>
            )}
          </motion.div>
        )}

        {activeView === 'thread' && activeSession && (
          <ThreadView
            session={activeSession}
            streamingQuery={streamingQuery}
            streamingAnswer={streamingAnswer}
            streamingThoughts={streamingThoughts}
            streamingActivities={streamingActivities}
            streamingMedia={streamingMedia}
            streamingAttachments={streamingAttachments}
            streamingSteps={streamingSteps}
            streamingSources={streamingSources}
            streamingSearchPlan={streamingSearchPlan}
            streamingWorkspaceActions={streamingWorkspaceActions}
            streamingWebImages={streamingWebImages}
            streamingRichBlocks={streamingRichBlocks}
            streamingModelMeta={streamingModelMeta}
            streamingError={streamingError}
            isStreaming={isStreaming}
            answerFont={
              userSettings.responseFont === 'serif' ||
              (userSettings.responseFont !== 'sans' && userSettings.answerFont === 'serif')
                ? 'serif'
                : 'sans'
            }
            user={user}
            workspacePaneOpen={workspacePaneOpen}
            onToggleWorkspacePane={(nextOpen) =>
              setWorkspacePaneOpen((prev) => (typeof nextOpen === 'boolean' ? nextOpen : !prev))
            }
            onUpdateWorkspace={handleUpdateWorkspace}
            onCreateWorkspaceTab={handleCreateWorkspaceTab}
            onOpenCodeInWorkspace={handleOpenCodeInWorkspace}
            onOpenWorkspaceStarter={handleOpenWorkspaceStarter}
            onDuplicateWorkspaceToNewTask={handleDuplicateWorkspaceToNewTask}
            onAddWorkspaceToProject={(proj) => {
              if (!requireAuthForFeature('Artifacts Vault')) return;
              const htmlFile = proj.files.find((f) => f.path === 'index.html') || proj.files[0];
              if (htmlFile) {
                saveArtifactToVault({
                  title: `Workspace: ${proj.name}`,
                  kind: 'code',
                  content: htmlFile.content,
                  sessionId: activeSession.id,
                });
              }
            }}
            onEditElementWithAi={handleEditElementWithAi}
            onRetryMedia={handleRetryMedia}
            onNotify={(title, detail, variant) => pushToast(title, detail, variant)}
            onBackHome={handleNewThread}
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            onOpenAuth={() => setAuthModalOpen(true)}
            onRequireAuth={requireAuthForFeature}
            onOpenShare={(msg) => setShareMessage(msg)}
            onFeedback={handleFeedback}
            onRewrite={(q) => runSearch(q, activeSession.id)}
            onContinueInterrupted={(msg) =>
              runSearch(buildContinuationPrompt(msg.query, msg.answer), activeSession.id)
            }
            onFork={(q) => runSearch(q, null)}
            onSaveDiagramArtifact={(title, svg, sessionId) => {
              if (!requireAuthForFeature('Artifacts Vault')) return;
              handleSaveDiagramArtifact(title, svg, sessionId);
            }}
            onSaveTextArtifact={(title, content, sessionId) => {
              if (!requireAuthForFeature('Artifacts Vault')) return;
              handleSaveTextArtifact(title, content, sessionId);
            }}
            followUpValue={followUpQuery}
            onFollowUpChange={setFollowUpQuery}
            onSubmitFollowUp={(overrideQuery, opts) =>
              runSearch(overrideQuery || followUpQuery, activeSession.id, opts)
            }
            onStopStreaming={() => {
              const targetId = activeSession.id;
              const currentJob = activeJobsBySessionRef.current.get(targetId);
              if (currentJob?.jobId) {
                getAuthHeaders()
                  .then((headers) =>
                    fetch(`/api/search/${encodeURIComponent(currentJob.jobId)}/cancel`, {
                      method: 'POST',
                      headers,
                    })
                  )
                  .catch(() => {});
                persistActiveJobMeta(null);
                activeJobsBySessionRef.current.delete(targetId);
              }
              abortControllersBySessionRef.current.get(targetId)?.abort();
            }}
            mode={mode}
            onModeChange={setMode}
            model={model}
            onModelChange={setModel}
            capability={capability}
            onCapabilityChange={setCapability}
            effort={effort}
            onEffortChange={setEffort}
            incognito={incognito}
            connector={connector}
            onConnectorChange={setConnector}
            attachments={attachments}
            onAttachmentsChange={setAttachments}
            projects={projects}
            activeProjectId={activeProjectId}
            onSelectProject={setActiveProjectId}
            plugins={plugins}
            onTogglePlugin={(id) => togglePlugin(id)}
            onOpenPlans={() => setPlansModalOpen(true)}
            onOpenVoiceMode={() => {
              if (requireAuthForFeature('Voice Mode')) setVoiceModalOpen(true);
            }}
            dictationLang={userSettings.voicePrefs?.dictationLanguage || 'id-ID'}
          />
        )}

        {activeView === 'projects' && (
          <ProjectsView
            projects={projects}
            sessions={sessions}
            activeProjectId={activeProjectId}
            onSelectProject={setActiveProjectId}
            onCreateProject={handleCreateProject}
            onUpdateProject={handleUpdateProject}
            onDeleteProject={handleDeleteProject}
            onStartChatInProject={(projectId, prompt) => {
              setActiveProjectId(projectId);
              if (prompt) {
                void runSearch(prompt, null);
              } else {
                setActiveView('home');
                window.requestAnimationFrame(() => homeInputRef.current?.focus());
              }
            }}
            onOpenSession={(sessionId) => {
              setActiveSessionId(sessionId);
              setActiveView('thread');
            }}
          />
        )}

        {activeView === 'code' && (
          <CodeWorkspaceView getAuthHeaders={getAuthHeaders} />
        )}

        {activeView === 'automations' && (
          <AutomationsView
            automations={automations}
            onCreateAutomation={handleCreateAutomation}
            onToggleAutomation={handleToggleAutomation}
            onRunAutomation={handleRunAutomation}
            composerBridge={composerBridge}
          />
        )}

        {activeView === 'artifacts' && (
          <ClaudeArtifactsView
            artifacts={artifacts}
            storageStatus={storageStatus}
            quotaAlert={quotaAlert}
            onDismissQuotaAlert={() => setQuotaAlert(null)}
            onUploadArtifact={(input) => saveArtifactToVault(input)}
            onUpdateArtifactMeta={handleUpdateArtifactMeta}
            onDeleteArtifact={handleDeleteArtifact}
            onOpenPlans={() => setPlansModalOpen(true)}
            onOpenChatWithArtifact={(sessionId, prompt) => {
              if (sessionId) {
                setActiveSessionId(sessionId);
                setActiveView('thread');
                return;
              }
              if (prompt) {
                setHomeQuery(prompt);
              }
              setActiveView('home');
              window.requestAnimationFrame(() => homeInputRef.current?.focus());
            }}
            userName={userSettings.displayName || user?.displayName}
          />
        )}

        {activeView === 'plugins' && (
          <PluginsView
            plugins={plugins}
            pluginStates={pluginStates}
            customMcpServers={customMcpServers}
            initialTab={pluginsInitialTab}
            onTogglePlugin={togglePlugin}
            onTestPlugin={handleTestPlugin}
            onSavePluginConfig={handleSavePluginConfig}
            onSaveCustomMcp={handleSaveCustomMcp}
            onToggleCustomMcp={handleToggleCustomMcp}
            onTestCustomMcp={handleTestCustomMcp}
            onDeleteCustomMcp={handleDeleteCustomMcp}
            onOpenSecurityArchitecture={() => setSecurityArchOpen(true)}
            onUseConnector={(id) => {
              setConnector(id as ConnectorId);
              setActiveView('home');
              window.requestAnimationFrame(() => homeInputRef.current?.focus());
            }}
            onTriggerSkill={(prefix) => {
              setMode('computer');
              setHomeQuery(prefix);
              setActiveView('home');
              window.requestAnimationFrame(() => homeInputRef.current?.focus());
            }}
          />
        )}

        {activeView === 'teammates' && (
          <TeammatesView
            teammates={teammates}
            getAuthHeaders={getAuthHeaders}
            onOpenCreate={() => {
              setEditingTeammate(null);
              setCreateTeammateOpen(true);
            }}
            onEditTeammate={(tm) => {
              setEditingTeammate(tm);
              setCreateTeammateOpen(true);
            }}
            onCloneTemplate={handleCloneTemplate}
            onDuplicateTeammate={handleDuplicateTeammate}
            onDeleteTeammate={handleDeleteTeammate}
            onToggleTeammate={handleToggleTeammate}
            onRunTeammate={handleRunTeammate}
          />
        )}

        {isHubView && (
          <HubFeedView
            view={activeView as Extract<NavView, 'discover' | 'finance' | 'health' | 'academic' | 'patents'>}
            onSearchTopic={(q) => runSearch(q, null)}
            onNavigateView={(v) => navigateWithAuthGuard(v)}
            composerBridge={composerBridge}
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            headerActionsSlot={renderTopRightControls(false)}
          />
        )}
        </div>

        {/* Claude Android Compact 4-Tab Bottom Navigation Bar (Mobile < md) */}
        {!incognito && activeView !== 'thread' && (
          <nav
            aria-label="Navigasi utama ponsel"
            className="md:hidden h-14 shrink-0 border-t border-[var(--pplx-border)] bg-[var(--pplx-bg)] px-3 pb-[env(safe-area-inset-bottom)] flex items-center justify-around z-20"
          >
            {(
              [
                { id: 'home', label: 'Chat', Icon: ClaudeChatTabIcon },
                { id: 'projects', label: 'Proyek', Icon: ClaudeProjectTabIcon },
                { id: 'code', label: 'Code', Icon: ClaudeCodeTabIcon },
                { id: 'artifacts', label: 'Artefak', Icon: ClaudeArtifactTabIcon },
              ] as const
            ).map(({ id, label, Icon }) => {
              const isActive = activeView === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigateWithAuthGuard(id)}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={label}
                  className="flex flex-col items-center justify-center gap-0.5 min-w-[60px] py-1 cursor-pointer"
                >
                  <span
                    className={`w-12 h-7 rounded-full flex items-center justify-center transition-colors ${
                      isActive
                        ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
                        : 'text-[var(--pplx-ink-muted)]'
                    }`}
                  >
                    <Icon active={isActive} className="w-[18px] h-[18px]" />
                  </span>
                  <span
                    className={`text-[10px] font-medium leading-none ${
                      isActive ? 'text-[var(--pplx-ink)]' : 'text-[var(--pplx-ink-muted)]'
                    }`}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </nav>
        )}
      </main>

      {/* Bottom-Right Floating Login Card on Home only (never covers active thread dock) */}
      <AnimatePresence>
        {!user && !floatingAuthDismissed && activeView === 'home' && (
          <FloatingAuthCard
            onDismiss={() => setFloatingAuthDismissed(true)}
            onGoogleSignIn={handleGoogleSignIn}
            onGitHubSignIn={handleGitHubSignIn}
            onOpenEmailAuth={(prefillEmail) => {
              setAuthPrefillEmail(prefillEmail || '');
              setAuthModalOpen(true);
            }}
          />
        )}
      </AnimatePresence>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      {/* Interactive Modals */}
      <AuthModal
        open={authModalOpen}
        initialEmail={authPrefillEmail}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthPrefillEmail('');
          if (typeof window !== 'undefined' && isAuthRoutePath(window.location.pathname, window.location.search)) {
            const params = new URLSearchParams(window.location.search);
            params.delete('auth');
            const qs = params.toString();
            const cleanPath =
              window.location.pathname === '/auth' ||
              window.location.pathname === '/auth/' ||
              window.location.pathname === '/login' ||
              window.location.pathname === '/signin'
                ? '/'
                : window.location.pathname;
            window.history.replaceState({}, '', `${cleanPath}${qs ? `?${qs}` : ''}${window.location.hash}`);
          }
        }}
        onGoogleSignIn={handleGoogleSignIn}
        onGitHubSignIn={handleGitHubSignIn}
        onEmailAuth={handleEmailAuth}
        onPasswordReset={handlePasswordReset}
      />

      <PlansModal
        open={plansModalOpen}
        onClose={() => setPlansModalOpen(false)}
        currentPlan={user?.plan || 'free'}
        onSelectPlan={handleSelectPlan}
      />

      <CommandSearchModal
        open={commandModalOpen}
        onClose={() => setCommandModalOpen(false)}
        sessions={sessions}
        onSelectSession={(id) => {
          setActiveSessionId(id);
          setActiveView('thread');
        }}
        onStartSearch={() => {
          setMode('search');
          handleNewThread();
        }}
        onStartComputer={() => {
          setMode('computer');
          handleNewThread();
        }}
        onOpenCreateProject={() => setCreateProjectOpen(true)}
      />

      <KeyboardShortcutsModal
        open={shortcutsModalOpen}
        onClose={() => setShortcutsModalOpen(false)}
      />

      <VoiceModeModal
        open={voiceModalOpen}
        onClose={() => setVoiceModalOpen(false)}
        onSessionEnded={(dur) => setPostVoiceBanner({ durationSec: dur })}
        onSubmitVoiceQuery={(q, opts) =>
          runSearch(q, activeView === 'thread' ? activeSessionId : null, {
            speakLang: opts?.autoSpeak ? opts.lang || 'en-US' : undefined,
          })
        }
      />

      <CreateProjectModal
        open={createProjectOpen}
        onClose={() => setCreateProjectOpen(false)}
        onCreate={handleCreateProject}
      />

      <CreateTeammateModal
        open={createTeammateOpen}
        editingTeammate={editingTeammate}
        onClose={() => {
          setCreateTeammateOpen(false);
          setEditingTeammate(null);
        }}
        onCreate={handleCreateTeammate}
        onSave={handleSaveTeammate}
      />

      <ShareModal
        open={Boolean(shareMessage)}
        onClose={() => setShareMessage(null)}
        message={shareMessage}
        user={user}
        onCreateShareLink={handleCreateShareLink}
      />

      <SecurityArchitectureModal
        open={securityArchOpen}
        onClose={() => setSecurityArchOpen(false)}
        cluster={hermesCluster}
        storage={storageStatus}
        onOpenMcpPluginsTab={() => navigateWithAuthGuard('plugins', 'plugins')}
      />

      <SettingsModal
        open={settingsModalOpen}
        initialTab={settingsInitialTab}
        onClose={() => setSettingsModalOpen(false)}
        user={user}
        settings={userSettings}
        storage={storageStatus}
        sessions={sessions}
        plugins={plugins}
        customMcpServers={customMcpServers}
        onSaveSettings={handleSaveUserSettings}
        onOpenPlans={() => setPlansModalOpen(true)}
        onOpenArtifacts={() => navigateWithAuthGuard('artifacts')}
        onOpenPlugins={() => {
          setSettingsModalOpen(false);
          navigateWithAuthGuard('plugins', 'plugins');
        }}
        onTogglePlugin={togglePlugin}
        onOpenSecurityArch={() => setSecurityArchOpen(true)}
        onSignOut={handleSignOut}
        onDeleteAccount={handleDeleteAccount}
      />
    </div>
    </MotionConfig>
  );
}
