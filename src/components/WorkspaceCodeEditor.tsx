import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PplxIconSearch as Search,
  RuneCheckIcon as Check,
  RuneChevronDownIcon as ChevronDown,
  RuneChevronUpIcon as ChevronUp,
  RuneRefreshIcon as Replace,
  RuneTriangleAlertIcon as AlertTriangle,
  RuneXIcon as X,
} from './PerplexityIcons';
import type { WorkspaceFile } from '../types/perplexity';

export interface CodeDiagnostic {
  line: number;
  message: string;
}

export function runLightweightCodeDiagnostics(
  content: string,
  language: WorkspaceFile['language']
): CodeDiagnostic[] {
  const diagnostics: CodeDiagnostic[] = [];
  if (!content.trim()) return diagnostics;

  if (language === 'json') {
    try {
      JSON.parse(content);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'JSON tidak valid';
      const posMatch = msg.match(/position\s+(\d+)/i);
      let line = 1;
      if (posMatch) {
        const pos = Number(posMatch[1]);
        line = content.slice(0, pos).split('\n').length;
      }
      diagnostics.push({ line, message: `JSON: ${msg}` });
    }
    return diagnostics;
  }

  if (language === 'css') {
    let depth = 0;
    let firstOpenLine = 1;
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const lineText = lines[i];
      for (const ch of lineText) {
        if (ch === '{') {
          if (depth === 0) firstOpenLine = i + 1;
          depth++;
        } else if (ch === '}') {
          depth--;
          if (depth < 0) {
            diagnostics.push({ line: i + 1, message: 'CSS: Kurung kurawal penutup "}" berlebih.' });
            depth = 0;
          }
        }
      }
    }
    if (depth > 0) {
      diagnostics.push({ line: firstOpenLine, message: `CSS: ${depth} blok "{" belum ditutup.` });
    }
    return diagnostics;
  }

  if (language === 'html') {
    const openScripts = (content.match(/<script\b/gi) || []).length;
    const closeScripts = (content.match(/<\/script>/gi) || []).length;
    if (openScripts !== closeScripts) {
      diagnostics.push({
        line: 1,
        message: 'HTML: Tag <script> dan </script> tidak seimbang.',
      });
    }
    const openStyles = (content.match(/<style\b/gi) || []).length;
    const closeStyles = (content.match(/<\/style>/gi) || []).length;
    if (openStyles !== closeStyles) {
      diagnostics.push({
        line: 1,
        message: 'HTML: Tag <style> dan </style> tidak seimbang.',
      });
    }
    return diagnostics;
  }

  if (language === 'javascript' || language === 'typescript') {
    const stack: Array<{ ch: string; line: number }> = [];
    const pairs: Record<string, string> = { '(': ')', '{': '}', '[': ']' };
    const closers: Record<string, string> = { ')': '(', '}': '{', ']': '[' };
    let inQuote: string | null = null;
    let inLineComment = false;
    let inBlockComment = false;
    let line = 1;

    for (let i = 0; i < content.length; i++) {
      const c = content[i];
      const next = content[i + 1];

      if (c === '\n') {
        line++;
        inLineComment = false;
        if (inQuote && inQuote !== '`') {
          diagnostics.push({ line: line - 1, message: 'String literal tidak ditutup sebelum akhir baris.' });
          inQuote = null;
        }
        continue;
      }
      if (inLineComment) continue;
      if (inBlockComment) {
        if (c === '*' && next === '/') {
          inBlockComment = false;
          i++;
        }
        continue;
      }
      if (inQuote) {
        if (c === '\\') {
          i++;
          continue;
        }
        if (c === inQuote) {
          inQuote = null;
        }
        continue;
      }
      if (c === '/' && next === '/') {
        inLineComment = true;
        i++;
        continue;
      }
      if (c === '/' && next === '*') {
        inBlockComment = true;
        i++;
        continue;
      }
      if (c === '"' || c === "'" || c === '`') {
        inQuote = c;
        continue;
      }
      if (pairs[c]) {
        stack.push({ ch: c, line });
      } else if (closers[c]) {
        const top = stack[stack.length - 1];
        if (!top || top.ch !== closers[c]) {
          diagnostics.push({ line, message: `Tanda "${c}" tidak memiliki pasangan pembuka.` });
        } else {
          stack.pop();
        }
      }
    }
    if (stack.length > 0 && diagnostics.length < 3) {
      const unclosed = stack[stack.length - 1];
      diagnostics.push({
        line: unclosed.line,
        message: `Tanda "${unclosed.ch}" belum ditutup.`,
      });
    }
  }

  return diagnostics.slice(0, 4);
}

function renderHighlightedLine(line: string, language: WorkspaceFile['language']): React.ReactNode {
  if (!line) return '\u00A0';

  if (language === 'html') {
    const parts = line.split(/(<!--[\s\S]*?-->|<\/?[a-zA-Z0-9-]+(?:\s+[^>]*)?>)/g);
    return parts.map((part, idx) => {
      if (!part) return null;
      if (part.startsWith('<!--')) {
        return (
          <span key={idx} className="text-[#8E8B82] italic">
            {part}
          </span>
        );
      }
      if (part.startsWith('<')) {
        return (
          <span key={idx} className="text-[#E09F7D]">
            {part}
          </span>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  }

  if (language === 'css') {
    const parts = line.split(/(\/\*[\s\S]*?\*\/|#[0-9a-fA-F]{3,8}\b|[a-z-]+(?=\s*:)|[{};:])/g);
    return parts.map((part, idx) => {
      if (!part) return null;
      if (part.startsWith('/*')) {
        return (
          <span key={idx} className="text-[#8E8B82] italic">
            {part}
          </span>
        );
      }
      if (part.startsWith('#')) {
        return (
          <span key={idx} className="text-[#A8D5BA]">
            {part}
          </span>
        );
      }
      if (/^[a-z-]+$/.test(part)) {
        return (
          <span key={idx} className="text-[#8ECAE6]">
            {part}
          </span>
        );
      }
      if (/^[{};:]$/.test(part)) {
        return (
          <span key={idx} className="text-[#B8B3A8]">
            {part}
          </span>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  }

  const tokenRegex =
    /(\/\/.*$|`[^`]*`|"(?:\\.|[^"])*"|'(?:\\.|[^'])*'|\b(?:const|let|var|function|return|if|else|for|while|async|await|import|export|from|type|interface|true|false|null|undefined|try|catch|new)\b|\b\d+(?:\.\d+)?\b)/g;
  const parts = line.split(tokenRegex);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('//')) {
      return (
        <span key={idx} className="text-[#8E8B82] italic">
          {part}
        </span>
      );
    }
    if (part.startsWith('"') || part.startsWith("'") || part.startsWith('`')) {
      return (
        <span key={idx} className="text-[#A8D5BA]">
          {part}
        </span>
      );
    }
    if (
      /^(const|let|var|function|return|if|else|for|while|async|await|import|export|from|type|interface|true|false|null|undefined|try|catch|new)$/.test(
        part
      )
    ) {
      return (
        <span key={idx} className="text-[#E09F7D]">
          {part}
        </span>
      );
    }
    if (/^\d+(?:\.\d+)?$/.test(part)) {
      return (
        <span key={idx} className="text-[#F4C095]">
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

interface WorkspaceCodeEditorProps {
  filePath: string;
  language: WorkspaceFile['language'];
  value: string;
  savedValue: string;
  onChange: (next: string) => void;
  onSave: () => void;
}

export function WorkspaceCodeEditor({
  filePath,
  language,
  value,
  savedValue,
  onChange,
  onSave,
}: WorkspaceCodeEditorProps) {
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const findInputRef = useRef<HTMLInputElement>(null);

  const isDirty = value !== savedValue;
  const lines = useMemo(() => value.split('\n'), [value]);
  const diagnostics = useMemo(
    () => runLightweightCodeDiagnostics(value, language),
    [value, language]
  );

  const matches = useMemo(() => {
    if (!findQuery) return [] as number[];
    const lowerVal = value.toLowerCase();
    const lowerQ = findQuery.toLowerCase();
    const indices: number[] = [];
    let pos = lowerVal.indexOf(lowerQ);
    while (pos !== -1 && indices.length < 300) {
      indices.push(pos);
      pos = lowerVal.indexOf(lowerQ, pos + Math.max(1, lowerQ.length));
    }
    return indices;
  }, [value, findQuery]);

  useEffect(() => {
    setActiveMatchIdx(0);
  }, [findQuery, filePath]);

  const jumpToMatch = (idx: number) => {
    if (matches.length === 0 || !textareaRef.current) return;
    const bounded = ((idx % matches.length) + matches.length) % matches.length;
    setActiveMatchIdx(bounded);
    const start = matches[bounded];
    const end = start + findQuery.length;
    textareaRef.current.focus();
    textareaRef.current.setSelectionRange(start, end);
  };

  const handleReplaceCurrent = () => {
    if (matches.length === 0 || !findQuery) return;
    const bounded = Math.min(activeMatchIdx, matches.length - 1);
    const start = matches[bounded];
    const next = value.slice(0, start) + replaceQuery + value.slice(start + findQuery.length);
    onChange(next);
  };

  const handleReplaceAll = () => {
    if (!findQuery) return;
    const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const next = value.replace(new RegExp(escaped, 'gi'), replaceQuery);
    onChange(next);
  };

  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (preRef.current) {
      preRef.current.scrollTop = ta.scrollTop;
      preRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onSave();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      setFindOpen(true);
      window.setTimeout(() => findInputRef.current?.focus(), 20);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const ta = e.currentTarget;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const next = `${value.slice(0, start)}  ${value.slice(end)}`;
      onChange(next);
      window.requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 2;
          textareaRef.current.selectionEnd = start + 2;
        }
      });
    }
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col bg-[#161513] text-[#F4F2ED] overflow-hidden">
      {/* Editor Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10 text-[12px] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-pplx-mono text-[#D97757] truncate">{filePath}</span>
          {isDirty && (
            <span className="inline-flex items-center gap-1 text-[11px] text-amber-300 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              <span>Belum disimpan</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {diagnostics.length > 0 ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[11px]">
              <AlertTriangle className="w-3 h-3" />
              <span>{diagnostics.length} catatan</span>
            </span>
          ) : (
            <span className="hidden sm:inline text-[11px] text-[#8E8B82]">
              {lines.length} baris · {language}
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              setFindOpen((v) => !v);
              if (!findOpen) {
                window.setTimeout(() => findInputRef.current?.focus(), 20);
              }
            }}
            aria-label="Cari dan ganti di file"
            title="Cari & Ganti (Ctrl+F)"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] cursor-pointer ${
              findOpen ? 'bg-white/15 text-white' : 'text-[#C5C1B6] hover:bg-white/10'
            }`}
          >
            <Search className="w-3 h-3" />
            <span className="hidden sm:inline">Cari</span>
          </button>

          <button
            type="button"
            onClick={onSave}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#C96442] hover:bg-[#B85736] text-white text-[11.5px] font-medium cursor-pointer"
          >
            <Check className="w-3 h-3" />
            <span>Simpan &amp; Terapkan</span>
          </button>
        </div>
      </div>

      {/* Find & Replace Strip */}
      {findOpen && (
        <div className="px-3 py-2 border-b border-white/10 bg-[#1E1C19] flex flex-wrap items-center gap-2 text-[12px] shrink-0">
          <div className="flex items-center gap-1.5 bg-[#12110F] border border-white/10 rounded-md px-2 py-1">
            <Search className="w-3.5 h-3.5 text-[#8E8B82]" />
            <input
              ref={findInputRef}
              type="text"
              value={findQuery}
              onChange={(e) => setFindQuery(e.target.value)}
              placeholder="Cari teks…"
              className="bg-transparent text-[12px] text-white focus:outline-none w-32 sm:w-40"
            />
            <span className="text-[10.5px] font-pplx-mono text-[#8E8B82]">
              {matches.length > 0 ? `${Math.min(activeMatchIdx + 1, matches.length)}/${matches.length}` : '0'}
            </span>
            <button
              type="button"
              onClick={() => jumpToMatch(activeMatchIdx - 1)}
              aria-label="Hasil sebelumnya"
              className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => jumpToMatch(activeMatchIdx + 1)}
              aria-label="Hasil berikutnya"
              className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 bg-[#12110F] border border-white/10 rounded-md px-2 py-1">
            <Replace className="w-3.5 h-3.5 text-[#8E8B82]" />
            <input
              type="text"
              value={replaceQuery}
              onChange={(e) => setReplaceQuery(e.target.value)}
              placeholder="Ganti dengan…"
              className="bg-transparent text-[12px] text-white focus:outline-none w-28 sm:w-36"
            />
          </div>

          <button
            type="button"
            onClick={handleReplaceCurrent}
            disabled={matches.length === 0}
            className="px-2 py-1 rounded bg-white/10 hover:bg-white/15 disabled:opacity-40 text-[11px] cursor-pointer"
          >
            Ganti
          </button>
          <button
            type="button"
            onClick={handleReplaceAll}
            disabled={matches.length === 0}
            className="px-2 py-1 rounded bg-white/10 hover:bg-white/15 disabled:opacity-40 text-[11px] cursor-pointer"
          >
            Semua
          </button>
          <button
            type="button"
            onClick={() => setFindOpen(false)}
            aria-label="Tutup panel cari"
            className="ml-auto p-1 rounded hover:bg-white/10 text-[#8E8B82] hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Code Surface with Line Gutter + Highlight Overlay */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-11 shrink-0 py-3.5 pr-2.5 text-right font-pplx-mono text-[12px] leading-[1.6] text-[#6F6B63] bg-[#131210] border-r border-white/5 select-none overflow-hidden"
        >
          {lines.map((_, idx) => {
            const hasDiag = diagnostics.some((d) => d.line === idx + 1);
            return (
              <div
                key={idx}
                className={hasDiag ? 'text-amber-400 font-semibold' : ''}
              >
                {idx + 1}
              </div>
            );
          })}
        </div>

        <div className="relative flex-1 min-w-0 overflow-hidden">
          <pre
            ref={preRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 m-0 p-3.5 font-pplx-mono text-[12.5px] leading-[1.6] whitespace-pre overflow-hidden text-[#F4F2ED]"
          >
            {lines.map((ln, idx) => (
              <div key={idx}>{renderHighlightedLine(ln, language)}</div>
            ))}
          </pre>
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onScroll={syncScroll}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            wrap="off"
            aria-label={`Editor kode ${filePath}`}
            className="relative z-10 w-full h-full p-3.5 bg-transparent font-pplx-mono text-[12.5px] leading-[1.6] text-transparent caret-[#F4F2ED] selection:bg-[#C96442]/35 resize-none focus:outline-none overflow-auto"
          />
        </div>
      </div>

      {/* Inline Diagnostics Strip */}
      {diagnostics.length > 0 && (
        <div className="border-t border-amber-500/30 bg-amber-950/35 px-3 py-1.5 space-y-1 shrink-0">
          {diagnostics.map((d, idx) => (
            <div key={idx} className="flex items-center gap-2 text-[11.5px] text-amber-200">
              <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
              <span className="font-pplx-mono text-amber-300 shrink-0">Baris {d.line}:</span>
              <span className="truncate">{d.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
