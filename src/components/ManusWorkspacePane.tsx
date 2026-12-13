import React, { useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  PplxIconDots as MoreHorizontal,
  PplxIconSearch as SearchCheck,
  RuneCheckIcon as Check,
  RuneChevronDownIcon as ChevronDown,
  RuneCircleAlertIcon as AlertCircle,
  RuneCloudDownloadIcon as Download,
  RuneCodeIcon as Code2,
  RuneCodeXmlIcon as FileCode2,
  RuneCopyIcon as Copy,
  RuneDatabaseIcon as Database,
  RuneExternalLinkIcon as ExternalLink,
  RuneFileTextIcon as Type,
  RuneFolderOpenIcon as FolderOpen,
  RuneGlobeIcon as Globe,
  RuneHistoryIcon as History,
  RuneLaptopIcon as Monitor,
  RuneLaptopIcon as MonitorPlay,
  RuneLoaderIcon as Loader2,
  RuneMaximizeIcon as Maximize2,
  RuneMinimizeIcon as Minimize2,
  RunePanelRightOpenIcon as PanelRightClose,
  RunePencilIcon as Paintbrush,
  RunePlusIcon as Plus,
  RunePointerIcon as MousePointerClick,
  RuneRefreshIcon as RefreshCw,
  RuneSendIcon as Send,
  RuneSettingsIcon as Settings,
  RuneShareIcon as Share2,
  RuneSmartphoneIcon as Smartphone,
  RuneSparklesIcon as Sparkles,
  RuneTabletIcon as Tablet,
  RuneTerminalIcon as Terminal,
  RuneTrashIcon as Trash2,
  RuneXIcon as X,
} from './PerplexityIcons';
import {
  buildDocxBlob,
  buildPdfBlob,
  buildWorkspaceMarkdownFromProject,
  sanitizeDownloadFilename,
  triggerBlobDownload,
} from '../lib/document-export';
import {
  applyElementPatchToFiles,
  buildSafePreviewDocument,
  computeSeoAudit,
} from '../lib/response-protocol';
import { buildWorkspaceIndex } from '../lib/workspace-indexer';
import type {
  ElementInspectorPatch,
  ElementInspectorSelection,
  WorkspaceDbTable,
  WorkspaceFile,
  WorkspaceProject,
} from '../types/perplexity';
import { WorkspaceCodeEditor } from './WorkspaceCodeEditor';

export type WorkspacePaneTab = 'preview' | 'code' | 'settings' | 'domain' | 'database' | 'seo';
type PreviewViewport = 'desktop' | 'tablet' | 'mobile';

interface PreviewConsoleEntry {
  id: string;
  level: 'error' | 'warn';
  message: string;
  line?: number;
  time: string;
}

function computeFileDiffSummary(baseFiles: WorkspaceFile[], targetFiles: WorkspaceFile[]): string {
  const baseMap = new Map(baseFiles.map((f) => [f.path, f.content]));
  const targetMap = new Map(targetFiles.map((f) => [f.path, f.content]));
  let added = 0;
  let modified = 0;
  let removed = 0;
  for (const [path, content] of targetMap.entries()) {
    if (!baseMap.has(path)) added++;
    else if (baseMap.get(path) !== content) modified++;
  }
  for (const path of baseMap.keys()) {
    if (!targetMap.has(path)) removed++;
  }
  const parts: string[] = [];
  if (added > 0) parts.push(`+${added}`);
  if (modified > 0) parts.push(`~${modified}`);
  if (removed > 0) parts.push(`-${removed}`);
  return parts.length > 0 ? parts.join(' ') : 'Identik';
}

interface ManusWorkspacePaneProps {
  project: WorkspaceProject;
  onUpdateProject: (updated: WorkspaceProject) => void;
  onClosePane: () => void;
  onCreateNewTab?: () => void;
  onDuplicateToNewTask?: (project: WorkspaceProject) => void;
  onAddToProject?: (project: WorkspaceProject) => void;
  onEditElementWithAi: (
    project: WorkspaceProject,
    selectedElement: ElementInspectorSelection | null,
    instruction: string
  ) => Promise<{ project: WorkspaceProject; summary: string }>;
  onNotify?: (title: string, detail?: string, variant?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function ManusWorkspacePane({
  project,
  onUpdateProject,
  onClosePane,
  onCreateNewTab,
  onDuplicateToNewTask,
  onAddToProject,
  onEditElementWithAi,
  onNotify,
}: ManusWorkspacePaneProps) {
  const [activeTab, setActiveTab] = useState<WorkspacePaneTab>('preview');
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);
  const [previewViewport, setPreviewViewport] = useState<PreviewViewport>('desktop');
  const [consoleLogs, setConsoleLogs] = useState<PreviewConsoleEntry[]>([]);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [errorChipDismissed, setErrorChipDismissed] = useState(false);
  const bridgeToken = useMemo(
    () => `lynix_${project.id}_${Math.random().toString(36).slice(2, 10)}`,
    [project.id]
  );

  // Preview Inspector state
  const [inspectorEnabled, setInspectorEnabled] = useState(false);
  const [selectedElement, setSelectedElement] = useState<ElementInspectorSelection | null>(null);
  const [inspectorSubTab, setInspectorSubTab] = useState<'style' | 'layout'>('style');
  const [aiEditPrompt, setAiEditPrompt] = useState('');
  const [isApplyingAiEdit, setIsApplyingAiEdit] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const safeFiles = useMemo(
    () => (Array.isArray(project.files) ? project.files : []),
    [project.files]
  );
  const safeDbTables = useMemo(
    () => (Array.isArray(project.dbTables) ? project.dbTables : []),
    [project.dbTables]
  );
  const safeVersions = useMemo(
    () => (Array.isArray(project.versions) ? project.versions : []),
    [project.versions]
  );
  const safeFeatures = useMemo(
    () => (Array.isArray(project.features) ? project.features : []),
    [project.features]
  );
  const safeSeo = useMemo(
    () => ({
      advancedSeoEnabled: project.seo?.advancedSeoEnabled ?? false,
      title: project.seo?.title ?? project.name ?? '',
      description: project.seo?.description ?? project.summary ?? '',
      keywords: project.seo?.keywords,
      canonicalDomain: project.seo?.canonicalDomain ?? '',
    }),
    [project.seo, project.name, project.summary]
  );

  // Code Editor state
  const [activeFilePath, setActiveFilePath] = useState<string>(
    safeFiles[0]?.path || 'index.html'
  );
  const [codeDraft, setCodeDraft] = useState<string>(safeFiles[0]?.content || '');
  const [newFileName, setNewFileName] = useState('');
  const [addingFile, setAddingFile] = useState(false);

  // Database state
  const [activeTableName, setActiveTableName] = useState<string>(
    safeDbTables[0]?.name || ''
  );
  const [newColName, setNewColName] = useState('');
  const [addingCol, setAddingCol] = useState(false);
  const [newTableName, setNewTableName] = useState('');
  const [addingTable, setAddingTable] = useState(false);

  // Settings / Domain drafts
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(project.name || '');
  const [domainInput, setDomainInput] = useState(safeSeo.canonicalDomain || '');
  const [exportingZip, setExportingZip] = useState(false);

  useEffect(() => {
    setTitleDraft(project.name || '');
    setDomainInput(safeSeo.canonicalDomain || '');
    const currentFile =
      safeFiles.find((f) => f.path === activeFilePath) || safeFiles[0];
    if (currentFile) {
      setActiveFilePath(currentFile.path);
      setCodeDraft(currentFile.content);
    }
    if (
      safeDbTables.length > 0 &&
      !safeDbTables.some((t) => t.name === activeTableName)
    ) {
      setActiveTableName(safeDbTables[0].name);
    }
  }, [project.id, project.updatedAt, safeFiles, safeDbTables, safeSeo.canonicalDomain]);

  useEffect(() => {
    setConsoleLogs([]);
    setErrorChipDismissed(false);
  }, [previewKey, project.id]);

  // Listen to sandboxed preview iframe element selection & runtime telemetry messages
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.source !== iframeRef.current?.contentWindow) return;
      if (
        !ev.data ||
        typeof ev.data !== 'object' ||
        ev.data.source !== 'lynix-preview-inspector' ||
        ev.data.token !== bridgeToken
      ) {
        return;
      }
      if (ev.data.type === 'select' && ev.data.element) {
        setSelectedElement(ev.data.element as ElementInspectorSelection);
      } else if (ev.data.type === 'runtime-error' || ev.data.type === 'console-log') {
        const isErr = ev.data.type === 'runtime-error';
        const message = String(ev.data.message || 'Runtime notice');
        const line = typeof ev.data.line === 'number' ? ev.data.line : undefined;
        setConsoleLogs((prev) => [
          ...prev.slice(-49),
          {
            id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            level: isErr ? 'error' : 'warn',
            message,
            line,
            time: new Date().toLocaleTimeString(),
          },
        ]);
        if (isErr) {
          setErrorChipDismissed(false);
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [bridgeToken]);

  const previewSrcDoc = useMemo(
    () => buildSafePreviewDocument(project, { inspectorEnabled, bridgeToken }),
    [project, inspectorEnabled, bridgeToken]
  );

  const seoAuditChecks = useMemo(() => computeSeoAudit(project), [project]);
  const workspaceIndex = useMemo(() => buildWorkspaceIndex(safeFiles), [safeFiles]);

  const activeFile = safeFiles.find((f) => f.path === activeFilePath) || safeFiles[0];
  const activeFileMeta = useMemo(
    () => workspaceIndex.files.find((f) => f.path === activeFile?.path),
    [workspaceIndex.files, activeFile?.path]
  );
  const activeTable = safeDbTables.find((t) => t.name === activeTableName) || safeDbTables[0];
  const runtimeErrorCount = consoleLogs.filter((l) => l.level === 'error').length;

  const handleSelectFile = (path: string) => {
    setActiveFilePath(path);
    const found = safeFiles.find((f) => f.path === path);
    setCodeDraft(found?.content || '');
  };

  const handleSaveCodeDraft = () => {
    if (!activeFile) return;
    const nextFiles = safeFiles.map((f) =>
      f.path === activeFile.path ? { ...f, content: codeDraft } : f
    );
    const nowIso = new Date().toISOString();
    onUpdateProject({
      ...project,
      files: nextFiles,
      versions: [
        {
          id: `ver-${Date.now()}`,
          label: `Edit ${activeFile.path}`,
          timestamp: nowIso,
          files: nextFiles,
          dbTables: safeDbTables,
          seo: safeSeo,
        },
        ...safeVersions,
      ].slice(0, 15),
      updatedAt: nowIso,
    });
    setPreviewKey((k) => k + 1);
    onNotify?.('Kode Disimpan', `${activeFile.path} diperbarui ke pratinjau.`, 'success');
  };

  const handleAddFile = () => {
    const clean = newFileName.trim().replace(/^\/+/, '');
    if (!clean || clean.includes('..') || safeFiles.some((f) => f.path === clean)) return;
    const lang: WorkspaceFile['language'] = clean.endsWith('.css')
      ? 'css'
      : clean.endsWith('.js')
      ? 'javascript'
      : clean.endsWith('.ts') || clean.endsWith('.tsx')
      ? 'typescript'
      : clean.endsWith('.json')
      ? 'json'
      : clean.endsWith('.md')
      ? 'markdown'
      : clean.endsWith('.html') || clean.endsWith('.htm')
      ? 'html'
      : 'text';
    const nextFile: WorkspaceFile = { path: clean, language: lang, content: '' };
    const nextFiles = [...safeFiles, nextFile];
    onUpdateProject({
      ...project,
      files: nextFiles,
      updatedAt: new Date().toISOString(),
    });
    setActiveFilePath(clean);
    setCodeDraft('');
    setNewFileName('');
    setAddingFile(false);
  };

  const handleDeleteFile = (pathToDelete: string) => {
    if (safeFiles.length <= 1) return;
    const nextFiles = safeFiles.filter((f) => f.path !== pathToDelete);
    if (nextFiles.length === safeFiles.length) return;
    const nowIso = new Date().toISOString();
    onUpdateProject({
      ...project,
      files: nextFiles,
      versions: [
        {
          id: `ver-${Date.now()}`,
          label: `Hapus ${pathToDelete}`,
          timestamp: nowIso,
          files: nextFiles,
          dbTables: safeDbTables,
          seo: safeSeo,
        },
        ...safeVersions,
      ].slice(0, 15),
      updatedAt: nowIso,
    });
    if (activeFile?.path === pathToDelete) {
      const nextActive = nextFiles[0];
      if (nextActive) {
        setActiveFilePath(nextActive.path);
        setCodeDraft(nextActive.content);
      }
    }
    setPreviewKey((k) => k + 1);
    onNotify?.('File Dihapus', `${pathToDelete} dihapus dari workspace.`, 'info');
  };

  const handleLiveElementPatch = (partial: Omit<ElementInspectorPatch, 'lynixId'>) => {
    if (!selectedElement) return;
    const patch: ElementInspectorPatch = {
      lynixId: selectedElement.lynixId,
      ...partial,
    };

    // Update optimistic selected element state
    setSelectedElement((prev) =>
      prev
        ? {
            ...prev,
            textContent: partial.textContent ?? prev.textContent,
            styles: {
              ...prev.styles,
              ...(partial.styles || {}),
            },
          }
        : null
    );

    // Live patch preview DOM immediately without reloading iframe
    iframeRef.current?.contentWindow?.postMessage(
      {
        source: 'lynix-host-inspector',
        token: bridgeToken,
        type: 'live-patch',
        patch,
      },
      '*'
    );
  };

  const handlePersistElementPatch = () => {
    if (!selectedElement) return;
    const nextFiles = applyElementPatchToFiles(safeFiles, {
      lynixId: selectedElement.lynixId,
      textContent: selectedElement.textContent,
      styles: selectedElement.styles,
    });
    const nowIso = new Date().toISOString();
    onUpdateProject({
      ...project,
      files: nextFiles,
      versions: [
        {
          id: `ver-${Date.now()}`,
          label: `Visual Edit <${selectedElement.tagName}>`,
          timestamp: nowIso,
          files: nextFiles,
          dbTables: safeDbTables,
          seo: safeSeo,
        },
        ...safeVersions,
      ].slice(0, 15),
      updatedAt: nowIso,
    });
    onNotify?.('Elemen Diperbarui', `Perubahan <${selectedElement.tagName}> disimpan ke kode.`, 'success');
  };

  const handleSubmitAiElementChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiEditPrompt.trim() || isApplyingAiEdit) return;
    setIsApplyingAiEdit(true);
    try {
      const res = await onEditElementWithAi(project, selectedElement, aiEditPrompt.trim());
      onUpdateProject(res.project);
      setAiEditPrompt('');
      setPreviewKey((k) => k + 1);
      onNotify?.('AI Workspace Edit', res.summary, 'success');
    } catch (err) {
      onNotify?.(
        'Edit Gagal',
        err instanceof Error ? err.message : 'Tidak bisa menerapkan perubahan AI.',
        'error'
      );
    } finally {
      setIsApplyingAiEdit(false);
    }
  };

  const handleExportPdf = () => {
    const md = buildWorkspaceMarkdownFromProject(project);
    const blob = buildPdfBlob(project.name, md);
    const fname = sanitizeDownloadFilename(project.name, 'pdf');
    triggerBlobDownload(fname, blob);
    onNotify?.('PDF Siap', `${fname} berhasil diunduh.`, 'success');
    setMoreMenuOpen(false);
  };

  const handleExportWord = async () => {
    const md = buildWorkspaceMarkdownFromProject(project);
    const blob = await buildDocxBlob(project.name, md);
    const fname = sanitizeDownloadFilename(project.name, 'docx');
    triggerBlobDownload(fname, blob);
    onNotify?.('Word (.docx) Siap', `${fname} berhasil diunduh.`, 'success');
    setMoreMenuOpen(false);
  };

  const handleExportZip = async () => {
    setExportingZip(true);
    try {
      const zip = new JSZip();
      for (const file of safeFiles) {
        zip.file(file.path, file.content);
      }
      if (safeDbTables.length > 0) {
        zip.file('database-schema.json', JSON.stringify(safeDbTables, null, 2));
      }
      zip.file(
        'README.md',
        `# ${project.name}\n\n${project.summary || 'Exported from perfelyniX Workspace Studio'}\n`
      );
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'lynix-project'}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify?.('ZIP Siap', 'Seluruh file proyek berhasil diunduh sebagai ZIP.', 'success');
    } finally {
      setExportingZip(false);
      setMoreMenuOpen(false);
    }
  };

  const handleTogglePublish = () => {
    const nextPublished = !project.published;
    const slug = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28) || 'app';
    const nextUrl = nextPublished ? `${window.location.origin}/?preview=${slug}` : undefined;
    onUpdateProject({
      ...project,
      published: nextPublished,
      publishedUrl: nextUrl,
      updatedAt: new Date().toISOString(),
    });
    if (nextPublished && nextUrl) {
      navigator.clipboard?.writeText(nextUrl).catch(() => {});
      onNotify?.('Situs Dipublikasikan', `Tautan pratinjau disalin: ${nextUrl}`, 'success');
    } else {
      onNotify?.('Publikasi Dibatalkan', 'Situs kembali menjadi pratinjau privat.', 'info');
    }
  };

  const updateActiveTable = (updater: (tbl: WorkspaceDbTable) => WorkspaceDbTable) => {
    if (!activeTable) return;
    const nextTables = safeDbTables.map((t) => (t.name === activeTable.name ? updater(t) : t));
    onUpdateProject({
      ...project,
      dbTables: nextTables,
      updatedAt: new Date().toISOString(),
    });
  };

  const tabMeta: Record<WorkspacePaneTab, { label: string; icon: React.ReactNode }> = {
    preview: { label: 'Pratinjau', icon: <MonitorPlay className="w-3.5 h-3.5" /> },
    code: { label: 'Kode', icon: <Code2 className="w-3.5 h-3.5" /> },
    settings: { label: 'Pengaturan', icon: <Settings className="w-3.5 h-3.5" /> },
    domain: { label: 'Domain', icon: <Globe className="w-3.5 h-3.5" /> },
    database: { label: 'Database', icon: <Database className="w-3.5 h-3.5" /> },
    seo: { label: 'SEO', icon: <SearchCheck className="w-3.5 h-3.5" /> },
  };

  return (
    <section
      aria-label="Manus Workspace Studio"
      data-slot="manus-workspace-pane"
      className={
        fullscreen
          ? 'fixed inset-0 z-50 flex flex-col w-full min-w-0 overflow-hidden bg-[var(--pplx-surface)]'
          : 'flex flex-col w-full min-w-0 h-full min-h-0 overflow-hidden bg-[var(--pplx-surface)] border-l border-[var(--pplx-border)]'
      }
    >
      {/* Top Project Tab Strip */}
      <div className="h-10 shrink-0 px-2.5 border-b border-[var(--pplx-border)] bg-[var(--pplx-bg)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 min-w-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--pplx-surface)] border border-[var(--pplx-border)] text-[12px] font-medium text-[var(--pplx-ink)] max-w-[230px]">
            <Globe className="w-3.5 h-3.5 text-[var(--pplx-accent)] shrink-0" />
            <span className="truncate">{project.name}</span>
            <button
              type="button"
              onClick={onClosePane}
              aria-label="Tutup tab workspace"
              className="ml-1 p-0.5 rounded hover:bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)] cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          {onCreateNewTab && (
            <button
              type="button"
              onClick={onCreateNewTab}
              aria-label="Tab baru"
              title="Tab baru"
              className="p-1.5 rounded-lg text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            aria-label={fullscreen ? 'Keluar layar penuh' : 'Layar penuh workspace'}
            className="p-1.5 rounded-lg text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClosePane}
            aria-label="Tutup panel kanan"
            className="p-1.5 rounded-lg text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
          >
            <PanelRightClose className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Workspace Toolbar */}
      <div className="h-11 shrink-0 px-2.5 border-b border-[var(--pplx-border)] bg-[var(--pplx-bg)]/70 flex items-center justify-between gap-2 relative">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {/* View Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setViewMenuOpen((v) => !v)}
              aria-expanded={viewMenuOpen}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--pplx-border)] bg-[var(--pplx-surface)] hover:bg-[var(--pplx-surface-soft)] text-[12px] font-medium text-[var(--pplx-ink)] cursor-pointer"
            >
              {tabMeta[activeTab].icon}
              <span>{tabMeta[activeTab].label}</span>
              <ChevronDown className="w-3 h-3 text-[var(--pplx-ink-muted)]" />
            </button>

            {viewMenuOpen && (
              <div className="absolute left-0 top-9 z-40 w-44 rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-xl py-1">
                {(['preview', 'code', 'settings', 'domain', 'database', 'seo'] as WorkspacePaneTab[]).map(
                  (tabKey) => (
                    <button
                      key={tabKey}
                      type="button"
                      onClick={() => {
                        setActiveTab(tabKey);
                        setViewMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-[12.5px] text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        {tabMeta[tabKey].icon}
                        <span>{tabMeta[tabKey].label}</span>
                      </span>
                      {activeTab === tabKey && <Check className="w-3.5 h-3.5 text-[var(--pplx-accent)]" />}
                    </button>
                  )
                )}
              </div>
            )}
          </div>

          {activeTab === 'preview' && (
            <>
              <div className="flex items-center gap-1 flex-1 min-w-0 max-w-[230px] rounded-lg border border-[var(--pplx-border)] bg-[var(--pplx-surface)] px-1.5 py-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setInspectorEnabled((v) => !v);
                    if (inspectorEnabled) setSelectedElement(null);
                  }}
                  aria-label="Inspektor Visual"
                  title="Klik elemen untuk edit teks, warna, & AI"
                  className={`p-1 rounded transition-colors cursor-pointer ${
                    inspectorEnabled
                      ? 'bg-[var(--pplx-accent)] text-white'
                      : 'text-[var(--pplx-ink-secondary)] hover:bg-[var(--pplx-surface-soft)]'
                  }`}
                >
                  <MousePointerClick className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11.5px] font-pplx-mono text-[var(--pplx-ink-muted)] truncate flex-1 px-1">
                  {project.routePath || '/'}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewKey((k) => k + 1)}
                  aria-label="Muat ulang pratinjau"
                  className="p-1 rounded text-[var(--pplx-ink-secondary)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                </button>
              </div>

              <div
                className="hidden sm:flex items-center rounded-lg border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-0.5"
                role="group"
                aria-label="Ukuran layar pratinjau"
              >
                <button
                  type="button"
                  onClick={() => setPreviewViewport('desktop')}
                  aria-label="Tampilan Desktop"
                  title="Desktop (100%)"
                  className={`p-1 rounded cursor-pointer ${
                    previewViewport === 'desktop'
                      ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
                      : 'text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)]'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('tablet')}
                  aria-label="Tampilan Tablet"
                  title="Tablet (768px)"
                  className={`p-1 rounded cursor-pointer ${
                    previewViewport === 'tablet'
                      ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
                      : 'text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)]'
                  }`}
                >
                  <Tablet className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('mobile')}
                  aria-label="Tampilan Seluler"
                  title="Seluler (390px)"
                  className={`p-1 rounded cursor-pointer ${
                    previewViewport === 'mobile'
                      ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
                      : 'text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)]'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}
        </div>

        {/* Right Controls: More, History, Publikasikan */}
        <div className="flex items-center gap-1 shrink-0 relative">
          <button
            type="button"
            onClick={() => setMoreMenuOpen((v) => !v)}
            aria-label="Opsi workspace lainnya"
            className="p-1.5 rounded-lg text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {moreMenuOpen && (
            <div className="absolute right-20 top-9 z-40 w-56 rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-xl py-1">
              <button
                type="button"
                onClick={() => {
                  const shareUrl = project.publishedUrl || window.location.href;
                  navigator.clipboard?.writeText(shareUrl).catch(() => {});
                  onNotify?.('Tautan Disalin', shareUrl, 'info');
                  setMoreMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] whitespace-nowrap hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span>Bagikan</span>
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] whitespace-nowrap hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[var(--pplx-accent)] shrink-0" />
                <span>Unduh sebagai PDF</span>
              </button>
              <button
                type="button"
                onClick={handleExportWord}
                className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] whitespace-nowrap hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Unduh sebagai Word (.docx)</span>
              </button>
              <button
                type="button"
                onClick={handleExportZip}
                disabled={exportingZip}
                className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{exportingZip ? 'Mengemas ZIP…' : 'Unduh sebagai ZIP'}</span>
              </button>
              {onDuplicateToNewTask && (
                <button
                  type="button"
                  onClick={() => {
                    onDuplicateToNewTask(project);
                    setMoreMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Edit di tugas baru</span>
                </button>
              )}
              {onAddToProject && (
                <button
                  type="button"
                  onClick={() => {
                    onAddToProject(project);
                    setMoreMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Simpan ke Artifacts</span>
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            aria-label="Riwayat versi"
            title="Riwayat Versi"
            className="p-1.5 rounded-lg text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
          >
            <History className="w-4 h-4" />
          </button>

          {historyOpen && (
            <div className="absolute right-0 top-9 z-40 w-72 rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-xl p-2 space-y-1 max-h-80 overflow-y-auto">
              <div className="px-2 py-1 text-[12px] font-medium text-[var(--pplx-ink-secondary)]">
                Riwayat Versi ({safeVersions.length})
              </div>
              {safeVersions.length === 0 ? (
                <div className="px-2.5 py-2 text-[11.5px] text-[var(--pplx-ink-muted)]">
                  Belum ada riwayat tersimpan.
                </div>
              ) : (
                safeVersions.map((ver) => {
                  const verFiles = Array.isArray(ver.files) ? ver.files : safeFiles;
                  const diffBadge = computeFileDiffSummary(safeFiles, verFiles);
                  return (
                    <button
                      key={ver.id}
                      type="button"
                      onClick={() => {
                        onUpdateProject({
                          ...project,
                          files: verFiles,
                          ...(Array.isArray(ver.dbTables) ? { dbTables: ver.dbTables } : {}),
                          ...(ver.seo ? { seo: ver.seo } : {}),
                          updatedAt: new Date().toISOString(),
                        });
                        setHistoryOpen(false);
                        setPreviewKey((k) => k + 1);
                        onNotify?.('Versi Dipulihkan', ver.label, 'info');
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-medium text-[var(--pplx-ink)] truncate">
                          {ver.label}
                        </span>
                        <span className="text-[10.5px] font-pplx-mono px-1.5 py-0.5 rounded bg-[var(--pplx-bg)] text-[var(--pplx-ink-secondary)] shrink-0">
                          {diffBadge}
                        </span>
                      </div>
                      <div className="text-[10.5px] text-[var(--pplx-ink-muted)] font-pplx-mono">
                        {new Date(ver.timestamp).toLocaleTimeString()} · {verFiles.length} file
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleTogglePublish}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
              project.published
                ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                : 'bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white'
            }`}
          >
            <ExternalLink className="w-3 h-3" />
            <span>{project.published ? 'Dipublikasikan' : 'Publikasikan'}</span>
          </button>
        </div>
      </div>

      {/* Body Area */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden relative">
        {/* PREVIEW TAB */}
        {activeTab === 'preview' && (
          <div className="flex-1 min-h-0 flex flex-col relative bg-[var(--pplx-surface-soft)]/60">
            <div className="flex-1 min-h-0 flex justify-center overflow-auto">
              <iframe
                key={previewKey}
                ref={iframeRef}
                title={`Pratinjau ${project.name}`}
                sandbox="allow-scripts"
                srcDoc={previewSrcDoc}
                className={`h-full border-0 bg-white ${
                  previewViewport === 'desktop'
                    ? 'w-full'
                    : previewViewport === 'tablet'
                    ? 'w-[768px] max-w-full shadow-lg border-x border-[var(--pplx-border)]'
                    : 'w-[390px] max-w-full shadow-lg border-x border-[var(--pplx-border)]'
                }`}
              />
            </div>

            {/* Element Inspector Popover (matching Screenshot 8) */}
            {inspectorEnabled && selectedElement && (
              <div
                data-slot="element-inspector-popover"
                className="absolute right-3 top-3 z-30 w-[300px] max-w-[calc(100%-24px)] max-h-[calc(100%-70px)] overflow-y-auto overscroll-contain rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-2xl p-3 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-pplx-mono px-2 py-0.5 rounded bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)]">
                    &lt;{selectedElement.tagName}&gt;
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedElement(null)}
                    aria-label="Tutup inspektor"
                    className="p-1 rounded hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Describe a change AI quick-edit */}
                <form onSubmit={handleSubmitAiElementChange} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={aiEditPrompt}
                    onChange={(e) => setAiEditPrompt(e.target.value)}
                    placeholder="Jelaskan perubahan (AI)…"
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[var(--pplx-border)] bg-[var(--pplx-bg)] text-[12px] text-[var(--pplx-ink)] focus:outline-none focus:border-[var(--pplx-accent)]"
                  />
                  <button
                    type="submit"
                    disabled={isApplyingAiEdit || !aiEditPrompt.trim()}
                    aria-label="Terapkan edit AI"
                    className="p-1.5 rounded-lg bg-[var(--pplx-btn-dark)] text-white disabled:opacity-45 cursor-pointer"
                  >
                    {isApplyingAiEdit ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                  </button>
                </form>

                {/* Text content */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[var(--pplx-ink-secondary)]">
                    Konten teks
                  </label>
                  <textarea
                    rows={2}
                    value={selectedElement.textContent}
                    onChange={(e) => handleLiveElementPatch({ textContent: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--pplx-border)] bg-[var(--pplx-bg)] text-[12px] text-[var(--pplx-ink)] resize-none focus:outline-none focus:border-[var(--pplx-accent)]"
                  />
                </div>

                {/* Style / Layout Switcher */}
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[var(--pplx-surface-soft)]">
                  <button
                    type="button"
                    onClick={() => setInspectorSubTab('style')}
                    className={`py-1 rounded-md text-[11.5px] font-medium cursor-pointer ${
                      inspectorSubTab === 'style'
                        ? 'bg-[var(--pplx-surface)] text-[var(--pplx-ink)] shadow-2xs'
                        : 'text-[var(--pplx-ink-secondary)]'
                    }`}
                  >
                    Gaya
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectorSubTab('layout')}
                    className={`py-1 rounded-md text-[11.5px] font-medium cursor-pointer ${
                      inspectorSubTab === 'layout'
                        ? 'bg-[var(--pplx-surface)] text-[var(--pplx-ink)] shadow-2xs'
                        : 'text-[var(--pplx-ink-secondary)]'
                    }`}
                  >
                    Tata letak
                  </button>
                </div>

                {inspectorSubTab === 'style' ? (
                  <div className="space-y-2.5 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--pplx-ink-secondary)]">Warna teks</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={
                            /^#[0-9a-fA-F]{6}$/.test(selectedElement.styles.color)
                              ? selectedElement.styles.color
                              : '#1F1E1C'
                          }
                          onChange={(e) =>
                            handleLiveElementPatch({ styles: { color: e.target.value } })
                          }
                          className="w-6 h-6 rounded border-0 cursor-pointer"
                        />
                        <span className="font-pplx-mono text-[11px] w-16 text-right">
                          {selectedElement.styles.color}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--pplx-ink-secondary)]">Latar belakang</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={
                            /^#[0-9a-fA-F]{6}$/.test(selectedElement.styles.backgroundColor)
                              ? selectedElement.styles.backgroundColor
                              : '#FFFFFF'
                          }
                          onChange={(e) =>
                            handleLiveElementPatch({ styles: { backgroundColor: e.target.value } })
                          }
                          className="w-6 h-6 rounded border-0 cursor-pointer"
                        />
                        <span className="font-pplx-mono text-[11px] w-16 text-right truncate">
                          {selectedElement.styles.backgroundColor}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--pplx-ink-secondary)]">Ukuran font</span>
                      <select
                        value={selectedElement.styles.fontSize}
                        onChange={(e) =>
                          handleLiveElementPatch({ styles: { fontSize: e.target.value } })
                        }
                        className="px-2 py-1 rounded border border-[var(--pplx-border)] bg-[var(--pplx-bg)] text-[11.5px]"
                      >
                        {['12px', '14px', '16px', '18px', '22px', '28px', '36px', '44px'].map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--pplx-ink-secondary)]">Radius sudut</span>
                      <select
                        value={selectedElement.styles.borderRadius}
                        onChange={(e) =>
                          handleLiveElementPatch({ styles: { borderRadius: e.target.value } })
                        }
                        className="px-2 py-1 rounded border border-[var(--pplx-border)] bg-[var(--pplx-bg)] text-[11.5px]"
                      >
                        {['0px', '6px', '10px', '16px', '9999px'].map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--pplx-ink-secondary)]">Display</span>
                      <select
                        value={selectedElement.styles.display}
                        onChange={(e) =>
                          handleLiveElementPatch({ styles: { display: e.target.value } })
                        }
                        className="px-2 py-1 rounded border border-[var(--pplx-border)] bg-[var(--pplx-bg)] text-[11.5px]"
                      >
                        {['block', 'inline-block', 'flex', 'inline-flex', 'grid', 'none'].map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--pplx-ink-secondary)]">Padding</span>
                      <select
                        value={selectedElement.styles.padding}
                        onChange={(e) =>
                          handleLiveElementPatch({ styles: { padding: e.target.value } })
                        }
                        className="px-2 py-1 rounded border border-[var(--pplx-border)] bg-[var(--pplx-bg)] text-[11.5px]"
                      >
                        {['0px', '8px', '12px 20px', '20px', '32px'].map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handlePersistElementPatch}
                  className="w-full py-1.5 rounded-lg bg-[var(--pplx-accent)] hover:opacity-90 text-white text-[12px] font-medium cursor-pointer"
                >
                  Simpan Perubahan ke Kode
                </button>
              </div>
            )}

            {/* Floating Bottom Dark Toolbar & Runtime Error Pill */}
            <div
              className={`absolute ${
                consoleOpen ? 'bottom-44' : project.hideBadge ? 'bottom-3' : 'bottom-12'
              } left-3 right-3 z-20 flex items-center justify-center gap-2 pointer-events-none`}
            >
              {runtimeErrorCount > 0 && !errorChipDismissed && (
                <div
                  data-slot="preview-error-chip"
                  className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-600 text-white shadow-lg text-[12px] font-medium"
                >
                  <button
                    type="button"
                    onClick={() => setConsoleOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {runtimeErrorCount} {runtimeErrorCount === 1 ? 'error' : 'errors'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorChipDismissed(true);
                      setConsoleOpen(false);
                    }}
                    aria-label="Tutup pemberitahuan error"
                    className="p-0.5 rounded-full hover:bg-white/20 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              <div className="pointer-events-auto flex items-center gap-1 whitespace-nowrap px-2.5 py-1.5 rounded-xl bg-zinc-900 text-zinc-100 shadow-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => setInspectorEnabled((v) => !v)}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1 rounded-lg text-[11.5px] font-medium cursor-pointer ${
                    inspectorEnabled ? 'bg-[var(--pplx-accent)] text-white' : 'hover:bg-white/10'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{inspectorEnabled ? 'Inspektor Aktif · Klik Elemen' : 'Edit Visual & AI'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInspectorEnabled(true);
                    setInspectorSubTab('style');
                  }}
                  aria-label="Edit Gaya"
                  className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <Paintbrush className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInspectorEnabled(true);
                    setInspectorSubTab('layout');
                  }}
                  aria-label="Edit Teks & Tata Letak"
                  className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <Type className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setConsoleOpen((v) => !v)}
                  aria-label="Buka konsol pratinjau"
                  title="Konsol Pratinjau"
                  className={`p-1.5 rounded-lg cursor-pointer ${
                    consoleOpen ? 'bg-white/15 text-white' : 'hover:bg-white/10'
                  }`}
                >
                  <Terminal className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {consoleOpen && (
              <div
                data-slot="preview-console-drawer"
                className="h-40 shrink-0 border-t border-white/10 bg-zinc-950 text-zinc-100 flex flex-col"
              >
                <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/10 text-[11.5px]">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Terminal className="w-3.5 h-3.5 text-[var(--pplx-accent)]" />
                    <span>Konsol Pratinjau ({consoleLogs.length})</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConsoleLogs([])}
                      className="text-[11px] text-zinc-400 hover:text-white cursor-pointer"
                    >
                      Bersihkan
                    </button>
                    <button
                      type="button"
                      onClick={() => setConsoleOpen(false)}
                      aria-label="Tutup konsol"
                      className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1 font-pplx-mono text-[11.5px]">
                  {consoleLogs.length === 0 ? (
                    <div className="text-zinc-400">Tidak ada error atau peringatan runtime.</div>
                  ) : (
                    consoleLogs.map((entry) => (
                      <div
                        key={entry.id}
                        className={`px-2 py-1 rounded ${
                          entry.level === 'error'
                            ? 'bg-red-950/50 text-red-200 border border-red-500/30'
                            : 'bg-amber-950/40 text-amber-200 border border-amber-500/20'
                        }`}
                      >
                        <span className="opacity-60 mr-2">[{entry.time}]</span>
                        <span>{entry.message}</span>
                        {entry.line ? <span className="opacity-60 ml-2">(L{entry.line})</span> : null}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* CODE TAB */}
        {activeTab === 'code' && (
          <div className="flex-1 min-h-0 flex overflow-hidden">
            {/* Left File Tree */}
            <div className="w-48 sm:w-56 min-h-0 shrink-0 border-r border-[var(--pplx-border)] bg-[var(--pplx-bg)] flex flex-col overflow-y-auto overscroll-contain p-2 space-y-1">
              <div className="flex items-center justify-between px-2 py-1 text-[12px] font-medium text-[var(--pplx-ink-secondary)]">
                <span>Files ({safeFiles.length})</span>
                <button
                  type="button"
                  onClick={() => setAddingFile((v) => !v)}
                  aria-label="Tambah file baru"
                  className="p-0.5 rounded hover:bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              {addingFile && (
                <div className="flex items-center gap-1 px-1 pb-1">
                  <input
                    type="text"
                    value={newFileName}
                    onChange={(e) => setNewFileName(e.target.value)}
                    placeholder="styles.css"
                    className="flex-1 min-w-0 px-2 py-1 rounded border border-[var(--pplx-border)] bg-[var(--pplx-surface)] text-[11.5px]"
                  />
                  <button
                    type="button"
                    onClick={handleAddFile}
                    className="px-2 py-1 rounded bg-[var(--pplx-accent)] text-white text-[11px] cursor-pointer"
                  >
                    Ok
                  </button>
                </div>
              )}
              {safeFiles.map((file) => (
                <div
                  key={file.path}
                  className={`group w-full flex items-center gap-1 px-2 py-1 rounded-lg ${
                    activeFile?.path === file.path
                      ? 'bg-[var(--pplx-surface-soft)] font-medium text-[var(--pplx-ink)]'
                      : 'text-[var(--pplx-ink-secondary)] hover:bg-[var(--pplx-surface-soft)]/50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectFile(file.path)}
                    className="flex-1 min-w-0 flex items-center gap-2 text-[12px] text-left cursor-pointer py-0.5"
                  >
                    <FileCode2 className="w-3.5 h-3.5 text-[var(--pplx-accent)] shrink-0" />
                    <span className="truncate">{file.path}</span>
                  </button>
                  {safeFiles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteFile(file.path)}
                      aria-label={`Hapus ${file.path}`}
                      title={`Hapus ${file.path}`}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded text-[var(--pplx-ink-muted)] hover:text-red-500 transition-opacity cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
              {activeFileMeta && (
                <div
                  data-slot="workspace-index-summary"
                  className="mt-auto pt-2 px-2 border-t border-[var(--pplx-border)] text-[11px] font-pplx-mono text-[var(--pplx-ink-muted)] space-y-0.5"
                >
                  <div>{activeFileMeta.dependencies.length} deps · {activeFileMeta.symbols.length} simbol</div>
                  <div className="truncate">
                    {activeFileMeta.lines} baris · {Math.max(1, Math.round(workspaceIndex.totalBytes / 1024))} KB total
                  </div>
                </div>
              )}
            </div>

            {/* Right IDE Editor */}
            {activeFile ? (
              <WorkspaceCodeEditor
                filePath={activeFile.path}
                language={activeFile.language}
                value={codeDraft}
                savedValue={activeFile.content}
                onChange={setCodeDraft}
                onSave={handleSaveCodeDraft}
              />
            ) : (
              <div className="flex-1 flex items-center justify-center text-[13px] text-[var(--pplx-ink-muted)]">
                Pilih atau buat file untuk mulai mengedit.
              </div>
            )}
          </div>
        )}

        {/* SETTINGS / DOMAIN / SEO TAB (matching Screenshots 3 & 5) */}
        {(activeTab === 'settings' || activeTab === 'domain' || activeTab === 'seo') && (
          <div className="flex-1 min-h-0 flex overflow-hidden">
            {/* Left Vertical Settings Icon Rail */}
            <div className="w-12 shrink-0 border-r border-[var(--pplx-border)] bg-[var(--pplx-bg)] flex flex-col items-center py-3 gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                aria-label="Pengaturan Umum"
                title="Umum"
                className={`p-2 rounded-lg cursor-pointer ${
                  activeTab === 'settings'
                    ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
                    : 'text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)]'
                }`}
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('seo')}
                aria-label="Pengaturan SEO"
                title="SEO"
                className={`p-2 rounded-lg cursor-pointer ${
                  activeTab === 'seo'
                    ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
                    : 'text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)]'
                }`}
              >
                <SearchCheck className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('domain')}
                aria-label="Pengaturan Domain"
                title="Domain"
                className={`p-2 rounded-lg cursor-pointer ${
                  activeTab === 'domain'
                    ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
                    : 'text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)]'
                }`}
              >
                <Globe className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('database')}
                aria-label="Database"
                title="Database"
                className="p-2 rounded-lg text-[var(--pplx-ink-muted)] hover:text-[var(--pplx-ink)] cursor-pointer"
              >
                <Database className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 space-y-5 bg-[var(--pplx-surface)]">
              {activeTab === 'settings' && (
                <>
                  <h2 className="text-[16px] font-semibold text-[var(--pplx-ink)]">Umum</h2>
                  <div className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      {editingTitle ? (
                        <div className="flex items-center gap-2 flex-1">
                          <input
                            type="text"
                            value={titleDraft}
                            onChange={(e) => setTitleDraft(e.target.value)}
                            className="flex-1 px-2.5 py-1 rounded-lg border border-[var(--pplx-border)] bg-[var(--pplx-surface)] text-[13.5px]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateProject({
                                ...project,
                                name: titleDraft.trim() || project.name,
                                updatedAt: new Date().toISOString(),
                              });
                              setEditingTitle(false);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[var(--pplx-btn-dark)] text-white text-[12px] cursor-pointer"
                          >
                            Simpan
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[14.5px]">{project.name}</span>
                          <button
                            type="button"
                            onClick={() => setEditingTitle(true)}
                            className="text-[11.5px] text-[var(--pplx-accent)] hover:underline cursor-pointer"
                          >
                            Ubah nama
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
                      <span className="text-[var(--pplx-ink-muted)]">Fitur:</span>
                      {safeFeatures.map((ft) => (
                        <span
                          key={ft}
                          className="px-2 py-0.5 rounded-md bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink-secondary)]"
                        >
                          {ft}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-[13.5px] font-semibold text-[var(--pplx-ink)]">
                      Publikasi &amp; Akses
                    </h3>
                    <div className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[13px] font-medium text-[var(--pplx-ink)]">
                          {project.published ? 'Dipublikasikan secara publik' : 'Belum dipublikasikan'}
                        </div>
                        <div className="text-[12px] text-[var(--pplx-ink-secondary)] mt-0.5">
                          {project.publishedUrl ||
                            'Situs web Anda hanya terlihat di pratinjau lokal hingga dipublikasikan.'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleTogglePublish}
                        className="px-3 py-1.5 rounded-lg bg-[var(--pplx-btn-dark)] text-white text-[12px] font-medium shrink-0 cursor-pointer"
                      >
                        {project.published ? 'Nonaktifkan' : 'Publikasikan'}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-[13.5px] font-semibold text-[var(--pplx-ink)]">Lanjutan</h3>
                    <div className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[13px] font-medium text-[var(--pplx-ink)]">
                          Sembunyikan lencana perfelyniX&apos;s
                        </div>
                        <div className="text-[12px] text-[var(--pplx-ink-secondary)]">
                          Hapus lencana &ldquo;Built with perfelyniX&apos;s&rdquo; dari situs pratinjau.
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={project.hideBadge}
                        onClick={() =>
                          onUpdateProject({
                            ...project,
                            hideBadge: !project.hideBadge,
                            updatedAt: new Date().toISOString(),
                          })
                        }
                        className={`w-10 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${
                          project.hideBadge ? 'bg-[var(--pplx-accent)]' : 'bg-[var(--pplx-border-strong)]'
                        }`}
                      >
                        <span
                          className={`block w-5 h-5 rounded-full bg-white motion-safe:transition-transform ${
                            project.hideBadge ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'seo' && (
                <>
                  <h2 className="text-[16px] font-semibold text-[var(--pplx-ink)]">
                    Optimasi Mesin Pencari (SEO)
                  </h2>
                  <div className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[13px] font-medium">Dukungan SEO Lanjutan</div>
                      <div className="text-[12px] text-[var(--pplx-ink-secondary)]">
                        Optimalkan metadata judul, deskripsi, dan audit struktur semantik.
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={safeSeo.advancedSeoEnabled}
                      onClick={() =>
                        onUpdateProject({
                          ...project,
                          seo: {
                            ...safeSeo,
                            advancedSeoEnabled: !safeSeo.advancedSeoEnabled,
                          },
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      className={`w-10 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${
                        safeSeo.advancedSeoEnabled
                          ? 'bg-[var(--pplx-accent)]'
                          : 'bg-[var(--pplx-border-strong)]'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                          safeSeo.advancedSeoEnabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-4 space-y-3">
                    <label className="block space-y-1 text-[12px]">
                      <span className="font-medium">Judul Meta</span>
                      <input
                        type="text"
                        value={safeSeo.title}
                        onChange={(e) =>
                          onUpdateProject({
                            ...project,
                            seo: { ...safeSeo, title: e.target.value },
                          })
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-[var(--pplx-border)] bg-[var(--pplx-surface)]"
                      />
                    </label>
                    <label className="block space-y-1 text-[12px]">
                      <span className="font-medium">Deskripsi Meta</span>
                      <textarea
                        rows={2}
                        value={safeSeo.description}
                        onChange={(e) =>
                          onUpdateProject({
                            ...project,
                            seo: { ...safeSeo, description: e.target.value },
                          })
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-[var(--pplx-border)] bg-[var(--pplx-surface)] resize-none"
                      />
                    </label>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[13px] font-semibold">Audit SEO Real-time</div>
                    <div className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] divide-y divide-[var(--pplx-border)] overflow-hidden">
                      {seoAuditChecks.map((chk) => (
                        <div
                          key={chk.id}
                          className="px-3.5 py-2.5 flex items-start justify-between gap-2"
                        >
                          <div>
                            <div className="text-[12.5px] font-medium">{chk.label}</div>
                            <div className="text-[11.5px] text-[var(--pplx-ink-secondary)]">
                              {chk.detail}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-medium shrink-0 ${
                              chk.passed
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {chk.passed ? 'Lolos' : 'Perlu Perhatian'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'domain' && (
                <>
                  <h2 className="text-[16px] font-semibold text-[var(--pplx-ink)]">Domain Kustom</h2>
                  <div className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-4 space-y-3">
                    <div className="text-[12.5px] text-[var(--pplx-ink-secondary)]">
                      Hubungkan domain kustom ke situs workspace Anda dan arahkan CNAME ke edge routing perfelyniX&apos;s.
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={domainInput}
                        onChange={(e) => setDomainInput(e.target.value)}
                        placeholder="app.domainanda.com"
                        className="flex-1 px-3 py-1.5 rounded-lg border border-[var(--pplx-border)] bg-[var(--pplx-surface)] text-[13px]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateProject({
                            ...project,
                            seo: { ...safeSeo, canonicalDomain: domainInput.trim() },
                            updatedAt: new Date().toISOString(),
                          });
                          onNotify?.('Domain Disimpan', domainInput.trim() || 'Dihapus', 'success');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[var(--pplx-btn-dark)] text-white text-[12px] font-medium cursor-pointer"
                      >
                        Hubungkan
                      </button>
                    </div>
                    <div className="rounded-lg bg-[var(--pplx-surface)] p-3 font-pplx-mono text-[11.5px] space-y-1">
                      <div>Tipe: CNAME · Host: @ / www</div>
                      <div>Target: perfelynix.com</div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* DATABASE TAB */}
        {activeTab === 'database' && (
          <div className="flex-1 min-h-0 flex overflow-hidden">
            <div className="w-44 sm:w-52 min-h-0 shrink-0 border-r border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-2.5 space-y-1 overflow-y-auto overscroll-contain">
              <div className="flex items-center justify-between px-2 py-1 text-[12px] font-medium text-[var(--pplx-ink-secondary)]">
                <span>Tabel ({safeDbTables.length})</span>
                <button
                  type="button"
                  onClick={() => setAddingTable((v) => !v)}
                  aria-label="Buat tabel baru"
                  className="p-0.5 rounded hover:bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              {addingTable && (
                <div className="flex items-center gap-1 pb-1">
                  <input
                    type="text"
                    value={newTableName}
                    onChange={(e) => setNewTableName(e.target.value)}
                    placeholder="users"
                    className="flex-1 min-w-0 px-2 py-1 rounded border border-[var(--pplx-border)] bg-[var(--pplx-surface)] text-[11.5px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newTableName.trim().replace(/\W+/g, '_');
                      if (!clean) return;
                      const tbl: WorkspaceDbTable = {
                        name: clean,
                        columns: [
                          { name: 'id', type: 'number' },
                          { name: 'name', type: 'text' },
                        ],
                        rows: [{ id: 1, name: 'Item 1' }],
                      };
                      onUpdateProject({
                        ...project,
                        dbTables: [...safeDbTables, tbl],
                        updatedAt: new Date().toISOString(),
                      });
                      setActiveTableName(clean);
                      setNewTableName('');
                      setAddingTable(false);
                    }}
                    className="px-2 py-1 rounded bg-[var(--pplx-accent)] text-white text-[11px] cursor-pointer"
                  >
                    Ok
                  </button>
                </div>
              )}
              {safeDbTables.map((t) => (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => setActiveTableName(t.name)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[12px] cursor-pointer ${
                    activeTable?.name === t.name
                      ? 'bg-[var(--pplx-surface-soft)] font-medium text-[var(--pplx-ink)]'
                      : 'text-[var(--pplx-ink-secondary)] hover:bg-[var(--pplx-surface-soft)]/50'
                  }`}
                >
                  <span className="truncate">{t.name}</span>
                  <span className="font-pplx-mono text-[10.5px] text-[var(--pplx-ink-muted)]">
                    {t.rows.length}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex-1 min-w-0 flex flex-col overflow-hidden bg-[var(--pplx-surface)]">
              {!activeTable ? (
                <div className="p-6 text-[13px] text-[var(--pplx-ink-secondary)]">
                  Belum ada tabel database. Klik tombol + di kiri untuk membuat tabel baru.
                </div>
              ) : (
                <>
                  <div className="px-3.5 py-2.5 border-b border-[var(--pplx-border)] flex flex-wrap items-center justify-between gap-2 bg-[var(--pplx-bg)]/50">
                    <div>
                      <div className="text-[13px] font-semibold">
                        Tabel Pratinjau Lokal · {activeTable.name}{' '}
                        <span className="font-normal text-[12px] text-[var(--pplx-ink-muted)]">
                          ({activeTable.rows.length} rekaman)
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--pplx-ink-muted)]">
                        Data pratinjau lokal tersimpan di proyek ini untuk pengujian skema.
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const blob = new Blob([JSON.stringify(safeDbTables, null, 2)], {
                            type: 'application/json',
                          });
                          triggerBlobDownload(
                            sanitizeDownloadFilename(`${project.name}-schema`, 'json'),
                            blob
                          );
                          onNotify?.('Skema Diekspor', 'File JSON skema & data pratinjau diunduh.', 'success');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--pplx-border)] bg-[var(--pplx-surface)] text-[11.5px] font-medium cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>Ekspor JSON Skema</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveTable((tbl) => {
                            const nextRow: Record<string, string | number | boolean> = {};
                            for (const col of tbl.columns) {
                              nextRow[col.name] =
                                col.name === 'id'
                                  ? tbl.rows.length + 1
                                  : col.type === 'number'
                                  ? 0
                                  : col.type === 'boolean'
                                  ? false
                                  : '';
                            }
                            return { ...tbl, rows: [...tbl.rows, nextRow] };
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--pplx-btn-dark)] text-white text-[11.5px] font-medium cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Tambah</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddingCol((v) => !v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--pplx-border)] bg-[var(--pplx-surface)] text-[11.5px] font-medium cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Kolom</span>
                      </button>
                    </div>
                  </div>

                  {addingCol && (
                    <div className="px-3.5 py-2 border-b border-[var(--pplx-border)] flex items-center gap-2 bg-[var(--pplx-bg)]">
                      <input
                        type="text"
                        value={newColName}
                        onChange={(e) => setNewColName(e.target.value)}
                        placeholder="nama_kolom"
                        className="px-2.5 py-1 rounded border border-[var(--pplx-border)] bg-[var(--pplx-surface)] text-[12px]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const col = newColName.trim().replace(/\W+/g, '_');
                          if (!col) return;
                          updateActiveTable((tbl) => ({
                            ...tbl,
                            columns: [...tbl.columns, { name: col, type: 'text' }],
                            rows: tbl.rows.map((r) => ({ ...r, [col]: '' })),
                          }));
                          setNewColName('');
                          setAddingCol(false);
                        }}
                        className="px-2.5 py-1 rounded bg-[var(--pplx-accent)] text-white text-[12px] cursor-pointer"
                      >
                        Tambah Kolom
                      </button>
                    </div>
                  )}

                  <div className="flex-1 min-h-0 overflow-auto overscroll-contain">
                    <table className="w-full text-[12.5px] border-collapse">
                      <thead>
                        <tr className="bg-[var(--pplx-surface-soft)]">
                          {activeTable.columns.map((c) => (
                            <th
                              key={c.name}
                              className="text-left px-3 py-2 border-b border-[var(--pplx-border)] font-semibold"
                            >
                              <span>{c.name}</span>
                              <span className="ml-1.5 text-[11px] font-pplx-mono text-[var(--pplx-ink-muted)]">
                                {c.type}
                              </span>
                            </th>
                          ))}
                          <th className="w-10 border-b border-[var(--pplx-border)]" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--pplx-border)]">
                        {activeTable.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-[var(--pplx-surface-soft)]/35">
                            {activeTable.columns.map((col) => (
                              <td key={col.name} className="px-2 py-1.5">
                                <input
                                  type="text"
                                  value={String(row[col.name] ?? '')}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    updateActiveTable((tbl) => ({
                                      ...tbl,
                                      rows: tbl.rows.map((r, i) =>
                                        i === rIdx
                                          ? {
                                              ...r,
                                              [col.name]:
                                                col.type === 'number' && !Number.isNaN(Number(val)) && val !== ''
                                                  ? Number(val)
                                                  : col.type === 'boolean'
                                                  ? val === 'true'
                                                  : val,
                                            }
                                          : r
                                      ),
                                    }));
                                  }}
                                  className="w-full min-w-[64px] px-1.5 py-1 rounded bg-transparent hover:bg-[var(--pplx-bg)] focus:bg-[var(--pplx-bg)] focus:outline-none text-[12.5px]"
                                />
                              </td>
                            ))}
                            <td className="px-2 py-1.5 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  updateActiveTable((tbl) => ({
                                    ...tbl,
                                    rows: tbl.rows.filter((_, i) => i !== rIdx),
                                  }))
                                }
                                aria-label="Hapus baris"
                                className="p-1 rounded text-[var(--pplx-ink-muted)] hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
