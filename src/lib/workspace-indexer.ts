import type { WorkspaceFile } from '../types/perplexity';

export interface IndexedWorkspaceFile {
  path: string;
  language: WorkspaceFile['language'];
  lines: number;
  bytes: number;
  dependencies: string[];
  symbols: string[];
}

export interface WorkspaceIndexResult {
  files: IndexedWorkspaceFile[];
  totalBytes: number;
  manifestText: string;
}

function normalizeRelPath(basePath: string, target: string): string {
  const cleaned = target.split('?')[0].split('#')[0].replace(/^\.\//, '').trim();
  if (!cleaned || /^https?:\/\//i.test(cleaned) || cleaned.startsWith('data:')) return '';
  if (!cleaned.startsWith('../')) return cleaned.replace(/^\/+/, '');
  const baseParts = basePath.split('/').slice(0, -1);
  for (const seg of cleaned.split('/')) {
    if (seg === '..') baseParts.pop();
    else if (seg && seg !== '.') baseParts.push(seg);
  }
  return baseParts.join('/');
}

export function extractFileDependencies(file: WorkspaceFile, knownPaths: Set<string>): string[] {
  const deps = new Set<string>();
  const content = file.content || '';

  const patterns = [
    /(?:import|export)\s+(?:[^'"]+\s+from\s+)?['"]([^'"]+)['"]/g,
    /require\(\s*['"]([^'"]+)['"]\s*\)/g,
    /<script[^>]+src=['"]([^'"]+)['"]/gi,
    /<link[^>]+href=['"]([^'"]+)['"]/gi,
    /@import\s+(?:url\()?['"]([^'"]+)['"]\)?/gi,
  ];

  for (const re of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(content)) !== null) {
      const candidate = normalizeRelPath(file.path, m[1]);
      if (!candidate) continue;
      if (knownPaths.has(candidate)) {
        deps.add(candidate);
      } else {
        for (const ext of ['.ts', '.tsx', '.js', '.jsx', '.css', '.html', '.json']) {
          if (knownPaths.has(`${candidate}${ext}`)) {
            deps.add(`${candidate}${ext}`);
            break;
          }
        }
      }
    }
  }

  return Array.from(deps);
}

export function extractFileSymbols(file: WorkspaceFile): string[] {
  const symbols = new Set<string>();
  const content = file.content || '';
  if (file.language === 'html') {
    const ids = content.match(/\bid=['"]([a-zA-Z0-9_-]+)['"]/g) || [];
    for (const m of ids.slice(0, 8)) {
      const id = m.replace(/^id=['"]|['"]$/g, '');
      if (id) symbols.add(`#${id}`);
    }
  } else if (file.language === 'css') {
    const classes = content.match(/\.[a-zA-Z][a-zA-Z0-9_-]{1,32}/g) || [];
    for (const c of classes.slice(0, 10)) symbols.add(c);
  } else {
    const fnMatches =
      content.match(/(?:function|class|const|let|export\s+(?:async\s+)?function)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/g) || [];
    for (const m of fnMatches.slice(0, 10)) {
      const parts = m.trim().split(/\s+/);
      const name = parts[parts.length - 1];
      if (name) symbols.add(name);
    }
  }
  return Array.from(symbols);
}

const utf8Encoder = new TextEncoder();

export function buildWorkspaceIndex(files: WorkspaceFile[]): WorkspaceIndexResult {
  const safeFiles = Array.isArray(files) ? files : [];
  const knownPaths = new Set(safeFiles.map((f) => f.path));
  let totalBytes = 0;

  const indexed: IndexedWorkspaceFile[] = safeFiles.map((f) => {
    const bytes = utf8Encoder.encode(f.content || '').length;
    totalBytes += bytes;
    return {
      path: f.path,
      language: f.language,
      lines: (f.content || '').split(/\r?\n/).length,
      bytes,
      dependencies: extractFileDependencies(f, knownPaths),
      symbols: extractFileSymbols(f),
    };
  });

  const manifestLines = indexed.map((item) => {
    const depsNote = item.dependencies.length > 0 ? ` -> deps: ${item.dependencies.join(', ')}` : '';
    const symNote = item.symbols.length > 0 ? ` | symbols: ${item.symbols.slice(0, 5).join(', ')}` : '';
    return `- ${item.path} (${item.language}, ${item.lines}L, ${item.bytes}B${depsNote}${symNote})`;
  });

  return {
    files: indexed,
    totalBytes,
    manifestText: manifestLines.join('\n'),
  };
}

export function buildWorkspaceAiContext(
  project: { name: string; files: WorkspaceFile[] },
  query = '',
  selectedPath?: string,
  maxTotalChars = 28000
): string {
  const safeFiles = Array.isArray(project.files) ? project.files : [];
  if (safeFiles.length === 0) return '(Workspace has no files yet.)';

  const index = buildWorkspaceIndex(safeFiles);
  const queryLower = query.toLowerCase();
  const queryTokens = queryLower
    .split(/[^a-z0-9_.-]+/)
    .filter((t) => t.length >= 2);

  const selectedEntry = selectedPath
    ? index.files.find((f) => f.path === selectedPath)
    : undefined;
  const selectedDeps = new Set(selectedEntry?.dependencies || []);

  const scored = safeFiles
    .map((file, origIdx) => {
      const idxEntry = index.files[origIdx];
      let score = 0;
      if (file.path === selectedPath) score += 100;
      if (selectedDeps.has(file.path)) score += 60;
      if (file.path === 'index.html') score += 50;
      if (file.path === 'styles.css' || file.path === 'app.js') score += 35;
      if (queryLower.includes(file.path.toLowerCase())) score += 90;
      for (const tok of queryTokens) {
        if (file.path.toLowerCase().includes(tok)) score += 20;
        if (idxEntry.symbols.some((s) => s.toLowerCase().includes(tok))) score += 25;
        if (file.content.toLowerCase().includes(tok)) score += 10;
      }
      return { file, score };
    })
    .sort((a, b) => b.score - a.score);

  const sections: string[] = [
    `[WORKSPACE MANIFEST: ${project.name} (${safeFiles.length} files, ${index.totalBytes} bytes)]`,
    index.manifestText,
    '',
  ];

  let usedChars = sections.join('\n').length;
  const omittedPaths: string[] = [];

  for (const { file } of scored) {
    const content = file.content || '';
    const block = `--- ${file.path} (${file.language}) ---\n${content}`;
    if (usedChars + block.length <= maxTotalChars) {
      sections.push(block);
      usedChars += block.length + 2;
    } else if (usedChars + 1400 <= maxTotalChars && content.length > 0) {
      const remaining = Math.max(600, maxTotalChars - usedChars - 200);
      sections.push(
        `--- ${file.path} (${file.language}, excerpt ${remaining}/${content.length} chars) ---\n${content.slice(
          0,
          remaining
        )}`
      );
      usedChars = maxTotalChars;
    } else {
      omittedPaths.push(file.path);
    }
  }

  if (omittedPaths.length > 0) {
    sections.push(`\n[Other workspace files indexed above: ${omittedPaths.join(', ')}]`);
  }

  return sections.join('\n\n');
}
