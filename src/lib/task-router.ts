import type { AttachedFile, ConnectorId, SearchMode } from '../types/perplexity';

export type TaskRouteKind =
  | 'NORMAL_CONVERSATION'
  | 'ATTACHMENT_ANALYSIS'
  | 'CODING_ISOLATED'
  | 'WORKSPACE_BUILD'
  | 'WEB_RESEARCH'
  | 'URL_READ'
  | 'IMAGE_GENERATION'
  | 'VIDEO_REQUEST';

export interface TaskRouteDecision {
  route: TaskRouteKind;
  shouldSearchWeb: boolean;
  isMediaGeneration: boolean;
  isWorkspaceTask: boolean;
  isCodingTask: boolean;
  urls: string[];
  reason: string;
}

const CASUAL_EXACT = new Set([
  'hai',
  'halo',
  'hello',
  'hi',
  'hey',
  'yo',
  'hola',
  'pagi',
  'selamat pagi',
  'selamat siang',
  'selamat sore',
  'selamat malam',
  'good morning',
  'good afternoon',
  'good evening',
  'apa kabar',
  'apa kabarmu',
  'apa kabarmu hari ini',
  'gimana kabarnya',
  'how are you',
  'how are you doing',
  'thanks',
  'thank you',
  'terima kasih',
  'makasih',
  'thx',
  'ok',
  'oke',
  'okay',
  'siap',
  'mantap',
  'tes',
  'test',
  'ping',
  'siapa kamu',
  'who are you',
  'kamu siapa',
  'kamu bisa apa',
  'what can you do',
  'bantu saya',
  'tolong bantu saya',
  'p',
  'lihat teks ini',
  'baca teks ini',
  'lihat file ini',
  'analisis ini',
  'analyze this text',
  'read this text',
]);

export function detectDirectMediaIntentFromRouter(query: string): 'image' | 'video' | null {
  const q = (query || '').trim();
  if (!q) return null;
  if (
    /(?:^|\b)(?:buatkan|bikin|generate|create|render|draw|gambar(?:kan)?|lukiskan)\s+(?:sebuah\s+|a\s+|an\s+|the\s+)?(?:foto|gambar|ilustrasi|logo|poster|image|artwork|wallpaper|picture)\b/i.test(
      q
    )
  ) {
    return 'image';
  }
  if (
    /(?:^|\b)(?:buatkan|bikin|generate|create|render)\s+(?:sebuah\s+)?(?:video|klip|animasi|storyboard\s*video|i2v|t2v)\b/i.test(
      q
    )
  ) {
    return 'video';
  }
  return null;
}

export function extractUrlsFromText(text: string): string[] {
  const matches = (text || '').match(/https?:\/\/[^\s<>"')]+/gi) || [];
  return Array.from(new Set(matches.map((u) => u.replace(/[.,;!?]+$/, ''))));
}

export function classifyPromptIntent(params: {
  query: string;
  connector?: ConnectorId | null;
  mode?: SearchMode;
  attachments?: AttachedFile[];
  hasActiveWorkspace?: boolean;
}): TaskRouteDecision {
  const q = (params.query || '').trim();
  const urls = extractUrlsFromText(q);
  const attachments = params.attachments || [];
  const lower = q.toLowerCase().replace(/[!.,?~]+/g, ' ').replace(/\s+/g, ' ').trim();

  if (!q && attachments.length === 0) {
    return {
      route: 'NORMAL_CONVERSATION',
      shouldSearchWeb: false,
      isMediaGeneration: false,
      isWorkspaceTask: false,
      isCodingTask: false,
      urls: [],
      reason: 'Empty prompt.',
    };
  }

  const explicitNoSearchOptOut =
    /\b(jangan\s+(?:search|cari|browsing|browse|pakai\s+internet|cek\s+web)|tanpa\s+(?:internet|search|pencarian(?:\s+web)?|browsing)|do\s*not\s+search|don'?t\s+search|no\s+web\s+search|without\s+(?:internet|web\s+search)|jawaban\s+langsung\s+saja)\b/i.test(
      lower
    );

  if (explicitNoSearchOptOut) {
    const isCodingOptOut = /\b(kode|code|fungsi|function|komponen|component|html|css|script|regex|sql|bug|debug|refactor)\b/i.test(
      lower
    );
    return {
      route: attachments.length > 0 ? 'ATTACHMENT_ANALYSIS' : isCodingOptOut ? 'CODING_ISOLATED' : 'NORMAL_CONVERSATION',
      shouldSearchWeb: false,
      isMediaGeneration: false,
      isWorkspaceTask: false,
      isCodingTask: isCodingOptOut,
      urls: [],
      reason: 'User explicitly opted out of web search.',
    };
  }

  const mediaIntent = detectDirectMediaIntentFromRouter(q);
  if (mediaIntent === 'image') {
    return {
      route: 'IMAGE_GENERATION',
      shouldSearchWeb: false,
      isMediaGeneration: true,
      isWorkspaceTask: false,
      isCodingTask: false,
      urls,
      reason: 'Explicit image generation prompt.',
    };
  }
  if (mediaIntent === 'video') {
    return {
      route: 'VIDEO_REQUEST',
      shouldSearchWeb: false,
      isMediaGeneration: true,
      isWorkspaceTask: false,
      isCodingTask: false,
      urls,
      reason: 'Explicit video generation/search prompt.',
    };
  }

  if (urls.length > 0) {
    return {
      route: 'URL_READ',
      shouldSearchWeb: true,
      isMediaGeneration: false,
      isWorkspaceTask: false,
      isCodingTask: false,
      urls,
      reason: 'Contains external URLs to inspect.',
    };
  }

  if (params.connector && params.connector !== 'web') {
    return {
      route: 'WEB_RESEARCH',
      shouldSearchWeb: true,
      isMediaGeneration: false,
      isWorkspaceTask: false,
      isCodingTask: false,
      urls: [],
      reason: `Scoped connector @${params.connector} selected.`,
    };
  }

  if (
    CASUAL_EXACT.has(lower) ||
    /^(hai|halo|hi|hey|hello)\s+(ai|bot|perfelynix|lynix|bro|min|kak|guys|teman)$/i.test(lower) ||
    /^(?:(?:hai|halo|hi|hey|hello)\s+)?(?:apa kabar(?:mu)?|gimana kabar(?:nya)?|bagaimana kabarmu|how are you|can you help|bisa bantu|tolong bantu)/i.test(lower)
  ) {
    return {
      route: attachments.length > 0 ? 'ATTACHMENT_ANALYSIS' : 'NORMAL_CONVERSATION',
      shouldSearchWeb: false,
      isMediaGeneration: false,
      isWorkspaceTask: false,
      isCodingTask: false,
      urls: [],
      reason: 'Conversational or attachment inspection message.',
    };
  }

  const explicitWebTrigger =
    /\b(cari|carikan|search|browse|lookup|googl|cek online|cek web|riset web|sumber internet|referensi terbaru|berita|news|terbaru|terkini|latest|current|today|hari ini|sekarang|update terbaru|harga|price|kurs|saham|bitcoin|crypto|cuaca|weather|klasemen|jadwal|rilis|release)\b/i.test(
      lower
    ) || /\b20\d{2}\b/.test(q);

  if (explicitWebTrigger) {
    return {
      route: 'WEB_RESEARCH',
      shouldSearchWeb: true,
      isMediaGeneration: false,
      isWorkspaceTask: false,
      isCodingTask: false,
      urls: [],
      reason: 'Explicit web search, current-events, price, or year-grounded request.',
    };
  }

  const isWorkspaceTask =
    params.mode === 'computer' &&
    /\b(website|landing page|halaman web|web app|aplikasi web|dashboard|portfolio|ecommerce|toko online|ui|tampilan|restyle|desain ulang|ubah warna|edit elemen|buatkan web|bikin web|workspace)\b/i.test(
      lower
    );
  if (
    isWorkspaceTask ||
    (/\b(buatkan|bikin|desain|bangun)\s+(?:sebuah\s+)?(website|landing page|halaman web|web app|aplikasi web|dashboard|portofolio|portfolio)\b/i.test(
      lower
    ))
  ) {
    return {
      route: 'WORKSPACE_BUILD',
      shouldSearchWeb: false,
      isMediaGeneration: false,
      isWorkspaceTask: true,
      isCodingTask: true,
      urls: [],
      reason: 'Interactive web workspace build/edit task.',
    };
  }

  if (params.hasActiveWorkspace && /\b(ubah|ganti|edit|perbaiki|tambahkan|hapus|warna|font|judul|tombol|navbar|hero|footer|css|html|js)\b/i.test(lower)) {
    return {
      route: 'WORKSPACE_BUILD',
      shouldSearchWeb: false,
      isMediaGeneration: false,
      isWorkspaceTask: true,
      isCodingTask: true,
      urls: [],
      reason: 'Active workspace modification prompt.',
    };
  }

  const selfContainedTask =
    /\b(lihat teks|baca file|rangkum|ringkas|summarize|summary|terjemahkan|translate|parafrase|paraphrase|perbaiki kalimat|koreksi|grammar|proofread|hitung|calculate|turunan|integral|persamaan|puisi|cerita|pantun|caption|buatkan (?:kode|code|fungsi|function|komponen|component|html|css|script|regex|sql|surat|email|cv)|bikin (?:kode|code|fungsi|function|komponen|tombol|form|script)|fix bug|debug|refactor|review kode|jelaskan kode)\b/i.test(
      lower
    );
  if (selfContainedTask) {
    const isCoding = /\b(kode|code|fungsi|function|komponen|component|html|css|script|regex|sql|bug|debug|refactor)\b/i.test(lower);
    return {
      route: isCoding ? 'CODING_ISOLATED' : attachments.length > 0 ? 'ATTACHMENT_ANALYSIS' : 'NORMAL_CONVERSATION',
      shouldSearchWeb: false,
      isMediaGeneration: false,
      isWorkspaceTask: false,
      isCodingTask: isCoding,
      urls: [],
      reason: 'Self-contained synthesis, translation, writing, or coding prompt.',
    };
  }

  if (attachments.length > 0 && !/\b(verifikasi online|cek sumber|cari di internet)\b/i.test(lower)) {
    return {
      route: 'ATTACHMENT_ANALYSIS',
      shouldSearchWeb: false,
      isMediaGeneration: false,
      isWorkspaceTask: false,
      isCodingTask: false,
      urls: [],
      reason: 'Attachment-focused query without external search need.',
    };
  }

  const foundationalSyntaxQuestion =
    /^(apa itu|apa fungsi|cara pakai|contoh|bedanya|perbedaan)\s+(?:variabel|loop|array|object|map|filter|reduce|promise|async|await|usestate|useeffect|flexbox|css grid|sql join|json|regex|git|react hook)\b/i.test(
      lower
    ) && !/\b(arsitektur|terbaru|latest|rilis|benchmark|20\d{2}|dibanding|versus|vs)\b/i.test(lower);
  if (foundationalSyntaxQuestion) {
    return {
      route: 'CODING_ISOLATED',
      shouldSearchWeb: false,
      isMediaGeneration: false,
      isWorkspaceTask: false,
      isCodingTask: true,
      urls: [],
      reason: 'Foundational programming concept answered reliably without web lookup.',
    };
  }

  const externalFactQuestion =
    /\b(apa itu|apa yang dimaksud|siapa itu|siapakah|kapan|dimana|di mana|berapa banyak|berapa harga|sejarah|spesifikasi|perbandingan|bandingkan|compare|versus|vs|kelebihan|kekurangan|arsitektur|bagaimana cara kerja|what is|who is|when did|where is|how does)\b/i.test(
      lower
    );
  if (externalFactQuestion) {
    return {
      route: 'WEB_RESEARCH',
      shouldSearchWeb: true,
      isMediaGeneration: false,
      isWorkspaceTask: false,
      isCodingTask: false,
      urls: [],
      reason: 'External factual/comparison knowledge question.',
    };
  }

  return {
    route: 'NORMAL_CONVERSATION',
    shouldSearchWeb: false,
    isMediaGeneration: false,
    isWorkspaceTask: false,
    isCodingTask: false,
    urls: [],
    reason: 'Direct conversational/reasoning response without unnecessary web search.',
  };
}
