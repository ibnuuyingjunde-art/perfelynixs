import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWorkspaceAiContext,
  buildWorkspaceIndex,
  extractFileDependencies,
  extractFileSymbols,
} from './workspace-indexer';
import type { WorkspaceFile } from '../types/perplexity';

const SAMPLE_FILES: WorkspaceFile[] = [
  {
    path: 'index.html',
    language: 'html',
    content:
      '<!doctype html><html><head><link rel="stylesheet" href="./styles.css" /></head><body><main id="hero-root"></main><script src="app.js"></script></body></html>',
  },
  {
    path: 'styles.css',
    language: 'css',
    content: '.hero-card { color: #141413; }\n.cta-btn { background: #C96442; }',
  },
  {
    path: 'app.js',
    language: 'javascript',
    content: "import { formatCurrency } from './utils/format';\nfunction initStore() { return formatCurrency(1000); }",
  },
  {
    path: 'utils/format.ts',
    language: 'typescript',
    content: 'export function formatCurrency(amount: number) { return `Rp ${amount}`; }',
  },
];

test('extractFileDependencies resolves relative HTML, CSS, and JS/TS module references', () => {
  const knownPaths = new Set(SAMPLE_FILES.map((f) => f.path));
  assert.deepEqual(extractFileDependencies(SAMPLE_FILES[0], knownPaths), ['app.js', 'styles.css']);
  assert.deepEqual(extractFileDependencies(SAMPLE_FILES[2], knownPaths), ['utils/format.ts']);
});

test('extractFileSymbols extracts DOM IDs, CSS classes, and JS/TS declarations', () => {
  assert.deepEqual(extractFileSymbols(SAMPLE_FILES[0]), ['#hero-root']);
  assert.ok(extractFileSymbols(SAMPLE_FILES[1]).includes('.hero-card'));
  assert.ok(extractFileSymbols(SAMPLE_FILES[2]).includes('initStore'));
  assert.ok(extractFileSymbols(SAMPLE_FILES[3]).includes('formatCurrency'));
});

test('buildWorkspaceIndex computes totalBytes, line counts, and manifestText', () => {
  const idx = buildWorkspaceIndex(SAMPLE_FILES);
  assert.equal(idx.files.length, 4);
  assert.ok(idx.totalBytes > 0);
  assert.ok(idx.manifestText.includes('index.html (html'));
  assert.ok(idx.manifestText.includes('deps: app.js, styles.css'));
});

test('buildWorkspaceAiContext prioritizes selected file and truncates cleanly within character budget', () => {
  const ctx = buildWorkspaceAiContext({ name: 'Toko Kopi', files: SAMPLE_FILES }, 'formatCurrency', 'app.js', 2000);
  assert.ok(ctx.includes('[WORKSPACE MANIFEST: Toko Kopi (4 files'));
  const appPos = ctx.indexOf('--- app.js');
  const cssPos = ctx.indexOf('--- styles.css');
  assert.ok(appPos > -1);
  assert.ok(cssPos === -1 || appPos < cssPos);

  const emptyCtx = buildWorkspaceAiContext({ name: 'Empty', files: [] });
  assert.equal(emptyCtx, '(Workspace has no files yet.)');
});
