import React, { useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  formatArtifactAsHtml,
  formatArtifactAsMarkdown,
} from '../lib/claude-settings';
import {
  formatBytes,
  formatRelativeTime,
} from '../lib/perplexity-utils';
import type {
  ArtifactCommentItem,
  ArtifactItem,
  ProjectFileItem,
  ProjectItem,
  SessionThread,
  StorageQuotaStatus,
} from '../types/perplexity';
import {
  ClaudeArtifactTabIcon,
  ClaudeProjectTabIcon,
  PplxIconDots,
  PplxIconFolder,
  PplxIconPlus,
  PplxIconSearch,
  RuneArchiveIcon,
  RuneArrowLeftIcon,
  RuneArrowUpIcon,
  RuneCheckIcon,
  RuneCloudUploadIcon,
  RuneCodeIcon,
  RuneCopyIcon,
  RuneExternalLinkIcon,
  RuneFileTextIcon,
  RuneLockIcon,
  RuneMessageSquareIcon,
  RunePencilIcon,
  RunePinIcon,
  RunePlayIcon,
  RuneRefreshIcon,
  RuneShareIcon,
  RuneSparklesIcon,
  RuneTerminalIcon,
  RuneTrashIcon,
  RuneXIcon,
} from './PerplexityIcons';

/* -------------------------------------------------------------------------- */
/*                               PROYEK VIEW                                  */
/* -------------------------------------------------------------------------- */

interface ProjectsViewProps {
  projects: ProjectItem[];
  sessions: SessionThread[];
  activeProjectId: string | null;
  onSelectProject: (id: string | null) => void;
  onCreateProject: (name: string, description: string, systemPrompt: string) => Promise<void>;
  onUpdateProject: (id: string, patch: Partial<ProjectItem>) => Promise<void> | void;
  onDeleteProject: (id: string) => void;
  onStartChatInProject: (projectId: string, prompt?: string) => void;
  onOpenSession: (sessionId: string) => void;
}

export function ProjectsView({
  projects,
  sessions,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  onStartChatInProject,
  onOpenSession,
}: ProjectsViewProps) {
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createDesc, setCreateDesc] = useState('');
  const [selectedDetailId, setSelectedDetailId] = useState<string | null>(activeProjectId);
  const [editingInstructions, setEditingInstructions] = useState(false);
  const [instructionsDraft, setInstructionsDraft] = useState('');
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [editMetaOpen, setEditMetaOpen] = useState(false);
  const [editMetaName, setEditMetaName] = useState('');
  const [editMetaDesc, setEditMetaDesc] = useState('');
  const [filesSheetOpen, setFilesSheetOpen] = useState(false);
  const [newDocOpen, setNewDocOpen] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocContent, setNewDocContent] = useState('');
  const [projectChatInput, setProjectChatInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedDetailId) || null,
    [projects, selectedDetailId]
  );

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (!showArchived && p.archived) return false;
      if (showArchived && !p.archived) return false;
      if (!q) return true;
      return `${p.name} ${p.description}`.toLowerCase().includes(q);
    });
  }, [projects, search, showArchived]);

  const pinnedProjects = filteredProjects.filter((p) => p.pinned);
  const regularProjects = filteredProjects.filter((p) => !p.pinned);

  const projectSessions = useMemo(() => {
    if (!selectedProject) return [];
    return sessions.filter((s) => s.projectId === selectedProject.id);
  }, [sessions, selectedProject]);

  const handleUploadProjectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedProject) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const newFile: ProjectFileItem = {
        id: `pfile-${Date.now()}`,
        name: file.name,
        mimeType: file.type || 'text/plain',
        sizeBytes: file.size || content.length,
        content: content.slice(0, 80000),
        createdAt: new Date().toISOString(),
      };
      onUpdateProject(selectedProject.id, {
        files: [newFile, ...(selectedProject.files || [])],
      });
      setFilesSheetOpen(false);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  /* Detail View when a project is open */
  if (selectedProject) {
    const projFiles = selectedProject.files || [];
    return (
      <div className="flex-1 min-h-0 flex flex-col bg-[var(--pplx-bg)] overflow-hidden">
        {/* Detail Header */}
        <header className="shrink-0 h-14 px-4 sm:px-6 flex items-center justify-between border-b border-[var(--pplx-border)]">
          <button
            type="button"
            onClick={() => setSelectedDetailId(null)}
            className="inline-flex items-center gap-2 text-[14px] font-medium text-[var(--pplx-ink)] hover:opacity-80 cursor-pointer"
          >
            <RuneArrowLeftIcon className="w-4 h-4" />
            <span>Proyek</span>
          </button>

          <div className="relative flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--pplx-surface-soft)] text-[11.5px] font-medium text-[var(--pplx-ink-secondary)]">
              <RuneLockIcon className="w-3 h-3" />
              <span>Pribadi</span>
            </span>
            <button
              type="button"
              onClick={() => setProjectMenuOpen((v) => !v)}
              aria-label="Menu proyek"
              className="p-2 rounded-full hover:bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)] cursor-pointer"
            >
              <PplxIconDots className="w-4 h-4" />
            </button>

            {projectMenuOpen && (
              <div className="absolute right-0 top-11 z-40 w-48 rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-xl p-1.5 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateProject(selectedProject.id, { pinned: !selectedProject.pinned });
                    setProjectMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                >
                  <RunePinIcon className="w-3.5 h-3.5" />
                  <span>{selectedProject.pinned ? 'Lepas sematan' : 'Sematkan'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditMetaName(selectedProject.name);
                    setEditMetaDesc(selectedProject.description);
                    setEditMetaOpen(true);
                    setProjectMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                >
                  <RunePencilIcon className="w-3.5 h-3.5" />
                  <span>Edit detail</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateProject(selectedProject.id, { archived: !selectedProject.archived });
                    setProjectMenuOpen(false);
                    setSelectedDetailId(null);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                >
                  <RuneArchiveIcon className="w-3.5 h-3.5" />
                  <span>{selectedProject.archived ? 'Batalkan arsip' : 'Arsipkan'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteProject(selectedProject.id);
                    setProjectMenuOpen(false);
                    setSelectedDetailId(null);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] text-red-500 hover:bg-red-500/10 cursor-pointer"
                >
                  <RuneTrashIcon className="w-3.5 h-3.5" />
                  <span>Hapus proyek</span>
                </button>
              </div>
            )}
          </div>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-8 py-6">
          <div className="max-w-[780px] mx-auto space-y-6">
            <div>
              <h1 className="font-pplx-serif text-[26px] sm:text-[30px] text-[var(--pplx-ink)] leading-tight">
                {selectedProject.name}
              </h1>
              {selectedProject.description && (
                <p className="text-[14px] text-[var(--pplx-ink-secondary)] mt-1.5 leading-relaxed">
                  {selectedProject.description}
                </p>
              )}
            </div>

            {/* Action Pills: Instruksi + File */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setInstructionsDraft(selectedProject.systemPrompt || '');
                  setEditingInstructions((v) => !v);
                }}
                className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] hover:bg-[var(--pplx-surface-soft)] p-3.5 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13.5px] font-semibold text-[var(--pplx-ink)]">Instruksi</span>
                  <RunePencilIcon className="w-3.5 h-3.5 text-[var(--pplx-ink-muted)]" />
                </div>
                <p className="text-[12px] text-[var(--pplx-ink-muted)] mt-1 line-clamp-1">
                  {selectedProject.systemPrompt || "Sesuaikan cara perfelyniX's merespons"}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setFilesSheetOpen(true)}
                className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] hover:bg-[var(--pplx-surface-soft)] p-3.5 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13.5px] font-semibold text-[var(--pplx-ink)]">File</span>
                  <span className="text-[11.5px] font-pplx-mono text-[var(--pplx-ink-muted)]">
                    {projFiles.length}
                  </span>
                </div>
                <p className="text-[12px] text-[var(--pplx-ink-muted)] mt-1 line-clamp-1">
                  {projFiles.length > 0 ? projFiles[0].name : 'Tambahkan pengetahuan & teks'}
                </p>
              </button>
            </div>

            {/* Inline Instruksi Editor */}
            {editingInstructions && (
              <div className="rounded-2xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-surface)] p-4 space-y-3">
                <div className="text-[13px] font-semibold text-[var(--pplx-ink)]">
                  Instruksi proyek persisten
                </div>
                <textarea
                  rows={4}
                  value={instructionsDraft}
                  onChange={(e) => setInstructionsDraft(e.target.value)}
                  placeholder="Tuliskan gaya bahasa, format keluaran, atau aturan konteks untuk semua chat di proyek ini…"
                  className="w-full rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] p-3 text-[13.5px] text-[var(--pplx-ink)]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingInstructions(false)}
                    className="px-3.5 py-1.5 rounded-full text-[12.5px] text-[var(--pplx-ink-secondary)] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateProject(selectedProject.id, { systemPrompt: instructionsDraft.trim() });
                      setEditingInstructions(false);
                    }}
                    className="px-4 py-1.5 rounded-full bg-[var(--pplx-btn-dark)] text-white text-[12.5px] font-medium cursor-pointer"
                  >
                    Simpan instruksi
                  </button>
                </div>
              </div>
            )}

            {/* Quick Start Chat Inside Project */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const q = projectChatInput.trim();
                onSelectProject(selectedProject.id);
                onStartChatInProject(selectedProject.id, q || undefined);
                setProjectChatInput('');
              }}
              className="rounded-[22px] border border-[var(--pplx-border-strong)] bg-[var(--pplx-surface)] p-3 flex items-center gap-2 shadow-xs"
            >
              <input
                type="text"
                value={projectChatInput}
                onChange={(e) => setProjectChatInput(e.target.value)}
                placeholder={`Chat baru di ${selectedProject.name}…`}
                className="flex-1 min-w-0 bg-transparent px-2 text-[14px] text-[var(--pplx-ink)] placeholder:text-[var(--pplx-ink-muted)] focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Mulai chat di proyek"
                className="w-8 h-8 rounded-full bg-[var(--pplx-accent)] hover:bg-[var(--pplx-accent-hover)] text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <RuneArrowUpIcon className="w-4 h-4" />
              </button>
            </form>

            {/* Attached Files List */}
            {projFiles.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[13px] font-semibold text-[var(--pplx-ink-secondary)]">
                    File pengetahuan proyek
                  </h2>
                  <button
                    type="button"
                    onClick={() => setFilesSheetOpen(true)}
                    className="text-[12px] font-medium text-[var(--pplx-accent)] cursor-pointer"
                  >
                    + Tambah
                  </button>
                </div>
                <div className="space-y-2">
                  {projFiles.map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <RuneFileTextIcon className="w-4 h-4 text-[var(--pplx-accent)] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-medium text-[var(--pplx-ink)] truncate">
                            {f.name}
                          </div>
                          <div className="text-[11px] text-[var(--pplx-ink-muted)] font-pplx-mono">
                            {formatBytes(f.sizeBytes)} · {formatRelativeTime(f.createdAt)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateProject(selectedProject.id, {
                            files: projFiles.filter((item) => item.id !== f.id),
                          });
                        }}
                        aria-label={`Hapus ${f.name}`}
                        className="p-1.5 rounded-lg text-[var(--pplx-ink-muted)] hover:text-red-500 cursor-pointer"
                      >
                        <RuneTrashIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Threads linked to this project */}
            <section className="space-y-2.5">
              <h2 className="text-[13px] font-semibold text-[var(--pplx-ink-secondary)]">
                Percakapan dalam proyek ({projectSessions.length})
              </h2>
              {projectSessions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--pplx-border)] p-6 text-center text-[13px] text-[var(--pplx-ink-muted)]">
                  Belum ada chat di proyek ini. Mulai percakapan di kolom atas.
                </div>
              ) : (
                <div className="space-y-2">
                  {projectSessions.map((sess) => (
                    <button
                      key={sess.id}
                      type="button"
                      onClick={() => onOpenSession(sess.id)}
                      className="w-full flex items-center justify-between gap-3 rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] hover:bg-[var(--pplx-surface-soft)] px-4 py-3 text-left cursor-pointer"
                    >
                      <span className="text-[13.5px] font-medium text-[var(--pplx-ink)] truncate">
                        {sess.title}
                      </span>
                      <span className="text-[11.5px] text-[var(--pplx-ink-muted)] shrink-0">
                        {formatRelativeTime(sess.updatedAt)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>

        {/* File Proyek Bottom Sheet */}
        {filesSheetOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="File proyek"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
            onClick={() => setFilesSheetOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-[440px] rounded-t-[26px] sm:rounded-[24px] border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-5 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-semibold text-[var(--pplx-ink)]">File proyek</h3>
                <button
                  type="button"
                  onClick={() => setFilesSheetOpen(false)}
                  aria-label="Tutup"
                  className="p-1.5 rounded-full hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                >
                  <RuneXIcon className="w-4 h-4" />
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.json,.csv,.ts,.tsx,.js,.py"
                onChange={handleUploadProjectFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center gap-3 rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] hover:bg-[var(--pplx-surface-soft)] px-4 py-3.5 text-left cursor-pointer"
              >
                <RuneCloudUploadIcon className="w-5 h-5 text-[var(--pplx-accent)] shrink-0" />
                <div>
                  <div className="text-[14px] font-medium text-[var(--pplx-ink)]">
                    Unggah dari perangkat
                  </div>
                  <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                    Impor catatan teks, markdown, JSON, atau sumber kode
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFilesSheetOpen(false);
                  setNewDocTitle('');
                  setNewDocContent('');
                  setNewDocOpen(true);
                }}
                className="w-full flex items-center gap-3 rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] hover:bg-[var(--pplx-surface-soft)] px-4 py-3.5 text-left cursor-pointer"
              >
                <RuneFileTextIcon className="w-5 h-5 text-[var(--pplx-ink-secondary)] shrink-0" />
                <div>
                  <div className="text-[14px] font-medium text-[var(--pplx-ink)]">
                    Buat dokumen baru
                  </div>
                  <div className="text-[12px] text-[var(--pplx-ink-muted)]">
                    Tambahkan konten teks langsung ke proyek
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* Tambahkan Konten Teks Modal */}
        {newDocOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Tambahkan konten teks"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
            onClick={() => setNewDocOpen(false)}
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => {
                e.preventDefault();
                if (!newDocTitle.trim() || !newDocContent.trim()) return;
                const docFile: ProjectFileItem = {
                  id: `pfile-${Date.now()}`,
                  name: newDocTitle.trim().endsWith('.md') ? newDocTitle.trim() : `${newDocTitle.trim()}.md`,
                  mimeType: 'text/markdown',
                  sizeBytes: new Blob([newDocContent]).size,
                  content: newDocContent.trim(),
                  createdAt: new Date().toISOString(),
                };
                onUpdateProject(selectedProject.id, {
                  files: [docFile, ...(selectedProject.files || [])],
                });
                setNewDocOpen(false);
              }}
              className="w-full max-w-[460px] rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-5 shadow-2xl space-y-3.5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-semibold">Tambahkan konten teks</h3>
                <button type="button" onClick={() => setNewDocOpen(false)} className="p-1 cursor-pointer">
                  <RuneXIcon className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                required
                autoFocus
                value={newDocTitle}
                onChange={(e) => setNewDocTitle(e.target.value)}
                placeholder="Judul dokumen (mis. Spesifikasi API)"
                className="w-full h-10 rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-3 text-[13.5px]"
              />
              <textarea
                rows={6}
                required
                value={newDocContent}
                onChange={(e) => setNewDocContent(e.target.value)}
                placeholder="Tempel atau tulis konten teks proyek di sini…"
                className="w-full rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] p-3 text-[13.5px]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewDocOpen(false)}
                  className="px-4 py-1.5 rounded-full text-[13px] text-[var(--pplx-ink-secondary)] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-full bg-[var(--pplx-btn-dark)] text-white text-[13px] font-medium cursor-pointer"
                >
                  Simpan dokumen
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Edit Project Detail Modal */}
        {editMetaOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit detail proyek"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
            onClick={() => setEditMetaOpen(false)}
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => {
                e.preventDefault();
                if (!editMetaName.trim()) return;
                onUpdateProject(selectedProject.id, {
                  name: editMetaName.trim(),
                  description: editMetaDesc.trim(),
                });
                setEditMetaOpen(false);
              }}
              className="w-full max-w-[440px] rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-5 shadow-2xl space-y-3.5"
            >
              <h3 className="text-[16px] font-semibold">Edit detail proyek</h3>
              <input
                type="text"
                required
                value={editMetaName}
                onChange={(e) => setEditMetaName(e.target.value)}
                className="w-full h-10 rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-3 text-[14px]"
              />
              <textarea
                rows={3}
                value={editMetaDesc}
                onChange={(e) => setEditMetaDesc(e.target.value)}
                placeholder="Apa yang ingin Anda capai?"
                className="w-full rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] p-3 text-[13.5px]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditMetaOpen(false)}
                  className="px-4 py-1.5 rounded-full text-[13px] text-[var(--pplx-ink-secondary)] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-full bg-[var(--pplx-btn-dark)] text-white text-[13px] font-medium cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  /* Project List / Empty State */
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[var(--pplx-bg)] px-4 sm:px-8 py-6">
      <div className="max-w-[820px] mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.02em] text-[var(--pplx-ink)]">
            Proyek
          </h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className={`px-3 py-1.5 rounded-full text-[12px] font-medium border cursor-pointer ${
                showArchived
                  ? 'border-[var(--pplx-accent)] text-[var(--pplx-accent)] bg-[var(--pplx-accent-soft)]'
                  : 'border-[var(--pplx-border)] text-[var(--pplx-ink-secondary)]'
              }`}
            >
              {showArchived ? 'Lihat Aktif' : 'Arsip'}
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--pplx-ink)] text-[var(--pplx-bg)] text-[13px] font-medium hover:opacity-90 cursor-pointer shadow-xs"
            >
              <PplxIconPlus className="w-4 h-4" />
              <span>Proyek baru</span>
            </button>
          </div>
        </div>

        {projects.length === 0 ? (
          <div className="py-16 sm:py-24 flex flex-col items-center justify-center text-center space-y-4">
            <ClaudeProjectTabIcon className="w-14 h-14 text-[var(--pplx-ink-muted)]" />
            <p className="text-[14.5px] text-[var(--pplx-ink-secondary)] max-w-[340px] leading-relaxed">
              Buat proyek untuk mengelompokkan chat dengan perfelyniX&#39;s berdasarkan topik atau dokumen yang saling terkait.
            </p>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[var(--pplx-ink)] text-[var(--pplx-bg)] text-[13.5px] font-medium cursor-pointer"
            >
              <PplxIconPlus className="w-4 h-4" />
              <span>Proyek baru</span>
            </button>
          </div>
        ) : (
          <>
            <div className="relative">
              <PplxIconSearch className="w-4 h-4 text-[var(--pplx-ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari proyek…"
                className="w-full h-10 rounded-full border border-[var(--pplx-border)] bg-[var(--pplx-surface)] pl-10 pr-4 text-[13.5px] focus:outline-none focus:border-[var(--pplx-border-strong)]"
              />
            </div>

            {pinnedProjects.length > 0 && (
              <section className="space-y-2.5">
                <h2 className="text-[12.5px] font-semibold uppercase tracking-wide text-[var(--pplx-ink-muted)]">
                  Disematkan
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {pinnedProjects.map((proj) => (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => setSelectedDetailId(proj.id)}
                      className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] hover:border-[var(--pplx-border-strong)] p-4 text-left space-y-2 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-[14.5px] font-semibold text-[var(--pplx-ink)] truncate">
                          <PplxIconFolder className="w-4 h-4 text-[var(--pplx-accent)] shrink-0" />
                          <span className="truncate">{proj.name}</span>
                        </span>
                        <RunePinIcon className="w-3.5 h-3.5 text-[var(--pplx-accent)] shrink-0" />
                      </div>
                      <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] line-clamp-2">
                        {proj.description || proj.systemPrompt || 'Tidak ada deskripsi'}
                      </p>
                      <div className="text-[11px] text-[var(--pplx-ink-muted)]">
                        {formatRelativeTime(proj.updatedAt)} · {(proj.files || []).length} file
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-2.5">
              <h2 className="text-[12.5px] font-semibold uppercase tracking-wide text-[var(--pplx-ink-muted)]">
                {showArchived ? 'Proyek Diarsipkan' : 'Semua'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {regularProjects.map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => setSelectedDetailId(proj.id)}
                    className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] hover:border-[var(--pplx-border-strong)] p-4 text-left space-y-2 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-[14.5px] font-semibold text-[var(--pplx-ink)] truncate">
                        <PplxIconFolder className="w-4 h-4 text-[var(--pplx-ink-secondary)] shrink-0" />
                        <span className="truncate">{proj.name}</span>
                      </span>
                    </div>
                    <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] line-clamp-2">
                      {proj.description || proj.systemPrompt || 'Tidak ada deskripsi'}
                    </p>
                    <div className="text-[11px] text-[var(--pplx-ink-muted)]">
                      {formatRelativeTime(proj.updatedAt)} · {(proj.files || []).length} file
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
      </div>

      {/* Pembuatan Proyek Modal */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pembuatan proyek"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
          onClick={() => setCreateOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!createName.trim()) return;
              await onCreateProject(createName.trim(), createDesc.trim(), '');
              setCreateName('');
              setCreateDesc('');
              setCreateOpen(false);
            }}
            className="w-full sm:max-w-[460px] rounded-t-[26px] sm:rounded-[24px] border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Tutup"
                className="p-1.5 rounded-full hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
              >
                <RuneXIcon className="w-4 h-4" />
              </button>
              <h3 className="text-[16px] font-semibold text-[var(--pplx-ink)]">
                Pembuatan proyek
              </h3>
              <span className="w-7" />
            </div>

            <div className="space-y-3">
              <label className="block space-y-1.5">
                <span className="text-[13px] font-medium text-[var(--pplx-ink)]">
                  Apa yang Anda kerjakan?
                </span>
                <input
                  type="text"
                  required
                  autoFocus
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  placeholder="Beri nama proyek Anda"
                  className="w-full h-11 rounded-xl border border-[#3B82F6] bg-[var(--pplx-bg)] px-3.5 text-[14px] text-[var(--pplx-ink)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-[13px] font-medium text-[var(--pplx-ink)]">
                  Apa yang ingin Anda capai?
                </span>
                <textarea
                  rows={3}
                  value={createDesc}
                  onChange={(e) => setCreateDesc(e.target.value)}
                  placeholder="Jelaskan proyek, tujuan, atau topik Anda"
                  className="w-full rounded-xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] p-3.5 text-[14px] text-[var(--pplx-ink)] focus:outline-none"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={!createName.trim()}
              className="w-full h-11 rounded-full bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white text-[14px] font-medium cursor-pointer disabled:opacity-40"
            >
              Buat proyek
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                            CODE SANDBOX VIEW                               */
/* -------------------------------------------------------------------------- */

interface CodeActivityStep {
  id: string;
  tool: 'Grep' | 'Read' | 'Edit' | 'Exec';
  target: string;
  addedLines?: number;
  diffText?: string;
  output: string;
  timestamp: string;
}

export function CodeWorkspaceView({
  getAuthHeaders,
}: {
  getAuthHeaders: (extra?: Record<string, string>) => Promise<Record<string, string>>;
}) {
  const [commandInput, setCommandInput] = useState('');
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<CodeActivityStep[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runSandboxCommand = async (rawCmd: string, toolKind: CodeActivityStep['tool'] = 'Exec') => {
    const cmd = rawCmd.trim();
    if (!cmd || running) return;
    setRunning(true);
    setErrorMsg(null);
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/sandbox/exec', {
        method: 'POST',
        headers,
        body: JSON.stringify({ command: cmd }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        stdout?: string;
        stderr?: string;
        output?: string;
        error?: string;
        node?: string;
      };
      const out = (data.output || data.stdout || data.stderr || data.error || '').trim();
      if (!res.ok || data.ok === false) {
        setErrorMsg(data.error || out || 'Perintah sandbox gagal dieksekusi.');
      }
      const lineCount = out ? out.split(/\r?\n/).length : 0;
      setSteps((prev) => [
        {
          id: `code-${Date.now()}`,
          tool: toolKind,
          target: cmd,
          addedLines: lineCount,
          output: out || '(selesai tanpa keluaran teks)',
          timestamp: new Date().toISOString(),
        },
        ...prev,
      ]);
      setCommandInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Koneksi sandbox terputus.');
    } finally {
      setRunning(false);
    }
  };

  const quickPresets: Array<{ label: string; tool: CodeActivityStep['tool']; cmd: string }> = [
    { label: 'Inspeksi Direktori', tool: 'Read', cmd: 'ls -la' },
    { label: 'Direktori Kerja', tool: 'Read', cmd: 'pwd' },
    { label: 'Cek Versi Node', tool: 'Exec', cmd: 'node -v' },
    { label: 'Info Sistem', tool: 'Exec', cmd: 'uname -a' },
  ];

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[var(--pplx-bg)] overflow-hidden">
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-8 py-6">
        <div className="max-w-[820px] mx-auto space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-[24px] sm:text-[26px] font-semibold tracking-[-0.02em] text-[var(--pplx-ink)] flex items-center gap-2.5">
                <RuneTerminalIcon className="w-6 h-6 text-[var(--pplx-accent)]" />
                <span>Code</span>
              </h1>
              <p className="text-[13px] text-[var(--pplx-ink-secondary)] mt-0.5">
                Eksekusi perintah sandbox jarak jauh, inspeksi file, dan diff perubahan secara real-time.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-500 text-[11.5px] font-pplx-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Superserve Sandbox</span>
            </span>
          </div>

          {/* Preset Bar */}
          <div className="flex flex-wrap items-center gap-2">
            {quickPresets.map((p) => (
              <button
                key={p.cmd}
                type="button"
                disabled={running}
                onClick={() => void runSandboxCommand(p.cmd, p.tool)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--pplx-border)] bg-[var(--pplx-surface)] hover:bg-[var(--pplx-surface-soft)] text-[12px] font-medium text-[var(--pplx-ink)] cursor-pointer disabled:opacity-50"
              >
                <RunePlayIcon className="w-3 h-3 text-[var(--pplx-accent)]" />
                <span>{p.label}</span>
              </button>
            ))}
          </div>

          {/* Command Prompt Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSandboxCommand(commandInput, 'Exec');
            }}
            className="rounded-2xl border border-[var(--pplx-border-strong)] bg-[var(--pplx-surface)] p-3 flex items-center gap-2.5"
          >
            <RuneCodeIcon className="w-4 h-4 text-[var(--pplx-accent)] shrink-0 ml-1" />
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder="Jalankan perintah shell di Superserve Sandbox (mis. ls -la, cat package.json)…"
              className="flex-1 min-w-0 bg-transparent font-pplx-mono text-[13px] text-[var(--pplx-ink)] placeholder:text-[var(--pplx-ink-muted)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!commandInput.trim() || running}
              className="px-4 py-1.5 rounded-full bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white text-[12.5px] font-medium cursor-pointer disabled:opacity-45 shrink-0"
            >
              {running ? 'Menjalankan…' : 'Jalankan'}
            </button>
          </form>

          {errorMsg && (
            <div className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-2.5 text-[12.5px] text-red-400">
              {errorMsg}
            </div>
          )}

          {/* Activity Steps & Diff Feed */}
          {steps.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--pplx-border)] p-10 text-center space-y-2">
              <RuneTerminalIcon className="w-8 h-8 text-[var(--pplx-ink-muted)] mx-auto" />
              <div className="text-[14px] font-medium text-[var(--pplx-ink)]">
                Siap terhubung ke sandbox Anda
              </div>
              <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] max-w-md mx-auto">
                Klik salah satu tombol inspeksi di atas atau ketik perintah shell untuk membaca status repositori langsung dari server sandbox.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {steps.map((step) => (
                <article
                  key={step.id}
                  className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] overflow-hidden"
                >
                  <div className="px-4 py-2.5 border-b border-[var(--pplx-border)] flex items-center justify-between gap-2 bg-[var(--pplx-surface-soft)]/50">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-2 py-0.5 rounded bg-[var(--pplx-pill)] font-pplx-mono text-[11px] font-semibold text-[var(--pplx-ink)]">
                        {step.tool}
                      </span>
                      <span className="font-pplx-mono text-[12.5px] text-[var(--pplx-ink)] truncate">
                        {step.target}
                      </span>
                    </div>
                    {typeof step.addedLines === 'number' && step.addedLines > 0 && (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-500 font-pplx-mono text-[11px] font-semibold shrink-0">
                        +{step.addedLines}
                      </span>
                    )}
                  </div>
                  <pre className="p-4 text-[12px] font-pplx-mono text-[var(--pplx-ink-secondary)] overflow-x-auto leading-relaxed whitespace-pre-wrap">
                    {step.output}
                  </pre>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                         ARTEFAK LIST + FULL VIEWER                         */
/* -------------------------------------------------------------------------- */

interface ClaudeArtifactsViewProps {
  artifacts: ArtifactItem[];
  storageStatus: StorageQuotaStatus | null;
  quotaAlert?: string | null;
  onDismissQuotaAlert?: () => void;
  onUploadArtifact: (input: {
    title: string;
    kind: ArtifactItem['kind'];
    content: string;
  }) => Promise<boolean | ArtifactItem | null>;
  onUpdateArtifactMeta: (
    id: string,
    patch: { comments?: ArtifactCommentItem[]; lastOpenedAt?: string }
  ) => Promise<void> | void;
  onDeleteArtifact?: (id: string) => Promise<void> | void;
  onOpenPlans?: () => void;
  onOpenChatWithArtifact?: (sessionId?: string, prompt?: string) => void;
  userName?: string;
}

export function ClaudeArtifactsView({
  artifacts,
  storageStatus,
  quotaAlert,
  onDismissQuotaAlert,
  onUploadArtifact,
  onUpdateArtifactMeta,
  onDeleteArtifact,
  onOpenPlans,
  onOpenChatWithArtifact,
  userName = 'Anda',
}: ClaudeArtifactsViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createPrompt, setCreatePrompt] = useState('');
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const uploadRef = useRef<HTMLInputElement | null>(null);

  const selectedArtifact = useMemo(
    () => artifacts.find((a) => a.id === selectedId) || null,
    [artifacts, selectedId]
  );

  const openArtifact = (art: ArtifactItem) => {
    setSelectedId(art.id);
    setCommentsOpen(false);
    setExportOpen(false);
    setMenuOpen(false);
    void onUpdateArtifactMeta(art.id, { lastOpenedAt: new Date().toISOString() });
  };

  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleUploadLocalFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const isSvg = file.name.toLowerCase().endsWith('.svg') && text.includes('<svg');
      const isCode = /\.(ts|tsx|js|jsx|py|html|css|json)$/i.test(file.name);
      await onUploadArtifact({
        title: file.name,
        kind: isSvg ? 'diagram' : isCode ? 'code' : 'document',
        content: text,
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  /* Full Viewer matching Screenshot 071444 / 071603 */
  if (selectedArtifact) {
    const comments = selectedArtifact.comments || [];
    return (
      <div className="flex-1 min-h-0 flex flex-col bg-[var(--pplx-bg)] overflow-hidden">
        <header className="shrink-0 h-14 px-4 sm:px-6 flex items-center justify-between gap-3 border-b border-[var(--pplx-border)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              aria-label="Kembali ke Artefak"
              className="p-2 -ml-1 rounded-full hover:bg-[var(--pplx-surface-soft)] cursor-pointer shrink-0"
            >
              <RuneArrowLeftIcon className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-[15px] font-semibold text-[var(--pplx-ink)] truncate">
                {selectedArtifact.title}
              </h1>
              <div className="text-[11px] text-[var(--pplx-ink-muted)]">
                Hanya Anda · {selectedArtifact.kind.toUpperCase()}
              </div>
            </div>
          </div>

          <div className="relative flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setCommentsOpen((v) => !v)}
              aria-label="Komentar"
              className="relative p-2 rounded-full hover:bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)] cursor-pointer"
            >
              <RuneMessageSquareIcon className="w-4 h-4" />
              {comments.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[var(--pplx-accent)] text-white text-[10px] font-semibold flex items-center justify-center">
                  {comments.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setExportOpen(true)}
              aria-label="Ekspor artefak"
              className="p-2 rounded-full hover:bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)] cursor-pointer"
            >
              <RuneShareIcon className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Opsi artefak"
              className="p-2 rounded-full hover:bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)] cursor-pointer"
            >
              <PplxIconDots className="w-4 h-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-11 z-40 w-48 rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-xl p-1.5 space-y-0.5">
                {onOpenChatWithArtifact && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenChatWithArtifact(selectedArtifact.sessionId);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                  >
                    <RuneMessageSquareIcon className="w-3.5 h-3.5" />
                    <span>Buka chat</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const html = formatArtifactAsHtml(selectedArtifact);
                    const blob = new Blob([html], { type: 'text/html' });
                    const url = URL.createObjectURL(blob);
                    triggerDownload(`${selectedArtifact.title}.html`, html, 'text/html');
                    URL.revokeObjectURL(url);
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                >
                  <RuneExternalLinkIcon className="w-3.5 h-3.5" />
                  <span>Unduh tampilan web</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(
                      `${window.location.origin}/?artifact=${encodeURIComponent(selectedArtifact.id)}`
                    );
                    setCopiedLink(true);
                    setMenuOpen(false);
                    window.setTimeout(() => setCopiedLink(false), 1800);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                >
                  <RuneCopyIcon className="w-3.5 h-3.5" />
                  <span>{copiedLink ? 'Tautan disalin' : 'Salin tautan'}</span>
                </button>
                {onDeleteArtifact && (
                  <button
                    type="button"
                    onClick={() => {
                      void onDeleteArtifact(selectedArtifact.id);
                      setMenuOpen(false);
                      setSelectedId(null);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] text-red-500 hover:bg-red-500/10 cursor-pointer"
                  >
                    <RuneTrashIcon className="w-3.5 h-3.5" />
                    <span>Hapus artefak</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </header>

        <div className="flex-1 min-h-0 flex overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-8">
            <div className="max-w-[820px] mx-auto rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-5 sm:p-8">
              {selectedArtifact.kind === 'diagram' &&
              selectedArtifact.content.trim().startsWith('<svg') ? (
                <div
                  className="overflow-x-auto bg-[#fcfcf9] rounded-xl p-4"
                  dangerouslySetInnerHTML={{ __html: selectedArtifact.content }}
                />
              ) : selectedArtifact.kind === 'code' ? (
                <pre className="font-pplx-mono text-[13px] text-[var(--pplx-ink)] overflow-x-auto whitespace-pre-wrap leading-relaxed">
                  {selectedArtifact.content}
                </pre>
              ) : (
                <div className="pplx-prose">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {selectedArtifact.content}
                  </ReactMarkdown>
                </div>
              )}
            </div>
          </div>

          {/* Slide-over Comments Sheet */}
          {commentsOpen && (
            <aside className="w-full sm:w-[320px] shrink-0 border-l border-[var(--pplx-border)] bg-[var(--pplx-surface)] flex flex-col">
              <div className="px-4 py-3 border-b border-[var(--pplx-border)] flex items-center justify-between">
                <span className="text-[14px] font-semibold">Komentar ({comments.length})</span>
                <button type="button" onClick={() => setCommentsOpen(false)} className="p-1 cursor-pointer">
                  <RuneXIcon className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-2.5">
                {comments.length === 0 ? (
                  <p className="text-[12.5px] text-[var(--pplx-ink-muted)] text-center py-6">
                    Belum ada komentar pada artefak ini.
                  </p>
                ) : (
                  comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] text-[var(--pplx-ink-muted)]">
                        <span className="font-semibold text-[var(--pplx-ink)]">{c.authorName}</span>
                        <span>{formatRelativeTime(c.createdAt)}</span>
                      </div>
                      <p className="text-[13px] text-[var(--pplx-ink-secondary)]">{c.text}</p>
                    </div>
                  ))
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const text = commentText.trim();
                  if (!text) return;
                  const nextComment: ArtifactCommentItem = {
                    id: `cmt-${Date.now()}`,
                    authorName: userName,
                    text,
                    createdAt: new Date().toISOString(),
                  };
                  void onUpdateArtifactMeta(selectedArtifact.id, {
                    comments: [...comments, nextComment],
                  });
                  setCommentText('');
                }}
                className="p-3 border-t border-[var(--pplx-border)] flex gap-2"
              >
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Tulis catatan komentar…"
                  className="flex-1 min-w-0 h-9 rounded-full border border-[var(--pplx-border-strong)] bg-[var(--pplx-bg)] px-3.5 text-[13px]"
                />
                <button
                  type="submit"
                  disabled={!commentText.trim()}
                  className="px-3.5 h-9 rounded-full bg-[var(--pplx-btn-dark)] text-white text-[12.5px] font-medium cursor-pointer disabled:opacity-45"
                >
                  Kirim
                </button>
              </form>
            </aside>
          )}
        </div>

        {/* Export Bottom Sheet */}
        {exportOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Ekspor artefak"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
            onClick={() => setExportOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-[400px] rounded-t-[26px] sm:rounded-[24px] border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-5 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-semibold">Ekspor Artefak</h3>
                <button type="button" onClick={() => setExportOpen(false)} className="p-1 cursor-pointer">
                  <RuneXIcon className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerDownload(
                    `${selectedArtifact.title}.html`,
                    formatArtifactAsHtml(selectedArtifact),
                    'text/html'
                  );
                  setExportOpen(false);
                }}
                className="w-full flex items-center justify-between rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] hover:bg-[var(--pplx-surface-soft)] px-4 py-3 text-left cursor-pointer"
              >
                <span className="text-[14px] font-medium">Unduh sebagai HTML Mandiri</span>
                <span className="font-pplx-mono text-[11px] text-[var(--pplx-ink-muted)]">.html</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerDownload(
                    `${selectedArtifact.title}.md`,
                    formatArtifactAsMarkdown(selectedArtifact),
                    'text/markdown'
                  );
                  setExportOpen(false);
                }}
                className="w-full flex items-center justify-between rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-bg)] hover:bg-[var(--pplx-surface-soft)] px-4 py-3 text-left cursor-pointer"
              >
                <span className="text-[14px] font-medium">Unduh sebagai Markdown</span>
                <span className="font-pplx-mono text-[11px] text-[var(--pplx-ink-muted)]">.md</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* Artifact List View matching Screenshot 071444 */
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[var(--pplx-bg)] px-4 sm:px-8 py-6">
      <div className="max-w-[820px] mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.02em] text-[var(--pplx-ink)]">
              Artefak
            </h1>
            <p className="text-[12.5px] text-[var(--pplx-ink-muted)] mt-0.5">
              {storageStatus
                ? `${formatBytes(storageStatus.usedBytes)} / ${formatBytes(storageStatus.quotaBytes)} terpakai`
                : '512 MB Cloud Vault'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={uploadRef}
              type="file"
              accept=".txt,.md,.svg,.html,.ts,.tsx,.js,.json"
              onChange={handleUploadLocalFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => uploadRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--pplx-border-strong)] bg-[var(--pplx-surface)] text-[12.5px] font-medium hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
            >
              <RuneCloudUploadIcon className="w-4 h-4 text-[var(--pplx-accent)]" />
              <span>Unggah</span>
            </button>
            {onOpenPlans && storageStatus && storageStatus.percentUsed >= 85 && (
              <button
                type="button"
                onClick={onOpenPlans}
                className="px-3.5 py-2 rounded-full bg-[var(--pplx-btn-dark)] text-white text-[12.5px] font-medium cursor-pointer"
              >
                Upgrade
              </button>
            )}
          </div>
        </div>

        {quotaAlert && (
          <div className="rounded-2xl border border-amber-400/50 bg-amber-500/10 p-4 flex items-center justify-between gap-3 text-[13px]">
            <span>{quotaAlert}</span>
            {onDismissQuotaAlert && (
              <button type="button" onClick={onDismissQuotaAlert} className="font-medium underline cursor-pointer">
                Tutup
              </button>
            )}
          </div>
        )}

        {/* Buat sesuatu quick launcher */}
        {onOpenChatWithArtifact && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!createPrompt.trim()) return;
              onOpenChatWithArtifact(undefined, createPrompt.trim());
              setCreatePrompt('');
            }}
            className="rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] p-3 flex items-center gap-2.5"
          >
            <RuneSparklesIcon className="w-4 h-4 text-[var(--pplx-accent)] shrink-0 ml-1" />
            <input
              type="text"
              value={createPrompt}
              onChange={(e) => setCreatePrompt(e.target.value)}
              placeholder="Buat sesuatu (mis. Buat kalkulator investasi interaktif atau diagram arsitektur)…"
              className="flex-1 min-w-0 bg-transparent text-[13.5px] text-[var(--pplx-ink)] placeholder:text-[var(--pplx-ink-muted)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!createPrompt.trim()}
              className="px-4 py-1.5 rounded-full bg-[var(--pplx-ink)] text-[var(--pplx-bg)] text-[12.5px] font-medium cursor-pointer disabled:opacity-40 shrink-0"
            >
              Buat
            </button>
          </form>
        )}

        {artifacts.length === 0 ? (
          <div className="py-16 flex flex-col items-center text-center space-y-3">
            <ClaudeArtifactTabIcon className="w-12 h-12 text-[var(--pplx-ink-muted)]" />
            <div className="text-[15px] font-medium text-[var(--pplx-ink)]">
              Belum ada artefak tersimpan
            </div>
            <p className="text-[13px] text-[var(--pplx-ink-secondary)] max-w-[340px]">
              Simpan diagram, kode, atau dokumen dari percakapan perfelyniX&#39;s untuk membukanya, memberi komentar, dan mengekspornya di sini.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {artifacts.map((art) => (
              <button
                key={art.id}
                type="button"
                onClick={() => openArtifact(art)}
                className="w-full flex items-center justify-between gap-4 rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] hover:border-[var(--pplx-border-strong)] px-4 py-3.5 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)] flex items-center justify-center shrink-0">
                    <ClaudeArtifactTabIcon className="w-5 h-5" active />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold text-[var(--pplx-ink)] truncate">
                      {art.title}
                    </div>
                    <div className="flex items-center gap-2 text-[12px] text-[var(--pplx-ink-muted)] mt-0.5">
                      <span>Hanya Anda</span>
                      <span>·</span>
                      <span>Dibuka {formatRelativeTime(art.lastOpenedAt || art.updatedAt)}</span>
                      {art.comments && art.comments.length > 0 && (
                        <>
                          <span>·</span>
                          <span>{art.comments.length} komentar</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[var(--pplx-surface-soft)] font-pplx-mono text-[11px] uppercase text-[var(--pplx-ink-secondary)] shrink-0">
                  {art.kind}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
