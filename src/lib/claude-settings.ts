import type {
  ArtifactItem,
  MemoryFileItem,
  QuietHourRule,
  SessionThread,
} from '../types/perplexity';

export const GROK_BOT_ACCENT_SWATCHES = [
  '#F4F2ED',
  '#E04F44',
  '#F59E0B',
  '#EAB308',
  '#22C55E',
  '#14B8A6',
  '#06B6D4',
  '#3B82F6',
  '#6366F1',
  '#A855F7',
  '#EC4899',
  '#737373',
] as const;

export const DAY_INITIALS_ID = ['M', 'S', 'S', 'R', 'K', 'J', 'S'] as const;
export const DAY_NAMES_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

export const CLAUDE_VOICE_PRESETS = [
  {
    id: 'lembut',
    name: 'Lembut',
    subtitle: 'Hangat, ekspresif, dan tenang untuk diskusi mendalam.',
    accent: '#C96442',
    pitch: 0.96,
    rate: 0.98,
  },
  {
    id: 'ringan',
    name: 'Ringan',
    subtitle: 'Cepat, cerah, dan sigap untuk tanya jawab harian.',
    accent: '#3B82F6',
    pitch: 1.08,
    rate: 1.06,
  },
  {
    id: 'tegas',
    name: 'Tegas',
    subtitle: 'Ringkas, presisi, dan terstruktur untuk analisis teknis.',
    accent: '#14B8A6',
    pitch: 0.92,
    rate: 1.02,
  },
  {
    id: 'tenang',
    name: 'Tenang',
    subtitle: 'Kontrol ritme lembut untuk sesi refleksi dan membaca panjang.',
    accent: '#8B5CF6',
    pitch: 0.9,
    rate: 0.92,
  },
] as const;

export const DICTATION_LANGUAGES = [
  { code: 'id-ID', label: 'Bahasa Indonesia (Indonesia)', native: 'Indonesia' },
  { code: 'en-US', label: 'English (United States)', native: 'English' },
  { code: 'ja-JP', label: '日本語 (Japan)', native: '日本語' },
  { code: 'es-ES', label: 'Español (España)', native: 'Español' },
] as const;

export function getClaudeTimeGreeting(
  displayName?: string | null,
  date: Date = new Date()
): string {
  const hour = date.getHours();
  const cleanName = (displayName || '').trim().split(/\s+/)[0];
  if (hour >= 3 && hour < 7) {
    return cleanName ? `Hei, ${cleanName} — semangat pagi` : 'Hei, si pagi-pagi buta';
  }
  if (hour >= 7 && hour < 11) {
    return cleanName ? `Selamat pagi, ${cleanName}` : 'Selamat pagi';
  }
  if (hour >= 11 && hour < 15) {
    return cleanName ? `Selamat siang, ${cleanName}` : 'Selamat siang';
  }
  if (hour >= 15 && hour < 19) {
    return cleanName ? `Selamat sore, ${cleanName}` : 'Selamat sore';
  }
  return cleanName ? `Selamat malam, ${cleanName}` : 'Ada yang bisa saya bantu?';
}

export function padTwoDigits(n: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(n) ? n : 0));
  return String(safe).padStart(2, '0');
}

export function formatClockTime(hour: number, minute: number): string {
  const h = ((Math.round(hour) % 24) + 24) % 24;
  const m = ((Math.round(minute) % 60) + 60) % 60;
  return `${padTwoDigits(h)}:${padTwoDigits(m)}`;
}

export function formatQuietHoursSchedule(rule: QuietHourRule): string {
  const start = formatClockTime(rule.startHour, rule.startMinute);
  const end = formatClockTime(rule.endHour, rule.endMinute);
  const days = Array.isArray(rule.days) ? rule.days : [];
  if (days.length === 7) return `Setiap hari · ${start} – ${end}`;
  if (days.length === 0) return `Nonaktif · ${start} – ${end}`;
  const labels = [...days]
    .sort((a, b) => a - b)
    .map((d) => DAY_NAMES_ID[d] || '')
    .filter(Boolean);
  return `${labels.join(', ')} · ${start} – ${end}`;
}

export function isQuietHourActive(rules: QuietHourRule[], now: Date = new Date()): boolean {
  const currentDay = now.getDay();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  for (const rule of rules) {
    if (!rule.enabled) continue;
    const startMin = rule.startHour * 60 + rule.startMinute;
    const endMin = rule.endHour * 60 + rule.endMinute;
    const days = Array.isArray(rule.days) ? rule.days : [];

    if (startMin === endMin) continue;
    if (startMin < endMin) {
      if (days.includes(currentDay) && currentMinutes >= startMin && currentMinutes < endMin) {
        return true;
      }
    } else {
      // Overnight rule e.g. 22:00 -> 06:00
      if (days.includes(currentDay) && currentMinutes >= startMin) {
        return true;
      }
      const prevDay = (currentDay + 6) % 7;
      if (days.includes(prevDay) && currentMinutes < endMin) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Converts pointer angle in degrees (0 = 12 o'clock, clockwise) into hour or minute on a 24h/60m dial.
 */
export function clockDialAngleToValue(
  dx: number,
  dy: number,
  radiusRatio: number,
  mode: 'hour' | 'minute'
): number {
  let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  if (deg < 0) deg += 360;

  if (mode === 'minute') {
    return Math.round(deg / 6) % 60;
  }

  // 24-hour dual-ring clock dial (inner ring = 0/13..23, outer ring = 1..12)
  const sector12 = Math.round(deg / 30) % 12; // 0..11 (0 = 12 o'clock)
  const isInnerRing = radiusRatio < 0.72;
  if (isInnerRing) {
    return sector12 === 0 ? 0 : sector12 + 12;
  }
  return sector12 === 0 ? 12 : sector12;
}

export function timeValueToClockDialAngle(value: number, mode: 'hour' | 'minute'): {
  angleDeg: number;
  isInnerRing: boolean;
} {
  if (mode === 'minute') {
    const m = ((Math.round(value) % 60) + 60) % 60;
    return { angleDeg: m * 6, isInnerRing: false };
  }
  const h = ((Math.round(value) % 24) + 24) % 24;
  const isInnerRing = h === 0 || h >= 13;
  const pos12 = h % 12;
  return { angleDeg: pos12 * 30, isInnerRing };
}

export interface ReflectionDailyPoint {
  dateKey: string;
  label: string;
  conversations: number;
  minutes: number;
}

export interface ReflectionAnalytics {
  totalConversations: number;
  totalMessages: number;
  totalMinutes: number;
  avgMinutesPerChat: number;
  peakWindowLabel: string;
  series: ReflectionDailyPoint[];
  topTopics: Array<{ label: string; count: number; percent: number }>;
  skillChecklist: Array<{ label: string; completed: boolean }>;
}

export function computeReflectionMetrics(
  sessions: SessionThread[],
  periodDays: 7 | 30 | 90 = 30,
  now: Date = new Date()
): ReflectionAnalytics {
  const cutoffMs = now.getTime() - periodDays * 24 * 60 * 60 * 1000;
  const inPeriod = sessions.filter((s) => {
    if (s.incognito) return false;
    const t = Date.parse(s.updatedAt || s.createdAt || '');
    return Number.isFinite(t) ? t >= cutoffMs : false;
  });

  const bucketCount = periodDays === 7 ? 7 : periodDays === 30 ? 10 : 12;
  const spanMs = periodDays * 24 * 60 * 60 * 1000;
  const stepMs = spanMs / bucketCount;

  const series: ReflectionDailyPoint[] = Array.from({ length: bucketCount }, (_, idx) => {
    const bucketEnd = new Date(cutoffMs + (idx + 1) * stepMs);
    const label = `${bucketEnd.getDate()}/${bucketEnd.getMonth() + 1}`;
    return {
      dateKey: bucketEnd.toISOString().slice(0, 10),
      label,
      conversations: 0,
      minutes: 0,
    };
  });

  let totalMessages = 0;
  let totalMinutes = 0;
  const hourHistogram = new Array<number>(24).fill(0);
  const topicCounts: Record<string, number> = {
    'Coding & Sandbox': 0,
    'Riset & Web': 0,
    'Proyek & Dokumen': 0,
    'Diagram & Visual': 0,
  };

  for (const sess of inPeriod) {
    const t = Date.parse(sess.updatedAt || sess.createdAt || '');
    const msgList = Array.isArray(sess.messages) ? sess.messages : [];
    const msgCount = Math.max(1, msgList.length);
    totalMessages += msgCount;

    const sessMinutes = msgList.reduce((acc, m) => {
      const durMin =
        typeof m.durationMs === 'number' && m.durationMs > 0
          ? Math.max(1, Math.round(m.durationMs / 15000))
          : 2;
      return acc + durMin;
    }, 0) || 2;
    totalMinutes += sessMinutes;

    const bucketIdx = Math.min(
      bucketCount - 1,
      Math.max(0, Math.floor(((Number.isFinite(t) ? t : now.getTime()) - cutoffMs) / stepMs))
    );
    series[bucketIdx].conversations += 1;
    series[bucketIdx].minutes += sessMinutes;

    const d = new Date(Number.isFinite(t) ? t : now.getTime());
    hourHistogram[d.getHours()] += msgCount;

    const textSample = `${sess.title} ${msgList.map((m) => m.query).join(' ')}`.toLowerCase();
    if (/(code|ts|tsx|python|api|bug|git|sandbox|server|script)/.test(textSample)) {
      topicCounts['Coding & Sandbox'] += 1;
    } else if (/(diagram|svg|chart|ui|design|desain|gambar|visual)/.test(textSample)) {
      topicCounts['Diagram & Visual'] += 1;
    } else if (sess.projectId || /(proyek|dokumen|spec|plan|strategi)/.test(textSample)) {
      topicCounts['Proyek & Dokumen'] += 1;
    } else {
      topicCounts['Riset & Web'] += 1;
    }
  }

  let peakHour = 9;
  let peakVal = -1;
  hourHistogram.forEach((count, hr) => {
    if (count > peakVal) {
      peakVal = count;
      peakHour = hr;
    }
  });
  const peakWindowLabel =
    peakVal <= 0
      ? 'Belum ada pola jam'
      : `${padTwoDigits(peakHour)}:00 – ${padTwoDigits((peakHour + 2) % 24)}:00`;

  const totalConversations = inPeriod.length;
  const topTopics = Object.entries(topicCounts)
    .map(([label, count]) => ({
      label,
      count,
      percent: totalConversations > 0 ? Math.round((count / totalConversations) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const hasComputer = inPeriod.some((s) => s.mode === 'computer');
  const hasProject = inPeriod.some((s) => Boolean(s.projectId));
  const hasRich = inPeriod.some((s) =>
    s.messages.some((m) => Boolean(m.diagramSvg) || (m.richBlocks?.length || 0) > 0)
  );

  const skillChecklist = [
    { label: 'Gunakan riset web dengan sumber terverifikasi', completed: totalConversations >= 1 },
    { label: 'Kelola konteks kerja terstruktur dalam Proyek', completed: hasProject },
    { label: 'Bangun deliverable dengan Computer & Code', completed: hasComputer },
    { label: 'Simpan atau hasilkan artefak visual/dokumen', completed: hasRich },
  ];

  return {
    totalConversations,
    totalMessages,
    totalMinutes,
    avgMinutesPerChat: totalConversations > 0 ? Math.round((totalMinutes / totalConversations) * 10) / 10 : 0,
    peakWindowLabel,
    series,
    topTopics,
    skillChecklist,
  };
}

export function upsertMemoryItem(
  list: MemoryFileItem[],
  draft: { id?: string; title: string; content: string; category?: MemoryFileItem['category'] }
): MemoryFileItem[] {
  const cleanTitle = draft.title.trim().slice(0, 120);
  const cleanContent = draft.content.trim().slice(0, 1000);
  if (!cleanTitle || !cleanContent) return list;

  const nowIso = new Date().toISOString();
  const id = draft.id || `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const item: MemoryFileItem = {
    id,
    title: cleanTitle,
    content: cleanContent,
    category: draft.category || 'context',
    updatedAt: nowIso,
  };

  const exists = list.some((m) => m.id === id);
  if (exists) {
    return list.map((m) => (m.id === id ? item : m));
  }
  return [item, ...list].slice(0, 40);
}

export function removeMemoryItem(list: MemoryFileItem[], id: string): MemoryFileItem[] {
  return list.filter((m) => m.id !== id);
}

export function formatArtifactAsMarkdown(artifact: ArtifactItem): string {
  const header = `# ${artifact.title}\n\n_Kind: ${artifact.kind.toUpperCase()} · Updated: ${artifact.updatedAt}_\n\n`;
  if (artifact.kind === 'code') {
    return `${header}\`\`\`\n${artifact.content}\n\`\`\`\n`;
  }
  return `${header}${artifact.content}\n`;
}

export function formatArtifactAsHtml(artifact: ArtifactItem): string {
  const escapedTitle = artifact.title
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const isDiagram = artifact.kind === 'diagram' && artifact.content.trim().startsWith('<svg');
  const bodyHtml = isDiagram
    ? artifact.content
    : `<pre style="white-space:pre-wrap;font-family:'IBM Plex Mono',monospace;font-size:14px;line-height:1.6;">${artifact.content
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')}</pre>`;

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapedTitle} — perfelyniX's</title>
<style>
  body { margin: 0; padding: 32px; background: #FAF9F5; color: #1F1E1C; font-family: 'Plus Jakarta Sans', system-ui, sans-serif; }
  main { max-width: 880px; margin: 0 auto; background: #FFFFFF; border: 1px solid rgba(31,30,28,0.1); border-radius: 16px; padding: 28px; }
  h1 { margin: 0 0 8px; font-size: 24px; }
  .meta { color: #8C887F; font-size: 12px; margin-bottom: 20px; }
</style>
</head>
<body>
<main>
  <h1>${escapedTitle}</h1>
  <div class="meta">Exported from perfelyniX's Artefak · ${artifact.kind.toUpperCase()}</div>
  ${bodyHtml}
</main>
</body>
</html>`;
}
