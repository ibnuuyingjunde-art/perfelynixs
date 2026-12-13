import React, { useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import { AnimatePresence, motion } from 'motion/react';
import { ModelPicker, type PickerCapability, type PickerModel } from '@/components/ui/model-picker';
import {
  classifyAttachmentKind,
  CONNECTORS,
  convertLongTextToTxtAttachment,
  detectComposerTrigger,
  detectLongTextThreshold,
  detectPastedImageUrl,
  formatBytes,
  isReadableProjectTextFile,
  shouldSkipArchiveEntry,
  summarizeExtractedProjectPayload,
} from '../lib/perplexity-utils';
import type {
  AttachedFile,
  CapabilityId,
  ComputerEffort,
  ConnectorId,
  ModelId,
  PluginItem,
  ProjectItem,
  SearchMode,
} from '../types/perplexity';
import { ContextMeter } from './BenchoBlocks';
import {
  ProviderLogoIcon,
  PplxIconChevronDown,
  PplxIconCompass as Telescope,
  PplxIconComputer,
  PplxIconEffortGrid,
  PplxIconFolder,
  PplxIconMicrophone,
  PplxIconPlug,
  PplxIconPlusLarge,
  PplxIconSearch,
  RuneArchiveIcon as Archive,
  RuneArrowUpIcon as ArrowUp,
  RuneArrowUpRightIcon as ArrowUpRight,
  RuneCheckIcon as Check,
  RuneChevronRightIcon as ChevronRight,
  RuneCloudUploadIcon as Upload,
  RuneCodeXmlIcon as FileCode2,
  RuneCpuIcon as Cpu,
  RuneFileTextIcon as FileText,
  RuneFilmIcon as Film,
  RuneFolderOpenIcon as FolderOpen,
  RuneGlobeIcon as Globe,
  RuneImageIcon as ImageIcon,
  RuneLayers2Icon as Layers,
  RuneLightbulbIcon as Brain,
  RuneMicOffIcon as MicOff,
  RunePaperclipIcon as Paperclip,
  RuneServerIcon as HardDrive,
  RuneSparklesIcon as Sparkles,
  RuneSquareStopIcon as Square,
  RuneXIcon as X,
  RuneZapIcon as Zap,
  VoiceWaveformIcon,
} from './PerplexityIcons';

const PICKER_MODELS: PickerModel[] = [
  {
    id: 'best',
    name: "perfelyniX's Auto",
    provider: "perfelyniX's",
    icon: <ProviderLogoIcon provider="perfelynix" modelId="best" className="size-3.5" />,
    description: 'Adaptive routing across speed, deep reasoning & multimodal tools',
    speed: 4,
    intelligence: 5,
  },
  {
    id: 'lynix-swift',
    name: 'LYNIX Swift 4.1',
    provider: "perfelyniX's",
    icon: <ProviderLogoIcon provider="perfelynix" modelId="lynix-swift" className="size-3.5" />,
    description: 'High-speed reasoning, math & code synthesis',
    speed: 5,
    intelligence: 5,
  },
  {
    id: 'lynix-core',
    name: 'LYNIX Core 5.3',
    provider: "perfelyniX's",
    icon: <ProviderLogoIcon provider="perfelynix" modelId="lynix-core" className="size-3.5" />,
    description: 'Deep analytical reasoning & structured synthesis',
    speed: 3,
    intelligence: 5,
  },
  {
    id: 'lynix-instant',
    name: 'LYNIX Instant',
    provider: "perfelyniX's",
    icon: <ProviderLogoIcon provider="perfelynix" modelId="lynix-instant" className="size-3.5" />,
    description: 'Low-latency grounded web answers',
    speed: 5,
    intelligence: 3,
  },
  {
    id: 'lynix-balanced',
    name: 'LYNIX Balanced',
    provider: "perfelyniX's",
    icon: <ProviderLogoIcon provider="perfelynix" modelId="lynix-balanced" className="size-3.5" />,
    description: 'Balanced speed, synthesis & multimodal vision',
    speed: 4,
    intelligence: 4,
  },
  {
    id: 'lynix-deep',
    name: 'LYNIX Deep Pro',
    provider: "perfelyniX's",
    icon: <ProviderLogoIcon provider="perfelynix" modelId="lynix-deep" className="size-3.5" />,
    description: 'Extended multi-step architectural reasoning',
    speed: 3,
    intelligence: 5,
  },
];

const PICKER_CAPABILITIES: Array<PickerCapability & { id: CapabilityId }> = [
  { id: 'auto', label: 'Standard', shortLabel: 'Auto', desc: 'Adaptive search, tools & balanced response speed' },
  { id: 'deep-research', label: 'Deep Research', shortLabel: 'Deep', desc: 'Multi-angle web verification & long cited brief' },
  { id: 'model-council', label: 'Model Council', shortLabel: 'Council', desc: 'Multi-perspective analytical cross-examination' },
];

const EFFORT_OPTIONS: Array<{
  id: ComputerEffort;
  label: string;
  desc: string;
  engineLabel: string;
}> = [
  { id: 'light', label: 'Light', desc: 'Straightforward, everyday tasks.', engineLabel: 'Fast' },
  { id: 'standard', label: 'Standard', desc: 'Balanced research, analysis & structured deliverables.', engineLabel: 'Pro' },
  { id: 'max', label: 'Max', desc: 'Deep multi-step reasoning, architecture & diagrams.', engineLabel: 'Max' },
];

interface SlashModeOption {
  id: string;
  command: string;
  label: string;
  description: string;
  mode?: SearchMode;
  capability?: CapabilityId;
  prefix?: string;
}

const SLASH_MODES: SlashModeOption[] = [
  { id: 'search', command: '/search', label: 'Search', description: 'Fast web-grounded cited answer', mode: 'search' },
  { id: 'computer', command: '/computer', label: 'Computer', description: 'Build deliverables, specs, and workflows', mode: 'computer' },
  { id: 'deep', command: '/deep', label: 'Deep Research', description: 'In-depth multi-angle synthesis', mode: 'search', capability: 'deep-research' },
  { id: 'council', command: '/council', label: 'Model Council', description: 'Compare perspectives across reasoning angles', mode: 'search', capability: 'model-council' },
  { id: 'diagram', command: '/diagram', label: 'Diagram', description: 'Generate an editorial schematic SVG diagram', mode: 'computer', prefix: 'Create a system diagram for: ' },
];

const SEARCH_PLACEHOLDERS = [
  "Tanya perfelyniX's",
  'Ketik @ untuk konektor',
  'Ketik / untuk mode pencarian',
];

interface SearchComposerProps {
  value: string;
  onChange: (val: string) => void;
  onSubmit: (options?: { keepAsPlainText?: boolean }) => void;
  onStop?: () => void;
  isStreaming?: boolean;
  mode: SearchMode;
  onModeChange: (mode: SearchMode) => void;
  model: ModelId;
  onModelChange: (model: ModelId) => void;
  capability?: CapabilityId;
  onCapabilityChange?: (cap: CapabilityId) => void;
  effort?: ComputerEffort;
  onEffortChange?: (effort: ComputerEffort) => void;
  incognito?: boolean;
  hideModeSwitch?: boolean;
  connector: ConnectorId | null;
  onConnectorChange: (c: ConnectorId | null) => void;
  attachments: AttachedFile[];
  onAttachmentsChange: (files: AttachedFile[]) => void;
  projects: ProjectItem[];
  activeProjectId: string | null;
  onSelectProject: (id: string | null) => void;
  onOpenCreateProject?: () => void;
  plugins: PluginItem[];
  onTogglePlugin: (id: string) => void;
  onOpenPlans: () => void;
  onOpenVoiceMode: () => void;
  dictationLang?: string;
  onOpenVoiceSetup?: () => void;
  onOpenPlugins?: () => void;
  isAuthenticated?: boolean;
  onRequireAuth?: (featureName: string) => void;
  compact?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
}

export function SearchComposer({
  value,
  onChange,
  onSubmit,
  onStop,
  isStreaming = false,
  mode,
  onModeChange,
  model,
  onModelChange,
  capability = 'auto',
  onCapabilityChange,
  effort = 'light',
  onEffortChange,
  incognito = false,
  hideModeSwitch = false,
  connector,
  onConnectorChange,
  attachments,
  onAttachmentsChange,
  projects,
  activeProjectId,
  onSelectProject,
  onOpenCreateProject,
  plugins,
  onTogglePlugin,
  onOpenPlans,
  onOpenVoiceMode,
  dictationLang = 'id-ID',
  onOpenVoiceSetup,
  onOpenPlugins,
  isAuthenticated = false,
  onRequireAuth,
  compact = false,
  placeholder,
  autoFocus = false,
  inputRef: externalInputRef,
}: SearchComposerProps) {
  const internalRef = useRef<HTMLTextAreaElement>(null);
  const textareaRef = externalInputRef || internalRef;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [plusOpen, setPlusOpen] = useState(false);
  const [plusPane, setPlusPane] = useState<
    'photo' | 'video' | 'folder' | 'zip' | 'files' | 'cloud' | 'plugins' | 'projects' | 'deep' | 'council' | 'skills'
  >('photo');
  const [modelOpen, setModelOpen] = useState(false);
  const [shelfPopover, setShelfPopover] = useState<'project' | 'plugins' | null>(null);
  const [isDictating, setIsDictating] = useState(false);
  const [dictationError, setDictationError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [cursorPos, setCursorPos] = useState(0);
  const [menuActiveIndex, setMenuActiveIndex] = useState(0);
  const [dismissedTrigger, setDismissedTrigger] = useState(false);
  const [keepRawLongText, setKeepRawLongText] = useState(false);

  const recognitionRef = useRef<unknown>(null);

  const longTextInfo = useMemo(() => detectLongTextThreshold(value), [value]);

  useEffect(() => {
    if (!longTextInfo.isOverThreshold && keepRawLongText) {
      setKeepRawLongText(false);
    }
  }, [longTextInfo.isOverThreshold, keepRawLongText]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPlaceholderIndex((i) => (i + 1) % SEARCH_PLACEHOLDERS.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onDocMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setPlusOpen(false);
        setModelOpen(false);
        setShelfPopover(null);
        setDismissedTrigger(true);
      }
    };
    const onDocKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPlusOpen(false);
        setModelOpen(false);
        setShelfPopover(null);
        setDismissedTrigger(true);
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    document.addEventListener('keydown', onDocKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      document.removeEventListener('keydown', onDocKeyDown);
    };
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(200, Math.max(compact ? 40 : 48, el.scrollHeight));
    el.style.height = `${nextHeight}px`;
  }, [value, compact, textareaRef]);

  const triggerMatch = useMemo(() => {
    if (dismissedTrigger) return null;
    return detectComposerTrigger(value, cursorPos);
  }, [value, cursorPos, dismissedTrigger]);

  const filteredConnectors = useMemo(() => {
    if (!triggerMatch || triggerMatch.type !== 'connector') return [];
    const q = triggerMatch.query;
    return CONNECTORS.filter(
      (c) => c.label.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)
    );
  }, [triggerMatch]);

  const filteredSlashModes = useMemo(() => {
    if (!triggerMatch || triggerMatch.type !== 'slash') return [];
    const q = triggerMatch.query;
    return SLASH_MODES.filter(
      (m) => m.label.toLowerCase().includes(q) || m.command.toLowerCase().includes(`/${q}`)
    );
  }, [triggerMatch]);

  const activeMenuItemsCount =
    triggerMatch?.type === 'connector'
      ? filteredConnectors.length
      : triggerMatch?.type === 'slash'
      ? filteredSlashModes.length
      : 0;

  useEffect(() => {
    setMenuActiveIndex(0);
  }, [triggerMatch?.type, triggerMatch?.query]);

  const applyConnectorSelection = (selectedId: ConnectorId) => {
    if (!triggerMatch) return;
    const before = value.slice(0, triggerMatch.startIndex);
    const after = value.slice(cursorPos);
    const nextText = `${before}${after}`.replace(/^\s+/, '');
    onChange(nextText);
    onConnectorChange(selectedId);
    setDismissedTrigger(true);
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const applySlashSelection = (item: SlashModeOption) => {
    if (!triggerMatch) return;
    const before = value.slice(0, triggerMatch.startIndex);
    const after = value.slice(cursorPos);
    const combined = `${before}${item.prefix || ''}${after}`.replace(/^\s+/, '');
    onChange(combined);
    if (item.mode) onModeChange(item.mode);
    if (item.capability) onCapabilityChange?.(item.capability);
    setDismissedTrigger(true);
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const processZipFile = async (file: File): Promise<AttachedFile> => {
    const id = `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const buf = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(buf);
    const allPaths: string[] = [];
    const excerpts: Array<{ path: string; content: string }> = [];

    const entries = Object.values(zip.files).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (entry.dir) continue;
      if (shouldSkipArchiveEntry(entry.name)) continue;
      allPaths.push(entry.name);
      if (excerpts.length < 22 && isReadableProjectTextFile(entry.name)) {
        try {
          const text = await entry.async('string');
          if (text && !text.includes('\u0000')) {
            excerpts.push({ path: entry.name, content: text });
          }
        } catch {
          // ignore unreadable archive entry
        }
      }
    }

    const textContent = summarizeExtractedProjectPayload({
      rootName: file.name,
      allPaths,
      excerpts,
      maxTotalChars: 22000,
    });

    return {
      id,
      name: file.name,
      mimeType: 'application/zip',
      size: file.size,
      kind: 'zip',
      fileCount: allPaths.length,
      entryPaths: allPaths.slice(0, 60),
      lineCount: textContent.split(/\r?\n/).length,
      charCount: textContent.length,
      textContent,
    };
  };

  const handleZipInput = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    const MAX_FILES = 6;
    const MAX_ZIP_BYTES = 25 * 1024 * 1024;
    const remainingSlots = Math.max(0, MAX_FILES - attachments.length);
    if (remainingSlots === 0) {
      setUploadError(`Maksimal ${MAX_FILES} lampiran per pesan.`);
      return;
    }
    const parsed: AttachedFile[] = [];
    const errors: string[] = [];
    for (const file of Array.from(files).slice(0, remainingSlots)) {
      if (file.size > MAX_ZIP_BYTES) {
        errors.push(`"${file.name}" melebihi batas 25 MB.`);
        continue;
      }
      try {
        parsed.push(await processZipFile(file));
      } catch {
        errors.push(`Gagal mengekstrak arsip "${file.name}".`);
      }
    }
    if (errors.length > 0) setUploadError(errors.join(' '));
    if (parsed.length > 0) {
      onAttachmentsChange([...attachments, ...parsed].slice(0, MAX_FILES));
    }
    if (zipInputRef.current) zipInputRef.current.value = '';
    setPlusOpen(false);
  };

  const handleFolderInput = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    const MAX_FILES = 6;
    if (attachments.length >= MAX_FILES) {
      setUploadError(`Maksimal ${MAX_FILES} lampiran per pesan.`);
      return;
    }

    const rawList = Array.from(files);
    const firstRel =
      (rawList[0] as File & { webkitRelativePath?: string }).webkitRelativePath || rawList[0].name;
    const rootName = firstRel.includes('/') ? firstRel.split('/')[0] : 'Folder Proyek';

    const allPaths: string[] = [];
    const excerpts: Array<{ path: string; content: string }> = [];
    let totalBytes = 0;

    const sorted = rawList.sort((a, b) => {
      const pa = (a as File & { webkitRelativePath?: string }).webkitRelativePath || a.name;
      const pb = (b as File & { webkitRelativePath?: string }).webkitRelativePath || b.name;
      return pa.localeCompare(pb);
    });

    for (const file of sorted) {
      const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      if (shouldSkipArchiveEntry(rel)) continue;
      allPaths.push(rel);
      totalBytes += file.size;
      if (excerpts.length < 24 && file.size <= 300 * 1024 && isReadableProjectTextFile(rel)) {
        try {
          const txt = await file.text();
          if (txt && !txt.includes('\u0000')) {
            excerpts.push({ path: rel, content: txt });
          }
        } catch {
          // skip unreadable file
        }
      }
    }

    if (allPaths.length === 0) {
      setUploadError('Folder kosong atau hanya berisi file biner/terabaikan.');
      if (folderInputRef.current) folderInputRef.current.value = '';
      return;
    }

    const textContent = summarizeExtractedProjectPayload({
      rootName,
      allPaths,
      excerpts,
      maxTotalChars: 22000,
    });

    const folderAttachment: AttachedFile = {
      id: `folder-${rootName}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: rootName,
      mimeType: 'inode/directory',
      size: totalBytes,
      kind: 'folder',
      fileCount: allPaths.length,
      entryPaths: allPaths.slice(0, 60),
      lineCount: textContent.split(/\r?\n/).length,
      charCount: textContent.length,
      textContent,
    };

    onAttachmentsChange([...attachments, folderAttachment].slice(0, MAX_FILES));
    if (folderInputRef.current) folderInputRef.current.value = '';
    setPlusOpen(false);
  };

  const handleFileInput = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    const MAX_FILES = 6;
    const MAX_MEDIA_BYTES = 15 * 1024 * 1024;
    const MAX_TEXT_BYTES = 6 * 1024 * 1024;
    const ALLOWED_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|svg|mp4|webm|mov|m4v|pdf|txt|md|markdown|csv|json|ts|tsx|js|jsx|py|html|css|yml|yaml|xml|sql|sh|zip)$/i;
    const BLOCKED_EXT_RE = /\.(exe|dll|bat|cmd|msi|dmg|pkg|deb|rpm|rar|7z|tar|gz|iso|bin)$/i;

    const remainingSlots = Math.max(0, MAX_FILES - attachments.length);
    if (remainingSlots === 0) {
      setUploadError(`Maksimal ${MAX_FILES} lampiran per pesan.`);
      return;
    }

    const parsed: AttachedFile[] = [];
    const errors: string[] = [];

    for (const file of Array.from(files).slice(0, remainingSlots)) {
      const lowerName = (file.name || '').toLowerCase();
      if (lowerName.endsWith('.zip') || file.type === 'application/zip' || file.type === 'application/x-zip-compressed') {
        if (file.size > 25 * 1024 * 1024) {
          errors.push(`"${file.name}" melebihi batas 25 MB.`);
          continue;
        }
        try {
          parsed.push(await processZipFile(file));
        } catch {
          errors.push(`Gagal membaca arsip "${file.name}".`);
        }
        continue;
      }

      if (BLOCKED_EXT_RE.test(lowerName) || (!ALLOWED_EXT_RE.test(lowerName) && !file.type.startsWith('image/') && !file.type.startsWith('video/') && !file.type.startsWith('text/') && file.type !== 'application/pdf' && file.type !== 'application/json')) {
        errors.push(`"${file.name}" bukan format file yang didukung.`);
        continue;
      }

      const id = `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
      const kind = classifyAttachmentKind(file.type, file.name);
      const maxSize = kind === 'image' || kind === 'video' || isPdf ? MAX_MEDIA_BYTES : MAX_TEXT_BYTES;
      if (file.size > maxSize) {
        errors.push(`"${file.name}" melebihi batas ${Math.round(maxSize / (1024 * 1024))} MB.`);
        continue;
      }

      try {
        if (kind === 'image') {
          const { base64Data, previewUrl } = await new Promise<{ base64Data: string; previewUrl: string }>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const result = typeof reader.result === 'string' ? reader.result : '';
              resolve({
                previewUrl: result,
                base64Data: result.includes(',') ? result.split(',')[1] : result,
              });
            };
            reader.onerror = () => reject(new Error('Gagal membaca gambar'));
            reader.readAsDataURL(file);
          });
          parsed.push({
            id,
            name: file.name,
            mimeType: file.type || 'image/png',
            size: file.size,
            kind: 'image',
            previewUrl,
            base64Data,
          });
        } else if (kind === 'video') {
          const previewUrl = URL.createObjectURL(file);
          const durationSec = await new Promise<number | undefined>((resolve) => {
            const vid = document.createElement('video');
            vid.preload = 'metadata';
            vid.onloadedmetadata = () => {
              const dur = Number.isFinite(vid.duration) ? Math.round(vid.duration) : undefined;
              resolve(dur);
            };
            vid.onerror = () => resolve(undefined);
            vid.src = previewUrl;
          });
          let base64Data: string | undefined;
          if (file.size <= 4 * 1024 * 1024) {
            base64Data = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => {
                const result = typeof reader.result === 'string' ? reader.result : '';
                resolve(result.includes(',') ? result.split(',')[1] : result);
              };
              reader.onerror = () => reject(new Error('Gagal membaca video'));
              reader.readAsDataURL(file);
            });
          }
          parsed.push({
            id,
            name: file.name,
            mimeType: file.type || 'video/mp4',
            size: file.size,
            kind: 'video',
            previewUrl,
            durationSec,
            base64Data,
          });
        } else if (isPdf) {
          const base64Data = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const result = typeof reader.result === 'string' ? reader.result : '';
              resolve(result.includes(',') ? result.split(',')[1] : result);
            };
            reader.onerror = () => reject(new Error('Gagal membaca file PDF'));
            reader.readAsDataURL(file);
          });
          parsed.push({
            id,
            name: file.name,
            mimeType: 'application/pdf',
            size: file.size,
            kind: 'document',
            base64Data,
          });
        } else {
          const rawText = await file.text();
          const sliced = rawText.slice(0, 24000);
          parsed.push({
            id,
            name: file.name,
            mimeType: file.type || 'text/plain',
            size: file.size,
            kind,
            lineCount: sliced ? sliced.split(/\r?\n/).length : 0,
            charCount: sliced.length,
            textContent: sliced,
          });
        }
      } catch {
        errors.push(`Gagal membaca "${file.name}".`);
      }
    }

    if (files.length > remainingSlots) {
      errors.push(`Maksimal ${MAX_FILES} lampiran; sisa file dilewati.`);
    }
    if (errors.length > 0) {
      setUploadError(errors.join(' '));
    }
    if (parsed.length > 0) {
      onAttachmentsChange([...attachments, ...parsed].slice(0, MAX_FILES));
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (photoInputRef.current) photoInputRef.current.value = '';
    if (videoInputRef.current) videoInputRef.current.value = '';
    setPlusOpen(false);
  };

  const handleConvertLongTextToTxt = () => {
    const converted = convertLongTextToTxtAttachment(value);
    onAttachmentsChange([...attachments, converted.attachment].slice(0, 4));
    onChange(converted.promptText);
    setKeepRawLongText(false);
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const toggleDictation = () => {
    setDictationError(null);
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setDictationError('Voice dictation is not supported in this browser.');
      return;
    }

    if (isDictating && recognitionRef.current) {
      (recognitionRef.current as { stop: () => void }).stop();
      setIsDictating(false);
      return;
    }

    const rec = new (SpeechRec as new () => {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    })();
    rec.lang = dictationLang || 'id-ID';
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (ev) => {
      let transcript = '';
      for (let i = 0; i < ev.results.length; i++) {
        transcript += ev.results[i][0]?.transcript || '';
      }
      if (transcript.trim()) {
        onChange(transcript.trim());
      }
    };
    rec.onerror = () => setIsDictating(false);
    rec.onend = () => setIsDictating(false);
    recognitionRef.current = rec;
    setIsDictating(true);
    rec.start();
  };

  const stopDictationOnly = () => {
    if (recognitionRef.current) {
      try {
        (recognitionRef.current as { stop: () => void }).stop();
      } catch {
        // ignore stop error
      }
    }
    setIsDictating(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (triggerMatch && activeMenuItemsCount > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMenuActiveIndex((i) => (i + 1) % activeMenuItemsCount);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMenuActiveIndex((i) => (i - 1 + activeMenuItemsCount) % activeMenuItemsCount);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        if (triggerMatch.type === 'connector') {
          const item = filteredConnectors[menuActiveIndex];
          if (item) applyConnectorSelection(item.id);
        } else {
          const item = filteredSlashModes[menuActiveIndex];
          if (item) applySlashSelection(item);
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setDismissedTrigger(true);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if ((value.trim() || attachments.length > 0) && !isStreaming) {
        onSubmit({ keepAsPlainText: keepRawLongText });
        setKeepRawLongText(false);
      }
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pastedFiles = e.clipboardData?.files;
    if (pastedFiles && pastedFiles.length > 0) {
      const hasMedia = Array.from(pastedFiles).some(
        (f) => f.type.startsWith('image/') || f.type.startsWith('video/')
      );
      if (hasMedia) {
        e.preventDefault();
        await handleFileInput(pastedFiles);
        return;
      }
    }

    const pastedText = e.clipboardData?.getData('text/plain') || '';
    const imageUrl = detectPastedImageUrl(pastedText);
    if (imageUrl) {
      let hostname = 'internet-image';
      try {
        hostname = new URL(imageUrl).hostname.replace(/^www\./, '');
      } catch {
        hostname = 'internet-image';
      }
      const nextAttachment: AttachedFile = {
        id: `img-url-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: `${hostname}-image.jpg`,
        mimeType: 'image/jpeg',
        size: 0,
        kind: 'image',
        previewUrl: imageUrl,
      };
      onAttachmentsChange([...attachments, nextAttachment].slice(0, 4));
      if (pastedText.trim() === imageUrl) {
        e.preventDefault();
      }
    }
  };

  const activeEffortObj = EFFORT_OPTIONS.find((e) => e.id === effort) || EFFORT_OPTIONS[0];
  const activeProjectObj = projects.find((p) => p.id === activeProjectId) || null;
  const activeConnectorObj = CONNECTORS.find((c) => c.id === connector) || null;
  const canSend = value.trim().length > 0 || attachments.length > 0;
  const showComputerHalo = mode === 'computer' && !compact && !incognito;
  const pillLayoutId = compact ? 'composer-mode-pill-thread' : 'composer-mode-pill-home';

  const effectivePlaceholder =
    placeholder ||
    (incognito
      ? 'Ask anything…'
      : mode === 'computer'
      ? 'Do anything…'
      : SEARCH_PLACEHOLDERS[placeholderIndex]);

  return (
    <div ref={containerRef} className="relative w-full">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.txt,.md,.markdown,.csv,.json,.ts,.tsx,.js,.jsx,.py,.html,.css,.yml,.yaml,.xml,.sql,.sh,.zip"
        className="hidden"
        onChange={(e) => handleFileInput(e.target.files)}
      />
      <input
        ref={photoInputRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFileInput(e.target.files)}
      />
      <input
        ref={videoInputRef}
        type="file"
        multiple
        accept="video/*"
        className="hidden"
        onChange={(e) => handleFileInput(e.target.files)}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
        className="hidden"
        onChange={(e) => handleFolderInput(e.target.files)}
      />
      <input
        ref={zipInputRef}
        type="file"
        multiple
        accept=".zip,application/zip,application/x-zip-compressed"
        className="hidden"
        onChange={(e) => handleZipInput(e.target.files)}
      />

      {/* Grok-style >3,000-character long text to .txt prompt */}
      <AnimatePresence>
        {longTextInfo.isOverThreshold && !keepRawLongText && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            className="mb-2 rounded-2xl border border-[var(--pplx-accent)]/35 bg-[var(--pplx-accent-soft)]/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-[var(--pplx-accent)] shrink-0" />
              <p className="text-[12.5px] text-[var(--pplx-ink)] leading-snug">
                Teks sangat panjang (<strong>{longTextInfo.length.toLocaleString()}</strong> karakter). Mau dijadikan file{' '}
                <code className="font-pplx-mono text-[11.5px] px-1 py-0.5 rounded bg-black/5 dark:bg-white/10">.txt</code> atau tetap teks?
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleConvertLongTextToTxt}
                className="px-2.5 py-1 rounded-lg bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white text-[12px] font-medium cursor-pointer transition-colors"
              >
                Jadikan file .txt
              </button>
              <button
                type="button"
                onClick={() => setKeepRawLongText(true)}
                className="px-2.5 py-1 rounded-lg border border-[var(--pplx-border-strong)] bg-[var(--pplx-surface)] hover:bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)] text-[12px] font-medium cursor-pointer transition-colors"
              >
                Tetap teks
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Outer Halo Shell: Computer Teal Halo OR Claude.ai Incognito #2B2A27 Frame */}
      <div
        data-computer-halo={showComputerHalo ? 'true' : 'false'}
        data-incognito-composer={incognito ? 'true' : 'false'}
        className={`transition-[background-color,border-color,box-shadow,padding] duration-200 ease-[var(--ease-pplx)] ${
          incognito
            ? 'rounded-[20px] bg-transparent p-0 border border-transparent'
            : showComputerHalo
            ? 'rounded-[20px] bg-[var(--pplx-accent-soft)]/75 p-[3px] shadow-md border border-[var(--pplx-accent)]/25'
            : 'rounded-[18px] p-0 border border-transparent'
        }`}
      >
        <div
          className={`rounded-[17px] transition-[border-color,box-shadow,background-color] duration-200 ${
            incognito
              ? 'bg-zinc-800 text-zinc-100 border border-white/[0.11] shadow-lg'
              : showComputerHalo
              ? 'bg-[var(--pplx-surface)] border border-[var(--pplx-accent)]/50 shadow-sm'
              : 'bg-[var(--pplx-surface)] border border-[var(--pplx-border-strong)] shadow-xs focus-within:border-[var(--pplx-ink)]/30 focus-within:shadow-md'
          } ${compact ? 'px-3.5 py-2.5' : 'px-4 pt-3.5 pb-3'}`}
        >
          {/* Active Context & Visually Distinct Media/File Chips */}
          {(activeConnectorObj || activeProjectObj || attachments.length > 0) && (
            <div className="flex flex-wrap items-center gap-2 mb-2.5">
              {activeConnectorObj && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)] text-[12px] font-medium">
                  <span>@{activeConnectorObj.label}</span>
                  <button
                    type="button"
                    onClick={() => onConnectorChange(null)}
                    aria-label={`Remove ${activeConnectorObj.label} connector`}
                    className="hover:opacity-70 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {activeProjectObj && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)] text-[12px] font-medium">
                  <PplxIconFolder className="w-3 h-3 text-[var(--pplx-ink-secondary)]" />
                  <span>{activeProjectObj.name}</span>
                  <button
                    type="button"
                    onClick={() => onSelectProject(null)}
                    aria-label="Clear project context"
                    className="hover:opacity-70 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {attachments.map((file) => {
                const kind = file.kind || classifyAttachmentKind(file.mimeType, file.name);
                if (kind === 'image' && (file.previewUrl || file.base64Data)) {
                  const src = file.previewUrl || `data:${file.mimeType};base64,${file.base64Data}`;
                  return (
                    <div
                      key={file.id}
                      data-attachment-kind="image"
                      className="inline-flex items-center gap-2 pr-2 pl-1 py-1 rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface-soft)] text-[12px] text-[var(--pplx-ink)]"
                    >
                      <img src={src} alt={file.name} className="w-8 h-8 rounded-lg object-cover shrink-0" />
                      <div className="min-w-0 max-w-[130px]">
                        <div className="truncate font-medium leading-tight">{file.name}</div>
                        <div className="text-[11px] font-pplx-mono text-[var(--pplx-ink-muted)]">
                          Foto · {file.size > 0 ? formatBytes(file.size) : 'Web'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAttachmentsChange(attachments.filter((f) => f.id !== file.id))}
                        aria-label={`Remove ${file.name}`}
                        className="p-0.5 text-[var(--pplx-ink-muted)] hover:text-red-500 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                }
                if (kind === 'video') {
                  return (
                    <div
                      key={file.id}
                      data-attachment-kind="video"
                      className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface-soft)] text-[12px] text-[var(--pplx-ink)]"
                    >
                      <div className="w-7 h-7 rounded-lg bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)] flex items-center justify-center shrink-0">
                        <Film className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 max-w-[140px]">
                        <div className="truncate font-medium leading-tight">{file.name}</div>
                        <div className="text-[11px] font-pplx-mono text-[var(--pplx-ink-muted)]">
                          Video{file.durationSec ? ` · ${file.durationSec}s` : ''} · {formatBytes(file.size)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAttachmentsChange(attachments.filter((f) => f.id !== file.id))}
                        aria-label={`Remove ${file.name}`}
                        className="p-0.5 text-[var(--pplx-ink-muted)] hover:text-red-500 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                }
                if (kind === 'folder') {
                  return (
                    <div
                      key={file.id}
                      data-attachment-kind="folder"
                      className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 text-[12px] text-[var(--pplx-ink)]"
                    >
                      <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                        <FolderOpen className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 max-w-[155px]">
                        <div className="truncate font-medium leading-tight">{file.name}</div>
                        <div className="text-[11px] font-pplx-mono text-[var(--pplx-ink-muted)]">
                          Folder · {file.fileCount || 0} file
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAttachmentsChange(attachments.filter((f) => f.id !== file.id))}
                        aria-label={`Remove ${file.name}`}
                        className="p-0.5 text-[var(--pplx-ink-muted)] hover:text-red-500 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                }
                if (kind === 'zip') {
                  return (
                    <div
                      key={file.id}
                      data-attachment-kind="zip"
                      className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-indigo-500/35 bg-indigo-500/10 text-[12px] text-[var(--pplx-ink)]"
                    >
                      <div className="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                        <Archive className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 max-w-[155px]">
                        <div className="truncate font-medium leading-tight">{file.name}</div>
                        <div className="text-[11px] font-pplx-mono text-[var(--pplx-ink-muted)]">
                          ZIP · {file.fileCount || 0} file · {formatBytes(file.size)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAttachmentsChange(attachments.filter((f) => f.id !== file.id))}
                        aria-label={`Remove ${file.name}`}
                        className="p-0.5 text-[var(--pplx-ink-muted)] hover:text-red-500 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                }
                if (kind === 'txt') {
                  return (
                    <div
                      key={file.id}
                      data-attachment-kind="txt"
                      className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-[var(--pplx-accent)]/35 bg-[var(--pplx-accent-soft)] text-[12px] text-[var(--pplx-ink)]"
                    >
                      <div className="w-7 h-7 rounded-lg bg-[var(--pplx-accent)] text-white flex items-center justify-center shrink-0">
                        <FileText className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 max-w-[140px]">
                        <div className="truncate font-medium leading-tight">{file.name}</div>
                        <div className="text-[11px] font-pplx-mono text-[var(--pplx-accent)]">
                          .txt{file.lineCount ? ` · ${file.lineCount}L` : ''} · {formatBytes(file.size)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAttachmentsChange(attachments.filter((f) => f.id !== file.id))}
                        aria-label={`Remove ${file.name}`}
                        className="p-0.5 text-[var(--pplx-ink-muted)] hover:text-red-500 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                }
                if (kind === 'code') {
                  return (
                    <div
                      key={file.id}
                      data-attachment-kind="code"
                      className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface-soft)] text-[12px] text-[var(--pplx-ink)]"
                    >
                      <FileCode2 className="w-4 h-4 text-[var(--pplx-accent)] shrink-0" />
                      <div className="min-w-0 max-w-[140px]">
                        <div className="truncate font-medium leading-tight">{file.name}</div>
                        <div className="text-[11px] font-pplx-mono text-[var(--pplx-ink-muted)]">Kode · {formatBytes(file.size)}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAttachmentsChange(attachments.filter((f) => f.id !== file.id))}
                        aria-label={`Remove ${file.name}`}
                        className="p-0.5 text-[var(--pplx-ink-muted)] hover:text-red-500 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                }
                return (
                  <div
                    key={file.id}
                    data-attachment-kind="document"
                    className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface-soft)] text-[12px] text-[var(--pplx-ink)]"
                  >
                    <Paperclip className="w-3.5 h-3.5 text-[var(--pplx-ink-secondary)] shrink-0" />
                    <span className="max-w-[140px] truncate">{file.name}</span>
                    <span className="text-[11px] font-pplx-mono text-[var(--pplx-ink-muted)]">{formatBytes(file.size)}</span>
                    <button
                      type="button"
                      onClick={() => onAttachmentsChange(attachments.filter((f) => f.id !== file.id))}
                      aria-label={`Remove ${file.name}`}
                      className="text-[var(--pplx-ink-muted)] hover:text-red-500 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Textarea */}
          <textarea
            ref={textareaRef}
            value={value}
            autoFocus={autoFocus}
            rows={1}
            aria-label="Ask perfelyniX's"
            placeholder={effectivePlaceholder}
            onChange={(e) => {
              setDismissedTrigger(false);
              setCursorPos(e.target.selectionStart || e.target.value.length);
              onChange(e.target.value);
            }}
            onSelect={(e) => {
              setCursorPos((e.target as HTMLTextAreaElement).selectionStart || 0);
            }}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            className={`w-full resize-none bg-transparent text-[15.5px] leading-[1.45] focus:outline-none focus-visible:outline-none ${
              incognito
                ? 'text-zinc-100 placeholder:text-zinc-400'
                : 'text-[var(--pplx-ink)] placeholder:text-[var(--pplx-ink-muted)]'
            }`}
          />

          {value.length >= 400 && (
            <div className="mt-1.5 flex items-center justify-end">
              <ContextMeter length={value.length} />
            </div>
          )}

          {uploadError && (
            <div
              role="alert"
              className="mt-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-[12px] text-red-700 dark:text-red-300 flex items-center justify-between gap-2"
            >
              <span>{uploadError}</span>
              <button
                type="button"
                onClick={() => setUploadError(null)}
                aria-label="Tutup peringatan lampiran"
                className="p-0.5 hover:opacity-75 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {dictationError && (
            <p className="text-[11.5px] text-amber-700 dark:text-amber-300 mt-1">{dictationError}</p>
          )}

          {/* Bottom Controls Bar (or Inline Live Dictation Waveform Bar) */}
          {isDictating ? (
            <div
              data-slot="dictation-waveform-bar"
              className="flex items-center justify-between gap-2 mt-2.5 px-1.5 py-1 rounded-xl bg-[var(--pplx-surface-soft)] border border-[var(--pplx-accent)]/35"
            >
              <button
                type="button"
                onClick={() => {
                  stopDictationOnly();
                  onChange('');
                }}
                aria-label="Batalkan dikte"
                className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface)] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>

              <div className="flex-1 min-w-0 flex items-center justify-center gap-2.5">
                <div className="flex items-center gap-[3px] h-4" aria-hidden="true">
                  {[0.45, 0.85, 0.6, 1, 0.72, 0.9, 0.5].map((h, i) => (
                    <span
                      key={i}
                      style={{ height: `${Math.round(h * 14)}px`, animationDelay: `${i * 90}ms` }}
                      className="w-[2.5px] rounded-full bg-[var(--pplx-accent)] animate-pulse"
                    />
                  ))}
                </div>
                <span className="text-[12.5px] font-medium text-[var(--pplx-ink)] truncate">
                  Mendengarkan…
                </span>
                {onOpenVoiceSetup && (
                  <button
                    type="button"
                    onClick={onOpenVoiceSetup}
                    className="text-[11px] font-pplx-mono px-1.5 py-0.5 rounded bg-[var(--pplx-surface)] border border-[var(--pplx-border)] text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] cursor-pointer shrink-0"
                  >
                    {(dictationLang || 'id-ID').split('-')[0].toUpperCase()}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={stopDictationOnly}
                  aria-label="Hentikan dikte"
                  className="w-7 h-7 rounded-full flex items-center justify-center bg-[var(--pplx-surface)] border border-[var(--pplx-border)] text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-hover)] cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopDictationOnly();
                    if (canSend) {
                      onSubmit({ keepAsPlainText: keepRawLongText });
                      setKeepRawLongText(false);
                    }
                  }}
                  aria-label="Kirim dikte"
                  className="w-7 h-7 rounded-full flex items-center justify-center bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" strokeWidth={2} />
                </button>
              </div>
            </div>
          ) : (
          <div className="flex flex-wrap items-center justify-between gap-y-2 gap-x-1.5 mt-2.5">
            {/* Left side: + button & Search | Computer segmented toggle */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  setPlusOpen((v) => !v);
                  setModelOpen(false);
                  setShelfPopover(null);
                }}
                aria-label="Add files, plugins, and more"
                aria-expanded={plusOpen}
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  plusOpen
                    ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
                    : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                }`}
              >
                <motion.span
                  animate={{ rotate: plusOpen ? 45 : 0 }}
                  transition={{ duration: 0.18 }}
                  className="inline-flex items-center justify-center"
                >
                  <PplxIconPlusLarge className="w-4 h-4" />
                </motion.span>
              </motion.button>

              {!hideModeSwitch && (
                <div
                  role="tablist"
                  aria-label="Execution mode"
                  className={`relative inline-flex items-center rounded-full p-0.5 border ${
                    incognito
                      ? 'bg-zinc-900 border-white/10'
                      : 'bg-[var(--pplx-surface-soft)] border-[var(--pplx-border)]'
                  }`}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'search'}
                    onClick={() => {
                      onModeChange('search');
                      setModelOpen(false);
                    }}
                    className={`relative z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12.5px] sm:text-[13px] font-medium transition-colors cursor-pointer ${
                      mode === 'search'
                        ? 'text-[var(--pplx-ink)]'
                        : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)]'
                    }`}
                  >
                    {mode === 'search' && (
                      <motion.span
                        layoutId={pillLayoutId}
                        transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                        className="absolute inset-0 -z-10 rounded-full bg-[var(--pplx-surface)] shadow-xs border border-[var(--pplx-border)]"
                      />
                    )}
                    <PplxIconSearch className="w-3.5 h-3.5" />
                    <span>Search</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'computer'}
                    onClick={() => {
                      onModeChange('computer');
                      setModelOpen(false);
                    }}
                    className={`relative z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12.5px] sm:text-[13px] font-medium transition-colors cursor-pointer ${
                      mode === 'computer'
                        ? 'text-[var(--pplx-ink)]'
                        : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)]'
                    }`}
                  >
                    {mode === 'computer' && (
                      <motion.span
                        layoutId={pillLayoutId}
                        transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                        className="absolute inset-0 -z-10 rounded-full bg-[var(--pplx-surface)] shadow-xs border border-[var(--pplx-accent)]/45"
                      />
                    )}
                    <PplxIconComputer className="w-3.5 h-3.5" />
                    <span>Computer</span>
                  </button>
                </div>
              )}
            </div>

            {/* Right side: Capabilities + ModelPicker (Search) or Effort Selector (Computer), Dictation, Voice/Submit */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {mode === 'computer' ? (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setModelOpen((v) => !v);
                      setPlusOpen(false);
                      setShelfPopover(null);
                    }}
                    aria-expanded={modelOpen}
                    aria-label="Select Computer effort"
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 sm:py-1.5 rounded-full text-[12px] sm:text-[13px] font-medium transition-colors cursor-pointer ${
                      modelOpen
                        ? 'bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink)]'
                        : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                    }`}
                  >
                    <PplxIconEffortGrid level={effort} className="w-3.5 h-3.5 text-[var(--pplx-ink-secondary)]" />
                    <span>{activeEffortObj.label}</span>
                    <PplxIconChevronDown className="w-3.5 h-3.5" />
                  </button>

                  <AnimatePresence>
                    {modelOpen && (
                      <motion.div
                        role="menu"
                        initial={{ opacity: 0, y: 6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.97 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        className={`absolute right-0 z-50 w-[260px] rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-xl p-3.5 ${
                          compact ? 'bottom-full mb-2' : 'bottom-full mb-2 sm:bottom-auto sm:top-full sm:mt-2'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2.5">
                          <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--pplx-ink)]">
                            <PplxIconEffortGrid level={effort} className="w-4 h-4 text-[var(--pplx-ink)]" />
                            <span>{activeEffortObj.label}</span>
                          </div>
                          <span className="text-[11px] font-pplx-mono px-1.5 py-0.5 rounded bg-[var(--pplx-surface-soft)] text-[var(--pplx-ink-secondary)]">
                            {activeEffortObj.engineLabel}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[var(--pplx-accent-soft)]/70 border border-[var(--pplx-accent)]/25">
                          {EFFORT_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                onEffortChange?.(opt.id);
                                setModelOpen(false);
                              }}
                              className={`py-1 rounded-full text-[11.5px] font-medium transition-[background-color,color,box-shadow] cursor-pointer ${
                                effort === opt.id
                                  ? 'bg-[var(--pplx-surface)] text-[var(--pplx-accent)] shadow-xs ring-1 ring-[var(--pplx-accent)]/45'
                                  : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>

                        <p className="text-[12px] text-[var(--pplx-ink-secondary)] mt-2.5 text-center">
                          {activeEffortObj.desc}
                        </p>

                        <div className="mt-3 pt-2 border-t border-[var(--pplx-border)]">
                          <button
                            type="button"
                            onClick={() => {
                              setModelOpen(false);
                              onOpenPlans();
                            }}
                            className="w-full flex items-center justify-between text-[12.5px] font-medium text-[var(--pplx-ink)] hover:text-[var(--pplx-accent)] cursor-pointer"
                          >
                            <span>Upgrade effort limits</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <div
                  className="shrink-0"
                  onPointerDownCapture={() => {
                    setPlusOpen(false);
                    setModelOpen(false);
                    setShelfPopover(null);
                  }}
                >
                  <ModelPicker
                    models={PICKER_MODELS}
                    value={model}
                    onChange={(id) => onModelChange(id as ModelId)}
                    capabilities={PICKER_CAPABILITIES}
                    capabilityValue={capability}
                    onCapabilityChange={
                      onCapabilityChange
                        ? (id) => onCapabilityChange(id as CapabilityId)
                        : undefined
                    }
                    effort={effort}
                    onEffortChange={onEffortChange}
                    className={`shrink-0 ${
                      incognito ? '[&>button]:text-zinc-100 [&>button]:hover:bg-white/10' : ''
                    }`}
                  />
                </div>
              )}

              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={toggleDictation}
                aria-label={isDictating ? 'Stop dictation' : 'Dictation'}
                title={isDictating ? 'Stop dictation' : 'Voice dictation'}
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  isDictating
                    ? 'bg-red-50 text-red-600'
                    : 'text-[var(--pplx-ink-secondary)] hover:text-[var(--pplx-ink)] hover:bg-[var(--pplx-surface-soft)]'
                }`}
              >
                {isDictating ? <MicOff className="w-4 h-4" /> : <PplxIconMicrophone className="w-4 h-4" />}
              </motion.button>

              {isStreaming ? (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={onStop}
                  aria-label="Stop generating"
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    incognito
                      ? 'bg-[var(--pplx-accent)] hover:opacity-90 text-white'
                      : 'bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white'
                  }`}
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                </motion.button>
              ) : canSend ? (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    onSubmit({ keepAsPlainText: keepRawLongText });
                    setKeepRawLongText(false);
                  }}
                  aria-label="Submit"
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    incognito
                      ? 'bg-[var(--pplx-accent)] hover:opacity-90 text-white'
                      : 'bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white'
                  }`}
                >
                  <ArrowUp className="w-4 h-4" strokeWidth={2} />
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    if (!isAuthenticated && onRequireAuth) {
                      onRequireAuth('Voice Mode');
                      return;
                    }
                    onOpenVoiceMode();
                  }}
                  aria-label="Use voice mode"
                  title="Use voice mode"
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    incognito
                      ? 'bg-zinc-700 hover:bg-[var(--pplx-accent)] text-zinc-100'
                      : 'bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white'
                  }`}
                >
                  <VoiceWaveformIcon className="w-3.5 h-3.5" />
                </motion.button>
              )}
            </div>
          </div>
          )}
        </div>

        {/* Computer Mode Bottom Halo Shelf: Choose a project & Plugins (matches live-computer.png) */}
        <AnimatePresence initial={false}>
          {showComputerHalo && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div className="flex items-center gap-4 px-3.5 py-2 text-[12.5px] text-[var(--pplx-ink-secondary)]">
                <button
                  type="button"
                  onClick={() => {
                    setShelfPopover((v) => (v === 'project' ? null : 'project'));
                    setPlusOpen(false);
                    setModelOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 hover:text-[var(--pplx-ink)] transition-colors cursor-pointer"
                >
                  <PplxIconFolder className="w-3.5 h-3.5" />
                  <span>{activeProjectObj ? activeProjectObj.name : 'Choose a project'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShelfPopover((v) => (v === 'plugins' ? null : 'plugins'));
                    setPlusOpen(false);
                    setModelOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 hover:text-[var(--pplx-ink)] transition-colors cursor-pointer"
                >
                  <PplxIconPlug className="w-3.5 h-3.5" />
                  <span>{activeConnectorObj ? `Plugin: ${activeConnectorObj.label}` : 'Plugins'}</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Computer Shelf Popovers (Choose a project / Plugins) */}
      <AnimatePresence>
        {shelfPopover && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className={`absolute left-3 z-50 w-[290px] rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-xl p-2.5 ${
              compact ? 'bottom-full mb-2' : 'mt-1.5'
            }`}
          >
            {shelfPopover === 'project' ? (
              <div>
                <div className="flex items-center justify-between px-2 py-1 mb-1">
                  <span className="text-[12px] font-semibold text-[var(--pplx-ink)]">Select project</span>
                  {onOpenCreateProject && (
                    <button
                      type="button"
                      onClick={() => {
                        setShelfPopover(null);
                        onOpenCreateProject();
                      }}
                      className="text-[11.5px] font-medium text-[var(--pplx-accent)] hover:underline cursor-pointer"
                    >
                      + New project
                    </button>
                  )}
                </div>
                {projects.length === 0 ? (
                  <p className="px-2 py-2 text-[12px] text-[var(--pplx-ink-muted)]">
                    No projects yet. Create one to attach persistent instructions to Computer tasks.
                  </p>
                ) : (
                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {projects.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onSelectProject(activeProjectId === p.id ? null : p.id);
                          setShelfPopover(null);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] cursor-pointer ${
                          activeProjectId === p.id
                            ? 'bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)] font-medium'
                            : 'hover:bg-[var(--pplx-surface-soft)]'
                        }`}
                      >
                        <span className="truncate">{p.name}</span>
                        {activeProjectId === p.id && <Check className="w-3.5 h-3.5" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div>
                <div className="px-2 py-1 mb-1 text-[12px] font-semibold text-[var(--pplx-ink)]">
                  Computer Plugins
                </div>
                <div className="space-y-1 max-h-52 overflow-y-auto">
                  {plugins.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        onTogglePlugin(pl.id);
                        if (['web', 'academic', 'finance', 'code', 'nejm', 'rsc', 'bmj'].includes(pl.id)) {
                          onConnectorChange(pl.id as ConnectorId);
                          setShelfPopover(null);
                        }
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[12.5px] hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
                    >
                      <span className="truncate font-medium">{pl.name}</span>
                      <span className="text-[10.5px] font-pplx-mono text-[var(--pplx-accent)]">
                        {pl.enabled ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* @ Connectors & / Search Modes Typeahead Popover */}
      <AnimatePresence>
        {triggerMatch && activeMenuItemsCount > 0 && (
          <motion.div
            role="listbox"
            aria-label={triggerMatch.type === 'connector' ? 'Connectors' : 'Search modes'}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.14 }}
            className={`absolute left-0 right-auto z-50 w-[300px] rounded-xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-xl py-1.5 ${
              compact ? 'bottom-full mb-2' : 'mt-1.5'
            }`}
          >
            <div className="px-3 py-1 text-[11.5px] font-medium text-[var(--pplx-ink-muted)]">
              {triggerMatch.type === 'connector' ? 'Connectors' : 'Search modes'}
            </div>
            {triggerMatch.type === 'connector'
              ? filteredConnectors.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    role="option"
                    aria-selected={idx === menuActiveIndex}
                    onClick={() => applyConnectorSelection(c.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 text-left transition-colors cursor-pointer ${
                      idx === menuActiveIndex ? 'bg-[var(--pplx-surface-soft)]' : 'hover:bg-[var(--pplx-surface-soft)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-medium text-[var(--pplx-ink)] flex items-center gap-2">
                        <span>{c.label}</span>
                        <span className="text-[10px] font-pplx-mono px-1.5 py-0.5 rounded bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)]">
                          {c.badge}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-[var(--pplx-ink-muted)] truncate">{c.description}</p>
                    </div>
                  </button>
                ))
              : filteredSlashModes.map((m, idx) => (
                  <button
                    key={m.id}
                    type="button"
                    role="option"
                    aria-selected={idx === menuActiveIndex}
                    onClick={() => applySlashSelection(m)}
                    className={`w-full flex items-center justify-between px-3 py-2 text-left transition-colors cursor-pointer ${
                      idx === menuActiveIndex ? 'bg-[var(--pplx-surface-soft)]' : 'hover:bg-[var(--pplx-surface-soft)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-medium text-[var(--pplx-ink)] flex items-center gap-2">
                        <span className="font-pplx-mono text-[12px] text-[var(--pplx-accent)]">{m.command}</span>
                        <span>{m.label}</span>
                      </div>
                      <p className="text-[11.5px] text-[var(--pplx-ink-muted)] truncate">{m.description}</p>
                    </div>
                  </button>
                ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* + Two-Pane Rich Popover (Opens upward in compact ThreadView so it never clips) */}
      <AnimatePresence>
        {plusOpen && (
          <motion.div
            data-slot="plus-popover"
            initial={{ opacity: 0, y: compact ? -6 : 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: compact ? -6 : 6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute left-0 right-0 sm:right-auto z-50 w-full max-w-[calc(100vw-24px)] sm:max-w-[560px] max-h-[min(390px,calc(100vh-140px))] rounded-2xl border border-[var(--pplx-border)] bg-[var(--pplx-surface)] shadow-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-2 ${
              compact ? 'bottom-full mb-2' : 'bottom-full mb-2 sm:bottom-auto sm:top-full sm:mt-1.5'
            }`}
          >
            <div className="p-1.5 border-b sm:border-b-0 sm:border-r border-[var(--pplx-border)] space-y-0.5 max-h-[min(390px,calc(100vh-140px))] overflow-y-auto [scrollbar-width:thin]">
              <button
                type="button"
                onMouseEnter={() => setPlusPane('photo')}
                onClick={() => photoInputRef.current?.click()}
                className={`w-full flex items-center gap-2.5 px-2.5 py-[5px] rounded-lg text-[12.5px] text-left cursor-pointer ${
                  plusPane === 'photo' ? 'bg-[var(--pplx-surface-soft)] font-medium' : 'hover:bg-[var(--pplx-surface-soft)]'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5 text-[var(--pplx-accent)] shrink-0" strokeWidth={1.75} />
                <span>Upload Photo</span>
              </button>

              <button
                type="button"
                onMouseEnter={() => setPlusPane('video')}
                onClick={() => videoInputRef.current?.click()}
                className={`w-full flex items-center gap-2.5 px-2.5 py-[5px] rounded-lg text-[12.5px] text-left cursor-pointer ${
                  plusPane === 'video' ? 'bg-[var(--pplx-surface-soft)] font-medium' : 'hover:bg-[var(--pplx-surface-soft)]'
                }`}
              >
                <Film className="w-3.5 h-3.5 text-[var(--pplx-accent)] shrink-0" strokeWidth={1.75} />
                <span>Upload Video</span>
              </button>

              <button
                type="button"
                onMouseEnter={() => setPlusPane('folder')}
                onClick={() => folderInputRef.current?.click()}
                className={`w-full flex items-center gap-2.5 px-2.5 py-[5px] rounded-lg text-[12.5px] text-left cursor-pointer ${
                  plusPane === 'folder' ? 'bg-[var(--pplx-surface-soft)] font-medium' : 'hover:bg-[var(--pplx-surface-soft)]'
                }`}
              >
                <FolderOpen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" strokeWidth={1.75} />
                <span>Upload Folder</span>
              </button>

              <button
                type="button"
                onMouseEnter={() => setPlusPane('zip')}
                onClick={() => zipInputRef.current?.click()}
                className={`w-full flex items-center gap-2.5 px-2.5 py-[5px] rounded-lg text-[12.5px] text-left cursor-pointer ${
                  plusPane === 'zip' ? 'bg-[var(--pplx-surface-soft)] font-medium' : 'hover:bg-[var(--pplx-surface-soft)]'
                }`}
              >
                <Archive className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" strokeWidth={1.75} />
                <span>Upload ZIP Archive</span>
              </button>

              <button
                type="button"
                onMouseEnter={() => setPlusPane('files')}
                onClick={() => fileInputRef.current?.click()}
                className={`w-full flex items-center gap-2.5 px-2.5 py-[5px] rounded-lg text-[12.5px] text-left cursor-pointer ${
                  plusPane === 'files' ? 'bg-[var(--pplx-surface-soft)] font-medium' : 'hover:bg-[var(--pplx-surface-soft)]'
                }`}
              >
                <Paperclip className="w-3.5 h-3.5 text-[var(--pplx-ink-secondary)] shrink-0" strokeWidth={1.75} />
                <span>Documents &amp; Code</span>
              </button>

              <button
                type="button"
                onMouseEnter={() => setPlusPane('cloud')}
                onClick={() => setPlusPane('cloud')}
                className={`w-full flex items-center gap-2.5 px-2.5 py-[5px] rounded-lg text-[12.5px] text-left cursor-pointer ${
                  plusPane === 'cloud' ? 'bg-[var(--pplx-surface-soft)] font-medium' : 'hover:bg-[var(--pplx-surface-soft)]'
                }`}
              >
                <HardDrive className="w-3.5 h-3.5 text-[var(--pplx-ink-secondary)] shrink-0" strokeWidth={1.75} />
                <span>Add files from cloud</span>
              </button>

              <button
                type="button"
                onMouseEnter={() => setPlusPane('plugins')}
                onClick={() => setPlusPane('plugins')}
                className={`w-full flex items-center justify-between px-2.5 py-[5px] rounded-lg text-[12.5px] text-left cursor-pointer ${
                  plusPane === 'plugins' ? 'bg-[var(--pplx-surface-soft)] font-medium' : 'hover:bg-[var(--pplx-surface-soft)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <PplxIconPlug className="w-3.5 h-3.5 text-[var(--pplx-ink-secondary)] shrink-0" />
                  <span>Use a plugin</span>
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--pplx-ink-muted)]" />
              </button>

              <button
                type="button"
                onMouseEnter={() => setPlusPane('projects')}
                onClick={() => setPlusPane('projects')}
                className={`w-full flex items-center justify-between px-2.5 py-[5px] rounded-lg text-[12.5px] text-left cursor-pointer ${
                  plusPane === 'projects' ? 'bg-[var(--pplx-surface-soft)] font-medium' : 'hover:bg-[var(--pplx-surface-soft)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <PplxIconFolder className="w-3.5 h-3.5 text-[var(--pplx-ink-secondary)] shrink-0" />
                  <span>Work in a project</span>
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--pplx-ink-muted)]" />
              </button>

              <div className="my-1 border-t border-[var(--pplx-border)]" />

              <button
                type="button"
                onMouseEnter={() => setPlusPane('deep')}
                onClick={() => {
                  onCapabilityChange?.('deep-research');
                  setPlusOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-[5px] rounded-lg text-[12.5px] text-left cursor-pointer ${
                  plusPane === 'deep' ? 'bg-[var(--pplx-surface-soft)]' : 'hover:bg-[var(--pplx-surface-soft)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Telescope className="w-3.5 h-3.5 text-[var(--pplx-ink-secondary)] shrink-0" strokeWidth={1.75} />
                  <span>Deep Research</span>
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[var(--pplx-surface-soft)] text-[10px] text-[var(--pplx-ink-secondary)]">
                  Capability
                </span>
              </button>

              <button
                type="button"
                onMouseEnter={() => setPlusPane('council')}
                onClick={() => {
                  onCapabilityChange?.('model-council');
                  setPlusOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-[5px] rounded-lg text-[12.5px] text-left cursor-pointer ${
                  plusPane === 'council' ? 'bg-[var(--pplx-surface-soft)]' : 'hover:bg-[var(--pplx-surface-soft)]'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-[var(--pplx-ink-secondary)] shrink-0" strokeWidth={1.75} />
                <span>Model Council</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onModeChange('computer');
                  onChange((value ? `${value} ` : '') + 'Analyze web page: https://');
                  setPlusOpen(false);
                }}
                className="w-full flex items-center justify-between px-2.5 py-[5px] rounded-lg text-[12.5px] text-left hover:bg-[var(--pplx-surface-soft)] cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Globe className="w-3.5 h-3.5 text-[var(--pplx-ink-secondary)] shrink-0" strokeWidth={1.75} />
                  <span>Control Browser</span>
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[var(--pplx-ink-muted)]" />
              </button>

              <button
                type="button"
                onMouseEnter={() => setPlusPane('skills')}
                onClick={() => {
                  onModeChange('computer');
                  setPlusOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-[5px] rounded-lg text-[12.5px] text-left cursor-pointer ${
                  plusPane === 'skills' ? 'bg-[var(--pplx-surface-soft)]' : 'hover:bg-[var(--pplx-surface-soft)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Cpu className="w-3.5 h-3.5 text-[var(--pplx-ink-secondary)] shrink-0" strokeWidth={1.75} />
                  <span>Skills</span>
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--pplx-ink-muted)]" />
              </button>
            </div>

            {/* Right Pane Details */}
            <div className="p-4 bg-[var(--pplx-bg)] flex flex-col justify-between min-h-[250px]">
              {plusPane === 'photo' && (
                <div>
                  <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--pplx-ink)]">
                    <ImageIcon className="w-4 h-4 text-[var(--pplx-accent)]" />
                    <span>Upload Photo</span>
                  </div>
                  <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] mt-1.5 leading-relaxed">
                    Kirim foto atau tangkapan layar PNG, JPEG, atau WebP untuk OCR, inspeksi UI, atau analisis visual.
                  </p>
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white text-[13px] font-medium cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Pilih Foto</span>
                  </button>
                </div>
              )}

              {plusPane === 'video' && (
                <div>
                  <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--pplx-ink)]">
                    <Film className="w-4 h-4 text-[var(--pplx-accent)]" />
                    <span>Upload Video</span>
                  </div>
                  <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] mt-1.5 leading-relaxed">
                    Unggah klip MP4, WebM, atau MOV terpisah dengan pratinjau pemutar video dan durasi otomatis.
                  </p>
                  <button
                    type="button"
                    onClick={() => videoInputRef.current?.click()}
                    className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white text-[13px] font-medium cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Pilih Video</span>
                  </button>
                </div>
              )}

              {plusPane === 'folder' && (
                <div>
                  <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--pplx-ink)]">
                    <FolderOpen className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span>Upload Project Folder</span>
                  </div>
                  <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] mt-1.5 leading-relaxed">
                    Pilih seluruh folder kode; struktur direktori dipindai otomatis dengan mengabaikan <code className="font-pplx-mono text-[11px]">node_modules</code> &amp; file biner.
                  </p>
                  <button
                    type="button"
                    onClick={() => folderInputRef.current?.click()}
                    className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white text-[13px] font-medium cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Pilih Folder</span>
                  </button>
                </div>
              )}

              {plusPane === 'zip' && (
                <div>
                  <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--pplx-ink)]">
                    <Archive className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>Upload ZIP Archive</span>
                  </div>
                  <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] mt-1.5 leading-relaxed">
                    Ekstrak daftar file dan isi kode teks langsung di browser sebelum dikirim ke AI untuk dianalisis.
                  </p>
                  <button
                    type="button"
                    onClick={() => zipInputRef.current?.click()}
                    className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--pplx-btn-dark)] hover:bg-[var(--pplx-btn-dark-hover)] text-white text-[13px] font-medium cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>Pilih File .ZIP</span>
                  </button>
                </div>
              )}

              {plusPane === 'files' && (
                <div>
                  <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--pplx-ink)]">
                    <Paperclip className="w-4 h-4 text-[var(--pplx-ink-secondary)]" />
                    <span>Documents &amp; Code</span>
                  </div>
                  <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] mt-1.5 leading-relaxed">
                    Upload PDF, source code (.ts, .py, .json), CSV, Markdown, atau dokumen .txt.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--pplx-border)] bg-[var(--pplx-surface)] hover:bg-[var(--pplx-surface-soft)] text-[13px] font-medium cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Choose files</span>
                  </button>
                </div>
              )}

              {plusPane === 'cloud' && (
                <div>
                  <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--pplx-ink)]">
                    <Globe className="w-4 h-4 text-[var(--pplx-ink-secondary)]" />
                    <span>Import from local or URL</span>
                  </div>
                  <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] mt-1.5 leading-relaxed">
                    Paste any public URL directly into your prompt and perfelyniX&#39;s will inspect it via live web grounding, or attach local files directly.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--pplx-border)] bg-[var(--pplx-surface)] hover:bg-[var(--pplx-surface-soft)] text-[13px] font-medium cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload local file</span>
                  </button>
                </div>
              )}

              {plusPane === 'plugins' && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[13px] font-semibold text-[var(--pplx-ink)]">Konektor &amp; Plugin</span>
                    {onOpenPlugins && (
                      <button
                        type="button"
                        onClick={() => {
                          setPlusOpen(false);
                          onOpenPlugins();
                        }}
                        className="text-[11.5px] font-medium text-[var(--pplx-accent)] hover:underline cursor-pointer"
                      >
                        Saran konektor &rarr;
                      </button>
                    )}
                  </div>
                  <div className="space-y-1 max-h-[190px] overflow-y-auto">
                    {plugins.map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => {
                          onTogglePlugin(pl.id);
                          if (['web', 'academic', 'finance', 'code', 'nejm', 'rsc', 'bmj'].includes(pl.id)) {
                            onConnectorChange(pl.id as ConnectorId);
                            setPlusOpen(false);
                          }
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[var(--pplx-surface)] border border-[var(--pplx-border)] text-[12.5px] cursor-pointer hover:bg-[var(--pplx-surface-soft)]"
                      >
                        <span className="truncate font-medium">{pl.name}</span>
                        <span className="text-[10.5px] font-pplx-mono text-[var(--pplx-accent)]">
                          {pl.enabled ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {plusPane === 'projects' && (
                <div>
                  <div className="text-[13px] font-semibold text-[var(--pplx-ink)] mb-2">Work in a project</div>
                  {projects.length === 0 ? (
                    <p className="text-[12.5px] text-[var(--pplx-ink-secondary)]">
                      No projects yet. Create a project from the sidebar to attach persistent custom instructions.
                    </p>
                  ) : (
                    <div className="space-y-1 max-h-[190px] overflow-y-auto">
                      {projects.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            onSelectProject(activeProjectId === p.id ? null : p.id);
                            setPlusOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[12.5px] cursor-pointer ${
                            activeProjectId === p.id
                              ? 'bg-[var(--pplx-accent-soft)] text-[var(--pplx-accent)] font-medium'
                              : 'bg-[var(--pplx-surface)] border border-[var(--pplx-border)]'
                          }`}
                        >
                          <span className="truncate">{p.name}</span>
                          {activeProjectId === p.id && <Check className="w-3.5 h-3.5" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {plusPane === 'deep' && (
                <div>
                  <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--pplx-ink)]">
                    <Telescope className="w-4 h-4 text-[var(--pplx-accent)]" />
                    <span>Deep Research</span>
                  </div>
                  <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] mt-1.5 leading-relaxed">
                    Performs extended high-thinking synthesis across authoritative web sources to produce comprehensive cited briefs.
                  </p>
                </div>
              )}

              {plusPane === 'council' && (
                <div>
                  <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--pplx-ink)]">
                    <Layers className="w-4 h-4 text-[var(--pplx-accent)]" />
                    <span>Model Council</span>
                  </div>
                  <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] mt-1.5 leading-relaxed">
                    Evaluates complex questions from multiple technical and strategic perspectives before synthesizing a consensus answer.
                  </p>
                </div>
              )}

              {plusPane === 'skills' && (
                <div>
                  <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--pplx-ink)]">
                    <Sparkles className="w-4 h-4 text-[var(--pplx-accent)]" />
                    <span>Computer &amp; Diagram Skills</span>
                  </div>
                  <p className="text-[12.5px] text-[var(--pplx-ink-secondary)] mt-1.5 leading-relaxed">
                    Switches into perfelyniX&#39;s Computer mode for architecture blueprints, interactive specs, and crisp SVG schematic diagrams.
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
