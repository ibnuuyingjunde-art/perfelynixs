import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BotAvatar, type BotAvatarType } from 'bot-avatars';
import { Kbd } from '@/components/ui/kbd';
import { PasswordInput } from '@/components/ui/password-input';
import {
  DICTATION_LANGUAGES,
  GROK_BOT_ACCENT_SWATCHES,
} from '../lib/claude-settings';
import {
  filterSessionsByQuery,
  formatAuthErrorMessage,
  formatBytes,
  formatRelativeTime,
  normalizeMediaEngineId,
  resolveProviderMeta,
} from '../lib/perplexity-utils';
import type {
  CustomMcpServerItem,
  HermesClusterStatus,
  PerplexityUser,
  PlanTier,
  PluginItem,
  SessionMessage,
  SessionThread,
  StorageQuotaStatus,
  TeammateItem,
  UserSettingsProfile,
} from '../types/perplexity';
import {
  ClaudeAuthShowcaseIllustration,
  ClaudeStarburstIcon,
  GROK_BOT_GLYPH_IDS,
  GitHubLogo,
  GoogleGLogo,
  GrokBotGlyphIcon,
  PerfelynixLogoMark,
  PerfelynixLogoWord,
  PplxIconPlug as Plug,
  PplxIconSearch as Search,
  RuneArrowLeftIcon as ArrowLeft,
  RuneCheckIcon as Check,
  RuneCopyIcon as Copy,
  RuneCpuIcon as Cpu,
  RuneCreditCardIcon as CreditCard,
  RuneFolderPlusIcon as FolderPlus,
  RuneKeyboardIcon as Keyboard,
  RuneLaptopIcon as Laptop,
  RuneLockIcon as Lock,
  RuneMailIcon as Mail,
  RuneMicIcon as Mic,
  RuneMicOffIcon as MicOff,
  RuneRefreshIcon as RefreshCw,
  RuneServerIcon as HardDrive,
  RuneShieldCheckIcon as ShieldCheck,
  RuneSparklesIcon as Sparkles,
  RuneVolume2Icon as Volume2,
  RuneVolumeOffIcon as VolumeX,
  RuneXIcon as X,
  VoiceWaveformIcon,
} from './PerplexityIcons';
import {
  SettingsHierarchyModal,
  type ExtendedSettingsTabId,
} from './SettingsHierarchyModal';

const MODAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/* -------------------------------------------------------------------------- */
/*                                 Auth Modal                                 */
/* -------------------------------------------------------------------------- */

interface AuthModalProps {
  open: boolean;
  initialEmail?: string;
  onClose: () => void;
  onGoogleSignIn: () => Promise<boolean | void>;
  onGitHubSignIn: () => Promise<boolean | void>;
  onEmailAuth: (
    email: string,
    password: string,
    mode: 'signin' | 'signup',
    displayName?: string
  ) => Promise<void>;
  onPasswordReset: (email: string) => Promise<void>;
}

const AUTH_SKILL_SHOWCASE = [
  {
    id: 'research',
    title: 'Grounded Research Engine',
    badge: 'Live Web + Citations',
    detail:
      'Setiap jawaban ditautkan ke sumber web, jurnal, kode, dan pasar real-time tanpa membocorkan routing internal.',
    icon: Search,
  },
  {
    id: 'hermes',
    title: 'Hermes Orchestration System',
    badge: 'Runs Models & Skills',
    detail:
      'Hermes adalah sistem orkestrasi di balik layar yang menjalankan seluruh model AI, skill agentik, dan sandbox workspace Anda.',
    icon: Cpu,
  },
  {
    id: 'vault',
    title: 'Cloud Vault & Cross-Device Sync',
    badge: '512 MB Encrypted',
    detail:
      'Simpan thread, diagram SVG, workspace web, dan preferensi profil AI ke akun Google, GitHub, atau Email Anda.',
    icon: ShieldCheck,
  },
] as const;

export function AuthModal({
  open,
  initialEmail = '',
  onClose,
  onGoogleSignIn,
  onGitHubSignIn,
  onEmailAuth,
  onPasswordReset,
}: AuthModalProps) {
  const [authView, setAuthView] = useState<'signin' | 'signup' | 'reset' | 'legal'>('signin');
  const [legalTab, setLegalTab] = useState<'terms' | 'privacy'>('terms');
  const [activeSkillId, setActiveSkillId] = useState<(typeof AUTH_SKILL_SHOWCASE)[number]['id']>('hermes');
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [agreed, setAgreed] = useState(true);
  const [busyProvider, setBusyProvider] = useState<'google' | 'github' | 'email' | 'reset' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      if (initialEmail) {
        setEmail(initialEmail);
      }
      setAuthView('signin');
      setError(null);
      setNotice(null);
      setPassword('');
      setAgreed(true);
    } else {
      setAuthView('signin');
      setError(null);
      setNotice(null);
      setPassword('');
      setDisplayName('');
      setBusyProvider(null);
    }
  }, [open, initialEmail]);

  const activeSkill =
    AUTH_SKILL_SHOWCASE.find((item) => item.id === activeSkillId) || AUTH_SKILL_SHOWCASE[0];

  const handleOAuth = async (provider: 'google' | 'github') => {
    setError(null);
    setNotice(null);
    if (!agreed) {
      setError('Setujui Ketentuan Layanan dan Kebijakan Privasi untuk melanjutkan.');
      return;
    }
    setBusyProvider(provider);
    try {
      const ok = provider === 'google' ? await onGoogleSignIn() : await onGitHubSignIn();
      if (ok !== false) {
        onClose();
      }
    } catch (err) {
      const parsed = formatAuthErrorMessage(err);
      if (!parsed.cancelled && parsed.message) {
        setError(parsed.message);
      }
    } finally {
      setBusyProvider(null);
    }
  };

  const handleSubmitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Masukkan alamat email yang valid.');
      return;
    }

    if (authView === 'reset') {
      setBusyProvider('reset');
      try {
        await onPasswordReset(trimmed);
        setNotice(
          `Tautan reset kata sandi telah dikirim ke ${trimmed}. Periksa inbox atau folder spam Anda.`
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal mengirim email reset.');
      } finally {
        setBusyProvider(null);
      }
      return;
    }

    if (!agreed) {
      setError('Setujui Ketentuan Layanan dan Kebijakan Privasi untuk melanjutkan.');
      return;
    }

    if (password.length < 6) {
      setError('Kata sandi minimal harus 6 karakter.');
      return;
    }

    const mode: 'signin' | 'signup' = authView === 'signup' ? 'signup' : 'signin';
    setBusyProvider('email');
    try {
      await onEmailAuth(trimmed, password, mode, mode === 'signup' ? displayName.trim() || undefined : undefined);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Autentikasi email gagal.');
    } finally {
      setBusyProvider(null);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="auth-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Sign in to perfelyniX's"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-start md:items-center justify-center bg-black/55 backdrop-blur-[4px] px-4 py-4 sm:py-6 overflow-y-auto"
          onClick={onClose}
        >
          <motion.div
            key="auth-modal-panel"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: MODAL_EASE }}
            className="relative w-full max-w-[780px] rounded-[24px] border border-[var(--pplx-border-strong)] bg-[var(--pplx-surface)] text-[var(--pplx-ink)] shadow-2xl overflow-hidden my-auto grid grid-cols-1 md:grid-cols-12"
          >
            {/* Left Showcase Panel (Distinct Warm Editorial + Interactive Skill Selector, second on narrow mobile so login form is immediately visible) */}
            <div className="order-2 md:order-1 md:col-span-5 relative flex flex-col justify-between p-5 sm:p-6 md:p-7 bg-[var(--pplx-bg)] border-t md:border-t-0 md:border-r border-[var(--pplx-border)] overflow-hidden">
              {/* Subtle geometric architectural mesh */}
              <svg
                aria-hidden="true"
                className="pointer-events-none select-none absolute -top-6 -right-8 w-56 h-56 text-[var(--pplx-accent)] opacity-15"
                viewBox="0 0 220 220"
                fill="none"
              >
                <circle cx="110" cy="110" r="92" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" />
                <circle cx="110" cy="110" r="64" stroke="currentColor" strokeWidth="1" />
                <circle cx="110" cy="110" r="34" stroke="currentColor" strokeWidth="1" strokeDasharray="2 4" />
                <path d="M18 110H202M110 18V202" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.45" />
              </svg>

              <div className="relative z-10 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[var(--pplx-ink)]">
                    <PerfelynixLogoWord />
                  </div>
                  <span className="text-[11px] font-pplx-mono text-[var(--pplx-ink-muted)]">
                    perfelynix.com
                  </span>
                </div>

                <ClaudeAuthShowcaseIllustration className="w-40 h-20 text-[var(--pplx-ink)]" />

                <div>
                  <h2 className="font-pplx-serif text-[27px] leading-[1.12] tracking-tight text-[var(--pplx-ink)]">
                    Riset lebih cepat, eksekusi dalam satu workspace.
                  </h2>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--pplx-ink-secondary)]">
                    Pilih metode login Google, GitHub, atau Email untuk menyinkronkan riwayat, skill workspace, dan Cloud Vault.
                  </p>
                </div>

                {/* Interactive Skill Tiles — every tile is clickable and updates the live description */}
                <div className="space-y-1.5 pt-1" role="tablist" aria-label="Workspace capabilities">
                  {AUTH_SKILL_SHOWCASE.map((skill) => {
                    const Icon = skill.icon;
                    const selected = activeSkillId === skill.id;
                    return (
                      <button
                        key={skill.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setActiveSkillId(skill.id)}
                        className={`relative w-full text-left rounded-xl px-3 py-2.5 border transition-colors cursor-pointer flex items-center gap-2.5 ${
                          selected
                            ? 'border-[var(--pplx-accent)] bg-[var(--pplx-surface)] shadow-2xs'
                            : 'border-[var(--pplx-border)] bg-[var(--pplx-surface)]/50 hover:bg-[var(--pplx-surface-soft)]'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                            selected
                              ? 'bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)]'
                              : 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink-secondary)]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[12.5px] font-semibold text-[var(--pplx-ink)] truncate">
                            {skill.title}
                          </div>
                          <div className="text-[10.5px] font-pplx-mono text-[var(--pplx-ink-muted)] truncate">
                            {skill.badge}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSkill.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: MODAL_EASE }}
                  className="relative z-10 mt-4 rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[var(--pplx-ink-secondary)]"
                >
                  {activeSkill.detail}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Right Main Auth Form (Grok-inspired clean vertical flow with 3 providers + inline reset & legal) */}
            <div className="order-1 md:order-2 md:col-span-7 relative flex flex-col justify-between p-5 sm:p-7 md:p-8 bg-[var(--pplx-surface)]">
              <div className="flex items-center justify-between gap-3">
                {authView === 'reset' || authView === 'legal' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthView('signin');
                      setError(null);
                      setNotice(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Kembali ke Sign in</span>
                  </button>
                ) : (
                  <div className="inline-flex items-center p-1 rounded-xl bg-[var(--pplx-surface-soft)] border border-[var(--pplx-border)]">
                    {(
                      [
                        { id: 'signin', label: 'Sign in' },
                        { id: 'signup', label: 'Create account' },
                      ] as const
                    ).map((modeTab) => {
                      const active = authView === modeTab.id;
                      return (
                        <button
                          key={modeTab.id}
                          type="button"
                          onClick={() => {
                            setAuthView(modeTab.id);
                            setError(null);
                            setNotice(null);
                          }}
                          className={`relative px-3.5 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors cursor-pointer ${
                            active
                              ? 'text-[var(--pplx-ink)]'
                              : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="auth-mode-pill"
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                              className="absolute inset-0 rounded-lg bg-[var(--pplx-surface)] shadow-2xs border border-[var(--pplx-border)]"
                            />
                          )}
                          <span className="relative z-10">{modeTab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close sign in dialog"
                  className="w-8 h-8 rounded-full bg-[var(--pplx-surface-soft)] hover:bg-[var(--pplx-surface-hover)] flex items-center justify-center text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <AnimatePresence mode="wait">
                {authView === 'legal' ? (
                  <motion.div
                    key="auth-legal-view"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: MODAL_EASE }}
                    className="my-5 space-y-3"
                  >
                    <div className="flex items-center gap-2 border-b border-[var(--pplx-border)] pb-2.5">
                      <button
                        type="button"
                        onClick={() => setLegalTab('terms')}
                        className={`px-3 py-1 rounded-lg text-[12.5px] font-medium cursor-pointer transition-colors ${
                          legalTab === 'terms'
                            ? 'bg-[var(--pplx-btn-dark)] text-white'
                            : 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink-secondary)]'
                        }`}
                      >
                        Terms of Service
                      </button>
                      <button
                        type="button"
                        onClick={() => setLegalTab('privacy')}
                        className={`px-3 py-1 rounded-lg text-[12.5px] font-medium cursor-pointer transition-colors ${
                          legalTab === 'privacy'
                            ? 'bg-[var(--pplx-btn-dark)] text-white'
                            : 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink-secondary)]'
                        }`}
                      >
                        Privacy Policy
                      </button>
                    </div>
                    <div className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-4 text-[12.5px] leading-relaxed text-[var(--pplx-ink-secondary)] space-y-2 max-h-[260px] overflow-y-auto">
                      {legalTab === 'terms' ? (
                        <>
                          <p className="font-semibold text-[var(--pplx-ink)]">
                            perfelyniX&#39;s Terms of Service
                          </p>
                          <p>
                            Dengan masuk menggunakan Google, GitHub, atau Email/Password, Anda bertanggung jawab atas prompt, berkas, dan artefak yang disimpan ke workspace pribadi Anda.
                          </p>
                          <p>
                            Layanan eksekusi riset, diagram, dan skill dikelola oleh sistem orkestrasi Hermes dengan batas kuota Cloud Vault sesuai paket akun Anda.
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="font-semibold text-[var(--pplx-ink)]">
                            perfelyniX&#39;s Privacy &amp; Security Policy
                          </p>
                          <p>
                            Autentikasi Email/Password dan GitHub dikelola aman melalui Firebase Authentication; kredensial kata sandi tidak pernah disimpan dalam plaintext di aplikasi.
                          </p>
                          <p>
                            Riwayat thread, project, dan artefak hanya dapat diakses oleh pemilik UID terautentikasi, dan mode Incognito tidak menyimpan jejak ke Cloud Vault.
                          </p>
                        </>
                      )}
                    </div>
                  </motion.div>
                ) : authView === 'reset' ? (
                  <motion.div
                    key="auth-reset-view"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: MODAL_EASE }}
                    className="my-6 space-y-4"
                  >
                    <div>
                      <h3 className="text-[20px] font-semibold text-[var(--pplx-ink)]">
                        Reset kata sandi
                      </h3>
                      <p className="mt-1 text-[13px] text-[var(--pplx-ink-secondary)]">
                        Masukkan email akun Anda. Kami akan mengirimkan tautan pemulihan kata sandi melalui Firebase Auth.
                      </p>
                    </div>

                    <form onSubmit={handleSubmitEmail} className="space-y-3">
                      <label className="block space-y-1">
                        <span className="text-[12px] font-medium text-[var(--pplx-ink-secondary)]">
                          Email address
                        </span>
                        <div className="h-11 rounded-xl bg-[var(--pplx-surface-soft)] border border-[var(--pplx-border)] focus-within:bg-[var(--pplx-surface)] focus-within:border-[var(--pplx-accent)] flex items-center px-3.5 gap-2.5 transition-colors">
                          <Mail className="w-4 h-4 text-[var(--pplx-ink-muted)] shrink-0" />
                          <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="nama@domain.com"
                            aria-label="Reset email address"
                            className="w-full bg-transparent text-[14px] text-[var(--pplx-ink)] placeholder:text-[var(--pplx-ink-muted)] focus:outline-none"
                          />
                        </div>
                      </label>

                      <button
                        type="submit"
                        disabled={busyProvider !== null || !email.trim()}
                        className="w-full h-11 rounded-xl bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white text-[13.5px] font-medium transition-transform active:scale-[0.99] cursor-pointer disabled:opacity-50"
                      >
                        {busyProvider === 'reset' ? 'Mengirim tautan…' : 'Kirim tautan reset'}
                      </button>
                    </form>
                  </motion.div>
                ) : (
                  <motion.div
                    key={`auth-main-${authView}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: MODAL_EASE }}
                    className="my-5 space-y-4"
                  >
                    <div>
                      <h3 className="text-[20px] font-semibold tracking-tight text-[var(--pplx-ink)]">
                        {authView === 'signup' ? 'Buat akun baru' : 'Masuk ke akun Anda'}
                      </h3>
                      <p className="mt-0.5 text-[12.5px] text-[var(--pplx-ink-secondary)]">
                        {authView === 'signup'
                          ? 'Daftar dengan Google, GitHub, atau Email & Password.'
                          : 'Gunakan Google, GitHub, atau Email & Password Anda.'}
                      </p>
                    </div>

                    {/* Provider Stack: Google + GitHub */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={busyProvider !== null}
                        onClick={() => handleOAuth('google')}
                        className="h-11 rounded-xl bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white text-[13.5px] font-medium flex items-center justify-center gap-2.5 transition-[colors,transform] active:scale-[0.985] cursor-pointer disabled:opacity-60"
                      >
                        <GoogleGLogo className="w-4 h-4 shrink-0" />
                        <span>{busyProvider === 'google' ? 'Menghubungkan…' : 'Google'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyProvider !== null}
                        onClick={() => handleOAuth('github')}
                        className="h-11 rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] hover:bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)] text-[13.5px] font-medium flex items-center justify-center gap-2.5 transition-[colors,transform] active:scale-[0.985] cursor-pointer disabled:opacity-60"
                      >
                        <GitHubLogo className="w-4 h-4 shrink-0" />
                        <span>{busyProvider === 'github' ? 'Menghubungkan…' : 'GitHub'}</span>
                      </button>
                    </div>

                    {/* Hairline Divider */}
                    <div className="flex items-center gap-3 text-[11.5px] text-[var(--pplx-ink-muted)]">
                      <span className="h-px flex-1 bg-[var(--pplx-border)]" />
                      <span>atau dengan Email &amp; Password</span>
                      <span className="h-px flex-1 bg-[var(--pplx-border)]" />
                    </div>

                    {/* Email & Password Form */}
                    <form onSubmit={handleSubmitEmail} className="space-y-2.5">
                      <AnimatePresence initial={false}>
                        {authView === 'signup' && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.16, ease: MODAL_EASE }}
                            className="overflow-hidden"
                          >
                            <div className="h-11 rounded-xl bg-[var(--pplx-surface-soft)] border border-[var(--pplx-border)] focus-within:bg-[var(--pplx-surface)] focus-within:border-[var(--pplx-accent)] flex items-center px-3.5 transition-colors">
                              <input
                                type="text"
                                value={displayName}
                                onChange={(e) => setDisplayName(e.target.value)}
                                placeholder="Nama lengkap (opsional)"
                                aria-label="Display name"
                                className="w-full bg-transparent text-[13.5px] text-[var(--pplx-ink)] placeholder:text-[var(--pplx-ink-muted)] focus:outline-none"
                              />
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <div className="h-11 rounded-xl bg-[var(--pplx-surface-soft)] border border-[var(--pplx-border)] focus-within:bg-[var(--pplx-surface)] focus-within:border-[var(--pplx-accent)] flex items-center px-3.5 transition-colors">
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Email address"
                          aria-label="Email address"
                          className="w-full bg-transparent text-[13.5px] text-[var(--pplx-ink)] placeholder:text-[var(--pplx-ink-muted)] focus:outline-none"
                        />
                        {email && (
                          <button
                            type="button"
                            onClick={() => setEmail('')}
                            aria-label="Clear email"
                            className="text-[11.5px] font-medium text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)] shrink-0 cursor-pointer ml-2"
                          >
                            Clear
                          </button>
                        )}
                      </div>

                      <div
                        className={
                          authView === 'signup' && password.length > 0
                            ? 'pb-11 transition-[padding] duration-200'
                            : 'transition-[padding] duration-200'
                        }
                      >
                        <PasswordInput
                          value={password}
                          onChange={setPassword}
                          minLength={6}
                          strength={authView === 'signup'}
                          autoComplete={authView === 'signup' ? 'new-password' : 'current-password'}
                          placeholder={
                            authView === 'signup' ? 'Buat kata sandi (min. 6 karakter)' : 'Kata sandi'
                          }
                          aria-label="Password"
                          className="max-w-full [&_[data-slot=password-input-field]]:h-11 [&_[data-slot=password-input-field]]:shadow-none [&_[data-slot=password-input-field]]:bg-[var(--pplx-surface-soft)] [&_[data-slot=password-input-field]]:text-[var(--pplx-ink)] [&_[data-slot=password-input-field]]:border [&_[data-slot=password-input-field]]:border-[var(--pplx-border)] [&_[data-slot=password-input-field]]:focus-within:bg-[var(--pplx-surface)] [&_[data-slot=password-input-field]]:focus-within:border-[var(--pplx-accent)] [&_[data-slot=password-input-display]>span]:text-[var(--pplx-ink-muted)] [&_[data-slot=password-input-caret]]:bg-[var(--pplx-ink)] [&_[data-slot=password-input-toggle]]:text-[var(--pplx-ink-muted)] [&_[data-slot=password-input-toggle]]:hover:text-[var(--pplx-ink)]"
                        />
                      </div>

                      {authView === 'signin' && (
                        <div className="flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setAuthView('reset');
                              setError(null);
                              setNotice(null);
                            }}
                            className="text-[12px] font-medium text-[var(--pplx-accent)] hover:underline cursor-pointer"
                          >
                            Lupa kata sandi?
                          </button>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={busyProvider !== null || !email.trim() || !password}
                        className="w-full h-11 rounded-xl bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white text-[13.5px] font-medium transition-[colors,transform] active:scale-[0.99] cursor-pointer disabled:opacity-45"
                      >
                        {busyProvider === 'email'
                          ? 'Memproses…'
                          : authView === 'signup'
                          ? 'Daftar dengan Email'
                          : 'Masuk dengan Email'}
                      </button>
                    </form>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Inline feedback banners */}
              <div className="space-y-2">
                {error && (
                  <p role="alert" className="rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2 text-[12px] text-red-600 dark:text-red-400">
                    {error}
                  </p>
                )}
                {notice && (
                  <p role="status" className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-[12px] text-emerald-700 dark:text-emerald-400">
                    {notice}
                  </p>
                )}

                {/* Agreement & Legal Links Footer */}
                <div className="pt-2 border-t border-[var(--pplx-border)] flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--pplx-ink-secondary)]">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={agreed}
                      aria-label="Setujui Ketentuan Layanan dan Kebijakan Privasi"
                      onClick={() => setAgreed((v) => !v)}
                      className={`w-4 h-4 rounded-md border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                        agreed
                          ? 'bg-[var(--pplx-btn-dark)] border-[var(--pplx-btn-dark)] text-white'
                          : 'bg-[var(--pplx-bg)] border-[var(--pplx-border-strong)] text-transparent'
                      }`}
                    >
                      <Check className="w-2.5 h-2.5" strokeWidth={2.5} />
                    </button>
                    <span>
                      Saya menyetujui{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setLegalTab('terms');
                          setAuthView('legal');
                        }}
                        className="text-[var(--pplx-ink)] underline underline-offset-2 hover:text-[var(--pplx-accent)] cursor-pointer"
                      >
                        Terms of Service
                      </button>{' '}
                      &amp;{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setLegalTab('privacy');
                          setAuthView('legal');
                        }}
                        className="text-[var(--pplx-ink)] underline underline-offset-2 hover:text-[var(--pplx-accent)] cursor-pointer"
                      >
                        Privacy Policy
                      </button>
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-[11px] font-pplx-mono text-[var(--pplx-ink-muted)]">
                    <span>Google</span>
                    <span aria-hidden="true">/</span>
                    <span>GitHub</span>
                    <span aria-hidden="true">/</span>
                    <span>Email</span>
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/*                         Bottom-Right Floating Card                         */
/* -------------------------------------------------------------------------- */

interface FloatingAuthCardProps {
  onDismiss: () => void;
  onGoogleSignIn: () => Promise<boolean | void>;
  onGitHubSignIn: () => Promise<boolean | void>;
  onOpenEmailAuth: (prefillEmail?: string) => void;
}

export function FloatingAuthCard({
  onDismiss,
  onGoogleSignIn,
  onGitHubSignIn,
  onOpenEmailAuth,
}: FloatingAuthCardProps) {
  const [emailInput, setEmailInput] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [busyProvider, setBusyProvider] = useState<'google' | 'github' | null>(null);

  const triggerOAuth = async (provider: 'google' | 'github') => {
    setNote(null);
    setBusyProvider(provider);
    try {
      if (provider === 'google') {
        await onGoogleSignIn();
      } else {
        await onGitHubSignIn();
      }
    } catch (err) {
      const parsed = formatAuthErrorMessage(err);
      if (!parsed.cancelled && parsed.message) {
        setNote(parsed.message);
      }
    } finally {
      setBusyProvider(null);
    }
  };

  return (
    <motion.aside
      aria-label="Sign in prompt"
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.97 }}
      transition={{ duration: 0.2, ease: MODAL_EASE }}
      className="hidden 2xl:block fixed right-5 bottom-5 z-30 w-[272px] rounded-[20px] border border-[var(--pplx-border-strong)] bg-[var(--pplx-surface)] p-5 shadow-xl text-center"
    >
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss login prompt"
        className="absolute right-3 top-3 p-1 rounded-full text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>

      <div className="flex justify-center mb-2 text-[var(--pplx-ink)]">
        <PerfelynixLogoMark className="w-7 h-7" />
      </div>

      <h3 className="text-[15.5px] font-semibold text-[var(--pplx-ink)]">
        Sign in to perfelyniX&#39;s
      </h3>
      <p className="text-[12px] text-[var(--pplx-ink-secondary)] mt-0.5 mb-3.5">
        Save threads &amp; sync workspace
      </p>

      <div className="space-y-2">
        <button
          type="button"
          disabled={busyProvider !== null}
          onClick={() => triggerOAuth('google')}
          className="w-full h-10 rounded-xl bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white text-[13px] font-medium flex items-center justify-center gap-2 transition-transform active:scale-[0.985] cursor-pointer disabled:opacity-60"
        >
          <GoogleGLogo className="w-3.5 h-3.5" />
          <span>{busyProvider === 'google' ? 'Signing in…' : 'Continue with Google'}</span>
        </button>

        <button
          type="button"
          disabled={busyProvider !== null}
          onClick={() => triggerOAuth('github')}
          className="w-full h-10 rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] hover:bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)] text-[13px] font-medium flex items-center justify-center gap-2 transition-transform active:scale-[0.985] cursor-pointer disabled:opacity-60"
        >
          <GitHubLogo className="w-3.5 h-3.5" />
          <span>{busyProvider === 'github' ? 'Signing in…' : 'Continue with GitHub'}</span>
        </button>
      </div>

      <div className="my-3 border-t border-[var(--pplx-border)]" />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onOpenEmailAuth(emailInput.trim());
        }}
        className="space-y-2"
      >
        <input
          type="email"
          value={emailInput}
          onChange={(e) => setEmailInput(e.target.value)}
          placeholder="Enter your email"
          aria-label="Enter your email"
          className="w-full h-10 rounded-xl bg-[var(--pplx-surface-soft)] border border-[var(--pplx-border)] focus:bg-[var(--pplx-surface)] focus:border-[var(--pplx-accent)] px-3 text-[13px] text-[var(--pplx-ink)] placeholder:text-[var(--pplx-ink-muted)] focus:outline-none transition-colors"
        />
        <button
          type="submit"
          className="w-full h-10 rounded-xl bg-[var(--pplx-surface-soft)] hover:bg-[var(--pplx-surface-hover)] text-[var(--pplx-ink)] text-[13px] font-medium transition-colors cursor-pointer"
        >
          Continue with Email
        </button>
      </form>

      {note && <p className="mt-2 text-[11px] text-[var(--pplx-ink-secondary)]">{note}</p>}

      <p className="mt-3 text-[10.5px] text-[var(--pplx-ink-muted)] leading-snug">
        By continuing, you agree to the{' '}
        <button
          type="button"
          onClick={() => onOpenEmailAuth(emailInput.trim())}
          className="underline hover:text-[var(--pplx-ink)] cursor-pointer"
        >
          Terms &amp; Privacy
        </button>
      </p>
    </motion.aside>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Plans Modal                                 */
/* -------------------------------------------------------------------------- */

interface PlansModalProps {
  open: boolean;
  onClose: () => void;
  currentPlan: PlanTier;
  onSelectPlan: (plan: PlanTier) => Promise<void>;
}

export function PlansModal({ open, onClose, currentPlan, onSelectPlan }: PlansModalProps) {
  const [segment, setSegment] = useState<'Personal' | 'Education' | 'Business'>('Personal');
  const [saving, setSaving] = useState<PlanTier | null>(null);

  const proPrice = segment === 'Education' ? '$8' : segment === 'Business' ? '$40' : '$17';
  const maxPrice = segment === 'Education' ? '$99' : segment === 'Business' ? '$200' : '$167';

  const pickPlan = async (plan: PlanTier) => {
    setSaving(plan);
    try {
      await onSelectPlan(plan);
      onClose();
    } finally {
      setSaving(null);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="plans-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Select your plan"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4 overflow-y-auto"
          onClick={onClose}
        >
          <motion.div
            key="plans-modal-panel"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18, ease: MODAL_EASE }}
            className="relative w-full max-w-[920px] rounded-2xl bg-[var(--pplx-surface)] p-6 sm:p-8 shadow-2xl my-auto"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close plans"
              className="absolute right-5 top-5 w-8 h-8 rounded-full border border-[var(--pplx-border)] flex items-center justify-center text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center">
              <h2 className="font-pplx-serif text-[32px] text-[var(--pplx-ink)]">Select your plan</h2>
              <p className="text-[14px] text-[var(--pplx-ink-secondary)] mt-1">
                Upgrade for a broader search experience and premium AI models.
              </p>

              <div className="relative inline-flex items-center rounded-full bg-[var(--pplx-surface-soft)] p-1 mt-4">
                {(['Personal', 'Education', 'Business'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setSegment(tab)}
                    className={`relative z-10 px-3.5 py-1 rounded-full text-[13px] font-medium transition-colors cursor-pointer ${
                      segment === tab
                        ? 'text-[var(--pplx-ink)]'
                        : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)]'
                    }`}
                  >
                    {segment === tab && (
                      <motion.span
                        layoutId="plans-segment-pill"
                        transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                        className="absolute inset-0 -z-10 rounded-full bg-[var(--pplx-surface)] shadow-xs"
                      />
                    )}
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6 items-stretch">
              {/* Free */}
              <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-5 flex flex-col justify-between">
                <div>
                  <div className="text-[16px] font-semibold">Free</div>
                  <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] mt-0.5">
                    Answers with accurate AI and citations
                  </p>
                  <div className="text-[36px] font-medium mt-4 mb-4">$0</div>
                  <ul className="space-y-2 text-[13px] text-[var(--pplx-ink-secondary)] border-t border-[var(--pplx-border)] pt-4">
                    <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5" /> 512 MB Cloud Artifact Vault</li>
                    <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5" /> LYNIX Core + Auto-Fallback</li>
                    <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5" /> Live plugin citations in every answer</li>
                    <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5" /> Access to LYNIX Instant</li>
                  </ul>
                </div>
                <button
                  type="button"
                  disabled={saving !== null}
                  onClick={() => pickPlan('free')}
                  className="mt-6 w-full h-10 rounded-lg bg-[var(--pplx-surface-soft)] hover:bg-[var(--pplx-surface-hover)] text-[var(--pplx-ink)] text-[13.5px] font-medium transition-colors cursor-pointer"
                >
                  {currentPlan === 'free' ? 'Current plan' : 'Continue with free'}
                </button>
              </div>

              {/* Pro */}
              <div className="rounded-2xl border-2 border-[var(--pplx-accent)] bg-[var(--pplx-surface)] overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="bg-[var(--pplx-accent-soft)] px-5 py-1.5 text-[11.5px] font-medium text-[var(--pplx-accent)]">
                    +$40 bonus Computer credits
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-2">
                      <span className="text-[17px] font-semibold">perfelyniX&#39;s</span>
                      <span className="font-pplx-mono text-[14px] text-[var(--pplx-accent)]">pro</span>
                      <span className="px-1.5 py-0.5 rounded bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)] text-[11px] font-medium">
                        Popular
                      </span>
                    </div>
                    <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] mt-0.5">
                      Advanced answers and top AI models
                    </p>
                    <div className="flex items-baseline gap-2 mt-4 mb-4">
                      <span className="text-[36px] font-medium">{proPrice}</span>
                      <span className="text-[11px] text-[var(--pplx-ink-muted)] leading-tight">
                        per month<br />billed yearly
                      </span>
                    </div>
                    <ul className="space-y-2 text-[13px] text-[var(--pplx-ink-secondary)] border-t border-[var(--pplx-border)] pt-4">
                      <li className="flex items-center gap-2 text-[var(--pplx-accent)] font-medium">
                        <Laptop className="w-3.5 h-3.5" /> Expanded Computer access
                      </li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5" /> 5 GB Cloud Artifact Vault</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5" /> Deep Research &amp; LYNIX Core</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5" /> Create diagrams &amp; custom MCP plugins</li>
                    </ul>
                  </div>
                </div>
                <div className="px-5 pb-5">
                  <button
                    type="button"
                    disabled={saving !== null}
                    onClick={() => pickPlan('pro')}
                    className="w-full h-10 rounded-lg bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white text-[13.5px] font-medium transition-colors cursor-pointer"
                  >
                    {saving === 'pro' ? 'Activating…' : currentPlan === 'pro' ? 'Active (Pro)' : 'Get Pro'}
                  </button>
                </div>
              </div>

              {/* Max */}
              <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="bg-[var(--pplx-surface-soft)] px-5 py-1.5 text-[11.5px] font-medium text-[var(--pplx-ink-secondary)]">
                    +$350 bonus Computer credits
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[17px] font-semibold">perfelyniX&#39;s</span>
                      <span className="font-pplx-mono text-[14px] text-[var(--pplx-ink)]">max</span>
                    </div>
                    <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] mt-0.5">
                      Maximum usage and top performance
                    </p>
                    <div className="flex items-baseline gap-2 mt-4 mb-4">
                      <span className="text-[36px] font-medium">{maxPrice}</span>
                      <span className="text-[11px] text-[var(--pplx-ink-muted)] leading-tight">
                        per month<br />billed yearly
                      </span>
                    </div>
                    <ul className="space-y-2 text-[13px] text-[var(--pplx-ink-secondary)] border-t border-[var(--pplx-border)] pt-4">
                      <li className="flex items-center gap-2 text-[var(--pplx-accent)] font-medium">
                        <Laptop className="w-3.5 h-3.5" /> Maximum Computer usage
                      </li>
                      <li className="flex items-center gap-2 text-[var(--pplx-accent)] font-medium">
                        <RefreshCw className="w-3.5 h-3.5" /> 50 GB Cloud Artifact Vault
                      </li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5" /> Priority MCP Connectors &amp; Model Council</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5" /> Unlimited projects &amp; teammates</li>
                    </ul>
                  </div>
                </div>
                <div className="px-5 pb-5">
                  <button
                    type="button"
                    disabled={saving !== null}
                    onClick={() => pickPlan('max')}
                    className="w-full h-10 rounded-lg bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white text-[13.5px] font-medium transition-colors cursor-pointer"
                  >
                    {saving === 'max' ? 'Activating…' : currentPlan === 'max' ? 'Active (Max)' : 'Get Max'}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/*                           Command / Search Modal                           */
/* -------------------------------------------------------------------------- */

interface CommandSearchModalProps {
  open: boolean;
  onClose: () => void;
  sessions: SessionThread[];
  onSelectSession: (id: string) => void;
  onStartSearch: () => void;
  onStartComputer: () => void;
  onOpenCreateProject: () => void;
}

export function CommandSearchModal({
  open,
  onClose,
  sessions,
  onSelectSession,
  onStartSearch,
  onStartComputer,
  onOpenCreateProject,
}: CommandSearchModalProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const matchedSessions = filterSessionsByQuery(sessions, query);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="cmd-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Command and session search"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 flex items-start justify-center pt-24 bg-black/25 backdrop-blur-[1px] px-4"
          onClick={onClose}
        >
          <motion.div
            key="cmd-modal-panel"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.97, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: 0.16, ease: MODAL_EASE }}
            className="w-full max-w-[540px] rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--pplx-border)]">
              <Search className="w-4 h-4 text-[var(--pplx-ink-muted)]" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command or search"
                className="flex-1 bg-transparent text-[14.5px] text-[var(--pplx-ink)] placeholder:text-[var(--pplx-ink-muted)] focus:outline-none"
              />
              <Kbd keys="esc" size="md" className="text-[var(--pplx-ink-muted)]" />
            </div>

            <div className="p-2 max-h-[340px] overflow-y-auto space-y-3">
              <div>
                <div className="px-2.5 py-1 text-[11px] font-medium text-[var(--pplx-ink-muted)]">
                  Commands
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onStartSearch();
                    onClose();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] hover:bg-[var(--pplx-surface-soft)] text-left transition-colors cursor-pointer"
                >
                  <Search className="w-4 h-4 text-[var(--pplx-ink-secondary)]" />
                  <span>Search with perfelyniX&#39;s</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onStartComputer();
                    onClose();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] hover:bg-[var(--pplx-surface-soft)] text-left transition-colors cursor-pointer"
                >
                  <Laptop className="w-4 h-4 text-[var(--pplx-ink-secondary)]" />
                  <span>Start a Computer session</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCreateProject();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] hover:bg-[var(--pplx-surface-soft)] text-left transition-colors cursor-pointer"
                >
                  <FolderPlus className="w-4 h-4 text-[var(--pplx-ink-secondary)]" />
                  <span>Create a new project</span>
                </button>
              </div>

              {matchedSessions.length > 0 && (
                <div>
                  <div className="px-2.5 py-1 text-[11px] font-medium text-[var(--pplx-ink-muted)]">
                    Recent sessions
                  </div>
                  {matchedSessions.slice(0, 8).map((sess) => (
                    <button
                      key={sess.id}
                      type="button"
                      onClick={() => {
                        onSelectSession(sess.id);
                        onClose();
                      }}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13.5px] hover:bg-[var(--pplx-surface-soft)] text-left transition-colors cursor-pointer"
                    >
                      <span className="truncate">{sess.title}</span>
                      <span className="text-[11px] text-[var(--pplx-ink-muted)] shrink-0">
                        {formatRelativeTime(sess.updatedAt)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/*                          Keyboard Shortcuts Modal                          */
/* -------------------------------------------------------------------------- */

export function KeyboardShortcutsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const shortcuts: Array<{ keys: string[]; desc: string }> = [
    { keys: ['mod', 'K'], desc: 'Open command & session search' },
    { keys: ['mod', 'I'], desc: 'Start a new thread' },
    { keys: ['mod', 'B'], desc: 'Toggle sidebar' },
    { keys: ['mod', 'shift', 'I'], desc: 'Toggle Incognito mode' },
    { keys: ['mod', '.'], desc: 'Toggle Search / Computer mode' },
    { keys: ['@'], desc: 'Select knowledge connector in composer' },
    { keys: ['/'], desc: 'Switch search modes in composer' },
    { keys: ['?'], desc: 'Show keyboard shortcuts' },
    { keys: ['esc'], desc: 'Close active menu or modal' },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="shortcuts-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard shortcuts"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] px-4"
          onClick={onClose}
        >
          <motion.div
            key="shortcuts-panel"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.17, ease: MODAL_EASE }}
            className="w-full max-w-[440px] rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-[var(--pplx-accent)]" />
                <h3 className="text-[16px] font-semibold">Keyboard Shortcuts</h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close shortcuts"
                className="p-1 rounded-md text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="divide-y divide-[var(--pplx-border)]">
              {shortcuts.map((s) => (
                <div key={s.desc} className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-[13px] text-[var(--pplx-ink-secondary)]">{s.desc}</span>
                  <Kbd keys={s.keys} size="md" className="text-[var(--pplx-ink)] shrink-0" />
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Voice Mode Modal                              */
/* -------------------------------------------------------------------------- */

interface VoiceModeModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitVoiceQuery: (query: string, opts?: { autoSpeak?: boolean; lang?: 'en-US' | 'id-ID' }) => void;
  onSessionEnded?: (durationSec: number) => void;
}

const VOICE_SUGGESTIONS: Record<'en-US' | 'id-ID', string[]> = {
  'en-US': [
    'Summarize global AI chip supply chain news today',
    'Compare Gemini 2.5 Pro and Flash latency trade-offs',
    'Design an event-driven RAG pipeline diagram',
  ],
  'id-ID': [
    'Ringkas berita teknologi AI terbaru hari ini',
    'Bandingkan arsitektur microservices vs modular monolith',
    'Jelaskan tren pasar semikonduktor kuartal ini',
  ],
};

export function VoiceModeModal({
  open,
  onClose,
  onSubmitVoiceQuery,
  onSessionEnded,
}: VoiceModeModalProps) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [lang, setLang] = useState<'en-US' | 'id-ID'>('id-ID');
  const [dictationLang, setDictationLang] = useState<string>('id-ID');
  const [langSetupOpen, setLangSetupOpen] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [statusMsg, setStatusMsg] = useState('Ketuk orb untuk mulai berbicara.');
  const sessionStartRef = useRef<number | null>(null);

  const barRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const recognitionRef = useRef<{ stop?: () => void; abort?: () => void } | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);

  const resetBars = () => {
    barRefs.current.forEach((bar) => {
      if (bar) bar.style.transform = 'scaleY(0.18)';
    });
  };

  const stopAudioCapture = () => {
    window.cancelAnimationFrame(rafRef.current);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop?.();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setListening(false);
    resetBars();
  };

  useEffect(() => {
    if (open) {
      sessionStartRef.current = Date.now();
    } else {
      if (sessionStartRef.current && onSessionEnded) {
        const dur = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
        if (dur >= 3) onSessionEnded(dur);
      }
      sessionStartRef.current = null;
      stopAudioCapture();
      setTranscript('');
      setLangSetupOpen(false);
      setStatusMsg('Ketuk orb untuk mulai berbicara.');
      window.speechSynthesis?.cancel?.();
    }
    return () => {
      stopAudioCapture();
    };
  }, [open]);

  const startVisualizer = async () => {
    let phase = 0;
    let lastDraw = 0;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const AudioCtor =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtor();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = (now: number) => {
        if (now - lastDraw >= 36) {
          lastDraw = now;
          analyser.getByteFrequencyData(data);
          for (let idx = 0; idx < 24; idx++) {
            const bar = barRefs.current[idx];
            if (!bar) continue;
            const bin = data[idx % data.length] || 0;
            const level = Math.min(1, Math.max(0.18, bin / 220));
            bar.style.transform = `scaleY(${level.toFixed(2)})`;
          }
        }
        rafRef.current = window.requestAnimationFrame(tick);
      };
      rafRef.current = window.requestAnimationFrame(tick);
    } catch {
      // Smooth GPU-composited harmonic fallback when mic access is unavailable
      const tickFallback = (now: number) => {
        if (now - lastDraw >= 36) {
          lastDraw = now;
          phase += 0.22;
          for (let idx = 0; idx < 24; idx++) {
            const bar = barRefs.current[idx];
            if (!bar) continue;
            const wave = Math.min(0.95, Math.abs(Math.sin(phase + idx * 0.42)) * 0.58 + 0.2);
            bar.style.transform = `scaleY(${wave.toFixed(2)})`;
          }
        }
        rafRef.current = window.requestAnimationFrame(tickFallback);
      };
      rafRef.current = window.requestAnimationFrame(tickFallback);
    }
  };

  const toggleVoiceListen = () => {
    if (listening) {
      stopAudioCapture();
      setStatusMsg(transcript ? 'Ready to send or refine your question.' : 'Listening paused. Tap orb to resume.');
      return;
    }

    const SpeechRec =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;

    setListening(true);
    setStatusMsg(lang === 'id-ID' ? 'Mendengarkan… silakan bicara.' : 'Listening… speak naturally.');
    void startVisualizer();

    if (!SpeechRec) {
      setStatusMsg('Speech Recognition is unavailable in this browser — type or pick a prompt below.');
      return;
    }

    const rec = new (SpeechRec as new () => {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    })();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (ev) => {
      let text = '';
      for (let i = 0; i < ev.results.length; i++) {
        text += ev.results[i][0]?.transcript || '';
      }
      setTranscript(text.trim());
    };
    rec.onerror = () => {
      stopAudioCapture();
      setStatusMsg('Could not capture microphone speech. Edit or pick a quick prompt below.');
    };
    rec.onend = () => {
      stopAudioCapture();
    };
    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      stopAudioCapture();
      setStatusMsg('Microphone unavailable. Type your question below.');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="voice-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="perfelyniX's Voice Mode"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[4px] px-4"
          onClick={onClose}
        >
          <motion.div
            key="voice-panel"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.18, ease: MODAL_EASE }}
            className="dark relative w-full max-w-[464px] rounded-[28px] border border-white/10 bg-[var(--pplx-bg)] text-[var(--pplx-ink)] p-6 shadow-2xl overflow-hidden"
          >
            {/* Subtle radial terracotta aura */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[360px] h-[220px] rounded-full bg-[var(--pplx-accent)]/20 blur-3xl"
            />

            {/* Top Studio Header Bar */}
            <div className="relative z-10 flex items-center justify-between gap-2 mb-5">
              <button
                type="button"
                onClick={() => setLangSetupOpen((v) => !v)}
                className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[var(--pplx-accent)] cursor-pointer hover:underline"
              >
                <ClaudeStarburstIcon className="w-4 h-4 text-[var(--pplx-accent)]" />
                <span>Suara ({lang === 'id-ID' ? 'ID' : 'EN'})</span>
              </button>

              <div className="flex items-center gap-1.5">
                {/* Language Switcher EN / ID */}
                <div className="inline-flex rounded-full bg-white/[0.08] p-0.5 text-[11px] font-medium">
                  {(
                    [
                      { id: 'id-ID', label: 'ID' },
                      { id: 'en-US', label: 'EN' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setLang(item.id)}
                      className={`px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                        lang === item.id ? 'bg-[var(--pplx-accent)] text-white' : 'text-white/60 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Auto-speak toggle */}
                <button
                  type="button"
                  onClick={() => setAutoSpeak((v) => !v)}
                  aria-label={autoSpeak ? 'Mute spoken answers' : 'Speak answers aloud'}
                  title={autoSpeak ? 'Spoken answers on' : 'Spoken answers off'}
                  className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                    autoSpeak ? 'bg-[var(--pplx-accent)]/25 text-[var(--pplx-accent)]' : 'bg-white/[0.08] text-white/50 hover:text-white'
                  }`}
                >
                  {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close voice mode"
                  className="p-1.5 rounded-full bg-white/[0.08] text-white/65 hover:text-white hover:bg-white/[0.14] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {langSetupOpen && (
              <div className="relative z-10 mb-4 rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 space-y-2.5 text-[12px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white/75">Bahasa dikte</span>
                  <select
                    value={dictationLang}
                    onChange={(e) => setDictationLang(e.target.value)}
                    className="rounded-lg bg-[#2B2A27] border border-white/15 px-2.5 py-1 text-white"
                  >
                    {DICTATION_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.native}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white/75">Bahasa mode suara</span>
                  <select
                    value={lang}
                    onChange={(e) => setLang(e.target.value as 'en-US' | 'id-ID')}
                    className="rounded-lg bg-[#2B2A27] border border-white/15 px-2.5 py-1 text-white"
                  >
                    <option value="id-ID">Bahasa Indonesia</option>
                    <option value="en-US">English</option>
                  </select>
                </div>
              </div>
            )}

            {/* Interactive Acoustic Orb */}
            <div className="relative z-10 flex flex-col items-center">
              <div className="relative flex items-center justify-center">
                {listening && (
                  <motion.span
                    aria-hidden="true"
                    animate={{ scale: [1, 1.32, 1], opacity: [0.45, 0.08, 0.45] }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute w-24 h-24 rounded-full bg-[var(--pplx-accent)]/40"
                  />
                )}
                <button
                  type="button"
                  onClick={toggleVoiceListen}
                  aria-label={listening ? 'Stop listening' : 'Start listening'}
                  className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center transition-[colors,transform] duration-200 cursor-pointer shadow-lg ${
                    listening
                      ? 'bg-[var(--pplx-accent)] hover:bg-[var(--pplx-accent-hover)] text-white scale-105'
                      : 'bg-white/[0.12] hover:bg-white/[0.18] border border-white/15 text-white'
                  }`}
                >
                  {listening ? (
                    <MicOff className="w-6 h-6" />
                  ) : (
                    <VoiceWaveformIcon className="w-7 h-7" />
                  )}
                </button>
              </div>

              {/* 24-Bar Acoustic Spectrum Equalizer */}
              <div
                aria-hidden="true"
                className="mt-5 h-9 flex items-center justify-center gap-[3px]"
              >
                {Array.from({ length: 24 }, (_, idx) => (
                  <span
                    key={idx}
                    ref={(el) => {
                      barRefs.current[idx] = el;
                    }}
                    className={`w-[3px] h-[34px] rounded-full origin-center will-change-transform transition-colors duration-150 ${
                      listening ? 'bg-[var(--pplx-accent)]' : 'bg-white/25'
                    }`}
                    style={{ transform: 'scaleY(0.18)' }}
                  />
                ))}
              </div>

              <p className="mt-3 text-[12.5px] text-white/70 text-center">{statusMsg}</p>
            </div>

            {/* Quick Voice Prompts */}
            <div className="relative z-10 mt-4 flex flex-wrap justify-center gap-1.5">
              {VOICE_SUGGESTIONS[lang].map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => setTranscript(sug)}
                  className="px-2.5 py-1 rounded-full bg-white/[0.07] hover:bg-white/[0.13] border border-white/10 text-[11px] text-white/80 hover:text-white transition-colors cursor-pointer truncate max-w-[205px]"
                >
                  {sug}
                </button>
              ))}
            </div>

            {/* Transcript / Text Fallback Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!transcript.trim()) return;
                stopAudioCapture();
                onSubmitVoiceQuery(transcript.trim(), { autoSpeak, lang });
                onClose();
              }}
              className="relative z-10 mt-4 space-y-2.5"
            >
              <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.07] focus-within:border-[var(--pplx-accent)] px-3.5 h-11 transition-colors">
                <Mic className="w-4 h-4 text-white/45 shrink-0" />
                <input
                  type="text"
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder={lang === 'id-ID' ? 'Hasil suara atau ketik pertanyaan…' : 'Recognized speech or type question…'}
                  className="w-full bg-transparent text-[13.5px] text-white placeholder:text-white/40 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!transcript.trim()}
                className="w-full h-10 rounded-xl bg-[var(--pplx-accent)] hover:bg-[var(--pplx-accent-hover)] text-white text-[13.5px] font-medium disabled:opacity-35 transition-colors cursor-pointer"
              >
                Ask perfelyniX&#39;s
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/*                       Create Project & Teammate Modals                     */
/* -------------------------------------------------------------------------- */

export function CreateProjectModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, description: string, systemPrompt: string) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="project-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Create new project"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] px-4"
          onClick={onClose}
        >
          <motion.form
            key="project-panel"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.17, ease: MODAL_EASE }}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!name.trim()) return;
              await onCreate(name.trim(), description.trim(), systemPrompt.trim());
              setName('');
              setDescription('');
              setSystemPrompt('');
              onClose();
            }}
            className="w-full max-w-[440px] rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold">Create a Project</h3>
              <button type="button" onClick={onClose} aria-label="Close" className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[12px] font-medium text-[var(--pplx-ink-secondary)] mb-1">
                  Project Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Q4 Market Research"
                  className="w-full h-9 rounded-lg border border-[var(--pplx-border-strong)] px-3 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--pplx-ink-secondary)] mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional short summary"
                  className="w-full h-9 rounded-lg border border-[var(--pplx-border-strong)] px-3 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--pplx-ink-secondary)] mb-1">
                  Custom AI Instructions
                </label>
                <textarea
                  rows={3}
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  placeholder="How should perfelyniX's format answers in this project?"
                  className="w-full rounded-lg border border-[var(--pplx-border-strong)] p-3 text-[13.5px]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-lg bg-[var(--pplx-surface-soft)] text-[13px] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[var(--pplx-btn-dark)] text-white text-[13px] font-medium cursor-pointer"
              >
                Create project
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export interface TeammateDraftPayload {
  name: string;
  role: string;
  instructions: string;
  avatarType: string;
  avatarSeed: number;
  accentColor?: string;
  avatarImageUrl?: string;
  category: string;
  tagline: string;
  starterPrompts: string[];
}

const TEAMMATE_MODAL_CATEGORIES = [
  'Research',
  'Coding',
  'Markets',
  'Security',
  'Creative',
  'Strategy',
  'General',
] as const;

export function CreateTeammateModal({
  open,
  editingTeammate,
  onClose,
  onCreate,
  onSave,
}: {
  open: boolean;
  editingTeammate?: TeammateItem | null;
  onClose: () => void;
  onCreate: (name: string, role: string, instructions: string, extra?: Partial<TeammateDraftPayload>) => Promise<void>;
  onSave?: (id: string, payload: TeammateDraftPayload) => Promise<void>;
}) {
  const [studioTab, setStudioTab] = useState<'bot' | 'generate' | 'upload'>('bot');
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [tagline, setTagline] = useState('');
  const [category, setCategory] = useState<string>('Research');
  const [instructions, setInstructions] = useState('');
  const [starterPromptsText, setStarterPromptsText] = useState('');
  const [avatarType, setAvatarType] = useState<string>('droid');
  const [avatarSeed, setAvatarSeed] = useState<number>(17);
  const [accentColor, setAccentColor] = useState<string>('#3B82F6');
  const [avatarImageUrl, setAvatarImageUrl] = useState<string>('');
  const [generatePrompt, setGeneratePrompt] = useState('');
  const [generatingAvatar, setGeneratingAvatar] = useState(false);
  const avatarUploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setStudioTab('bot');
    if (editingTeammate) {
      setName(editingTeammate.name || '');
      setRole(editingTeammate.role || '');
      setTagline(editingTeammate.tagline || '');
      setCategory(editingTeammate.category || 'Research');
      setInstructions(editingTeammate.instructions || '');
      setStarterPromptsText(
        Array.isArray(editingTeammate.starterPrompts) ? editingTeammate.starterPrompts.join('\n') : ''
      );
      setAvatarType(editingTeammate.avatarType || 'droid');
      setAvatarSeed(
        typeof editingTeammate.avatarSeed === 'number' ? editingTeammate.avatarSeed : 17
      );
      setAccentColor(editingTeammate.accentColor || '#3B82F6');
      setAvatarImageUrl(editingTeammate.avatarImageUrl || '');
    } else {
      setName('');
      setRole('');
      setTagline('');
      setCategory('Research');
      setInstructions('');
      setStarterPromptsText('');
      setAvatarType('droid');
      setAvatarSeed(Math.floor(Math.random() * 900) + 10);
      setAccentColor('#3B82F6');
      setAvatarImageUrl('');
      setGeneratePrompt('');
    }
  }, [open, editingTeammate]);

  const handleGenerateCustomAvatar = async () => {
    const prompt = generatePrompt.trim() || `${name || 'Specialist'} minimalist editorial emblem`;
    setGeneratingAvatar(true);
    try {
      const res = await fetch('/api/media/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, aspectRatio: '1:1' }),
      });
      const data = (await res.json()) as { dataUrl?: string; url?: string };
      const resolved = data.dataUrl || data.url;
      if (resolved) {
        setAvatarImageUrl(resolved);
      }
    } catch {
      // Fallback safely to glyph
    } finally {
      setGeneratingAvatar(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="teammate-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={editingTeammate ? 'Edit teammate bot' : 'Create new teammate bot'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] px-4 py-4"
          onClick={onClose}
        >
          <motion.form
            key="teammate-panel"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.17, ease: MODAL_EASE }}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!name.trim() || !role.trim()) return;
              const starterPrompts = starterPromptsText
                .split(/\r?\n/)
                .map((s) => s.trim())
                .filter(Boolean)
                .slice(0, 6);
              const payload: TeammateDraftPayload = {
                name: name.trim(),
                role: role.trim(),
                instructions: instructions.trim(),
                avatarType,
                avatarSeed,
                accentColor,
                avatarImageUrl: avatarImageUrl || undefined,
                category,
                tagline: tagline.trim(),
                starterPrompts,
              };
              if (editingTeammate && onSave) {
                await onSave(editingTeammate.id, payload);
              } else {
                await onCreate(payload.name, payload.role, payload.instructions, payload);
              }
              onClose();
            }}
            className="w-full max-w-[580px] max-h-[90dvh] overflow-y-auto overscroll-contain rounded-[24px] border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-5 sm:p-6 shadow-2xl space-y-4"
          >
            {/* Grok Bot Live Preview Header */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border border-[var(--pplx-border)]"
                  style={{ backgroundColor: `${accentColor}1E` }}
                >
                  {avatarImageUrl ? (
                    <img
                      src={avatarImageUrl}
                      alt={name || 'Bot avatar'}
                      className="w-10 h-10 rounded-xl object-cover"
                    />
                  ) : (
                    <GrokBotGlyphIcon glyphId={avatarType} color={accentColor} className="w-6 h-6" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-[16.5px] font-semibold text-[var(--pplx-ink)] truncate">
                    {name.trim() || (editingTeammate ? `Edit ${editingTeammate.name}` : 'Grok Bot Studio')}
                  </h3>
                  <p className="text-[12px] text-[var(--pplx-ink-secondary)] truncate">
                    {role.trim() || 'Kustomisasi ikon, warna aksen, karakter, dan instruksi bot'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="p-1.5 rounded-full text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Studio Tabs: Bot | Generate | Upload | Reset */}
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-2">
              <div className="inline-flex items-center gap-1">
                {(
                  [
                    { id: 'bot', label: 'Bot' },
                    { id: 'generate', label: 'Generate' },
                    { id: 'upload', label: 'Upload' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setStudioTab(t.id)}
                    className={`px-3 py-1 rounded-full text-[12px] font-medium cursor-pointer transition-colors ${
                      studioTab === t.id
                        ? 'bg-[var(--pplx-ink)] text-[var(--pplx-bg)]'
                        : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setAvatarImageUrl('');
                  setAvatarType('droid');
                  setAccentColor('#3B82F6');
                }}
                className="px-2.5 py-1 rounded-full text-[11.5px] font-medium text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)] cursor-pointer"
              >
                Reset
              </button>
            </div>

            {/* Tab Content: Icon + 12 Swatches / Generate / Upload */}
            {studioTab === 'bot' && (
              <div className="space-y-3 rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-3.5">
                <div className="grid grid-cols-6 gap-2">
                  {GROK_BOT_GLYPH_IDS.map((gid) => {
                    const selected = !avatarImageUrl && avatarType === gid;
                    return (
                      <button
                        key={gid}
                        type="button"
                        onClick={() => {
                          setAvatarImageUrl('');
                          setAvatarType(gid);
                        }}
                        aria-label={`Ikon ${gid}`}
                        className={`h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                          selected
                            ? 'border-[var(--pplx-ink)] bg-[var(--pplx-surface)] shadow-2xs'
                            : 'border-[var(--pplx-border)] bg-[var(--pplx-surface)]/50 hover:bg-[var(--pplx-surface)]'
                        }`}
                      >
                        <GrokBotGlyphIcon glyphId={gid} color={accentColor} className="w-5 h-5" />
                      </button>
                    );
                  })}
                </div>

                {/* 12 Accent Swatches */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11.5px] text-[var(--pplx-ink-muted)]">Accent color</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {GROK_BOT_ACCENT_SWATCHES.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        onClick={() => setAccentColor(swatch)}
                        aria-label={`Warna ${swatch}`}
                        className={`w-5 h-5 rounded-full border border-black/15 cursor-pointer transition-transform ${
                          accentColor === swatch
                            ? 'scale-115 ring-2 ring-offset-2 ring-[var(--pplx-ink)] ring-offset-[var(--pplx-bg)]'
                            : ''
                        }`}
                        style={{ backgroundColor: swatch }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {studioTab === 'generate' && (
              <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-3.5 space-y-2.5">
                <div className="text-[12px] text-[var(--pplx-ink-secondary)]">
                  Buat gambar ikon atau karakter bot unik menggunakan LYNIX Visual Studio
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={generatePrompt}
                    onChange={(e) => setGeneratePrompt(e.target.value)}
                    placeholder="Contoh: Minimalist terracotta geometric owl emblem…"
                    className="flex-1 min-w-0 h-9 rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-surface)] px-3 text-[12.5px]"
                  />
                  <button
                    type="button"
                    disabled={generatingAvatar}
                    onClick={() => void handleGenerateCustomAvatar()}
                    className="px-3.5 h-9 rounded-xl bg-[var(--pplx-btn-dark)] text-white text-[12px] font-medium cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {generatingAvatar ? 'Generating…' : 'Generate'}
                  </button>
                </div>
              </div>
            )}

            {studioTab === 'upload' && (
              <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-4 flex items-center justify-between gap-3">
                <input
                  ref={avatarUploadRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const r = new FileReader();
                    r.onload = () => {
                      if (typeof r.result === 'string') setAvatarImageUrl(r.result);
                    };
                    r.readAsDataURL(file);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <div className="text-[12.5px] text-[var(--pplx-ink-secondary)]">
                  Unggah gambar atau logo PNG/JPG untuk dijadikan avatar bot
                </div>
                <button
                  type="button"
                  onClick={() => avatarUploadRef.current?.click()}
                  className="px-3.5 py-1.5 rounded-full border border-[var(--pplx-border-strong)] bg-[var(--pplx-surface)] text-[12.5px] font-medium cursor-pointer shrink-0"
                >
                  Pilih file
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[var(--pplx-ink-secondary)] mb-1">
                  Bot Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Atlas Research Scout"
                  className="w-full h-9 rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-3 text-[13.5px] text-[var(--pplx-ink)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--pplx-ink-secondary)] mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  aria-label="Bot category"
                  className="w-full h-9 rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-3 text-[13.5px] text-[var(--pplx-ink)] cursor-pointer"
                >
                  {TEAMMATE_MODAL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[var(--pplx-ink-secondary)] mb-1">
                  Specialty / Role
                </label>
                <input
                  type="text"
                  required
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="e.g. Principal Research Analyst"
                  className="w-full h-9 rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-3 text-[13.5px] text-[var(--pplx-ink)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--pplx-ink-secondary)] mb-1">
                  Short Tagline (opsional)
                </label>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="Ringkasan 1 baris kemampuan bot"
                  className="w-full h-9 rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-3 text-[13.5px] text-[var(--pplx-ink)]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[var(--pplx-ink-secondary)] mb-1">
                Persistent System Instructions
              </label>
              <textarea
                rows={3}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Selalu sertakan sumber primer, analisis trade-off, dan langkah eksekusi."
                className="w-full rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] p-3 text-[13px] text-[var(--pplx-ink)]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[var(--pplx-ink-secondary)] mb-1">
                Starter Prompts (1 per baris, opsional)
              </label>
              <textarea
                rows={2}
                value={starterPromptsText}
                onChange={(e) => setStarterPromptsText(e.target.value)}
                placeholder="Audit arsitektur backend&#10;Bandingkan metrik kompetitor"
                className="w-full rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] p-3 text-[12.5px] text-[var(--pplx-ink)]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-full bg-[var(--pplx-surface-soft)] hover:bg-[var(--pplx-surface-hover)] text-[13px] font-medium text-[var(--pplx-ink)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-1.5 rounded-full text-[13px] font-medium text-white cursor-pointer"
                style={{ backgroundColor: accentColor === '#F4F2ED' ? '#C96442' : accentColor }}
              >
                {editingTeammate ? 'Save changes' : 'Create bot'}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Share Modal                                */
/* -------------------------------------------------------------------------- */

export function ShareModal({
  open,
  onClose,
  message,
  user,
  onCreateShareLink,
}: {
  open: boolean;
  onClose: () => void;
  message: SessionMessage | null;
  user: PerplexityUser | null;
  onCreateShareLink: (msg: SessionMessage) => Promise<string | null>;
}) {
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareScope, setShareScope] = useState<'private' | 'link'>('link');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setShareUrl(null);
      setCopied(false);
      setShareScope('link');
    }
  }, [open]);

  const handleCopyMarkdown = async () => {
    if (!message) return;
    const sourcesText = message.sources.map((s) => `[${s.id}] ${s.title} - ${s.url}`).join('\n');
    await navigator.clipboard.writeText(
      `# ${message.query}\n\n${message.answer}\n\n## Sources\n${sourcesText}`
    );
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handlePublishSnapshot = async () => {
    if (!message || shareScope === 'private') return;
    setLoading(true);
    try {
      const link = await onCreateShareLink(message);
      if (link) {
        setShareUrl(link);
        await navigator.clipboard.writeText(link);
        setCopied(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && message && (
        <motion.div
          key="share-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Bagikan snapshot"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] px-4"
          onClick={onClose}
        >
          <motion.div
            key="share-panel"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.17, ease: MODAL_EASE }}
            className="w-full max-w-[440px] rounded-[24px] border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold">Bagikan snapshot</h3>
              <button type="button" onClick={onClose} aria-label="Close" className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[13px] text-[var(--pplx-ink-secondary)] line-clamp-2">
              {message.query}
            </p>

            {/* Visibility Scope Selector */}
            <div className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] divide-y divide-[var(--pplx-border)] overflow-hidden">
              <button
                type="button"
                onClick={() => setShareScope('private')}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-3 text-left cursor-pointer"
              >
                <div>
                  <div className="text-[13px] font-medium text-[var(--pplx-ink)]">Hanya Anda</div>
                  <div className="text-[11.5px] text-[var(--pplx-ink-muted)]">
                    Snapshot hanya tersimpan lokal / Markdown pribadi
                  </div>
                </div>
                <span
                  className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    shareScope === 'private' ? 'border-[#3B82F6]' : 'border-[var(--pplx-border-strong)]'
                  }`}
                >
                  {shareScope === 'private' && <span className="w-2 h-2 rounded-full bg-[#3B82F6]" />}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShareScope('link')}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-3 text-left cursor-pointer"
              >
                <div>
                  <div className="text-[13px] font-medium text-[var(--pplx-ink)]">
                    Siapa saja yang memiliki tautan
                  </div>
                  <div className="text-[11.5px] text-[var(--pplx-ink-muted)]">
                    Buat tautan snapshot baca-saja yang bisa dibagikan
                  </div>
                </div>
                <span
                  className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    shareScope === 'link' ? 'border-[#3B82F6]' : 'border-[var(--pplx-border-strong)]'
                  }`}
                >
                  {shareScope === 'link' && <span className="w-2 h-2 rounded-full bg-[#3B82F6]" />}
                </span>
              </button>
            </div>

            <div className="space-y-2.5">
              {user?.provider === 'google' && shareScope === 'link' && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={handlePublishSnapshot}
                  className="w-full h-10 rounded-full bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white text-[13.5px] font-medium cursor-pointer"
                >
                  {loading ? 'Membuat tautan…' : shareUrl ? 'Tautan disalin!' : 'Buat tautan snapshot'}
                </button>
              )}

              {shareUrl && (
                <div className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] px-3 py-2 text-[12px] font-pplx-mono truncate">
                  {shareUrl}
                </div>
              )}

              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="w-full h-10 rounded-full border border-[var(--pplx-border)] bg-[var(--pplx-surface-soft)] hover:bg-[var(--pplx-surface-hover)] text-[13.5px] font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-[var(--pplx-accent)]" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Disalin ke papan klip' : 'Salin jawaban & sumber (Markdown)'}</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/*                    AI Architecture & Security Modal                        */
/* -------------------------------------------------------------------------- */

export function SecurityArchitectureModal({
  open,
  onClose,
  cluster,
  storage,
  onOpenMcpPluginsTab,
}: {
  open: boolean;
  onClose: () => void;
  cluster: HermesClusterStatus | null;
  storage: StorageQuotaStatus | null;
  onOpenMcpPluginsTab?: () => void;
}) {
  const [tab, setTab] = useState<'pipeline' | 'security'>('pipeline');

  const safePrimaryLabel = resolveProviderMeta(cluster?.primaryModel || '').modelLabel;

  const pipelineStages = [
    {
      step: '01',
      title: 'Intent Classifier & Connector Scope',
      detail:
        'Detects Search vs Computer effort, @connector scope (Web, Academic, Finance, Code, Medical & Chemistry), slash commands (/diagram, /deep), and project instructions.',
    },
    {
      step: '02',
      title: 'Hermes Orchestration System (Multi-Model Runner)',
      detail:
        'Hermes is the agentic orchestration system (not an AI model) that dispatches AI models, parallel search plugins, workspace builders, and skill workflows end-to-end.',
    },
    {
      step: '03',
      title: 'Adaptive Reasoning & Deep-Thinking Window',
      detail:
        'Streams via perfelyniX’s adaptive model cluster with a 95-second deep-thinking budget so complex multi-step reasoning finishes cleanly without premature abort.',
    },
    {
      step: '04',
      title: 'Zero-Drop Redundant Failover',
      detail:
        'Automatically switches across redundant internal execution tiers if an upstream tier experiences congestion or timeouts—never exposing internal provider topology.',
    },
    {
      step: '05',
      title: 'Citation Grounding & Sanitized SVG Deliverables',
      detail:
        'Maps inline [n] citations to verified clickable URLs, synthesizes follow-up questions, and strips any unsafe tags/attributes from generated schematic diagrams.',
    },
  ];

  const securityControls = [
    {
      title: 'Firebase Multi-Provider Auth & Session Isolation',
      detail:
        'Supports Google, GitHub, and Email/Password via Firebase Authentication plus cryptographic RS256 token verification and timing-safe HMAC-SHA256 HttpOnly session cookies.',
    },
    {
      title: 'Per-User 512 MB Cloud Vault & Path Confinement',
      detail:
        'Every account receives an isolated server vault checked with strict path.resolve prefix confinement to eliminate path traversal. Free accounts enforce 512 MB storage limits server-side (HTTP 413 on overflow).',
    },
    {
      title: 'SSRF & Outbound MCP Server Protection',
      detail:
        'Custom MCP server endpoints and webhooks are validated against private RFC1918 ranges (10.x, 172.16-31.x, 192.168.x), loopback (127.0.0.1, localhost), link-local cloud metadata IPs (169.254.169.254), and non-HTTP schemes.',
    },
    {
      title: 'Encrypted Secrets & XSS-Hardened Outputs',
      detail:
        'Model credentials stay isolated in server environment variables and never reach client JS. Custom MCP server API tokens are encrypted at rest with AES-256-GCM; SVG diagrams strip <script>, javascript:, and on* handlers.',
    },
    {
      title: 'Zero-Trace Incognito Mode & Sandboxed Previews',
      detail:
        'Incognito sessions bypass Cloud Vault and Firestore persistence and expire automatically. Live website previews run inside sandboxed iframes without direct host storage access.',
    },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="sec-arch-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="AI Architecture, Trust and Security"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[3px] p-4 overflow-y-auto"
          onClick={onClose}
        >
          <motion.div
            key="sec-arch-panel"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: MODAL_EASE }}
            className="w-full max-w-[820px] max-h-[86vh] flex flex-col rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-2xl overflow-hidden my-auto"
          >
            {/* Header */}
            <div className="shrink-0 px-6 py-4 border-b border-[var(--pplx-border)] flex items-center justify-between gap-3 bg-[var(--pplx-bg)]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)] flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-[16px] font-semibold text-[var(--pplx-ink)]">
                    perfelyniX&#39;s AI Architecture &amp; Security
                  </h2>
                  <p className="text-[12px] text-[var(--pplx-ink-secondary)]">
                    End-to-end answer engine pipeline, model resilience, and Trust &amp; Security controls
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close architecture modal"
                className="p-1.5 rounded-full hover:bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink-secondary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tabs */}
            <div className="shrink-0 px-6 pt-3 pb-2 border-b border-[var(--pplx-border)] flex flex-wrap items-center justify-between gap-2 bg-[var(--pplx-surface)]">
              <div className="flex items-center gap-2">
                {(
                  [
                    { id: 'pipeline', label: 'AI Pipeline', icon: Cpu },
                    { id: 'security', label: 'Trust & Security', icon: Lock },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--pplx-btn-dark)] text-white'
                          : 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
              {onOpenMcpPluginsTab && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenMcpPluginsTab();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--pplx-border)] bg-[var(--pplx-bg)] hover:bg-[var(--pplx-surface-soft)] text-[12px] font-medium text-[var(--pplx-ink)] cursor-pointer"
                >
                  <Plug className="w-3.5 h-3.5 text-[var(--pplx-accent)]" />
                  <span>Manage MCP Plugins</span>
                </button>
              )}
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-6 space-y-4">
              {tab === 'pipeline' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-3.5">
                      <div className="text-[11px] font-pplx-mono text-[var(--pplx-ink-muted)]">
                        Execution Tier
                      </div>
                      <div className="text-[13.5px] font-semibold text-[var(--pplx-ink)] mt-1">
                        {safePrimaryLabel}
                      </div>
                      <div className="text-[11.5px] text-[var(--pplx-accent)] mt-0.5">
                        {Math.round((cluster?.timeoutMs || 95000) / 1000)}s think window
                      </div>
                    </div>
                    <div className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-3.5">
                      <div className="text-[11px] font-pplx-mono text-[var(--pplx-ink-muted)]">
                        Orchestration System
                      </div>
                      <div className="text-[12.5px] font-medium text-[var(--pplx-ink)] mt-1">
                        Hermes Agentic Runner
                      </div>
                      <div className="text-[11.5px] text-[var(--pplx-ink-secondary)] mt-0.5">
                        Runs models, skills &amp; zero-drop failover
                      </div>
                    </div>
                    <div className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-3.5">
                      <div className="text-[11px] font-pplx-mono text-[var(--pplx-ink-muted)]">
                        User Cloud Vault
                      </div>
                      <div className="text-[13.5px] font-semibold text-[var(--pplx-ink)] mt-1">
                        {storage ? `${formatBytes(storage.usedBytes)} / ${formatBytes(storage.quotaBytes)}` : '512.0 MB Quota'}
                      </div>
                      <div className="text-[11.5px] text-[var(--pplx-ink-secondary)] mt-0.5">
                        Plan: {(storage?.plan || 'free').toUpperCase()}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {pipelineStages.map((stage) => (
                      <div
                        key={stage.step}
                        className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-4 flex items-start gap-3.5"
                      >
                        <span className="px-2 py-0.5 rounded bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)] font-pplx-mono text-[11px] font-semibold shrink-0 mt-0.5">
                          {stage.step}
                        </span>
                        <div>
                          <div className="text-[13.5px] font-semibold text-[var(--pplx-ink)]">
                            {stage.title}
                          </div>
                          <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] mt-1 leading-relaxed">
                            {stage.detail}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {tab === 'security' && (
                <div className="space-y-3">
                  {securityControls.map((ctrl) => (
                    <div
                      key={ctrl.title}
                      className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-4"
                    >
                      <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--pplx-ink)]">
                        <ShieldCheck className="w-4 h-4 text-[var(--pplx-accent)] shrink-0" />
                        <span>{ctrl.title}</span>
                      </div>
                      <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] mt-1.5 leading-relaxed">
                        {ctrl.detail}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/*                     Hierarchical All Settings Wrapper                      */
/* -------------------------------------------------------------------------- */

export type SettingsTabId = ExtendedSettingsTabId;

interface SettingsModalProps {
  open: boolean;
  initialTab?: SettingsTabId;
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

export function SettingsModal(props: SettingsModalProps) {
  return <SettingsHierarchyModal {...props} />;
}

