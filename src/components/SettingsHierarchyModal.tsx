import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CLAUDE_VOICE_PRESETS,
  DAY_INITIALS_ID,
  DICTATION_LANGUAGES,
  clockDialAngleToValue,
  computeReflectionMetrics,
  formatClockTime,
  formatQuietHoursSchedule,
  padTwoDigits,
  removeMemoryItem,
  timeValueToClockDialAngle,
  upsertMemoryItem,
} from '../lib/claude-settings';
import {
  DEFAULT_USER_SETTINGS,
  formatBytes,
  normalizeMediaEngineId,
} from '../lib/perplexity-utils';
import type {
  CustomMcpServerItem,
  MemoryFileItem,
  PerplexityUser,
  PluginItem,
  QuietHourRule,
  SessionThread,
  StorageQuotaStatus,
  UserSettingsProfile,
} from '../types/perplexity';
import {
  ClaudeBellIcon,
  ClaudeMemoryIcon,
  ClaudePaletteIcon,
  ClaudeWellbeingIcon,
  PerfelynixLogoMark,
  PplxIconPlug,
  RuneArrowLeftIcon,
  RuneCheckIcon,
  RuneChevronRightIcon,
  RuneCpuIcon,
  RuneCreditCardIcon,
  RuneKeyboardIcon,
  RuneLockIcon,
  RuneLogOutIcon,
  RunePlusIcon,
  RuneRefreshIcon,
  RuneServerIcon,
  RuneShieldCheckIcon,
  RuneTrashIcon,
  RuneUserCogIcon,
  RuneVolume2Icon,
  RuneXIcon,
} from './PerplexityIcons';

export type ExtendedSettingsTabId =
  | 'menu'
  | 'account'
  | 'billing'
  | 'appearance'
  | 'ai-profile'
  | 'capabilities'
  | 'notifications'
  | 'privacy'
  | 'wellbeing'
  | 'wellbeing-focus'
  | 'wellbeing-reflection'
  | 'connectors'
  | 'voice'
  | 'preferences';

const MODAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const AVATAR_SWATCHES = ['#C96442', '#3B82F6', '#14B8A6', '#8B5CF6', '#EC4899', '#2E2D2A'];

function normalizeIncomingTab(tab?: string): ExtendedSettingsTabId {
  if (!tab || tab === 'menu') return 'menu';
  if (tab === 'preferences') return 'appearance';
  return tab as ExtendedSettingsTabId;
}

function SettingsSwitch({
  checked,
  onChange,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
        checked ? 'bg-[#3B82F6]' : 'bg-[var(--pplx-pill)] border border-[var(--pplx-border-strong)]'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*                    Interactive 24h Clock Dial ("Pilih Waktu")               */
/* -------------------------------------------------------------------------- */

function ClockDialTimePicker({
  open,
  title,
  initialHour,
  initialMinute,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  initialHour: number;
  initialMinute: number;
  onCancel: () => void;
  onConfirm: (hour: number, minute: number) => void;
}) {
  const [hour, setHour] = useState(initialHour);
  const [minute, setMinute] = useState(initialMinute);
  const [dialMode, setDialMode] = useState<'hour' | 'minute'>('hour');
  const [manualInputMode, setManualInputMode] = useState(false);
  const dialRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (open) {
      setHour(initialHour);
      setMinute(initialMinute);
      setDialMode('hour');
      setManualInputMode(false);
    }
  }, [open, initialHour, initialMinute]);

  if (!open) return null;

  const { angleDeg, isInnerRing } = timeValueToClockDialAngle(
    dialMode === 'hour' ? hour : minute,
    dialMode
  );
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const handRadius = dialMode === 'hour' && isInnerRing ? 62 : 94;
  const handX = 128 + handRadius * Math.cos(rad);
  const handY = 128 + handRadius * Math.sin(rad);

  const handleDialPointer = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = dialRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = ((e.clientX - cx) / (rect.width / 2)) * 128;
    const dy = ((e.clientY - cy) / (rect.height / 2)) * 128;
    const dist = Math.hypot(dx, dy);
    const ratio = dist / 106;
    const nextVal = clockDialAngleToValue(dx, dy, ratio, dialMode);
    if (dialMode === 'hour') {
      setHour(nextVal);
      setDialMode('minute');
    } else {
      setMinute(nextVal);
    }
  };

  const outerNumbers =
    dialMode === 'hour'
      ? [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
      : [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
  const innerNumbers = [0, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Pilih Waktu'}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-[3px] px-4"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[336px] rounded-[26px] border border-[var(--pplx-border-strong)] bg-[var(--pplx-surface)] p-5 shadow-2xl space-y-5"
      >
        <div className="flex items-center justify-between">
          <div className="text-[13px] font-medium text-[var(--pplx-ink-secondary)]">
            {title || 'Pilih Waktu'}
          </div>
          <button
            type="button"
            onClick={() => setManualInputMode((v) => !v)}
            aria-label="Toggle input keyboard"
            className="p-1.5 rounded-lg text-[var(--pplx-ink-secondary)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
          >
            <RuneKeyboardIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Large Hour : Minute Split Display */}
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setDialMode('hour')}
            className={`w-[86px] h-[68px] rounded-2xl text-[36px] font-semibold tracking-tight flex items-center justify-center transition-colors cursor-pointer ${
              dialMode === 'hour'
                ? 'bg-[#2B4374] text-[#D8E5FF] ring-2 ring-[#3B82F6]/60'
                : 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
            }`}
          >
            {padTwoDigits(hour)}
          </button>
          <span className="text-[32px] font-semibold text-[var(--pplx-ink-secondary)]">:</span>
          <button
            type="button"
            onClick={() => setDialMode('minute')}
            className={`w-[86px] h-[68px] rounded-2xl text-[36px] font-semibold tracking-tight flex items-center justify-center transition-colors cursor-pointer ${
              dialMode === 'minute'
                ? 'bg-[#2B4374] text-[#D8E5FF] ring-2 ring-[#3B82F6]/60'
                : 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
            }`}
          >
            {padTwoDigits(minute)}
          </button>
        </div>

        {manualInputMode ? (
          <div className="grid grid-cols-2 gap-3 py-4">
            <label className="space-y-1">
              <span className="text-[11.5px] text-[var(--pplx-ink-secondary)]">Jam (0–23)</span>
              <input
                type="number"
                min={0}
                max={23}
                value={hour}
                onChange={(e) => setHour(Math.max(0, Math.min(23, Number(e.target.value) || 0)))}
                className="w-full h-11 rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-3 text-[16px] font-pplx-mono text-[var(--pplx-ink)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11.5px] text-[var(--pplx-ink-secondary)]">Menit (0–59)</span>
              <input
                type="number"
                min={0}
                max={59}
                value={minute}
                onChange={(e) => setMinute(Math.max(0, Math.min(59, Number(e.target.value) || 0)))}
                className="w-full h-11 rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-3 text-[16px] font-pplx-mono text-[var(--pplx-ink)]"
              />
            </label>
          </div>
        ) : (
          <div className="flex justify-center">
            <svg
              ref={dialRef}
              viewBox="0 0 256 256"
              onClick={handleDialPointer}
              className="w-[244px] h-[244px] select-none cursor-pointer touch-none"
            >
              <circle cx="128" cy="128" r="118" fill="var(--pplx-surface-soft)" />
              {/* Selector hand */}
              <line x1="128" y1="128" x2={handX} y2={handY} stroke="#6E9AF8" strokeWidth="2.2" />
              <circle cx="128" cy="128" r="4" fill="#6E9AF8" />
              <circle cx={handX} cy={handY} r="17" fill="#6E9AF8" />

              {/* Outer ring (1..12 or minutes 00..55) */}
              {outerNumbers.map((num, idx) => {
                const a = ((idx * 30 - 90) * Math.PI) / 180;
                const x = 128 + 94 * Math.cos(a);
                const y = 128 + 94 * Math.sin(a);
                const active =
                  dialMode === 'hour' ? !isInnerRing && hour === num : Math.round(minute / 5) * 5 % 60 === num;
                return (
                  <text
                    key={`outer-${num}`}
                    x={x}
                    y={y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="13.5"
                    fontWeight={active ? '700' : '500'}
                    fill={active ? '#FFFFFF' : 'var(--pplx-ink)'}
                  >
                    {dialMode === 'minute' ? padTwoDigits(num) : num}
                  </text>
                );
              })}

              {/* Inner ring (00, 13..23 for 24h hours) */}
              {dialMode === 'hour' &&
                innerNumbers.map((num, idx) => {
                  const a = ((idx * 30 - 90) * Math.PI) / 180;
                  const x = 128 + 62 * Math.cos(a);
                  const y = 128 + 62 * Math.sin(a);
                  const active = isInnerRing && hour === num;
                  return (
                    <text
                      key={`inner-${num}`}
                      x={x}
                      y={y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="11.5"
                      fontWeight={active ? '700' : '500'}
                      fill={active ? '#FFFFFF' : 'var(--pplx-ink-secondary)'}
                    >
                      {padTwoDigits(num)}
                    </text>
                  );
                })}
            </svg>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-full text-[13px] font-medium text-[#7AA7FF] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => onConfirm(hour, minute)}
            className="px-5 py-2 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-[13px] font-semibold cursor-pointer"
          >
            Oke
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                       Main Settings Hierarchy Modal                        */
/* -------------------------------------------------------------------------- */

export interface SettingsHierarchyModalProps {
  open: boolean;
  initialTab?: string;
  user: PerplexityUser | null;
  settings: UserSettingsProfile;
  storage: StorageQuotaStatus | null;
  sessions?: SessionThread[];
  plugins?: PluginItem[];
  customMcpServers?: CustomMcpServerItem[];
  onClose: () => void;
  onSaveSettings: (next: UserSettingsProfile) => Promise<void> | void;
  onOpenPlans: () => void;
  onOpenSecurityArch: () => void;
  onOpenArtifacts: () => void;
  onOpenPlugins?: () => void;
  onTogglePlugin?: (id: string) => void;
  onSignOut: () => void;
  onDeleteAccount: () => Promise<void>;
}

export function SettingsHierarchyModal({
  open,
  initialTab = 'menu',
  user,
  settings,
  storage,
  sessions = [],
  plugins = [],
  customMcpServers = [],
  onClose,
  onSaveSettings,
  onOpenPlans,
  onOpenSecurityArch,
  onOpenArtifacts,
  onOpenPlugins,
  onTogglePlugin,
  onSignOut,
  onDeleteAccount,
}: SettingsHierarchyModalProps) {
  const [page, setPage] = useState<ExtendedSettingsTabId>(() => normalizeIncomingTab(initialTab));
  const [draft, setDraft] = useState<UserSettingsProfile>(() => ({
    ...DEFAULT_USER_SETTINGS,
    ...settings,
  }));
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [fontPickerOpen, setFontPickerOpen] = useState(false);
  const [sensitiveDialogOpen, setSensitiveDialogOpen] = useState(false);
  const [memoryDraftTitle, setMemoryDraftTitle] = useState('');
  const [memoryDraftContent, setMemoryDraftContent] = useState('');
  const [editingMemoryId, setEditingMemoryId] = useState<string | undefined>(undefined);
  const [reflectionMetric, setReflectionMetric] = useState<'conversations' | 'duration'>('conversations');
  const [dialTarget, setDialTarget] = useState<{
    ruleId: string;
    field: 'start' | 'end';
    hour: number;
    minute: number;
  } | null>(null);
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setPage(normalizeIncomingTab(initialTab));
      setDraft({
        ...DEFAULT_USER_SETTINGS,
        ...settings,
        displayName: settings.displayName || user?.displayName || '',
        capabilities: {
          ...DEFAULT_USER_SETTINGS.capabilities!,
          ...(settings.capabilities || {}),
        },
        notifications: {
          ...DEFAULT_USER_SETTINGS.notifications!,
          ...(settings.notifications || {}),
        },
        wellbeing: {
          ...DEFAULT_USER_SETTINGS.wellbeing!,
          ...(settings.wellbeing || {}),
          quietHours:
            settings.wellbeing?.quietHours && settings.wellbeing.quietHours.length > 0
              ? settings.wellbeing.quietHours
              : DEFAULT_USER_SETTINGS.wellbeing!.quietHours,
        },
        voicePrefs: {
          ...DEFAULT_USER_SETTINGS.voicePrefs!,
          ...(settings.voicePrefs || {}),
        },
      });
      setSavedNotice(false);
      setShowSignOutConfirm(false);
      setConfirmDeleteAccount(false);
      setFontPickerOpen(false);
      setSensitiveDialogOpen(false);
    }
  }, [open, initialTab, settings, user]);

  const commitDraft = async (next: UserSettingsProfile) => {
    setDraft(next);
    setSaving(true);
    try {
      await onSaveSettings(next);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  const reflectionAnalytics = useMemo(() => {
    const days = draft.wellbeing?.reflectionPeriodDays || 30;
    return computeReflectionMetrics(sessions, days);
  }, [sessions, draft.wellbeing?.reflectionPeriodDays]);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void commitDraft({ ...draft, avatarDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handlePlayVoicePreview = (voiceId: string, pitch: number, rate: number) => {
    setPreviewingVoiceId(voiceId);
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(
          'Halo, ini adalah pratinjau suara perfelyniX’s untuk diskusi harian Anda.'
        );
        utter.lang = draft.voicePrefs?.voiceLanguage || 'id-ID';
        utter.pitch = pitch;
        utter.rate = rate;
        utter.onend = () => setPreviewingVoiceId(null);
        utter.onerror = () => setPreviewingVoiceId(null);
        window.speechSynthesis.speak(utter);
        return;
      }
    } catch {
      // fall through
    }
    window.setTimeout(() => setPreviewingVoiceId(null), 900);
  };

  const pageTitleMap: Record<ExtendedSettingsTabId, string> = {
    menu: 'Pengaturan',
    account: 'Akun',
    billing: 'Penagihan',
    appearance: 'Tampilan',
    'ai-profile': "perfelyniX's Anda",
    capabilities: 'Kemampuan',
    notifications: 'Notifikasi',
    privacy: 'Privasi',
    wellbeing: 'Kesejahteraan',
    'wellbeing-focus': 'Waktu dan fokus',
    'wellbeing-reflection': 'Refleksi',
    connectors: 'Konektor',
    voice: 'Suara dan dikte',
    preferences: 'Tampilan',
  };

  const handleBack = () => {
    if (page === 'wellbeing-focus' || page === 'wellbeing-reflection') {
      setPage('wellbeing');
    } else if (page !== 'menu') {
      setPage('menu');
    } else {
      onClose();
    }
  };

  const displayName = draft.displayName || user?.displayName || 'Pengguna';
  const avatarInitial = displayName.trim().charAt(0).toUpperCase() || 'P';
  const resolvedAvatar = draft.avatarDataUrl || user?.photoURL || '';
  const capabilities = draft.capabilities || DEFAULT_USER_SETTINGS.capabilities!;
  const notifications = draft.notifications || DEFAULT_USER_SETTINGS.notifications!;
  const wellbeing = draft.wellbeing || DEFAULT_USER_SETTINGS.wellbeing!;
  const voicePrefs = draft.voicePrefs || DEFAULT_USER_SETTINGS.voicePrefs!;
  const memoryItems = draft.memoryItems || [];

  const mainMenuSections: Array<{
    id: ExtendedSettingsTabId;
    label: string;
    subtitle?: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'account',
      label: 'Akun',
      subtitle: user?.email || 'Profil & sesi perangkat',
      icon: <RuneUserCogIcon className="w-[18px] h-[18px]" />,
    },
    {
      id: 'billing',
      label: 'Penagihan',
      subtitle: `Paket ${(user?.plan || 'free').toUpperCase()}`,
      icon: <RuneCreditCardIcon className="w-[18px] h-[18px]" />,
    },
    {
      id: 'appearance',
      label: 'Tampilan',
      subtitle:
        draft.theme === 'dark' ? 'Gelap' : draft.theme === 'light' ? 'Terang' : 'Sistem',
      icon: <ClaudePaletteIcon className="w-[18px] h-[18px]" />,
    },
    {
      id: 'ai-profile',
      label: "perfelyniX's Anda",
      subtitle: 'Memori, instruksi & profil AI',
      icon: <ClaudeMemoryIcon className="w-[18px] h-[18px]" />,
    },
    {
      id: 'capabilities',
      label: 'Kemampuan',
      subtitle: 'Pencarian, Artefak, Kode & Akses alat',
      icon: <RuneCpuIcon className="w-[18px] h-[18px]" />,
    },
    {
      id: 'notifications',
      label: 'Notifikasi',
      icon: <ClaudeBellIcon className="w-[18px] h-[18px]" />,
    },
    {
      id: 'privacy',
      label: 'Privasi',
      subtitle: 'Retensi data, berbagi & Vault 512 MB',
      icon: <RuneShieldCheckIcon className="w-[18px] h-[18px]" />,
    },
    {
      id: 'wellbeing',
      label: 'Kesejahteraan',
      subtitle: 'Waktu & fokus · Refleksi',
      icon: <ClaudeWellbeingIcon className="w-[18px] h-[18px]" />,
    },
    {
      id: 'connectors',
      label: 'Konektor',
      subtitle: `${plugins.filter((p) => p.enabled).length + customMcpServers.filter((s) => s.enabled).length} aktif`,
      icon: <PplxIconPlug className="w-[18px] h-[18px]" />,
    },
    {
      id: 'voice',
      label: 'Suara dan dikte',
      subtitle:
        CLAUDE_VOICE_PRESETS.find((v) => v.id === voicePrefs.voiceId)?.name || 'Lembut',
      icon: <RuneVolume2Icon className="w-[18px] h-[18px]" />,
    },
  ];

  const renderRuleRow = (rule: QuietHourRule) => (
    <div
      key={rule.id}
      className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-[13.5px] font-medium text-[var(--pplx-ink)]">{rule.label}</div>
          <div className="text-[11.5px] text-[var(--pplx-ink-muted)]">
            {formatQuietHoursSchedule(rule)}
          </div>
        </div>
        <SettingsSwitch
          checked={rule.enabled}
          ariaLabel={`Aktifkan ${rule.label}`}
          onChange={(enabled) => {
            const nextRules = wellbeing.quietHours.map((r) =>
              r.id === rule.id ? { ...r, enabled } : r
            );
            void commitDraft({
              ...draft,
              wellbeing: { ...wellbeing, quietHours: nextRules },
            });
          }}
        />
      </div>

      {/* Day Initials M S S R K J S */}
      <div className="flex items-center justify-between gap-1.5">
        {DAY_INITIALS_ID.map((initial, dayIdx) => {
          const active = rule.days.includes(dayIdx);
          return (
            <button
              key={`${rule.id}-day-${dayIdx}`}
              type="button"
              onClick={() => {
                const nextDays = active
                  ? rule.days.filter((d) => d !== dayIdx)
                  : [...rule.days, dayIdx].sort((a, b) => a - b);
                const nextRules = wellbeing.quietHours.map((r) =>
                  r.id === rule.id ? { ...r, days: nextDays } : r
                );
                void commitDraft({
                  ...draft,
                  wellbeing: { ...wellbeing, quietHours: nextRules },
                });
              }}
              className={`w-8 h-8 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#3B82F6] text-white'
                  : 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)]'
              }`}
            >
              {initial}
            </button>
          );
        })}
      </div>

      {/* Start -> End Time Chips + Overnight hint */}
      <div className="flex items-center justify-between gap-2 pt-1 text-[12.5px]">
        <span className="text-[var(--pplx-ink-secondary)]">
          {rule.endHour < rule.startHour ? 'Berakhir keesokan harinya' : 'Rentang hari sama'}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setDialTarget({
                ruleId: rule.id,
                field: 'start',
                hour: rule.startHour,
                minute: rule.startMinute,
              })
            }
            className="px-2.5 py-1 rounded-lg bg-[var(--pplx-surface-soft)] hover:bg-[var(--pplx-surface-hover)] font-pplx-mono text-[12.5px] text-[var(--pplx-ink)] cursor-pointer"
          >
            {formatClockTime(rule.startHour, rule.startMinute)}
          </button>
          <span className="text-[var(--pplx-ink-muted)]">hingga</span>
          <button
            type="button"
            onClick={() =>
              setDialTarget({
                ruleId: rule.id,
                field: 'end',
                hour: rule.endHour,
                minute: rule.endMinute,
              })
            }
            className="px-2.5 py-1 rounded-lg bg-[var(--pplx-surface-soft)] hover:bg-[var(--pplx-surface-hover)] font-pplx-mono text-[12.5px] text-[var(--pplx-ink)] cursor-pointer"
          >
            {formatClockTime(rule.endHour, rule.endMinute)}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Pengaturan perfelyniX's"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[3px] p-0 sm:p-4"
          onClick={onClose}
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.18, ease: MODAL_EASE }}
            className="w-full h-full sm:h-auto sm:max-w-[780px] sm:max-h-[88dvh] flex flex-col sm:rounded-[24px] border-0 sm:border border-[var(--pplx-border)] bg-[var(--pplx-bg)] text-[var(--pplx-ink)] shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-5 h-14 border-b border-[var(--pplx-border)] bg-[var(--pplx-bg)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={handleBack}
                  aria-label={page === 'menu' ? 'Tutup pengaturan' : 'Kembali'}
                  className="p-2 -ml-1 rounded-full text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                >
                  <RuneArrowLeftIcon className="w-4 h-4" />
                </button>
                <h2 className="text-[16.5px] font-semibold text-[var(--pplx-ink)] truncate">
                  {pageTitleMap[page]}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {savedNotice && (
                  <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-emerald-600">
                    <RuneCheckIcon className="w-3.5 h-3.5" />
                    <span>Tersimpan</span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup pengaturan"
                  className="p-2 rounded-full text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                >
                  <RuneXIcon className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 flex overflow-hidden">
              {/* Desktop Left Menu Rail */}
              <nav
                aria-label="Menu Pengaturan"
                className="hidden md:flex md:w-[248px] shrink-0 flex-col border-r border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-2.5 overflow-y-auto overscroll-contain space-y-0.5"
              >
                {mainMenuSections.map((item) => {
                  const isActive =
                    page === item.id ||
                    (item.id === 'wellbeing' &&
                      (page === 'wellbeing-focus' || page === 'wellbeing-reflection'));
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPage(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[var(--pplx-surface)] text-[var(--pplx-ink)] border border-[var(--pplx-border)] shadow-2xs'
                          : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                      }`}
                    >
                      <span className={isActive ? 'text-[var(--pplx-accent)]' : ''}>{item.icon}</span>
                      <span className="text-[13.5px] font-medium truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Active Panel Content */}
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
                {/* Mobile Root Menu List */}
                {page === 'menu' && (
                  <div className="space-y-4">
                    {/* User Identity Card */}
                    {user && (
                      <button
                        type="button"
                        onClick={() => setPage('account')}
                        className="w-full flex items-center gap-3.5 rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-4 text-left hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
                      >
                        {resolvedAvatar ? (
                          <img
                            src={resolvedAvatar}
                            alt={displayName}
                            className="w-11 h-11 rounded-full object-cover shrink-0"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span
                            className="w-11 h-11 rounded-full text-white text-[17px] font-semibold flex items-center justify-center shrink-0"
                            style={{ backgroundColor: draft.avatarColor || '#C96442' }}
                          >
                            {avatarInitial}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-[15px] font-semibold text-[var(--pplx-ink)] truncate">
                            {displayName}
                          </div>
                          <div className="text-[12.5px] text-[var(--pplx-ink-secondary)] truncate">
                            {user.email}
                          </div>
                        </div>
                        <RuneChevronRightIcon className="w-4 h-4 text-[var(--pplx-ink-muted)] shrink-0" />
                      </button>
                    )}

                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] divide-y divide-[var(--pplx-border)] overflow-hidden">
                      {mainMenuSections.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setPage(item.id)}
                          className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <span className="text-[var(--pplx-ink-secondary)] shrink-0">
                              {item.icon}
                            </span>
                            <div className="min-w-0">
                              <div className="text-[14px] font-medium text-[var(--pplx-ink)] truncate">
                                {item.label}
                              </div>
                              {item.subtitle && (
                                <div className="text-[12px] text-[var(--pplx-ink-muted)] truncate">
                                  {item.subtitle}
                                </div>
                              )}
                            </div>
                          </div>
                          <RuneChevronRightIcon className="w-4 h-4 text-[var(--pplx-ink-muted)] shrink-0" />
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center justify-center gap-2 pt-2 text-[12px] text-[var(--pplx-ink-muted)]">
                      <PerfelynixLogoMark className="w-4 h-4 text-[var(--pplx-accent)]" />
                      <span>perfelyniX&#39;s Workspace · perfelynix.com</span>
                    </div>
                  </div>
                )}

                {/* AKUN */}
                {page === 'account' && (
                  <div className="space-y-5">
                    <div className="flex flex-col items-center text-center gap-2.5 py-2">
                      {resolvedAvatar ? (
                        <img
                          src={resolvedAvatar}
                          alt={displayName}
                          className="w-20 h-20 rounded-full object-cover ring-2 ring-[var(--pplx-border)]"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div
                          className="w-20 h-20 rounded-full text-white text-[30px] font-semibold flex items-center justify-center shadow-sm"
                          style={{ backgroundColor: draft.avatarColor || '#C96442' }}
                        >
                          {avatarInitial}
                        </div>
                      )}

                      <div className="text-[13px] text-[var(--pplx-ink-secondary)]">
                        {user?.email || 'Tamu perfelyniX’s'}
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <input
                          ref={avatarInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleAvatarUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => avatarInputRef.current?.click()}
                          className="px-4 py-1.5 rounded-full border border-[var(--pplx-border-strong)] bg-[var(--pplx-surface)] hover:bg-[var(--pplx-surface-soft)] text-[12.5px] font-medium cursor-pointer"
                        >
                          Edit foto
                        </button>
                        {draft.avatarDataUrl && (
                          <button
                            type="button"
                            onClick={() => void commitDraft({ ...draft, avatarDataUrl: '' })}
                            className="px-3 py-1.5 rounded-full text-[12px] text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)] cursor-pointer"
                          >
                            Reset foto
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 pt-1">
                        {AVATAR_SWATCHES.map((swatch) => (
                          <button
                            key={swatch}
                            type="button"
                            onClick={() => void commitDraft({ ...draft, avatarColor: swatch })}
                            aria-label={`Warna avatar ${swatch}`}
                            className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                              (draft.avatarColor || '#C96442') === swatch
                                ? 'scale-110 ring-2 ring-offset-2 ring-[var(--pplx-accent)] ring-offset-[var(--pplx-bg)]'
                                : ''
                            }`}
                            style={{ backgroundColor: swatch }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] divide-y divide-[var(--pplx-border)] overflow-hidden">
                      <label className="block px-4 py-3 space-y-1">
                        <span className="text-[11.5px] font-medium text-[var(--pplx-ink-muted)]">
                          Nama lengkap
                        </span>
                        <input
                          type="text"
                          value={draft.displayName}
                          onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                          placeholder="Nama lengkap Anda"
                          className="w-full bg-transparent text-[14.5px] text-[var(--pplx-ink)] focus:outline-none"
                        />
                      </label>
                      <label className="block px-4 py-3 space-y-1">
                        <span className="text-[11.5px] font-medium text-[var(--pplx-ink-muted)]">
                          Nama panggilan (bagaimana perfelyniX&#39;s memanggil Anda)
                        </span>
                        <input
                          type="text"
                          value={draft.nickname || ''}
                          onChange={(e) => setDraft({ ...draft, nickname: e.target.value })}
                          placeholder="Contoh: Arga"
                          className="w-full bg-transparent text-[14.5px] text-[var(--pplx-ink)] focus:outline-none"
                        />
                      </label>
                      <label className="block px-4 py-3 space-y-1">
                        <span className="text-[11.5px] font-medium text-[var(--pplx-ink-muted)]">
                          Handle pengguna
                        </span>
                        <input
                          type="text"
                          value={draft.username}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              username: e.target.value.toLowerCase().replace(/[^a-z0-9_.-]/g, ''),
                            })
                          }
                          placeholder="username"
                          className="w-full bg-transparent font-pplx-mono text-[13.5px] text-[var(--pplx-ink)] focus:outline-none"
                        />
                      </label>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void commitDraft(draft)}
                        className="px-4 py-2 rounded-full bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white text-[13px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        {saving ? 'Menyimpan…' : 'Simpan profil akun'}
                      </button>
                    </div>

                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] divide-y divide-[var(--pplx-border)] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setShowSignOutConfirm(true)}
                        className="w-full flex items-center justify-between px-4 py-3.5 text-left text-[14px] font-medium text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <RuneLogOutIcon className="w-4 h-4 text-[var(--pplx-ink-secondary)]" />
                          <span>Keluar</span>
                        </span>
                        <RuneChevronRightIcon className="w-4 h-4 text-[var(--pplx-ink-muted)]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteAccount(true)}
                        className="w-full flex items-center justify-between px-4 py-3.5 text-left text-[14px] font-medium text-red-500 hover:bg-red-500/10 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <RuneTrashIcon className="w-4 h-4" />
                          <span>Hapus akun</span>
                        </span>
                        <RuneChevronRightIcon className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Confirm Sign Out Dialog */}
                    {showSignOutConfirm && (
                      <div className="rounded-2xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-surface)] p-4 space-y-3">
                        <div className="text-[14.5px] font-semibold text-[var(--pplx-ink)]">
                          Hapus dari perangkat ini
                        </div>
                        <p className="text-[12.5px] text-[var(--pplx-ink-secondary)]">
                          Riwayat cloud dan artefak Anda tetap aman di server perfelyniX&#39;s. Anda bisa masuk kembali kapan saja.
                        </p>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setShowSignOutConfirm(false)}
                            className="px-3.5 py-1.5 rounded-full text-[12.5px] font-medium text-[var(--pplx-ink-secondary)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onSignOut();
                            }}
                            className="px-4 py-1.5 rounded-full bg-[var(--pplx-btn-dark)] text-white text-[12.5px] font-medium cursor-pointer"
                          >
                            Keluar sekarang
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Confirm Delete Account */}
                    {confirmDeleteAccount && (
                      <div className="rounded-2xl border border-red-400/50 bg-red-500/10 p-4 space-y-3">
                        <div className="text-[14px] font-semibold text-red-500">
                          Hapus akun &amp; seluruh Cloud Vault secara permanen?
                        </div>
                        <p className="text-[12.5px] text-[var(--pplx-ink-secondary)]">
                          Tindakan ini tidak dapat dibatalkan dan akan menghapus seluruh riwayat, proyek, serta artefak tersimpan.
                        </p>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteAccount(false)}
                            className="px-3.5 py-1.5 rounded-full text-[12.5px] font-medium text-[var(--pplx-ink-secondary)] cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            disabled={deleting}
                            onClick={async () => {
                              setDeleting(true);
                              try {
                                await onDeleteAccount();
                                onClose();
                              } finally {
                                setDeleting(false);
                              }
                            }}
                            className="px-4 py-1.5 rounded-full bg-red-600 text-white text-[12.5px] font-medium cursor-pointer disabled:opacity-50"
                          >
                            {deleting ? 'Menghapus…' : 'Hapus permanen'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* PENAGIHAN */}
                {page === 'billing' && (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-5 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-[12px] uppercase tracking-wide text-[var(--pplx-ink-muted)] font-medium">
                            Paket saat ini
                          </div>
                          <div className="text-[20px] font-semibold text-[var(--pplx-ink)]">
                            perfelyniX&#39;s {(user?.plan || 'free').toUpperCase()}
                          </div>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)] text-[12px] font-semibold">
                          Aktif
                        </span>
                      </div>
                      <p className="text-[13px] text-[var(--pplx-ink-secondary)] leading-relaxed">
                        {user?.plan === 'max'
                          ? 'Akses penuh LYNIX Deep Pro, 50 GB Cloud Vault, serta orkestrasi paralel tanpa batas.'
                          : user?.plan === 'pro'
                          ? 'Kapasitas 5 GB Cloud Vault, riset mendalam prioritas, dan konektor MCP kustom.'
                          : 'Paket gratis mencakup 512 MB Cloud Vault, pencarian web real-time, Proyek, dan Sandbox Code.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenPlans();
                        }}
                        className="w-full h-10 rounded-full bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white text-[13.5px] font-medium cursor-pointer"
                      >
                        Tingkatkan paket
                      </button>
                    </div>
                  </div>
                )}

                {/* TAMPILAN */}
                {(page === 'appearance' || page === 'preferences') && (
                  <div className="space-y-6">
                    <div className="space-y-2.5">
                      <div className="text-[13px] font-semibold text-[var(--pplx-ink)]">
                        Mode warna
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        {/* Terang Card */}
                        <button
                          type="button"
                          onClick={() => void commitDraft({ ...draft, theme: 'light' })}
                          className="group flex flex-col items-center gap-2 cursor-pointer"
                        >
                          <div
                            className={`w-full aspect-[4/3] rounded-2xl border p-2.5 bg-[#FAF9F5] flex flex-col justify-between transition-all ${
                              draft.theme === 'light'
                                ? 'border-[#3B82F6] ring-2 ring-[#3B82F6]/40'
                                : 'border-[var(--pplx-border)] group-hover:border-[var(--pplx-border-strong)]'
                            }`}
                          >
                            <div className="w-8 h-1.5 rounded-full bg-[#1F1E1C]/20" />
                            <div className="space-y-1">
                              <div className="w-full h-2 rounded bg-[#FFFFFF] border border-black/10" />
                              <div className="w-3/4 h-2 rounded bg-[#EFECE6]" />
                            </div>
                          </div>
                          <span className="text-[12.5px] font-medium text-[var(--pplx-ink)]">
                            Terang
                          </span>
                        </button>

                        {/* Gelap Card */}
                        <button
                          type="button"
                          onClick={() => void commitDraft({ ...draft, theme: 'dark' })}
                          className="group flex flex-col items-center gap-2 cursor-pointer"
                        >
                          <div
                            className={`w-full aspect-[4/3] rounded-2xl border p-2.5 bg-[#141413] flex flex-col justify-between transition-all ${
                              draft.theme === 'dark'
                                ? 'border-[#3B82F6] ring-2 ring-[#3B82F6]/40'
                                : 'border-[var(--pplx-border)] group-hover:border-[var(--pplx-border-strong)]'
                            }`}
                          >
                            <div className="w-8 h-1.5 rounded-full bg-[#F4F2ED]/25" />
                            <div className="space-y-1">
                              <div className="w-full h-2 rounded bg-[#2B2A27]" />
                              <div className="w-3/4 h-2 rounded bg-[#363430]" />
                            </div>
                          </div>
                          <span className="text-[12.5px] font-medium text-[var(--pplx-ink)]">
                            Gelap
                          </span>
                        </button>

                        {/* Sistem Split Card */}
                        <button
                          type="button"
                          onClick={() => void commitDraft({ ...draft, theme: 'system' })}
                          className="group flex flex-col items-center gap-2 cursor-pointer"
                        >
                          <div
                            className={`w-full aspect-[4/3] rounded-2xl border overflow-hidden grid grid-cols-2 transition-all ${
                              draft.theme === 'system'
                                ? 'border-[#3B82F6] ring-2 ring-[#3B82F6]/40'
                                : 'border-[var(--pplx-border)] group-hover:border-[var(--pplx-border-strong)]'
                            }`}
                          >
                            <div className="bg-[#FAF9F5] p-2 flex flex-col justify-between">
                              <div className="w-5 h-1.5 rounded-full bg-black/20" />
                              <div className="w-full h-2 rounded bg-white border border-black/10" />
                            </div>
                            <div className="bg-[#141413] p-2 flex flex-col justify-between">
                              <div className="w-5 h-1.5 rounded-full bg-white/25" />
                              <div className="w-full h-2 rounded bg-[#2B2A27]" />
                            </div>
                          </div>
                          <span className="text-[12.5px] font-medium text-[var(--pplx-ink)]">
                            Sistem
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* Gaya font */}
                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] divide-y divide-[var(--pplx-border)] overflow-hidden">
                      <div className="p-4 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-[13.5px] font-medium text-[var(--pplx-ink)]">
                            Gaya font
                          </div>
                          <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                            Pilih tipografi antarmuka aplikasi
                          </div>
                        </div>
                        <div className="inline-flex rounded-full bg-[var(--pplx-surface-soft)] p-0.5">
                          {(
                            [
                              { id: 'default', label: 'Default' },
                              { id: 'system', label: 'Sistem' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => void commitDraft({ ...draft, fontStyle: opt.id })}
                              className={`px-3 py-1 rounded-full text-[12px] font-medium cursor-pointer transition-colors ${
                                (draft.fontStyle || 'default') === opt.id
                                  ? 'bg-[var(--pplx-surface)] text-[var(--pplx-ink)] shadow-2xs'
                                  : 'text-[var(--pplx-ink-secondary)]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Font respons popover/selector */}
                      <div className="p-4 space-y-2.5">
                        <button
                          type="button"
                          onClick={() => setFontPickerOpen((v) => !v)}
                          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <div>
                            <div className="text-[13.5px] font-medium text-[var(--pplx-ink)]">
                              Font respons
                            </div>
                            <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                              {draft.responseFont === 'serif'
                                ? "perfelyniX's Serif"
                                : 'Samakan dengan antarmuka'}
                            </div>
                          </div>
                          <RuneChevronRightIcon
                            className={`w-4 h-4 text-[var(--pplx-ink-muted)] transition-transform ${
                              fontPickerOpen ? 'rotate-90' : ''
                            }`}
                          />
                        </button>

                        {fontPickerOpen && (
                          <div className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] divide-y divide-[var(--pplx-border)] overflow-hidden">
                            {(
                              [
                                {
                                  id: 'match',
                                  answerFont: 'sans' as const,
                                  label: 'Samakan dengan antarmuka',
                                  sample: 'Mengikuti gaya font antarmuka yang bersih dan modern.',
                                },
                                {
                                  id: 'serif',
                                  answerFont: 'serif' as const,
                                  label: "perfelyniX's Serif",
                                  sample: 'Tipografi editorial bernuansa literer untuk kenyamanan baca panjang.',
                                },
                              ] as const
                            ).map((opt) => {
                              const active = (draft.responseFont || 'match') === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => {
                                    void commitDraft({
                                      ...draft,
                                      responseFont: opt.id,
                                      answerFont: opt.answerFont,
                                    });
                                    setFontPickerOpen(false);
                                  }}
                                  className="w-full flex items-center justify-between gap-3 px-3.5 py-3 text-left hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                                >
                                  <div>
                                    <div
                                      className={`text-[13.5px] font-medium text-[var(--pplx-ink)] ${
                                        opt.id === 'serif' ? 'font-pplx-serif text-[15px]' : ''
                                      }`}
                                    >
                                      {opt.label}
                                    </div>
                                    <div className="text-[11.5px] text-[var(--pplx-ink-muted)]">
                                      {opt.sample}
                                    </div>
                                  </div>
                                  {active && <RuneCheckIcon className="w-4 h-4 text-[#3B82F6] shrink-0" />}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* PERFELYNIX'S ANDA (MEMORI + AI PROFILE) */}
                {page === 'ai-profile' && (
                  <div className="space-y-5">
                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] divide-y divide-[var(--pplx-border)] overflow-hidden">
                      <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                        <div>
                          <div className="text-[14px] font-medium text-[var(--pplx-ink)]">Memori</div>
                          <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                            Ingat preferensi &amp; konteks proyek lintas percakapan
                          </div>
                        </div>
                        <SettingsSwitch
                          checked={draft.memoryEnabled !== false}
                          ariaLabel="Aktifkan Memori"
                          onChange={(memoryEnabled) => void commitDraft({ ...draft, memoryEnabled })}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                        <div>
                          <div className="text-[14px] font-medium text-[var(--pplx-ink)]">
                            Topik sensitif
                          </div>
                          <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                            Kelola jeda atau reset ingatan topik sensitif
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSensitiveDialogOpen((v) => !v)}
                          className="px-3 py-1 rounded-full bg-[var(--pplx-surface-soft)] hover:bg-[var(--pplx-surface-hover)] text-[12px] font-medium cursor-pointer"
                        >
                          Kelola
                        </button>
                      </div>
                    </div>

                    {sensitiveDialogOpen && (
                      <div className="rounded-2xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-surface)] p-4 space-y-3">
                        <div className="text-[13.5px] font-semibold text-[var(--pplx-ink)]">
                          Kontrol Memori Topik Sensitif
                        </div>
                        <p className="text-[12.5px] text-[var(--pplx-ink-secondary)]">
                          Jeda sementara perekaman konteks sensitif atau bersihkan catatan topik sensitif dari memori Anda.
                        </p>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const pausedUntil = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
                              void commitDraft({
                                ...draft,
                                sensitiveMemoryEnabled: false,
                                memoryPausedUntil: pausedUntil,
                              });
                              setSensitiveDialogOpen(false);
                            }}
                            className="px-3.5 py-1.5 rounded-full bg-[var(--pplx-surface-soft)] text-[12.5px] font-medium cursor-pointer"
                          >
                            Jeda 24 jam
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void commitDraft({
                                ...draft,
                                memoryItems: [],
                                sensitiveMemoryEnabled: false,
                                memoryPausedUntil: '',
                              });
                              setSensitiveDialogOpen(false);
                            }}
                            className="px-3.5 py-1.5 rounded-full bg-red-600 text-white text-[12.5px] font-medium cursor-pointer"
                          >
                            Reset semua memori
                          </button>
                        </div>
                      </div>
                    )}

                    {/* File memori CRUD */}
                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[14px] font-semibold text-[var(--pplx-ink)]">
                            File memori ({memoryItems.length})
                          </div>
                          <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                            Catatan singkat yang langsung disuntikkan ke setiap jawaban baru
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2">
                        <input
                          type="text"
                          value={memoryDraftTitle}
                          onChange={(e) => setMemoryDraftTitle(e.target.value)}
                          placeholder="Judul memori (mis. Stack TypeScript & Tailwind)"
                          className="w-full h-9 rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-3 text-[13px] text-[var(--pplx-ink)]"
                        />
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={memoryDraftContent}
                            onChange={(e) => setMemoryDraftContent(e.target.value)}
                            placeholder="Isi catatan memori yang ingin selalu diingat…"
                            className="flex-1 min-w-0 h-9 rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-3 text-[13px] text-[var(--pplx-ink)]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const nextMem = upsertMemoryItem(memoryItems, {
                                id: editingMemoryId,
                                title: memoryDraftTitle,
                                content: memoryDraftContent,
                              });
                              if (nextMem !== memoryItems || editingMemoryId) {
                                void commitDraft({ ...draft, memoryItems: nextMem });
                                setMemoryDraftTitle('');
                                setMemoryDraftContent('');
                                setEditingMemoryId(undefined);
                              }
                            }}
                            className="px-3.5 h-9 rounded-xl bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white text-[12.5px] font-medium cursor-pointer shrink-0 inline-flex items-center gap-1"
                          >
                            <RunePlusIcon className="w-3.5 h-3.5" />
                            <span>{editingMemoryId ? 'Simpan' : 'Tambah'}</span>
                          </button>
                        </div>
                      </div>

                      {memoryItems.length > 0 && (
                        <div className="space-y-2 pt-1">
                          {memoryItems.map((mem: MemoryFileItem) => (
                            <div
                              key={mem.id}
                              className="flex items-start justify-between gap-2 rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] px-3 py-2.5"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMemoryId(mem.id);
                                  setMemoryDraftTitle(mem.title);
                                  setMemoryDraftContent(mem.content);
                                }}
                                className="min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <div className="text-[13px] font-medium text-[var(--pplx-ink)] truncate">
                                  {mem.title}
                                </div>
                                <div className="text-[12px] text-[var(--pplx-ink-secondary)] line-clamp-2">
                                  {mem.content}
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextMem = removeMemoryItem(memoryItems, mem.id);
                                  void commitDraft({ ...draft, memoryItems: nextMem });
                                }}
                                aria-label={`Hapus memori ${mem.title}`}
                                className="p-1.5 rounded-lg text-[var(--pplx-ink-muted)] hover:text-red-500 cursor-pointer shrink-0"
                              >
                                <RuneTrashIcon className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Bio & Personalization */}
                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-4 space-y-3">
                      <div className="text-[14px] font-semibold text-[var(--pplx-ink)]">
                        Preferensi Gaya Jawaban
                      </div>
                      <textarea
                        rows={2}
                        value={draft.aiBio}
                        onChange={(e) => setDraft({ ...draft, aiBio: e.target.value })}
                        placeholder="Perkenalkan peran atau keahlian Anda…"
                        className="w-full rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-3 py-2 text-[13px] text-[var(--pplx-ink)] resize-none"
                      />
                      <textarea
                        rows={2}
                        value={draft.aiCustomInstructions}
                        onChange={(e) =>
                          setDraft({ ...draft, aiCustomInstructions: e.target.value })
                        }
                        placeholder="Instruksi khusus persisten (mis. selalu jawab ringkas dengan contoh TypeScript)…"
                        className="w-full rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-3 py-2 text-[13px] text-[var(--pplx-ink)] resize-none"
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void commitDraft(draft)}
                          className="px-4 py-1.5 rounded-full bg-[var(--pplx-btn-dark)] text-white text-[12.5px] font-medium cursor-pointer"
                        >
                          Simpan instruksi
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* KEMAMPUAN */}
                {page === 'capabilities' && (
                  <div className="space-y-5">
                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] divide-y divide-[var(--pplx-border)] overflow-hidden">
                      {(
                        [
                          {
                            key: 'webSearch',
                            label: 'Pencarian web',
                            desc: 'Akses sumber web & kutipan langsung secara real-time',
                          },
                          {
                            key: 'artifacts',
                            label: 'Artefak',
                            desc: 'Buat dokumen, kode, serta diagram interaktif terpisah',
                          },
                          {
                            key: 'inChatVisualizations',
                            label: 'Visualisasi dalam chat',
                            desc: 'Tampilkan grafik, tabel terstruktur, dan komponen 3D di dalam thread',
                          },
                          {
                            key: 'codeExecution',
                            label: 'Eksekusi kode',
                            desc: 'Jalankan kode dan perintah sandbox Superserve secara aman',
                          },
                          {
                            key: 'outboundNetworkAccess',
                            label: 'Izinkan akses jaringan keluar',
                            desc: 'Izinkan paket & endpoint luar terhubung saat riset atau sandbox aktif',
                          },
                        ] as const
                      ).map((row) => (
                        <div key={row.key} className="flex items-center justify-between gap-3 px-4 py-3.5">
                          <div>
                            <div className="text-[14px] font-medium text-[var(--pplx-ink)]">
                              {row.label}
                            </div>
                            <div className="text-[12px] text-[var(--pplx-ink-muted)]">{row.desc}</div>
                          </div>
                          <SettingsSwitch
                            checked={Boolean(capabilities[row.key])}
                            ariaLabel={row.label}
                            onChange={(val) =>
                              void commitDraft({
                                ...draft,
                                capabilities: { ...capabilities, [row.key]: val },
                              })
                            }
                          />
                        </div>
                      ))}
                    </div>

                    {/* Lanjutan -> Akses alat */}
                    <div className="space-y-2.5">
                      <div className="text-[12px] font-semibold uppercase tracking-wide text-[var(--pplx-ink-muted)]">
                        Lanjutan · Akses alat
                      </div>
                      <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] divide-y divide-[var(--pplx-border)] overflow-hidden">
                        {(
                          [
                            {
                              id: 'auto',
                              label: 'Otomatis',
                              desc: 'Muat dan jalankan alat relevan sesuai kebutuhan tugas.',
                            },
                            {
                              id: 'prompt',
                              label: 'Sesuai permintaan',
                              desc: 'Minta persetujuan sebelum alat eksternal dijalankan.',
                            },
                            {
                              id: 'restricted',
                              label: 'Selalu tersedia',
                              desc: 'Pertahankan definisi konektor aktif penuh di setiap percakapan.',
                            },
                          ] as const
                        ).map((opt) => {
                          const selected = capabilities.toolAccess === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                void commitDraft({
                                  ...draft,
                                  capabilities: { ...capabilities, toolAccess: opt.id },
                                })
                              }
                              className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                            >
                              <div>
                                <div className="text-[14px] font-medium text-[var(--pplx-ink)]">
                                  {opt.label}
                                </div>
                                <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                                  {opt.desc}
                                </div>
                              </div>
                              <span
                                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                  selected ? 'border-[#3B82F6]' : 'border-[var(--pplx-border-strong)]'
                                }`}
                              >
                                {selected && <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6]" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] px-4 py-3.5 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-[14px] font-medium text-[var(--pplx-ink)]">
                            Peralihan model saat pesan ditandai
                          </div>
                          <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                            Gunakan jalur fallback otomatis bila beban model utama tinggi
                          </div>
                        </div>
                        <SettingsSwitch
                          checked={capabilities.modelSwitchOnFlag}
                          ariaLabel="Peralihan model saat pesan ditandai"
                          onChange={(modelSwitchOnFlag) =>
                            void commitDraft({
                              ...draft,
                              capabilities: { ...capabilities, modelSwitchOnFlag },
                            })
                          }
                        />
                      </div>

                      <label className="block rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] px-4 py-3.5 space-y-1.5">
                        <span className="text-[13px] font-medium text-[var(--pplx-ink)]">
                          Mesin Media Visual Default
                        </span>
                        <select
                          value={normalizeMediaEngineId(draft.defaultMediaEngine)}
                          onChange={(e) =>
                            void commitDraft({
                              ...draft,
                              defaultMediaEngine: normalizeMediaEngineId(e.target.value),
                            })
                          }
                          className="w-full h-9 rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-3 text-[13px] text-[var(--pplx-ink)]"
                        >
                          <option value="lynix-visual-studio">LYNIX Visual Studio</option>
                          <option value="lynix-photoreal">LYNIX Photoreal</option>
                          <option value="lynix-motion-studio">LYNIX Motion Studio</option>
                        </select>
                      </label>
                    </div>
                  </div>
                )}

                {/* NOTIFIKASI */}
                {page === 'notifications' && (
                  <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] divide-y divide-[var(--pplx-border)] overflow-hidden">
                    {(
                      [
                        {
                          key: 'pushEnabled',
                          label: 'Notifikasi tugas selesai',
                          desc: 'Beri tahu saat riset panjang atau tugas Code selesai dijalankan',
                        },
                        {
                          key: 'completionSound',
                          label: 'Suara penyelesaian',
                          desc: 'Bunyikan nada lembut ketika jawaban selesai dirangkum',
                        },
                        {
                          key: 'emailDigestEnabled',
                          label: 'Ringkasan email berkala',
                          desc: 'Kirim ringkasan otomatisasi ke email akun Anda',
                        },
                        {
                          key: 'quietRespectsNotifications',
                          label: 'Hormati Jam Tenang',
                          desc: 'Senyapkan notifikasi otomatis selama jadwal Jam Tenang aktif',
                        },
                      ] as const
                    ).map((item) => (
                      <div key={item.key} className="flex items-center justify-between gap-3 px-4 py-3.5">
                        <div>
                          <div className="text-[14px] font-medium text-[var(--pplx-ink)]">
                            {item.label}
                          </div>
                          <div className="text-[12px] text-[var(--pplx-ink-muted)]">{item.desc}</div>
                        </div>
                        <SettingsSwitch
                          checked={Boolean(notifications[item.key])}
                          ariaLabel={item.label}
                          onChange={(val) =>
                            void commitDraft({
                              ...draft,
                              notificationSoundEnabled:
                                item.key === 'completionSound' ? val : draft.notificationSoundEnabled,
                              notifications: { ...notifications, [item.key]: val },
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                )}

                {/* PRIVASI */}
                {page === 'privacy' && (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-4 space-y-2.5">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-semibold text-[var(--pplx-ink)] flex items-center gap-2">
                          <RuneServerIcon className="w-4 h-4 text-[var(--pplx-accent)]" />
                          <span>Cloud Artifacts Storage Vault</span>
                        </span>
                        <span className="font-pplx-mono text-[12px] text-[var(--pplx-ink-secondary)]">
                          {storage
                            ? `${formatBytes(storage.usedBytes)} / ${formatBytes(storage.quotaBytes)}`
                            : '0 B / 512.0 MB'}
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[var(--pplx-surface-soft)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--pplx-accent)]"
                          style={{ width: `${Math.min(100, storage?.percentUsed || 0)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[12px] text-[var(--pplx-ink-muted)]">
                        <span>{storage?.artifactsCount || 0} artefak tersimpan</span>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenArtifacts();
                          }}
                          className="text-[var(--pplx-accent)] font-medium hover:underline cursor-pointer"
                        >
                          Kelola Artefak
                        </button>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] divide-y divide-[var(--pplx-border)] overflow-hidden">
                      <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                        <div>
                          <div className="text-[14px] font-medium text-[var(--pplx-ink)]">
                            Retensi riwayat percakapan
                          </div>
                          <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                            Simpan thread di ruang kerja cloud terisolasi Anda
                          </div>
                        </div>
                        <SettingsSwitch
                          checked={draft.dataRetention}
                          ariaLabel="Retensi riwayat percakapan"
                          onChange={(dataRetention) => void commitDraft({ ...draft, dataRetention })}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                        <div>
                          <div className="text-[14px] font-medium text-[var(--pplx-ink)]">
                            Jangan gunakan untuk pelatihan model
                          </div>
                          <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                            Pengecualian penuh atas percakapan dan file lampiran Anda
                          </div>
                        </div>
                        <SettingsSwitch
                          checked={draft.aiTrainingOptOut}
                          ariaLabel="Jangan gunakan untuk pelatihan model"
                          onChange={(aiTrainingOptOut) =>
                            void commitDraft({ ...draft, aiTrainingOptOut })
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                        <div>
                          <div className="text-[14px] font-medium text-[var(--pplx-ink)]">
                            Berbagi snapshot default
                          </div>
                          <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                            {draft.privacyShareMode === 'link'
                              ? 'Siapa saja yang memiliki tautan'
                              : 'Hanya Anda'}
                          </div>
                        </div>
                        <select
                          value={draft.privacyShareMode || 'private'}
                          onChange={(e) =>
                            void commitDraft({
                              ...draft,
                              privacyShareMode: e.target.value as 'private' | 'link',
                            })
                          }
                          className="h-8 rounded-lg border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-2.5 text-[12.5px]"
                        >
                          <option value="private">Hanya Anda</option>
                          <option value="link">Memiliki tautan</option>
                        </select>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSecurityArch();
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[var(--pplx-border)] bg-[var(--pplx-surface)] hover:bg-[var(--pplx-surface-soft)] text-[13px] font-medium cursor-pointer"
                    >
                      <RuneShieldCheckIcon className="w-4 h-4 text-[var(--pplx-accent)]" />
                      <span>Keamanan &amp; Arsitektur Anti-Jailbreak</span>
                    </button>
                  </div>
                )}

                {/* KESEJAHTERAAN ROOT */}
                {page === 'wellbeing' && (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] divide-y divide-[var(--pplx-border)] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setPage('wellbeing-focus')}
                        className="w-full flex items-center justify-between gap-3 px-4 py-4 text-left hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                      >
                        <div>
                          <div className="text-[14.5px] font-medium text-[var(--pplx-ink)]">
                            Waktu dan fokus
                          </div>
                          <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                            Pengingat istirahat &amp; jadwal Jam Tenang otomatis
                          </div>
                        </div>
                        <RuneChevronRightIcon className="w-4 h-4 text-[var(--pplx-ink-muted)] shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setPage('wellbeing-reflection')}
                        className="w-full flex items-center justify-between gap-3 px-4 py-4 text-left hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                      >
                        <div>
                          <div className="text-[14.5px] font-medium text-[var(--pplx-ink)]">
                            Refleksi
                          </div>
                          <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                            Ringkasan percakapan, durasi penggunaan &amp; pola jam produktif
                          </div>
                        </div>
                        <RuneChevronRightIcon className="w-4 h-4 text-[var(--pplx-ink-muted)] shrink-0" />
                      </button>
                    </div>
                  </div>
                )}

                {/* KESEJAHTERAAN -> WAKTU DAN FOKUS */}
                {page === 'wellbeing-focus' && (
                  <div className="space-y-5">
                    {/* Pengingat istirahat */}
                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-[14px] font-medium text-[var(--pplx-ink)]">
                            Pengingat istirahat
                          </div>
                          <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                            Ingatkan secara lembut setelah sesi bekerja berkepanjangan
                          </div>
                        </div>
                        <SettingsSwitch
                          checked={wellbeing.restReminderEnabled}
                          ariaLabel="Pengingat istirahat"
                          onChange={(restReminderEnabled) =>
                            void commitDraft({
                              ...draft,
                              wellbeing: { ...wellbeing, restReminderEnabled },
                            })
                          }
                        />
                      </div>

                      {wellbeing.restReminderEnabled && (
                        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--pplx-border)] text-[13px]">
                          <span className="text-[var(--pplx-ink-secondary)]">Interval pengingat</span>
                          <div className="flex items-center gap-2">
                            <select
                              aria-label="Interval pengingat istirahat"
                              value={wellbeing.restReminderIntervalMin}
                              onChange={(e) =>
                                void commitDraft({
                                  ...draft,
                                  wellbeing: {
                                    ...wellbeing,
                                    restReminderIntervalMin: Number(e.target.value) || 60,
                                  },
                                })
                              }
                              className="h-8 rounded-lg border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-2.5 text-[12.5px]"
                            >
                              <option value={30}>30 Menit</option>
                              <option value={45}>45 Menit</option>
                              <option value={60}>1 Jam</option>
                              <option value={90}>1 Jam 30 Menit</option>
                              <option value={120}>2 Jam</option>
                            </select>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Jam tenang */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3 px-1">
                        <div>
                          <div className="text-[14px] font-semibold text-[var(--pplx-ink)]">
                            Jam tenang
                          </div>
                          <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                            Jadwalkan waktu tenang; ketuk jam untuk membuka pemilih jam 24h
                          </div>
                        </div>
                        <SettingsSwitch
                          checked={wellbeing.quietHoursEnabled}
                          ariaLabel="Aktifkan Jam tenang"
                          onChange={(quietHoursEnabled) =>
                            void commitDraft({
                              ...draft,
                              wellbeing: { ...wellbeing, quietHoursEnabled },
                            })
                          }
                        />
                      </div>

                      {wellbeing.quietHours.map(renderRuleRow)}

                      <button
                        type="button"
                        onClick={() => {
                          const newRule: QuietHourRule = {
                            id: `qh-${Date.now()}`,
                            label: 'Fokus Siang / Sore',
                            enabled: true,
                            startHour: 13,
                            startMinute: 0,
                            endHour: 14,
                            endMinute: 30,
                            days: [1, 2, 3, 4, 5],
                          };
                          void commitDraft({
                            ...draft,
                            wellbeing: {
                              ...wellbeing,
                              quietHoursEnabled: true,
                              quietHours: [...wellbeing.quietHours, newRule],
                            },
                          });
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--pplx-border)] bg-[var(--pplx-surface)] hover:bg-[var(--pplx-surface-soft)] text-[12.5px] font-medium cursor-pointer"
                      >
                        <RunePlusIcon className="w-3.5 h-3.5" />
                        <span>Tambah jadwal tenang</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* KESEJAHTERAAN -> REFLEKSI */}
                {page === 'wellbeing-reflection' && (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between gap-3">
                      <select
                        aria-label="Periode refleksi"
                        value={wellbeing.reflectionPeriodDays || 30}
                        onChange={(e) =>
                          void commitDraft({
                            ...draft,
                            wellbeing: {
                              ...wellbeing,
                              reflectionPeriodDays: Number(e.target.value) as 7 | 30 | 90,
                            },
                          })
                        }
                        className="h-9 rounded-full border border-[var(--pplx-border)] bg-[var(--pplx-surface)] px-3.5 text-[13px] font-medium"
                      >
                        <option value={7}>7 Hari Terakhir</option>
                        <option value={30}>30 Hari Terakhir</option>
                        <option value={90}>90 Hari Terakhir</option>
                      </select>

                      <div className="inline-flex rounded-full bg-[var(--pplx-surface-soft)] p-0.5 text-[12px] font-medium">
                        <button
                          type="button"
                          onClick={() => setReflectionMetric('conversations')}
                          className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${
                            reflectionMetric === 'conversations'
                              ? 'bg-[var(--pplx-surface)] text-[var(--pplx-ink)] shadow-2xs'
                              : 'text-[var(--pplx-ink-secondary)]'
                          }`}
                        >
                          Percakapan
                        </button>
                        <button
                          type="button"
                          onClick={() => setReflectionMetric('duration')}
                          className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${
                            reflectionMetric === 'duration'
                              ? 'bg-[var(--pplx-surface)] text-[var(--pplx-ink)] shadow-2xs'
                              : 'text-[var(--pplx-ink-secondary)]'
                          }`}
                        >
                          Durasi penggunaan
                        </button>
                      </div>
                    </div>

                    {/* Editorial Narrative Headline */}
                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-5 space-y-2.5">
                      <div className="text-[12px] font-medium uppercase tracking-wide text-[var(--pplx-accent)]">
                        Waktu Anda bersama perfelyniX&#39;s
                      </div>
                      <h3 className="font-pplx-serif text-[21px] leading-snug text-[var(--pplx-ink)]">
                        {reflectionAnalytics.totalConversations > 0
                          ? `${reflectionAnalytics.totalConversations} percakapan bermakna dengan fokus utama di ${reflectionAnalytics.topTopics[0]?.label || 'Riset & Web'}.`
                          : 'Mulai beberapa diskusi atau proyek untuk melihat pola kerja Anda.'}
                      </h3>
                      <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[var(--pplx-border)]">
                        <div>
                          <div className="text-[20px] font-semibold text-[var(--pplx-ink)]">
                            {reflectionAnalytics.totalConversations}
                          </div>
                          <div className="text-[11.5px] text-[var(--pplx-ink-muted)]">Percakapan</div>
                        </div>
                        <div>
                          <div className="text-[20px] font-semibold text-[var(--pplx-ink)]">
                            {reflectionAnalytics.totalMinutes} mnt
                          </div>
                          <div className="text-[11.5px] text-[var(--pplx-ink-muted)]">Estimasi durasi</div>
                        </div>
                        <div>
                          <div className="text-[15px] font-semibold text-[var(--pplx-ink)] leading-7">
                            {reflectionAnalytics.peakWindowLabel}
                          </div>
                          <div className="text-[11.5px] text-[var(--pplx-ink-muted)]">Jam puncak</div>
                        </div>
                      </div>
                    </div>

                    {/* SVG Line Chart */}
                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-4 space-y-2">
                      <div className="text-[12.5px] font-medium text-[var(--pplx-ink-secondary)]">
                        Tren {reflectionMetric === 'conversations' ? 'jumlah percakapan' : 'durasi (menit)'}
                      </div>
                      {(() => {
                        const pts = reflectionAnalytics.series;
                        const maxV = Math.max(
                          1,
                          ...pts.map((p) =>
                            reflectionMetric === 'conversations' ? p.conversations : p.minutes
                          )
                        );
                        const w = 440;
                        const h = 110;
                        const coords = pts.map((p, idx) => {
                          const x = pts.length <= 1 ? w / 2 : 16 + (idx / (pts.length - 1)) * (w - 32);
                          const val =
                            reflectionMetric === 'conversations' ? p.conversations : p.minutes;
                          const y = h - 18 - (val / maxV) * (h - 36);
                          return { x, y, label: p.label, val };
                        });
                        const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');
                        return (
                          <svg viewBox={`0 0 ${w} ${h + 20}`} className="w-full h-36">
                            <line
                              x1="16"
                              y1={h - 18}
                              x2={w - 16}
                              y2={h - 18}
                              stroke="var(--pplx-border)"
                              strokeWidth="1"
                            />
                            <polyline
                              fill="none"
                              stroke="var(--pplx-accent)"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              points={polyline}
                            />
                            {coords.map((c, idx) => (
                              <g key={idx}>
                                <circle cx={c.x} cy={c.y} r="3.5" fill="var(--pplx-accent)" />
                                {(idx === 0 || idx === coords.length - 1 || idx % 2 === 0) && (
                                  <text
                                    x={c.x}
                                    y={h + 10}
                                    textAnchor="middle"
                                    fontSize="9.5"
                                    fill="var(--pplx-ink-muted)"
                                  >
                                    {c.label}
                                  </text>
                                )}
                              </g>
                            ))}
                          </svg>
                        );
                      })()}
                    </div>

                    {/* Checklist */}
                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-4 space-y-2.5">
                      <div className="text-[13px] font-semibold text-[var(--pplx-ink)]">
                        Alur kerja yang telah dicapai
                      </div>
                      {reflectionAnalytics.skillChecklist.map((item) => (
                        <div key={item.label} className="flex items-center gap-2.5 text-[13px]">
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                              item.completed
                                ? 'bg-emerald-500/20 text-emerald-500'
                                : 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink-muted)]'
                            }`}
                          >
                            <RuneCheckIcon className="w-3 h-3" />
                          </span>
                          <span
                            className={
                              item.completed
                                ? 'text-[var(--pplx-ink)]'
                                : 'text-[var(--pplx-ink-secondary)]'
                            }
                          >
                            {item.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* KONEKTOR */}
                {page === 'connectors' && (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--pplx-ink)]">
                          Saran konektor
                        </div>
                        <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                          Sarankan alat &amp; konektor MCP otomatis di menu lampiran
                        </div>
                      </div>
                      <SettingsSwitch
                        checked={capabilities.toolAccess !== 'restricted'}
                        ariaLabel="Saran konektor"
                        onChange={(enabled) =>
                          void commitDraft({
                            ...draft,
                            capabilities: {
                              ...capabilities,
                              toolAccess: enabled ? 'auto' : 'restricted',
                            },
                          })
                        }
                      />
                    </div>

                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] divide-y divide-[var(--pplx-border)] overflow-hidden">
                      {plugins.map((pl) => (
                        <div key={pl.id} className="flex items-center justify-between gap-3 px-4 py-3">
                          <div className="min-w-0">
                            <div className="text-[13.5px] font-medium text-[var(--pplx-ink)] truncate">
                              {pl.name}
                            </div>
                            <div className="text-[12px] text-[var(--pplx-ink-muted)] truncate">
                              {pl.description}
                            </div>
                          </div>
                          {onTogglePlugin && (
                            <SettingsSwitch
                              checked={pl.enabled}
                              ariaLabel={`Toggle ${pl.name}`}
                              onChange={() => onTogglePlugin(pl.id)}
                            />
                          )}
                        </div>
                      ))}
                    </div>

                    {onOpenPlugins && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenPlugins();
                        }}
                        className="w-full h-10 rounded-full border border-[var(--pplx-border-strong)] bg-[var(--pplx-surface)] hover:bg-[var(--pplx-surface-soft)] text-[13px] font-medium cursor-pointer"
                      >
                        Kelola Server MCP Kustom &amp; Diagnostik
                      </button>
                    )}
                  </div>
                )}

                {/* SUARA DAN DIKTE */}
                {page === 'voice' && (
                  <div className="space-y-5">
                    <div className="space-y-2.5">
                      <div className="text-[13px] font-semibold text-[var(--pplx-ink)]">
                        Mode suara
                      </div>
                      <div className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none]">
                        {CLAUDE_VOICE_PRESETS.map((preset) => {
                          const selected = voicePrefs.voiceId === preset.id;
                          return (
                            <div
                              key={preset.id}
                              onClick={() => {
                                void commitDraft({
                                  ...draft,
                                  voicePrefs: { ...voicePrefs, voiceId: preset.id },
                                });
                                handlePlayVoicePreview(preset.id, preset.pitch, preset.rate);
                              }}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  void commitDraft({
                                    ...draft,
                                    voicePrefs: { ...voicePrefs, voiceId: preset.id },
                                  });
                                }
                              }}
                              className={`shrink-0 w-[164px] rounded-2xl border p-4 space-y-3 cursor-pointer transition-all ${
                                selected
                                  ? 'border-[#3B82F6] ring-2 ring-[#3B82F6]/35 bg-[var(--pplx-surface)]'
                                  : 'border-[var(--pplx-border)] bg-[var(--pplx-surface)] hover:border-[var(--pplx-border-strong)]'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span
                                  className="w-10 h-10 rounded-full flex items-center justify-center"
                                  style={{ backgroundColor: `${preset.accent}24`, color: preset.accent }}
                                >
                                  <RuneVolume2Icon className="w-5 h-5" />
                                </span>
                                {previewingVoiceId === preset.id && (
                                  <span className="text-[10.5px] font-medium text-[var(--pplx-accent)]">
                                    Memutar…
                                  </span>
                                )}
                              </div>
                              <div>
                                <div className="text-[14.5px] font-semibold text-[var(--pplx-ink)]">
                                  {preset.name}
                                </div>
                                <div className="text-[11.5px] text-[var(--pplx-ink-muted)] line-clamp-2 mt-0.5">
                                  {preset.subtitle}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] divide-y divide-[var(--pplx-border)] overflow-hidden">
                      <label className="flex items-center justify-between gap-3 px-4 py-3.5">
                        <div>
                          <div className="text-[14px] font-medium text-[var(--pplx-ink)]">
                            Bahasa suara <span className="text-[11px] text-[var(--pplx-accent)]">Beta</span>
                          </div>
                          <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                            Bahasa respons lisan mode Suara
                          </div>
                        </div>
                        <select
                          value={voicePrefs.voiceLanguage}
                          onChange={(e) =>
                            void commitDraft({
                              ...draft,
                              voicePrefs: {
                                ...voicePrefs,
                                voiceLanguage: e.target.value as UserSettingsProfile['voicePrefs'] extends infer V
                                  ? V extends { voiceLanguage: infer L }
                                    ? L
                                    : never
                                  : never,
                              },
                            })
                          }
                          className="h-8 rounded-lg border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-2.5 text-[12.5px]"
                        >
                          {DICTATION_LANGUAGES.map((l) => (
                            <option key={l.code} value={l.code}>
                              {l.native}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex items-center justify-between gap-3 px-4 py-3.5">
                        <div>
                          <div className="text-[14px] font-medium text-[var(--pplx-ink)]">
                            Kecepatan bicara
                          </div>
                          <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                            {voicePrefs.speechRate === 1 ? 'Normal (1.0x)' : `${voicePrefs.speechRate}x`}
                          </div>
                        </div>
                        <select
                          value={String(voicePrefs.speechRate)}
                          onChange={(e) =>
                            void commitDraft({
                              ...draft,
                              voicePrefs: { ...voicePrefs, speechRate: Number(e.target.value) || 1 },
                            })
                          }
                          className="h-8 rounded-lg border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-2.5 text-[12.5px]"
                        >
                          <option value="0.85">Lambat (0.85x)</option>
                          <option value="1">Normal (1.0x)</option>
                          <option value="1.15">Cepat (1.15x)</option>
                          <option value="1.3">Lebih cepat (1.3x)</option>
                        </select>
                      </label>

                      <label className="flex items-center justify-between gap-3 px-4 py-3.5">
                        <div>
                          <div className="text-[14px] font-medium text-[var(--pplx-ink)]">
                            Dikte · Bahasa input
                          </div>
                          <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                            Bahasa pengenalan suara pada mikrofon composer
                          </div>
                        </div>
                        <select
                          value={voicePrefs.dictationLanguage}
                          onChange={(e) =>
                            void commitDraft({
                              ...draft,
                              voicePrefs: {
                                ...voicePrefs,
                                dictationLanguage: e.target.value as 'id-ID' | 'en-US' | 'ja-JP' | 'es-ES',
                              },
                            })
                          }
                          className="h-8 rounded-lg border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-2.5 text-[12.5px]"
                        >
                          {DICTATION_LANGUAGES.map((l) => (
                            <option key={l.code} value={l.code}>
                              {l.native}
                            </option>
                          ))}
                        </select>
                      </label>

                      <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                        <div>
                          <div className="text-[14px] font-medium text-[var(--pplx-ink)]">
                            Bacakan jawaban secara otomatis
                          </div>
                        </div>
                        <SettingsSwitch
                          checked={voicePrefs.autoSpeakReplies}
                          ariaLabel="Bacakan jawaban secara otomatis"
                          onChange={(autoSpeakReplies) =>
                            void commitDraft({
                              ...draft,
                              voicePrefs: { ...voicePrefs, autoSpeakReplies },
                            })
                          }
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPage('privacy')}
                      className="inline-flex items-center gap-2 text-[13px] text-[var(--pplx-accent)] hover:underline cursor-pointer"
                    >
                      <RuneLockIcon className="w-3.5 h-3.5" />
                      <span>Pengaturan privasi audio &amp; data</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>

          {/* 24h Clock Dial Modal */}
          <ClockDialTimePicker
            open={Boolean(dialTarget)}
            title="Pilih Waktu"
            initialHour={dialTarget?.hour ?? 22}
            initialMinute={dialTarget?.minute ?? 0}
            onCancel={() => setDialTarget(null)}
            onConfirm={(h, m) => {
              if (!dialTarget) return;
              const nextRules = wellbeing.quietHours.map((r) => {
                if (r.id !== dialTarget.ruleId) return r;
                return dialTarget.field === 'start'
                  ? { ...r, startHour: h, startMinute: m }
                  : { ...r, endHour: h, endMinute: m };
              });
              void commitDraft({
                ...draft,
                wellbeing: { ...wellbeing, quietHours: nextRules },
              });
              setDialTarget(null);
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
