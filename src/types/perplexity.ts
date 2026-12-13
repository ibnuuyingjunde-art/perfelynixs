export type SearchMode = 'search' | 'computer';

export type CapabilityId = 'auto' | 'deep-research' | 'model-council';

export type ModelId =
  | 'best'
  | 'lynix-core'
  | 'lynix-swift'
  | 'lynix-balanced'
  | 'lynix-deep'
  | 'lynix-instant'
  | 'glm-5.3-flash'
  | 'deepseek-v4.1-flash'
  | 'gemini-4-hydrogen'
  | 'gemini-4-hydrogen-deep'
  | 'gemini-4-hydrogen-fast'
  | 'deep-research'
  | 'model-council';

export type ConnectorId =
  | 'web'
  | 'academic'
  | 'finance'
  | 'code'
  | 'nejm'
  | 'rsc'
  | 'bmj';

export type NavView =
  | 'home'
  | 'thread'
  | 'projects'
  | 'code'
  | 'teammates'
  | 'automations'
  | 'artifacts'
  | 'plugins'
  | 'discover'
  | 'finance'
  | 'health'
  | 'academic'
  | 'patents';

export type PlanTier = 'free' | 'pro' | 'max';

export type AttachmentKind = 'image' | 'video' | 'folder' | 'zip' | 'txt' | 'code' | 'document';

export interface PerplexityUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  plan: PlanTier;
  provider: 'google' | 'github' | 'email' | 'sso';
}

export interface SourceItem {
  id: number;
  title: string;
  url: string;
  domain: string;
  snippet?: string;
  faviconUrl: string;
  publisher?: string;
  author?: string;
  publishedAt?: string;
  retrievedAt?: string;
  sourceType?: 'web' | 'news' | 'docs' | 'academic' | 'community' | 'media' | 'pdf';
  claims?: string[];
}

export interface WebImageItem {
  url: string;
  title: string;
  sourceUrl: string;
  domain: string;
  caption?: string;
  width?: number;
  height?: number;
  aspectRatio?: string;
  attribution?: string;
  section?: string;
}

export interface WebVideoItem {
  url: string;
  title: string;
  channel?: string;
  thumbnailUrl?: string;
  duration?: string;
  description?: string;
  embedUrl?: string;
  domain?: string;
}

export interface SearchPlan {
  understanding: string;
  subQueries: string[];
  shouldSearchWeb: boolean;
}

export interface WorkspaceActionItem {
  id: string;
  kind:
    | 'understanding'
    | 'web-search'
    | 'web-images'
    | 'plugin'
    | 'file-read'
    | 'code-exec'
    | 'media-gen'
    | 'diagram'
    | 'workspace';
  title: string;
  detail?: string;
  command?: string;
  status: 'running' | 'done' | 'error';
  timestamp: string;
}

export type PublicActivityStage =
  | 'thinking'
  | 'researching'
  | 'analyzing'
  | 'routing'
  | 'searching'
  | 'reading'
  | 'coding'
  | 'building'
  | 'images'
  | 'generating'
  | 'writing'
  | 'workspace'
  | 'tool'
  | 'done'
  | 'error';

export interface PublicActivityItem {
  id: string;
  stage: PublicActivityStage;
  label: string;
  detail?: string;
  faviconUrl?: string;
  domains?: string[];
  sourceCount?: number;
  state?: 'running' | 'done' | 'error';
  timestamp: string | number;
}

export type RichBlockType =
  | 'text'
  | 'heading'
  | 'image'
  | 'image_gallery'
  | 'diagram'
  | 'chart'
  | 'table'
  | 'rich_card'
  | 'comparison'
  | 'map'
  | 'code'
  | 'document'
  | 'three_d_scene'
  | 'interactive_visualization'
  | 'citation'
  | 'timeline'
  | 'steps'
  | 'video'
  | 'audio'
  | 'link_preview'
  | 'website_collection'
  | 'faq'
  | 'callout'
  | 'stats'
  | 'tabs';

export type DiagramVariant =
  | 'flowchart'
  | 'sequence'
  | 'mindmap'
  | 'architecture'
  | 'erd'
  | 'class'
  | 'state'
  | 'gantt'
  | 'other';

export type ChartVariant =
  | 'bar'
  | 'line'
  | 'pie'
  | 'doughnut'
  | 'area'
  | 'scatter'
  | 'radar';

export type RichCardVariant =
  | 'information'
  | 'profile'
  | 'product'
  | 'statistics'
  | 'feature'
  | 'media'
  | 'comparison'
  | 'portfolio';

export type ThreeDScenePreset =
  | 'solar_system'
  | 'molecular_lattice'
  | 'architectural_tower'
  | 'terrain_surface'
  | 'robotic_cat'
  | 'turbine_engine'
  | 'data_cubes';

export type InteractiveFormulaKind =
  | 'compound_interest'
  | 'projectile_motion'
  | 'wave_interference'
  | 'supply_demand'
  | 'growth_curve';

export interface RichTextBlock {
  id: string;
  type: 'text';
  placementParagraph?: number;
  content: string;
}

export interface RichHeadingBlock {
  id: string;
  type: 'heading';
  placementParagraph?: number;
  level: 1 | 2 | 3;
  text: string;
  subtitle?: string;
}

export interface RichImageBlock {
  id: string;
  type: 'image';
  placementParagraph?: number;
  status?: 'generating' | 'ready' | 'error';
  prompt: string;
  caption?: string;
  url?: string;
  sourceUrl?: string;
  attribution?: string;
  model?: string;
  provider?: string;
  aspectRatio?: string;
  errorMessage?: string;
}

export type GalleryLayoutVariant = 'list' | 'grid' | 'carousel' | 'masonry' | 'before_after';

export interface RichGalleryBlock {
  id: string;
  type: 'image_gallery';
  placementParagraph?: number;
  title?: string;
  query?: string;
  layout?: GalleryLayoutVariant;
  beforeImageUrl?: string;
  afterImageUrl?: string;
  beforeLabel?: string;
  afterLabel?: string;
  items: Array<{
    url: string;
    title: string;
    sourceUrl: string;
    domain: string;
    caption?: string;
    width?: number;
    height?: number;
    attribution?: string;
    section?: string;
  }>;
}

export interface RichDiagramBlock {
  id: string;
  type: 'diagram';
  placementParagraph?: number;
  title: string;
  diagramType: DiagramVariant;
  mermaidCode: string;
  fallbackSvg?: string;
  summary?: string;
}

export interface RichChartBlock {
  id: string;
  type: 'chart';
  placementParagraph?: number;
  title: string;
  subtitle?: string;
  chartType: ChartVariant;
  labels?: string[];
  series: Array<{
    name: string;
    data: Array<number | [number, number]>;
  }>;
  unit?: string;
  xLabel?: string;
  yLabel?: string;
}

export interface RichTableBlock {
  id: string;
  type: 'table';
  placementParagraph?: number;
  title?: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  caption?: string;
}

export interface RichCardBlock {
  id: string;
  type: 'rich_card';
  placementParagraph?: number;
  variant: RichCardVariant;
  title: string;
  subtitle?: string;
  badge?: string;
  description?: string;
  imageUrl?: string;
  stats?: Array<{
    label: string;
    value: string;
    delta?: string;
    positive?: boolean;
  }>;
  tags?: string[];
  actions?: Array<{
    label: string;
    url?: string;
    query?: string;
  }>;
}

export interface RichComparisonBlock {
  id: string;
  type: 'comparison';
  placementParagraph?: number;
  title: string;
  entities: Array<{
    name: string;
    badge?: string;
    highlight?: boolean;
    imageUrl?: string;
    imageQuery?: string;
    pros?: string[];
    cons?: string[];
  }>;
  criteria: Array<{
    label: string;
    values: string[];
  }>;
  verdict?: string;
}

export interface RichMapBlock {
  id: string;
  type: 'map';
  placementParagraph?: number;
  title: string;
  center?: [number, number];
  zoom?: number;
  queryLocation?: string;
  markers: Array<{
    label: string;
    lat: number;
    lng: number;
    description?: string;
    category?: string;
  }>;
  route?: Array<[number, number]>;
}

export interface RichCodeBlock {
  id: string;
  type: 'code';
  placementParagraph?: number;
  title?: string;
  filename?: string;
  language: string;
  code: string;
}

export interface RichDocumentBlock {
  id: string;
  type: 'document';
  placementParagraph?: number;
  title: string;
  summary?: string;
  markdown: string;
}

export interface RichThreeDBlock {
  id: string;
  type: 'three_d_scene';
  placementParagraph?: number;
  title: string;
  description?: string;
  scenePreset: ThreeDScenePreset;
  background?: 'studio' | 'night' | 'day';
  accentColor?: string;
  objects?: Array<{
    name: string;
    shape: 'box' | 'sphere' | 'cylinder' | 'cone' | 'torus';
    position: [number, number, number];
    scale?: [number, number, number];
    color?: string;
    metalness?: number;
    roughness?: number;
  }>;
  labels?: Array<{
    text: string;
    position: [number, number, number];
  }>;
}

export interface RichInteractiveVizBlock {
  id: string;
  type: 'interactive_visualization';
  placementParagraph?: number;
  title: string;
  description?: string;
  formulaKind: InteractiveFormulaKind;
  parameters: Array<{
    key: string;
    label: string;
    min: number;
    max: number;
    step: number;
    defaultValue: number;
    unit?: string;
  }>;
}

export interface RichCitationBlock {
  id: string;
  type: 'citation';
  placementParagraph?: number;
  title?: string;
  sources: SourceItem[];
}

export interface RichTimelineBlock {
  id: string;
  type: 'timeline';
  placementParagraph?: number;
  title: string;
  subtitle?: string;
  steps: Array<{
    stepNumber?: number;
    stageLabel: string;
    title: string;
    description: string;
    date?: string;
    imageUrl?: string;
    imageQuery?: string;
    imageSourceUrl?: string;
    imageDomain?: string;
    attribution?: string;
    badge?: string;
  }>;
}

export interface RichStepsBlock {
  id: string;
  type: 'steps';
  placementParagraph?: number;
  title: string;
  subtitle?: string;
  items: Array<{
    stepNumber: number;
    title: string;
    description: string;
    codeSnippet?: string;
    imageUrl?: string;
    imageQuery?: string;
    tip?: string;
  }>;
}

export interface RichVideoBlock {
  id: string;
  type: 'video';
  placementParagraph?: number;
  title: string;
  url: string;
  embedUrl?: string;
  thumbnailUrl?: string;
  channel?: string;
  duration?: string;
  description?: string;
  query?: string;
  sourceDomain?: string;
}

export interface RichAudioBlock {
  id: string;
  type: 'audio';
  placementParagraph?: number;
  title: string;
  audioUrl?: string;
  sourceUrl?: string;
  artist?: string;
  duration?: string;
  description?: string;
  transcript?: string;
  coverImageUrl?: string;
}

export interface RichLinkPreviewBlock {
  id: string;
  type: 'link_preview';
  placementParagraph?: number;
  url: string;
  title: string;
  description?: string;
  domain: string;
  faviconUrl?: string;
  imageUrl?: string;
  publisher?: string;
  publishedAt?: string;
}

export interface RichWebsiteCollectionBlock {
  id: string;
  type: 'website_collection';
  placementParagraph?: number;
  title: string;
  subtitle?: string;
  items: Array<{
    url: string;
    title: string;
    description?: string;
    domain: string;
    faviconUrl?: string;
    imageUrl?: string;
    category?: string;
  }>;
}

export interface RichFaqBlock {
  id: string;
  type: 'faq';
  placementParagraph?: number;
  title: string;
  items: Array<{
    question: string;
    answer: string;
  }>;
}

export interface RichCalloutBlock {
  id: string;
  type: 'callout';
  placementParagraph?: number;
  variant: 'info' | 'fact' | 'warning' | 'conflict' | 'tip';
  title: string;
  content: string;
  sources?: Array<{ label: string; url?: string }>;
}

export interface RichStatsBlock {
  id: string;
  type: 'stats';
  placementParagraph?: number;
  title?: string;
  subtitle?: string;
  items: Array<{
    label: string;
    value: string;
    delta?: string;
    positive?: boolean;
    detail?: string;
  }>;
}

export interface RichTabsBlock {
  id: string;
  type: 'tabs';
  placementParagraph?: number;
  title?: string;
  tabs: Array<{
    id: string;
    label: string;
    summary?: string;
    content: string;
    code?: {
      language: string;
      snippet: string;
    };
  }>;
}

export type RichBlock =
  | RichTextBlock
  | RichHeadingBlock
  | RichImageBlock
  | RichGalleryBlock
  | RichDiagramBlock
  | RichChartBlock
  | RichTableBlock
  | RichCardBlock
  | RichComparisonBlock
  | RichMapBlock
  | RichCodeBlock
  | RichDocumentBlock
  | RichThreeDBlock
  | RichInteractiveVizBlock
  | RichCitationBlock
  | RichTimelineBlock
  | RichStepsBlock
  | RichVideoBlock
  | RichAudioBlock
  | RichLinkPreviewBlock
  | RichWebsiteCollectionBlock
  | RichFaqBlock
  | RichCalloutBlock
  | RichStatsBlock
  | RichTabsBlock;

export interface WorkspaceFile {
  path: string;
  language: 'html' | 'css' | 'javascript' | 'typescript' | 'json' | 'markdown' | 'text';
  content: string;
}

export interface WorkspaceDbTable {
  name: string;
  columns: Array<{ name: string; type: 'text' | 'number' | 'boolean' | 'date' }>;
  rows: Array<Record<string, string | number | boolean>>;
}

export interface WorkspaceSeoConfig {
  advancedSeoEnabled: boolean;
  title: string;
  description: string;
  ogImage?: string;
  keywords?: string;
  canonicalDomain?: string;
}

export interface WorkspaceVersion {
  id: string;
  label: string;
  timestamp: string;
  files: WorkspaceFile[];
  dbTables?: WorkspaceDbTable[];
  seo?: WorkspaceSeoConfig;
}

export interface WorkspaceProject {
  id: string;
  name: string;
  summary?: string;
  routePath: string;
  published: boolean;
  publishedUrl?: string;
  hideBadge: boolean;
  features: string[];
  files: WorkspaceFile[];
  dbTables: WorkspaceDbTable[];
  seo: WorkspaceSeoConfig;
  versions: WorkspaceVersion[];
  editedFilesCount?: number;
  readFilesCount?: number;
  updatedAt: string;
}

export interface ElementInspectorSelection {
  lynixId: string;
  tagName: string;
  textContent: string;
  styles: {
    color: string;
    backgroundColor: string;
    fontSize: string;
    fontWeight: string;
    borderRadius: string;
    borderWidth: string;
    borderColor: string;
    padding: string;
    display: string;
  };
}

export interface ElementInspectorPatch {
  lynixId: string;
  textContent?: string;
  styles?: Partial<ElementInspectorSelection['styles']>;
}

export interface AttachedFile {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind?: AttachmentKind;
  previewUrl?: string;
  posterUrl?: string;
  durationSec?: number;
  lineCount?: number;
  charCount?: number;
  fileCount?: number;
  entryPaths?: string[];
  textContent?: string;
  base64Data?: string;
}

export interface GeneratedMediaItem {
  id: string;
  kind: 'image' | 'video-spec';
  status?: 'generating' | 'ready' | 'error';
  prompt: string;
  model: string;
  provider: string;
  dataUrl?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  errorMessage?: string;
  engine?: string;
  duration?: string;
  aspectRatio?: string;
  sourceUrl?: string;
  createdAt: string;
}

export interface SessionMessage {
  id: string;
  sessionId: string;
  query: string;
  answer: string;
  thoughts?: string;
  publicActivities?: PublicActivityItem[];
  attachments?: AttachedFile[];
  generatedMedia?: GeneratedMediaItem[];
  webImages?: WebImageItem[];
  searchPlan?: SearchPlan;
  workspaceActions?: WorkspaceActionItem[];
  richBlocks?: RichBlock[];
  workspaceSummary?: {
    projectId: string;
    projectName: string;
    editedCount: number;
    readCount: number;
    activityLabel?: string;
  };
  mode: SearchMode;
  model: ModelId;
  capability?: CapabilityId;
  modelUsed?: string;
  providerUsed?: string;
  connector?: ConnectorId;
  durationMs?: number;
  feedback: 'none' | 'up' | 'down';
  sources: SourceItem[];
  relatedQuestions: string[];
  diagramSvg?: string;
  steps?: string[];
  interrupted?: boolean;
  interruptionNote?: string;
  createdAt: string;
}

export interface SessionThread {
  id: string;
  title: string;
  mode: SearchMode;
  model: ModelId;
  capability?: CapabilityId;
  projectId?: string;
  workspace?: WorkspaceProject;
  isPinned: boolean;
  incognito?: boolean;
  messages: SessionMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface ProjectFileItem {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  content: string;
  createdAt: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  pinned?: boolean;
  archived?: boolean;
  files?: ProjectFileItem[];
  createdAt: string;
  updatedAt: string;
}

export interface TeammateItem {
  id: string;
  name: string;
  role: string;
  instructions: string;
  active: boolean;
  avatarType?: string;
  avatarSeed?: number;
  accentColor?: string;
  avatarImageUrl?: string;
  category?: string;
  tagline?: string;
  starterPrompts?: string[];
  templateId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AutomationItem {
  id: string;
  title: string;
  prompt: string;
  cadence: 'hourly' | 'daily' | 'weekly';
  enabled: boolean;
  lastOutput?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ArtifactCommentItem {
  id: string;
  authorName: string;
  text: string;
  createdAt: string;
}

export interface ArtifactItem {
  id: string;
  title: string;
  kind: 'diagram' | 'document' | 'code' | 'image' | 'three_d' | 'workspace';
  content: string;
  sizeBytes?: number;
  sessionId?: string;
  comments?: ArtifactCommentItem[];
  lastOpenedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type ToolCallName =
  | 'remove_background'
  | 'remove_watermark'
  | 'edit_image'
  | 'scan_ai_slop'
  | 'pinterest_search'
  | 'github_search'
  | 'clone_website'
  | 'web_to_prompt'
  | 'vps_exec'
  | 'web_search'
  | 'read_webpage'
  | 'search_images'
  | 'search_videos';

export interface ToolCallDirective {
  tool: ToolCallName;
  args: Record<string, unknown>;
}

export interface PluginItem {
  id: string;
  name: string;
  category: string;
  description: string;
  enabled: boolean;
  requiresAtTrigger: boolean;
  connected?: boolean;
  latencyMs?: number;
  endpointLabel?: string;
}

export interface StorageQuotaStatus {
  plan: PlanTier;
  usedBytes: number;
  quotaBytes: number;
  remainingBytes: number;
  percentUsed: number;
  artifactsCount: number;
  vpsNode: string;
}

export interface PluginSampleResult {
  title: string;
  url: string;
  snippet: string;
}

export interface McpToolInfo {
  name: string;
  description?: string;
}

export interface PluginConnectionState {
  id: string;
  name: string;
  connected: boolean;
  statusText: string;
  endpointLabel: string;
  customEndpoint?: string;
  hasSecretToken?: boolean;
  latencyMs?: number;
  lastTestedAt?: string;
  sampleResults?: PluginSampleResult[];
  tools?: McpToolInfo[];
}

export interface CustomMcpServerItem {
  id: string;
  name: string;
  endpointUrl: string;
  transport: 'http' | 'sse';
  enabled: boolean;
  hasSecretToken?: boolean;
  connected?: boolean;
  statusText?: string;
  latencyMs?: number;
  lastTestedAt?: string;
  tools: McpToolInfo[];
}

export interface HermesNodeStatus {
  id: string;
  name: string;
  sshHint: string;
  configured: boolean;
  reachable: boolean;
  hermesStatus: string;
  skillsCount: number;
  skills: string[];
  diskFree?: string;
  lastCheckedAt: string;
}

export interface HermesClusterStatus {
  primaryModel: string;
  fallbackModels: string[];
  timeoutMs: number;
  orchestrationActive: boolean;
  scrapeMediaReady: boolean;
  nodes: HermesNodeStatus[];
}

export interface MediaModelSpec {
  id: string;
  name: string;
  kind: 'image' | 'video';
  provider: string;
  sourceUrl: string;
  description: string;
  highlights: string[];
  executableOnServer: boolean;
}

export interface TerminalExecResult {
  ok: boolean;
  nodeId: string;
  command: string;
  output: string;
  executedAt: string;
}

export interface AppToast {
  id: string;
  title: string;
  description?: string;
  variant: 'info' | 'warning' | 'error' | 'success';
}

export interface DiscoverStory {
  id: string;
  title: string;
  summary: string;
  category: string;
  sourceDomain: string;
  url: string;
  publishedLabel: string;
}

export type ComputerEffort = 'light' | 'standard' | 'max';

export interface FinanceAsset {
  symbol: string;
  name: string;
  price: string;
  changePct: string;
  changeAbs: string;
  positive: boolean;
  sparkline: number[];
}

export interface FinanceSummaryItem {
  title: string;
  detail: string;
  sourceCount: number;
}

export interface FinanceHeatmapTile {
  ticker: string;
  change: string;
  positive: boolean;
  sector: string;
}

export interface FinanceSnapshot {
  tab: string;
  sentimentLabel: string;
  marketStatus: string;
  topAssets: FinanceAsset[];
  marketSummaries: FinanceSummaryItem[];
  watchlist: FinanceAsset[];
  heatmap: FinanceHeatmapTile[];
  predictions: Array<{ question: string; outcomes: Array<{ label: string; prob: string; delta: string }> }>;
  discoverNews: DiscoverStory[];
}

export interface MemoryFileItem {
  id: string;
  title: string;
  content: string;
  category: 'preference' | 'project' | 'skill' | 'context';
  updatedAt: string;
}

export interface QuietHourRule {
  id: string;
  label: string;
  enabled: boolean;
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
  days: number[]; // 0 = Ming, 1 = Sen, ... 6 = Sab
}

export interface WellbeingSettings {
  restReminderEnabled: boolean;
  restReminderIntervalMin: number;
  quietHoursEnabled: boolean;
  quietHours: QuietHourRule[];
  reflectionEnabled: boolean;
  reflectionPeriodDays: 7 | 30 | 90;
}

export interface CapabilityPreferences {
  webSearch: boolean;
  artifacts: boolean;
  inChatVisualizations: boolean;
  codeExecution: boolean;
  outboundNetworkAccess: boolean;
  toolAccess: 'prompt' | 'auto' | 'restricted';
  modelSwitchOnFlag: boolean;
}

export interface NotificationPreferences {
  pushEnabled: boolean;
  emailDigestEnabled: boolean;
  completionSound: boolean;
  quietRespectsNotifications: boolean;
}

export interface VoicePreferences {
  voiceId: 'lembut' | 'ringan' | 'tegas' | 'tenang';
  voiceLanguage: 'id-ID' | 'en-US' | 'ja-JP' | 'es-ES';
  dictationLanguage: 'id-ID' | 'en-US' | 'ja-JP' | 'es-ES';
  speechRate: number;
  autoSpeakReplies: boolean;
}

export interface UserSettingsProfile {
  displayName: string;
  nickname?: string;
  username: string;
  avatarColor?: string;
  avatarDataUrl?: string;
  theme: 'system' | 'light' | 'dark';
  fontStyle?: 'default' | 'system';
  responseFont?: 'match' | 'sans' | 'serif';
  language: string;
  answerFont: 'sans' | 'serif';
  autosuggest: boolean;
  showShortcutHints: boolean;
  notificationSoundEnabled?: boolean;
  defaultMediaEngine:
    | 'lynix-visual-studio'
    | 'lynix-photoreal'
    | 'lynix-motion-studio'
    | 'scrape-flux'
    | 'g-biglove-xl'
    | 'upsampler-ltx-2.5';
  dataRetention: boolean;
  aiTrainingOptOut: boolean;
  memoryEnabled?: boolean;
  sensitiveMemoryEnabled?: boolean;
  memoryPausedUntil?: string;
  memoryItems?: MemoryFileItem[];
  capabilities?: CapabilityPreferences;
  notifications?: NotificationPreferences;
  privacyShareMode?: 'private' | 'link';
  alwaysShareNewChats?: boolean;
  wellbeing?: WellbeingSettings;
  voicePrefs?: VoicePreferences;
  aiBio: string;
  aiFormatting: 'auto' | 'bullets' | 'paragraphs';
  aiTone: 'balanced' | 'concise' | 'technical' | 'casual';
  aiInterests: string;
  aiLocation: string;
  aiCustomInstructions: string;
}

