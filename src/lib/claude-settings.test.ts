import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clockDialAngleToValue,
  computeReflectionMetrics,
  formatArtifactAsHtml,
  formatArtifactAsMarkdown,
  formatClockTime,
  formatQuietHoursSchedule,
  getClaudeTimeGreeting,
  isQuietHourActive,
  removeMemoryItem,
  timeValueToClockDialAngle,
  upsertMemoryItem,
} from './claude-settings';
import type { QuietHourRule, SessionThread } from '../types/perplexity';

test('getClaudeTimeGreeting produces Indonesian time-appropriate greetings', () => {
  assert.equal(
    getClaudeTimeGreeting(undefined, new Date('2026-12-13T05:15:00')),
    'Hei, si pagi-pagi buta'
  );
  assert.equal(
    getClaudeTimeGreeting('Raka Pratama', new Date('2026-12-13T09:00:00')),
    'Selamat pagi, Raka'
  );
  assert.equal(
    getClaudeTimeGreeting('Sinta', new Date('2026-12-13T16:30:00')),
    'Selamat sore, Sinta'
  );
});

test('clockDialAngleToValue and timeValueToClockDialAngle round-trip 24h hours & minutes', () => {
  // 12 o'clock outer ring => 12; 12 o'clock inner ring => 0
  assert.equal(clockDialAngleToValue(0, -100, 0.9, 'hour'), 12);
  assert.equal(clockDialAngleToValue(0, -50, 0.5, 'hour'), 0);
  // 3 o'clock outer ring => 3; inner ring => 15
  assert.equal(clockDialAngleToValue(100, 0, 0.9, 'hour'), 3);
  assert.equal(clockDialAngleToValue(50, 0, 0.5, 'hour'), 15);
  // 6 o'clock minute => 30
  assert.equal(clockDialAngleToValue(0, 100, 0.9, 'minute'), 30);

  assert.deepEqual(timeValueToClockDialAngle(15, 'hour'), { angleDeg: 90, isInnerRing: true });
  assert.deepEqual(timeValueToClockDialAngle(3, 'hour'), { angleDeg: 90, isInnerRing: false });
  assert.deepEqual(timeValueToClockDialAngle(45, 'minute'), { angleDeg: 270, isInnerRing: false });
});

test('isQuietHourActive handles same-day and overnight windows accurately', () => {
  const overnightRule: QuietHourRule = {
    id: 'night',
    label: 'Malam',
    enabled: true,
    startHour: 22,
    startMinute: 0,
    endHour: 6,
    endMinute: 30,
    days: [0, 1, 2, 3, 4, 5, 6],
  };

  assert.equal(isQuietHourActive([overnightRule], new Date('2026-12-13T23:15:00')), true);
  assert.equal(isQuietHourActive([overnightRule], new Date('2026-12-13T05:45:00')), true);
  assert.equal(isQuietHourActive([overnightRule], new Date('2026-12-13T14:00:00')), false);
  assert.equal(
    formatQuietHoursSchedule(overnightRule),
    `Setiap hari · ${formatClockTime(22, 0)} – ${formatClockTime(6, 30)}`
  );
});

test('computeReflectionMetrics calculates totals, series buckets, and topic breakdown', () => {
  const now = new Date('2026-12-13T12:00:00Z');
  const sessions: SessionThread[] = [
    {
      id: 's1',
      title: 'Refactor sandbox TypeScript API',
      mode: 'computer',
      model: 'best',
      isPinned: false,
      createdAt: '2026-12-12T10:00:00Z',
      updatedAt: '2026-12-12T10:05:00Z',
      messages: [
        {
          id: 'm1',
          sessionId: 's1',
          query: 'Fix sandbox api server script',
          answer: 'Done',
          mode: 'computer',
          model: 'best',
          durationMs: 45000,
          feedback: 'none',
          sources: [],
          relatedQuestions: [],
          diagramSvg: '<svg></svg>',
          createdAt: '2026-12-12T10:01:00Z',
        },
      ],
    },
    {
      id: 's2-incognito',
      title: 'Secret incognito thread',
      mode: 'search',
      model: 'best',
      isPinned: false,
      incognito: true,
      createdAt: '2026-12-12T11:00:00Z',
      updatedAt: '2026-12-12T11:02:00Z',
      messages: [],
    },
  ];

  const metrics = computeReflectionMetrics(sessions, 7, now);
  assert.equal(metrics.totalConversations, 1);
  assert.equal(metrics.totalMinutes, 3);
  assert.equal(metrics.series.length, 7);
  assert.equal(metrics.topTopics[0].label, 'Coding & Sandbox');
  assert.equal(metrics.skillChecklist.find((s) => s.label.includes('Computer'))?.completed, true);
});

test('memory item CRUD and artifact export helpers work cleanly', () => {
  let memories = upsertMemoryItem([], {
    id: 'mem-1',
    title: 'Bahasa',
    content: 'Selalu jawab dalam Bahasa Indonesia yang ringkas',
    category: 'preference',
  });
  assert.equal(memories.length, 1);

  memories = upsertMemoryItem(memories, {
    id: 'mem-1',
    title: 'Bahasa Utama',
    content: 'Gunakan Bahasa Indonesia editorial',
    category: 'preference',
  });
  assert.equal(memories.length, 1);
  assert.equal(memories[0].title, 'Bahasa Utama');

  memories = removeMemoryItem(memories, 'mem-1');
  assert.equal(memories.length, 0);

  const md = formatArtifactAsMarkdown({
    id: 'a1',
    title: 'Pipeline',
    kind: 'code',
    content: 'console.log(1)',
    createdAt: '2026-12-13T00:00:00Z',
    updatedAt: '2026-12-13T00:00:00Z',
  });
  assert.match(md, /```/);

  const html = formatArtifactAsHtml({
    id: 'a2',
    title: 'Doc <Test>',
    kind: 'document',
    content: 'Hello <World>',
    createdAt: '2026-12-13T00:00:00Z',
    updatedAt: '2026-12-13T00:00:00Z',
  });
  assert.match(html, /Doc &lt;Test&gt;/);
  assert.match(html, /Hello &lt;World&gt;/);
});
