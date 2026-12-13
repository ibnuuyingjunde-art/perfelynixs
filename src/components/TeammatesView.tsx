import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { type BotAvatarType } from 'bot-avatars';
import { GROK_BOT_ACCENT_SWATCHES } from '../lib/claude-settings';
import type { TeammateItem } from '../types/perplexity';
import {
  ClaudeDrawerMenuIcon,
  GROK_BOT_GLYPH_IDS,
  GrokBotGlyphIcon,
  PplxIconDots,
  PplxIconSearch as Search,
  RuneArrowUpIcon as ArrowUp,
  RuneCheckIcon as Check,
  RuneCopyIcon as Copy,
  RuneLockIcon as Lock,
  RuneMessageSquareIcon as MessageSquare,
  RunePencilIcon as Pencil,
  RunePlusIcon as Plus,
  RuneSparklesIcon as Sparkles,
  RuneTrashIcon as Trash2,
  RuneXIcon as X,
} from './PerplexityIcons';

export interface TeammateBotTemplate {
  id: string;
  name: string;
  tagline: string;
  role: string;
  category: 'Research' | 'Coding' | 'Markets' | 'Creative' | 'Security' | 'Strategy';
  avatarType: BotAvatarType | string;
  avatarSeed: number;
  accentColor: string;
  instructions: string;
  starterPrompts: string[];
}

export const TEAMMATE_BOT_TEMPLATES: TeammateBotTemplate[] = [
  {
    id: 'tpl-deep-research',
    name: 'Atlas Research Scout',
    tagline: 'Sintesis multi-sumber, verifikasi fakta, dan ringkasan eksekutif terstruktur.',
    role: 'Principal Research & Citation Analyst',
    category: 'Research',
    avatarType: 'globe',
    avatarSeed: 12,
    accentColor: '#3B82F6',
    instructions:
      'Selalu verifikasi klaim dengan sumber primer dan data terbaru. Susun jawaban menjadi Ringkasan Eksekutif, Bukti Kunci terurut, Kontra-Argumen, dan Rekomendasi Tindak Lanjut.',
    starterPrompts: [
      'Bandingkan perkembangan AI agent open-source vs enterprise kuartal ini',
      'Audit tren infrastruktur energi untuk data center 2026',
      'Buat ringkasan riset adopsi WebAssembly di edge computing',
    ],
  },
  {
    id: 'tpl-fullstack-architect',
    name: 'Forge Code Architect',
    tagline: 'Merancang arsitektur TypeScript, API kontrak, migrasi skema, dan review kode.',
    role: 'Staff Full-Stack Systems Architect',
    category: 'Coding',
    avatarType: 'code',
    avatarSeed: 42,
    accentColor: '#14B8A6',
    instructions:
      'Berpikir seperti principal engineer. Berikan kode production-ready yang modular, aman terhadap edge case, teruji unit test, dan soroti trade-off performa serta kompleksitas.',
    starterPrompts: [
      'Review arsitektur caching dan rate limiter untuk API latency rendah',
      'Buat skema state machine TypeScript yang tahan race condition',
      'Desain strategi zero-downtime migration untuk tabel produksi',
    ],
  },
  {
    id: 'tpl-quant-markets',
    name: 'Ledger Markets Desk',
    tagline: 'Bedah laporan keuangan, valuasi, risiko makro, dan katalis pasar global.',
    role: 'Equity & Macro Quantitative Analyst',
    category: 'Markets',
    avatarType: 'chart',
    avatarSeed: 88,
    accentColor: '#F59E0B',
    instructions:
      'Analisis metrik keuangan secara objektif (margin, FCF, leverage, guidance). Sertakan skenario bull/base/bear, pemicu risiko utama, dan hindari spekulasi tanpa angka.',
    starterPrompts: [
      'Susun tesis valuasi bull vs bear untuk sektor semikonduktor',
      'Ringkas dampak suku bunga global terhadap likuiditas pasar berkembang',
      'Bandingkan struktur free cash flow 3 perusahaan cloud hyperscaler',
    ],
  },
  {
    id: 'tpl-devsecops-auditor',
    name: 'Aegis Security Sentinel',
    tagline: 'Deteksi celah keamanan, audit aturan akses, dan hardening produksi.',
    role: 'Application Security & Threat Modeling Lead',
    category: 'Security',
    avatarType: 'shield',
    avatarSeed: 27,
    accentColor: '#E04F44',
    instructions:
      'Lakukan threat modeling sistematis (authn/authz, SSRF, XSS, injeksi prompt, kebocoran rahasia). Prioritaskan temuan berdasarkan dampak nyata dan berikan patch konkret.',
    starterPrompts: [
      'Audit alur OAuth dan cookie session terhadap CSRF & open redirect',
      'Buat checklist hardening aturan Firestore & validasi payload API',
      'Desain pertahanan berlapis terhadap SSRF dan secret exfiltration',
    ],
  },
  {
    id: 'tpl-creative-director',
    name: 'Muse Visual Director',
    tagline: 'Konsep UI/UX editorial, copywriting tajam, dan arahan visual konsisten.',
    role: 'Brand Experience & Copy Director',
    category: 'Creative',
    avatarType: 'sparkles',
    avatarSeed: 64,
    accentColor: '#A855F7',
    instructions:
      'Rancang pengalaman pengguna yang bersih, berkarakter editorial, dengan hierarki visual yang kuat, mikro-kopi yang ringkas, dan arah seni yang kohesif tanpa klise.',
    starterPrompts: [
      'Tulis narasi landing page produk developer tools yang ringkas & tajam',
      'Susun arah desain komponen workspace dengan hierarki tipografi editorial',
      'Audit microcopy onboarding agar terasa hangat dan jelas',
    ],
  },
  {
    id: 'tpl-growth-strategist',
    name: 'Vector Launch Strategist',
    tagline: 'Go-to-market plan, positioning kompetitif, dan eksperimen pertumbuhan.',
    role: 'Product Strategy & GTM Lead',
    category: 'Strategy',
    avatarType: 'compass',
    avatarSeed: 19,
    accentColor: '#22C55E',
    instructions:
      'Fokus pada diferensiasi tajam, ICP yang jelas, metrik retensi, dan rencana eksekusi 30-60-90 hari yang realistis dengan asumsi yang bisa diuji cepat.',
    starterPrompts: [
      'Buat strategi peluncuran 30 hari untuk workspace AI B2B',
      'Analisis celah positioning terhadap 3 kompetitor utama di kategori search',
      'Rancang matriks pricing berbasis nilai untuk pengguna Pro & Tim',
    ],
  },
];

export function resolveTeammateAvatar(
  tm: Pick<TeammateItem, 'id' | 'name' | 'avatarType' | 'avatarSeed' | 'accentColor' | 'avatarImageUrl'>
): {
  type: string;
  seed: number;
  accentColor: string;
  avatarImageUrl?: string;
} {
  const keyStr = tm.name || tm.id || 'Bot';
  let h = 0;
  for (let i = 0; i < keyStr.length; i++) {
    h = (h * 31 + keyStr.charCodeAt(i)) >>> 0;
  }
  const type = tm.avatarType || GROK_BOT_GLYPH_IDS[h % GROK_BOT_GLYPH_IDS.length] || 'droid';
  const seed = typeof tm.avatarSeed === 'number' && Number.isFinite(tm.avatarSeed) ? tm.avatarSeed : h % 997;
  const accentColor =
    tm.accentColor ||
    GROK_BOT_ACCENT_SWATCHES[(h % (GROK_BOT_ACCENT_SWATCHES.length - 1)) + 1] ||
    '#C96442';
  return {
    type,
    seed,
    accentColor,
    avatarImageUrl: tm.avatarImageUrl,
  };
}

interface BotChatTurn {
  id: string;
  query: string;
  answer: string;
  choices: string[];
  modelUsed?: string;
}

function getContrastTextColor(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  return luma > 188 ? '#1F1E1C' : '#FFFFFF';
}

function extractChoiceOptions(answer: string, fallbackPrompts: string[]): string[] {
  const lines = answer.split(/\r?\n/);
  const extracted: string[] = [];
  for (const line of lines) {
    const m = line.match(/^(?:[A-C][).:]|\d[).])\s+(.{8,110})$/i);
    if (m && m[1]) {
      extracted.push(m[1].replace(/[*_`]/g, '').trim());
    }
    if (extracted.length >= 3) break;
  }
  if (extracted.length > 0) return extracted;
  return fallbackPrompts.slice(0, 3);
}

interface TeammatesViewProps {
  teammates: TeammateItem[];
  onOpenCreate: () => void;
  onEditTeammate: (teammate: TeammateItem) => void;
  onCloneTemplate: (template: TeammateBotTemplate) => Promise<void> | void;
  onDuplicateTeammate: (teammate: TeammateItem) => Promise<void> | void;
  onDeleteTeammate: (id: string) => void;
  onToggleTeammate: (id: string) => void;
  onRunTeammate: (teammate: TeammateItem, customTaskPrompt?: string) => Promise<void> | void;
  getAuthHeaders?: (extra?: Record<string, string>) => Promise<Record<string, string>>;
}

export function TeammatesView({
  teammates,
  onOpenCreate,
  onEditTeammate,
  onCloneTemplate,
  onDuplicateTeammate,
  onDeleteTeammate,
  onToggleTeammate,
  onRunTeammate,
  getAuthHeaders,
}: TeammatesViewProps) {
  const allRosterBots: Array<TeammateItem & { isTemplate?: boolean; templateObj?: TeammateBotTemplate }> =
    useMemo(() => {
      const custom = teammates.map((tm) => ({ ...tm, isTemplate: false }));
      const templates = TEAMMATE_BOT_TEMPLATES.map((tpl) => ({
        id: `tpl:${tpl.id}`,
        name: tpl.name,
        role: tpl.role,
        tagline: tpl.tagline,
        category: tpl.category,
        avatarType: tpl.avatarType,
        avatarSeed: tpl.avatarSeed,
        accentColor: tpl.accentColor,
        instructions: tpl.instructions,
        starterPrompts: tpl.starterPrompts,
        templateId: tpl.id,
        active: true,
        createdAt: '',
        updatedAt: '',
        isTemplate: true,
        templateObj: tpl,
      }));
      return [...custom, ...templates];
    }, [teammates]);

  const [selectedBotId, setSelectedBotId] = useState<string>(
    () => allRosterBots[0]?.id || 'tpl:tpl-deep-research'
  );
  const [privateChat, setPrivateChat] = useState(false);
  const [showMoreRoster, setShowMoreRoster] = useState(false);
  const [mobileRosterOpen, setMobileRosterOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<'details' | 'library'>('details');
  const [librarySearch, setLibrarySearch] = useState('');
  const [promptInput, setPromptInput] = useState('');
  const [sending, setSending] = useState(false);
  const [chatsByBot, setChatsByBot] = useState<Record<string, BotChatTurn[]>>({});
  const [copiedTplId, setCopiedTplId] = useState<string | null>(null);
  const [botError, setBotError] = useState<string | null>(null);

  const activeBot = useMemo(
    () => allRosterBots.find((b) => b.id === selectedBotId) || allRosterBots[0],
    [allRosterBots, selectedBotId]
  );

  const visibleRoster = showMoreRoster ? allRosterBots : allRosterBots.slice(0, 7);
  const activeAvatar = resolveTeammateAvatar(activeBot);
  const activeTurns = chatsByBot[activeBot.id] || [];
  const bubbleFg = getContrastTextColor(activeAvatar.accentColor);

  const filteredLibrary = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    return allRosterBots.filter((b) => {
      if (!q) return true;
      return `${b.name} ${b.role} ${b.category || ''} ${b.tagline || ''}`.toLowerCase().includes(q);
    });
  }, [allRosterBots, librarySearch]);

  const handleSendToBot = async (overridePrompt?: string) => {
    const clean = (overridePrompt ?? promptInput).trim();
    if (!clean || sending) return;
    setSending(true);
    setBotError(null);
    const turnId = `bot-turn-${Date.now()}`;
    try {
      const headers = getAuthHeaders
        ? await getAuthHeaders({ 'Content-Type': 'application/json' })
        : { 'Content-Type': 'application/json' };
      const res = await fetch('/api/teammates/run', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: activeBot.name,
          role: activeBot.role,
          instructions: activeBot.instructions,
          taskPrompt: clean,
          privateChat,
        }),
      });
      const data = (await res.json()) as {
        answer?: string;
        modelUsed?: string;
        error?: string;
      };
      if (!res.ok) {
        setBotError(data.error || 'Bot belum merespons. Coba ulangi.');
        return;
      }
      const answer = data.answer?.trim() || 'Selesai diproses.';
      const choices = extractChoiceOptions(answer, activeBot.starterPrompts || []);
      setChatsByBot((prev) => ({
        ...prev,
        [activeBot.id]: [
          ...(prev[activeBot.id] || []),
          { id: turnId, query: clean, answer, choices, modelUsed: data.modelUsed },
        ],
      }));
      if (!overridePrompt) setPromptInput('');
    } catch (err) {
      setBotError(err instanceof Error ? err.message : 'Koneksi ke runner teammate terputus.');
    } finally {
      setSending(false);
    }
  };

  const renderBotIcon = (
    bot: Pick<TeammateItem, 'id' | 'name' | 'avatarType' | 'avatarSeed' | 'accentColor' | 'avatarImageUrl'>,
    sizeClass = 'w-5 h-5'
  ) => {
    const av = resolveTeammateAvatar(bot);
    if (av.avatarImageUrl) {
      return (
        <img
          src={av.avatarImageUrl}
          alt={bot.name}
          className={`${sizeClass} rounded-full object-cover shrink-0`}
        />
      );
    }
    return <GrokBotGlyphIcon glyphId={av.type} color={av.accentColor} className={sizeClass} />;
  };

  const renderRosterContent = () => (
    <div className="flex flex-col h-full min-h-0 bg-[var(--pplx-bg)]">
      <div className="p-3 space-y-2 border-b border-[var(--pplx-border)]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-[var(--pplx-ink-muted)]">
            Bot Studio
          </span>
          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--pplx-ink)] text-[var(--pplx-bg)] text-[11.5px] font-medium cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Create</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setPrivateChat((v) => !v)}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-[12.5px] font-medium cursor-pointer transition-colors ${
            privateChat
              ? 'border-[var(--pplx-accent)] bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)]'
              : 'border-[var(--pplx-border)] bg-[var(--pplx-surface)] text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
          }`}
        >
          <span className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5" />
            <span>Private chat</span>
          </span>
          <span className="text-[11px] font-pplx-mono">{privateChat ? 'ON' : 'OFF'}</span>
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-1">
        <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--pplx-ink-muted)]">
          Chats ({allRosterBots.length})
        </div>

        {visibleRoster.map((bot) => {
          const selected = activeBot.id === bot.id;
          const turnCount = (chatsByBot[bot.id] || []).length;
          return (
            <button
              key={bot.id}
              type="button"
              onClick={() => {
                setSelectedBotId(bot.id);
                setMobileRosterOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                selected
                  ? 'bg-[var(--pplx-surface)] border border-[var(--pplx-border)] shadow-2xs'
                  : 'hover:bg-[var(--pplx-surface-soft)]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 rounded-full bg-[var(--pplx-surface-soft)] flex items-center justify-center shrink-0">
                  {renderBotIcon(bot, 'w-4 h-4')}
                </span>
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-[var(--pplx-ink)] truncate">
                    {bot.name}
                  </div>
                  <div className="text-[11px] text-[var(--pplx-ink-muted)] truncate">
                    {bot.category || bot.role}
                  </div>
                </div>
              </div>
              {turnCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[var(--pplx-surface-soft)] font-pplx-mono text-[10px] text-[var(--pplx-ink-secondary)]">
                  {turnCount}
                </span>
              )}
            </button>
          );
        })}

        {allRosterBots.length > 7 && (
          <button
            type="button"
            onClick={() => setShowMoreRoster((v) => !v)}
            className="w-full px-3 py-1.5 text-[12px] font-medium text-[var(--pplx-accent)] hover:underline text-left cursor-pointer"
          >
            {showMoreRoster ? 'Show less' : `Show more (${allRosterBots.length - 7})`}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex-1 min-h-0 flex bg-[var(--pplx-bg)] overflow-hidden relative">
      {/* Desktop Left Bot Roster */}
      <aside
        aria-label="Daftar Bot Teammates"
        className="hidden md:flex md:w-[252px] shrink-0 flex-col border-r border-[var(--pplx-border)]"
      >
        {renderRosterContent()}
      </aside>

      {/* Mobile Roster Slide-Over */}
      {mobileRosterOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex bg-black/50"
          onClick={() => setMobileRosterOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[278px] h-full border-r border-[var(--pplx-border)] bg-[var(--pplx-bg)] shadow-2xl"
          >
            {renderRosterContent()}
          </div>
        </div>
      )}

      {/* Center Workspace Stage */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Centered Top Bot Bar */}
        <header className="shrink-0 h-14 px-4 flex items-center justify-between border-b border-[var(--pplx-border)]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileRosterOpen(true)}
              aria-label="Daftar bot"
              className="md:hidden p-2 rounded-full hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
            >
              <ClaudeDrawerMenuIcon className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setInspectorOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full hover:bg-[var(--pplx-surface-soft)] transition-colors cursor-pointer"
          >
            {renderBotIcon(activeBot, 'w-5 h-5')}
            <span className="text-[14.5px] font-semibold text-[var(--pplx-ink)] truncate max-w-[190px] sm:max-w-[300px]">
              {activeBot.name}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setInspectorOpen((v) => !v)}
            aria-label="Buka inspektor bot"
            className={`p-2 rounded-full transition-colors cursor-pointer ${
              inspectorOpen
                ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
                : 'text-[var(--pplx-ink-secondary)] hover:bg-[var(--pplx-surface-soft)]'
            }`}
          >
            <PplxIconDots className="w-4 h-4" />
          </button>
        </header>

        {/* Scrollable Chat / Meet Showcase */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-8 py-6">
          <div className="max-w-[700px] mx-auto space-y-6">
            {activeTurns.length === 0 ? (
              /* Meet <Bot> Grok Onboarding Card */
              <div className="py-6 sm:py-10 flex flex-col items-center text-center space-y-6">
                {/* Orbital Emblem */}
                <div className="relative w-28 h-28 flex items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full border border-dashed opacity-45"
                    style={{ borderColor: activeAvatar.accentColor }}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute inset-3 rounded-full border opacity-25"
                    style={{ borderColor: activeAvatar.accentColor }}
                  />
                  <div
                    className="w-16 h-16 rounded-full flex items-center justify-center shadow-md"
                    style={{ backgroundColor: `${activeAvatar.accentColor}22` }}
                  >
                    {renderBotIcon(activeBot, 'w-8 h-8')}
                  </div>
                </div>

                <div className="space-y-2 max-w-[480px]">
                  <h1 className="font-pplx-serif text-[28px] sm:text-[32px] text-[var(--pplx-ink)] leading-tight">
                    Meet {activeBot.name}
                  </h1>
                  <p className="text-[14px] text-[var(--pplx-ink-secondary)] leading-relaxed">
                    {activeBot.tagline || activeBot.role}
                  </p>
                </div>

                {/* 4 Metadata Tags */}
                <div className="flex flex-wrap items-center justify-center gap-2 text-[11.5px]">
                  <span className="px-3 py-1 rounded-full bg-[var(--pplx-surface)] border border-[var(--pplx-border)] text-[var(--pplx-ink)]">
                    {activeBot.category || 'Specialist'}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-[var(--pplx-surface)] border border-[var(--pplx-border)] text-[var(--pplx-ink-secondary)]">
                    {activeBot.role}
                  </span>
                  <span
                    className="px-3 py-1 rounded-full font-medium"
                    style={{
                      backgroundColor: `${activeAvatar.accentColor}20`,
                      color: activeAvatar.accentColor,
                    }}
                  >
                    {privateChat ? 'Private Session' : 'Live Runner'}
                  </span>
                </div>

                {/* Starter Prompt Choices */}
                {(activeBot.starterPrompts || []).length > 0 && (
                  <div className="w-full space-y-2 text-left pt-2">
                    <div className="text-[12px] font-medium text-[var(--pplx-ink-muted)] text-center">
                      Pilih tugas cepat untuk memulai
                    </div>
                    {(activeBot.starterPrompts || []).slice(0, 3).map((prompt, idx) => {
                      const letter = String.fromCharCode(65 + idx);
                      return (
                        <button
                          key={prompt}
                          type="button"
                          disabled={sending}
                          onClick={() => void handleSendToBot(prompt)}
                          className="w-full flex items-center gap-3 rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] hover:border-[var(--pplx-border-strong)] px-4 py-3 text-left transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <span
                            className="w-6 h-6 rounded-full text-[11.5px] font-semibold flex items-center justify-center shrink-0"
                            style={{ backgroundColor: activeAvatar.accentColor, color: bubbleFg }}
                          >
                            {letter}
                          </span>
                          <span className="text-[13.5px] text-[var(--pplx-ink)] flex-1">
                            {prompt}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              /* Active Bot Chat Stream */
              <div className="space-y-6">
                {activeTurns.map((turn) => (
                  <div key={turn.id} className="space-y-4">
                    {/* User Bubble tinted with Bot's accentColor */}
                    <div className="flex justify-end">
                      <div
                        className="max-w-[82%] rounded-[20px] rounded-br-md px-4 py-2.5 text-[14px] leading-relaxed shadow-xs"
                        style={{ backgroundColor: activeAvatar.accentColor, color: bubbleFg }}
                      >
                        {turn.query}
                      </div>
                    </div>

                    {/* Bot Reply */}
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--pplx-ink-muted)]">
                        {renderBotIcon(activeBot, 'w-4 h-4')}
                        <span>{activeBot.name}</span>
                        {turn.modelUsed && (
                          <span className="font-pplx-mono text-[10.5px]">· {turn.modelUsed}</span>
                        )}
                      </div>
                      <div className="pplx-prose">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{turn.answer}</ReactMarkdown>
                      </div>

                      {/* Follow-up A/B/C Choice Pills */}
                      {turn.choices.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {turn.choices.slice(0, 3).map((ch, idx) => (
                            <button
                              key={ch}
                              type="button"
                              disabled={sending}
                              onClick={() => void handleSendToBot(ch)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--pplx-border)] bg-[var(--pplx-surface)] hover:bg-[var(--pplx-surface-soft)] text-[12px] text-[var(--pplx-ink)] cursor-pointer disabled:opacity-50 text-left"
                            >
                              <span
                                className="w-4 h-4 rounded-full text-[10px] font-semibold flex items-center justify-center shrink-0"
                                style={{ backgroundColor: activeAvatar.accentColor, color: bubbleFg }}
                              >
                                {String.fromCharCode(65 + idx)}
                              </span>
                              <span className="truncate max-w-[260px]">{ch}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {botError && (
              <div className="rounded-xl border border-amber-400/50 bg-amber-500/10 px-4 py-2.5 text-[12.5px]">
                {botError}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Bot Chat Input */}
        <div className="shrink-0 px-4 sm:px-8 pb-4 pt-2 border-t border-[var(--pplx-border)]/70 bg-[var(--pplx-bg)]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendToBot();
            }}
            className="max-w-[700px] mx-auto rounded-[24px] border border-[var(--pplx-border-strong)] bg-[var(--pplx-surface)] px-4 py-2 flex items-center gap-2.5 shadow-sm"
          >
            {renderBotIcon(activeBot, 'w-5 h-5')}
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder={`Tanyakan sesuatu ke ${activeBot.name}…`}
              className="flex-1 min-w-0 bg-transparent text-[14px] text-[var(--pplx-ink)] placeholder:text-[var(--pplx-ink-muted)] focus:outline-none h-9"
            />
            <button
              type="submit"
              disabled={!promptInput.trim() || sending}
              aria-label="Kirim ke bot"
              className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40 transition-opacity"
              style={{ backgroundColor: activeAvatar.accentColor, color: bubbleFg }}
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Right Slide-Over Inspector Drawer (Details | Library) */}
      {inspectorOpen && (
        <aside
          aria-label="Inspektor Bot"
          className="fixed inset-y-0 right-0 z-40 sm:static sm:z-auto w-[300px] shrink-0 border-l border-[var(--pplx-border)] bg-[var(--pplx-surface)] flex flex-col shadow-2xl sm:shadow-none"
        >
          <div className="px-3.5 py-3 border-b border-[var(--pplx-border)] flex items-center justify-between gap-2">
            <div className="inline-flex rounded-full bg-[var(--pplx-surface-soft)] p-0.5 text-[12px] font-medium">
              <button
                type="button"
                onClick={() => setInspectorTab('details')}
                className={`px-3 py-1 rounded-full cursor-pointer ${
                  inspectorTab === 'details'
                    ? 'bg-[var(--pplx-surface)] text-[var(--pplx-ink)] shadow-2xs'
                    : 'text-[var(--pplx-ink-secondary)]'
                }`}
              >
                Details
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('library')}
                className={`px-3 py-1 rounded-full cursor-pointer ${
                  inspectorTab === 'library'
                    ? 'bg-[var(--pplx-surface)] text-[var(--pplx-ink)] shadow-2xs'
                    : 'text-[var(--pplx-ink-secondary)]'
                }`}
              >
                Library
              </button>
            </div>
            <button
              type="button"
              onClick={() => setInspectorOpen(false)}
              aria-label="Tutup inspektor"
              className="p-1.5 rounded-full hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
            {inspectorTab === 'details' ? (
              <>
                <div className="flex items-center gap-3">
                  <span
                    className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${activeAvatar.accentColor}22` }}
                  >
                    {renderBotIcon(activeBot, 'w-6 h-6')}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[15px] font-semibold text-[var(--pplx-ink)] truncate">
                      {activeBot.name}
                    </div>
                    <div className="text-[12px] text-[var(--pplx-ink-muted)] truncate">
                      {activeBot.role}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--pplx-ink-muted)]">
                    Instruksi Sistem
                  </div>
                  <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] leading-relaxed rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-3">
                    {activeBot.instructions}
                  </p>
                </div>

                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onRunTeammate(activeBot, promptInput.trim() || undefined)}
                    className="w-full h-9 rounded-full bg-[var(--pplx-btn-dark)] text-white text-[12.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Lanjutkan di Thread Penuh</span>
                  </button>

                  {activeBot.isTemplate && activeBot.templateObj ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await onCloneTemplate(activeBot.templateObj!);
                        setCopiedTplId(activeBot.id);
                        window.setTimeout(() => setCopiedTplId(null), 1600);
                      }}
                      className="w-full h-9 rounded-full border border-[var(--pplx-border-strong)] text-[12.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedTplId === activeBot.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Disalin ke Bot Saya</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin &amp; Kustomisasi Bot</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onEditTeammate(activeBot)}
                        className="h-9 rounded-full border border-[var(--pplx-border)] text-[12.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--pplx-surface-soft)]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleTeammate(activeBot.id)}
                        className="h-9 rounded-full border border-[var(--pplx-border)] text-[12.5px] font-medium cursor-pointer hover:bg-[var(--pplx-surface-soft)]"
                      >
                        {activeBot.active ? 'Aktif (ON)' : 'Nonaktif'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDuplicateTeammate(activeBot)}
                        className="h-9 rounded-full border border-[var(--pplx-border)] text-[12.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--pplx-surface-soft)]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Duplikasi</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTeammate(activeBot.id)}
                        className="h-9 rounded-full border border-red-400/40 text-red-500 text-[12.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer hover:bg-red-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* Library Search & Picker */
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--pplx-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={librarySearch}
                    onChange={(e) => setLibrarySearch(e.target.value)}
                    placeholder="Cari di library bot…"
                    className="w-full h-9 rounded-full border border-[var(--pplx-border)] bg-[var(--pplx-bg)] pl-8 pr-3 text-[12.5px]"
                  />
                </div>
                <div className="space-y-2">
                  {filteredLibrary.map((bot) => (
                    <div
                      key={`lib-${bot.id}`}
                      onClick={() => setSelectedBotId(bot.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setSelectedBotId(bot.id);
                      }}
                      className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-3 space-y-1.5 hover:border-[var(--pplx-border-strong)] cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-[13px] font-semibold truncate">
                          {renderBotIcon(bot, 'w-4 h-4')}
                          <span className="truncate">{bot.name}</span>
                        </span>
                        <Sparkles className="w-3.5 h-3.5 text-[var(--pplx-ink-muted)] shrink-0" />
                      </div>
                      <p className="text-[11.5px] text-[var(--pplx-ink-secondary)] line-clamp-2">
                        {bot.tagline || bot.role}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
