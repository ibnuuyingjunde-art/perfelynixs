import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyPromptIntent,
  detectDirectMediaIntentFromRouter,
  extractUrlsFromText,
} from './task-router';

test('extractUrlsFromText extracts deduplicated http/https URLs without trailing punctuation', () => {
  const urls = extractUrlsFromText(
    'Bandingkan https://react.dev/reference/react, https://vite.dev/guide/! dan https://react.dev/reference/react.'
  );
  assert.deepEqual(urls, ['https://react.dev/reference/react', 'https://vite.dev/guide/']);
});

test('detectDirectMediaIntentFromRouter distinguishes image, video, and non-media prompts', () => {
  assert.equal(detectDirectMediaIntentFromRouter('buatkan gambar pulau vulkanik di malam hari'), 'image');
  assert.equal(detectDirectMediaIntentFromRouter('generate a logo for coffee brand'), 'image');
  assert.equal(detectDirectMediaIntentFromRouter('buatkan video kota futuristik'), 'video');
  assert.equal(detectDirectMediaIntentFromRouter('jelaskan perbedaan HTTP/2 dan HTTP/3'), null);
});

test('classifyPromptIntent skips search for greetings, coding, attachments, and self-contained edits', () => {
  const greeting = classifyPromptIntent({ query: 'Halo apa kabarmu hari ini?' });
  assert.equal(greeting.route, 'NORMAL_CONVERSATION');
  assert.equal(greeting.shouldSearchWeb, false);

  const coding = classifyPromptIntent({ query: 'fix bug TypeError pada loop array ini' });
  assert.equal(coding.route, 'CODING_ISOLATED');
  assert.equal(coding.shouldSearchWeb, false);
  assert.equal(coding.isCodingTask, true);

  const workspace = classifyPromptIntent({
    query: 'buatkan website toko kopi modern dengan katalog',
    mode: 'computer',
  });
  assert.equal(workspace.route, 'WORKSPACE_BUILD');
  assert.equal(workspace.isWorkspaceTask, true);
  assert.equal(workspace.shouldSearchWeb, false);

  const activeFollowup = classifyPromptIntent({
    query: 'ganti warna tombol utama menjadi terracotta',
    hasActiveWorkspace: true,
  });
  assert.equal(activeFollowup.route, 'WORKSPACE_BUILD');
  assert.equal(activeFollowup.isWorkspaceTask, true);

  const attachmentOnly = classifyPromptIntent({
    query: 'lihat teks ini',
    attachments: [
      { id: 'att-1', name: 'log.txt', kind: 'txt', size: 1200, mimeType: 'text/plain', textContent: 'error log' },
    ],
  });
  assert.equal(attachmentOnly.route, 'ATTACHMENT_ANALYSIS');
  assert.equal(attachmentOnly.shouldSearchWeb, false);
});

test('classifyPromptIntent routes URLs, external facts, connectors, and explicit web search to live search', () => {
  const urlRead = classifyPromptIntent({ query: 'baca dan rangkum https://react.dev/blog' });
  assert.equal(urlRead.route, 'URL_READ');
  assert.equal(urlRead.shouldSearchWeb, true);
  assert.deepEqual(urlRead.urls, ['https://react.dev/blog']);

  const explicitSearch = classifyPromptIntent({ query: 'cari berita terbaru perkembangan AI 2026' });
  assert.equal(explicitSearch.route, 'WEB_RESEARCH');
  assert.equal(explicitSearch.shouldSearchWeb, true);

  const connectorScoped = classifyPromptIntent({ query: 'ringkas laporan ini', connector: 'academic' });
  assert.equal(connectorScoped.route, 'WEB_RESEARCH');
  assert.equal(connectorScoped.shouldSearchWeb, true);
});
