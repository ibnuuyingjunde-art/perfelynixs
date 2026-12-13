import type {
  AttachedFile,
  CapabilityId,
  ConnectorId,
  GeneratedMediaItem,
  ModelId,
  PublicActivityItem,
  RichBlock,
  SearchMode,
  SearchPlan,
  SessionMessage,
  SourceItem,
  WebImageItem,
  WorkspaceActionItem,
} from '../types/perplexity';

export interface SessionStreamState {
  sessionId: string;
  isStreaming: boolean;
  query: string;
  answer: string;
  thoughts: string;
  activities: PublicActivityItem[];
  media: GeneratedMediaItem[];
  attachments: AttachedFile[];
  steps: string[];
  sources: SourceItem[];
  searchPlan: SearchPlan | null;
  workspaceActions: WorkspaceActionItem[];
  webImages: WebImageItem[];
  richBlocks: RichBlock[];
  modelMeta: { modelUsed: string; providerUsed: string } | null;
  error: string | null;
  interrupted: boolean;
  startedAt: number;
}

export const CALM_INTERRUPTED_DEFAULT =
  'Analisis jeda sementara — progres yang sudah terbentuk tetap tersimpan dan bisa dilanjutkan.';

export function sanitizeCalmInterruptionText(rawMessage?: string | null): string {
  const cleaned = (rawMessage || '').trim();
  if (!cleaned) return CALM_INTERRUPTED_DEFAULT;
  if (/server sedang down|coba lagi nanti/i.test(cleaned)) {
    return CALM_INTERRUPTED_DEFAULT;
  }
  return cleaned;
}

export function createInitialSessionStreamState(params: {
  sessionId: string;
  query: string;
  attachments?: AttachedFile[];
  initialStep?: string;
  startedAt?: number;
}): SessionStreamState {
  return {
    sessionId: params.sessionId,
    isStreaming: true,
    query: params.query,
    answer: '',
    thoughts: '',
    activities: [],
    media: [],
    attachments: params.attachments ? [...params.attachments] : [],
    steps: params.initialStep ? [params.initialStep] : ["Connecting to perfelyniX's"],
    sources: [],
    searchPlan: null,
    workspaceActions: [],
    webImages: [],
    richBlocks: [],
    modelMeta: null,
    error: null,
    interrupted: false,
    startedAt: params.startedAt ?? Date.now(),
  };
}

export function updateSessionStreamMap(
  map: Record<string, SessionStreamState>,
  sessionId: string,
  updater: (prev: SessionStreamState | undefined) => SessionStreamState | undefined
): Record<string, SessionStreamState> {
  const prev = map[sessionId];
  const next = updater(prev);
  if (next === prev) return map;
  if (!next) {
    if (!(sessionId in map)) return map;
    const copy = { ...map };
    delete copy[sessionId];
    return copy;
  }
  return {
    ...map,
    [sessionId]: next,
  };
}

export function clearSessionStreamState(
  map: Record<string, SessionStreamState>,
  sessionId: string
): Record<string, SessionStreamState> {
  if (!(sessionId in map)) return map;
  const copy = { ...map };
  delete copy[sessionId];
  return copy;
}

export function getActiveStreamingSessionIds(
  map: Record<string, SessionStreamState>
): string[] {
  return Object.values(map)
    .filter((entry) => entry.isStreaming)
    .map((entry) => entry.sessionId);
}

export function hasStreamingPartialContent(
  state: Pick<
    SessionStreamState,
    'answer' | 'thoughts' | 'richBlocks' | 'media' | 'workspaceActions'
  >
): boolean {
  return Boolean(
    state.answer.trim().length > 0 ||
      state.thoughts.trim().length > 0 ||
      state.richBlocks.length > 0 ||
      state.media.some((m) => m.status !== 'generating' || Boolean(m.dataUrl) || Boolean(m.videoUrl)) ||
      state.workspaceActions.length > 0
  );
}

export function buildContinuationPrompt(
  originalQuery: string,
  partialAnswer?: string
): string {
  const partial = (partialAnswer || '').trim();
  if (!partial) return originalQuery;
  const tail = partial.length > 900 ? partial.slice(-900) : partial;
  return `Lanjutkan analisis sebelumnya untuk pertanyaan: "${originalQuery}"\n\nBagian terakhir yang sudah tertulis:\n"""\n${tail}\n"""\n\nLanjutkan langsung dari poin tersebut tanpa mengulang bagian sebelumnya.`;
}

export function commitPartialStreamToMessage(params: {
  sessionId: string;
  query: string;
  answer: string;
  thoughts: string;
  activities: PublicActivityItem[];
  media: GeneratedMediaItem[];
  webImages: WebImageItem[];
  richBlocks: RichBlock[];
  searchPlan?: SearchPlan;
  workspaceActions: WorkspaceActionItem[];
  workspaceSummary?: SessionMessage['workspaceSummary'];
  attachments: AttachedFile[];
  mode: SearchMode;
  model: ModelId;
  capability?: CapabilityId;
  modelUsed?: string;
  providerUsed?: string;
  connector?: ConnectorId;
  sources: SourceItem[];
  durationMs?: number;
  interruptionNote?: string;
  createdAt?: string;
}): SessionMessage | null {
  const settledMedia = params.media.filter(
    (m) => m.status !== 'generating' || Boolean(m.dataUrl) || Boolean(m.videoUrl)
  );
  const hasAnything =
    params.answer.trim().length > 0 ||
    params.thoughts.trim().length > 0 ||
    params.richBlocks.length > 0 ||
    settledMedia.length > 0 ||
    params.workspaceActions.length > 0;

  if (!hasAnything) return null;

  return {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sessionId: params.sessionId,
    query: params.query,
    answer: params.answer,
    thoughts: params.thoughts.trim() || undefined,
    publicActivities: params.activities.length > 0 ? params.activities : undefined,
    generatedMedia: settledMedia.length > 0 ? settledMedia : undefined,
    webImages: params.webImages.length > 0 ? params.webImages : undefined,
    richBlocks: params.richBlocks.length > 0 ? params.richBlocks : undefined,
    searchPlan: params.searchPlan,
    workspaceActions: params.workspaceActions.length > 0 ? params.workspaceActions : undefined,
    workspaceSummary: params.workspaceSummary,
    attachments: params.attachments.length > 0 ? params.attachments : undefined,
    mode: params.mode,
    model: params.model,
    capability: params.capability,
    modelUsed: params.modelUsed,
    providerUsed: params.providerUsed,
    connector: params.connector || 'web',
    durationMs: params.durationMs,
    feedback: 'none',
    sources: params.sources,
    relatedQuestions: [],
    interrupted: true,
    interruptionNote: sanitizeCalmInterruptionText(params.interruptionNote),
    createdAt: params.createdAt ?? new Date().toISOString(),
  };
}
