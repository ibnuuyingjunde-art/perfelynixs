import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContinuationPrompt,
  CALM_INTERRUPTED_DEFAULT,
  clearSessionStreamState,
  commitPartialStreamToMessage,
  createInitialSessionStreamState,
  getActiveStreamingSessionIds,
  hasStreamingPartialContent,
  sanitizeCalmInterruptionText,
  updateSessionStreamMap,
  type SessionStreamState,
} from './stream-session';

test('per-session streaming map isolates concurrent sessions and preserves background progress', () => {
  let map: Record<string, SessionStreamState> = {};

  map = updateSessionStreamMap(map, 'sess-A', () =>
    createInitialSessionStreamState({ sessionId: 'sess-A', query: 'Audit arsitektur backend' })
  );
  map = updateSessionStreamMap(map, 'sess-B', () =>
    createInitialSessionStreamState({ sessionId: 'sess-B', query: 'Riset harga GPU 2026' })
  );

  // Update Session A while user might be viewing Session B
  map = updateSessionStreamMap(map, 'sess-A', (prev) =>
    prev
      ? {
          ...prev,
          thoughts: 'Menelaah komponen auth dan worker SSE…',
          answer: 'Langkah pertama adalah memecah beban queue.',
        }
      : prev
  );

  assert.deepEqual(getActiveStreamingSessionIds(map), ['sess-A', 'sess-B']);
  assert.equal(map['sess-A'].thoughts, 'Menelaah komponen auth dan worker SSE…');
  assert.equal(map['sess-B'].answer, '');

  // Clearing Session B leaves Session A untouched
  map = clearSessionStreamState(map, 'sess-B');
  assert.deepEqual(getActiveStreamingSessionIds(map), ['sess-A']);
  assert.equal(map['sess-A'].answer, 'Langkah pertama adalah memecah beban queue.');
});

test('sanitizeCalmInterruptionText never leaks alarming Server down phrasing', () => {
  assert.equal(sanitizeCalmInterruptionText('Server sedang down, coba lagi nanti.'), CALM_INTERRUPTED_DEFAULT);
  assert.equal(sanitizeCalmInterruptionText(''), CALM_INTERRUPTED_DEFAULT);
  assert.equal(
    sanitizeCalmInterruptionText('Koneksi jeda sementara setelah 45 detik.'),
    'Koneksi jeda sementara setelah 45 detik.'
  );
});

test('commitPartialStreamToMessage preserves thoughts and partial answer when interrupted', () => {
  const msg = commitPartialStreamToMessage({
    sessionId: 'sess-1',
    query: 'Jelaskan skema sharding Postgres',
    answer: '## 1. Hash Sharding\nDistribusi merata memakai hash key.',
    thoughts: 'Menimbang hash vs range sharding untuk write throughput tinggi.',
    activities: [],
    media: [],
    webImages: [],
    richBlocks: [],
    workspaceActions: [],
    attachments: [],
    mode: 'search',
    model: 'best',
    sources: [],
    interruptionNote: 'Server sedang down, coba lagi nanti.',
  });

  assert.ok(msg);
  assert.equal(msg.interrupted, true);
  assert.equal(msg.interruptionNote, CALM_INTERRUPTED_DEFAULT);
  assert.match(msg.answer, /Hash Sharding/);
  assert.match(msg.thoughts || '', /hash vs range sharding/);
});

test('hasStreamingPartialContent detects thoughts-only progress before first answer chunk', () => {
  const state = createInitialSessionStreamState({ sessionId: 's', query: 'q' });
  assert.equal(hasStreamingPartialContent(state), false);
  const withThoughts = { ...state, thoughts: 'Sedang memverifikasi instruksi user…' };
  assert.equal(hasStreamingPartialContent(withThoughts), true);
});

test('buildContinuationPrompt appends concise tail context without duplicating whole answer', () => {
  const prompt = buildContinuationPrompt('Buat dokumentasi API', 'Bagian 1 selesai. Bagian 2:');
  assert.match(prompt, /Lanjutkan analisis sebelumnya/);
  assert.match(prompt, /Bagian 1 selesai\. Bagian 2:/);
});
