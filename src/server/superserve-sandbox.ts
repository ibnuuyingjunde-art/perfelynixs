import {
  AuthenticationError,
  BillingError,
  NotFoundError,
  Sandbox,
} from '@superserve/sdk';
import { redactSensitiveSecrets } from '../lib/perplexity-utils';

export type SuperserveEnvMap = Record<string, string | undefined>;

export interface SuperserveCredentialEntry {
  label: 'primary' | 'backup';
  sandboxId: string;
  apiKey: string;
}

export type SuperserveErrorCode =
  | 'unconfigured'
  | 'billing_exhausted'
  | 'auth_failed'
  | 'validation_error'
  | 'exec_failed';

export class SuperserveSandboxError extends Error {
  readonly code: SuperserveErrorCode;
  readonly statusCode?: number;

  constructor(code: SuperserveErrorCode, message: string, statusCode?: number) {
    super(message);
    this.name = 'SuperserveSandboxError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

function readEnvValue(env: SuperserveEnvMap | undefined, key: string): string {
  const fromArg = env?.[key];
  if (typeof fromArg === 'string' && fromArg.trim()) return fromArg.trim();
  if (typeof process !== 'undefined' && typeof process.env?.[key] === 'string') {
    const val = process.env[key];
    if (val && val.trim()) return val.trim();
  }
  return '';
}

export function resolveSuperserveCredentials(
  env?: SuperserveEnvMap
): SuperserveCredentialEntry[] {
  const primaryId = readEnvValue(env, 'SUPERSERVE_SANDBOX_ID');
  const backupId = readEnvValue(env, 'SUPERSERVE_SANDBOX_ID_BACKUP') || primaryId;
  const primaryKey = readEnvValue(env, 'SUPERSERVE_API_KEY');
  const backupKey = readEnvValue(env, 'SUPERSERVE_API_KEY_BACKUP');

  const entries: SuperserveCredentialEntry[] = [];
  if (primaryKey) {
    entries.push({ label: 'primary', sandboxId: primaryId, apiKey: primaryKey });
  }
  if (backupKey && backupKey !== primaryKey) {
    entries.push({ label: 'backup', sandboxId: backupId, apiKey: backupKey });
  }
  return entries;
}

export function normalizeSandboxFilePath(rawPath: string): string {
  const trimmed = (rawPath || '').trim().replace(/\\/g, '/');
  if (!trimmed || trimmed.includes('\0')) {
    throw new SuperserveSandboxError('validation_error', 'Path file sandbox tidak valid.');
  }
  const segments = trimmed.split('/').filter(Boolean);
  if (segments.length === 0 || segments.some((s) => s === '.' || s === '..')) {
    throw new SuperserveSandboxError('validation_error', 'Path traversal di sandbox ditolak.');
  }
  const first = segments[0]?.toLowerCase() || '';
  if (['etc', 'root', 'proc', 'sys', 'dev', 'boot', 'var'].includes(first) || segments.includes('.ssh')) {
    throw new SuperserveSandboxError('validation_error', 'Akses direktori sistem di luar workspace ditolak.');
  }
  if (first === 'workspace' || first === 'tmp') {
    return `/${segments.join('/')}`;
  }
  return `/workspace/${segments.join('/')}`;
}

const SECRET_EXFIL_CMD_RE =
  /(?:SUPERSERVE_API_KEY|SUPERSERVE_API_KEY_BACKUP|SUPERSERVE_SANDBOX_ID|DAHL_API_KEY|GEMINI_API_KEY|MEGASEEK_API_KEY|HERMES_BRIDGE_SECRET|SESSION_SECRET|printenv|\/proc\/self\/environ|cat\s+\.env)/i;

export function validateSandboxCommand(rawCommand: string): string {
  const cmd = (rawCommand || '').trim();
  if (!cmd) {
    throw new SuperserveSandboxError('validation_error', 'Perintah sandbox tidak boleh kosong.');
  }
  if (cmd.includes('\0') || cmd.length > 4000) {
    throw new SuperserveSandboxError('validation_error', 'Format atau panjang perintah sandbox tidak valid.');
  }
  if (SECRET_EXFIL_CMD_RE.test(cmd)) {
    throw new SuperserveSandboxError(
      'validation_error',
      'Perintah membaca environment/kredensial rahasia tidak diizinkan.'
    );
  }
  return cmd;
}

function getErrStatus(err: unknown): number | undefined {
  if (typeof err === 'object' && err !== null && 'statusCode' in err) {
    const code = Number((err as { statusCode?: unknown }).statusCode);
    return Number.isFinite(code) ? code : undefined;
  }
  return undefined;
}

function isFailoverEligible(err: unknown): boolean {
  if (
    err instanceof BillingError ||
    err instanceof AuthenticationError ||
    err instanceof NotFoundError
  ) {
    return true;
  }
  const status = getErrStatus(err);
  return status === 401 || status === 402 || status === 403 || status === 404 || status === 429;
}

async function connectCredential(cred: SuperserveCredentialEntry): Promise<{
  sandbox: Sandbox;
  usedLabel: 'primary' | 'backup';
  sandboxId: string;
}> {
  if (cred.sandboxId) {
    try {
      const sandbox = await Sandbox.connect(cred.sandboxId, { apiKey: cred.apiKey });
      return { sandbox, usedLabel: cred.label, sandboxId: sandbox.id };
    } catch (err) {
      if (!(err instanceof NotFoundError || getErrStatus(err) === 404)) {
        throw err;
      }
    }
  }

  const list = await Sandbox.list({ apiKey: cred.apiKey });
  const preferred =
    list.find((s) => s.name.toLowerCase().includes('perfelynix')) ||
    list.find((s) => s.status === 'active') ||
    list[0];

  if (preferred) {
    const sandbox = await Sandbox.connect(preferred.id, { apiKey: cred.apiKey });
    return { sandbox, usedLabel: cred.label, sandboxId: sandbox.id };
  }

  const created = await Sandbox.create({
    name: 'perfelynix-sandbox',
    apiKey: cred.apiKey,
  });
  return { sandbox: created, usedLabel: cred.label, sandboxId: created.id };
}

export async function connectSuperserveWithFailover(env?: SuperserveEnvMap): Promise<{
  sandbox: Sandbox;
  usedLabel: 'primary' | 'backup';
  sandboxId: string;
}> {
  const creds = resolveSuperserveCredentials(env);
  if (creds.length === 0) {
    throw new SuperserveSandboxError(
      'unconfigured',
      'Konfigurasi cloud sandbox belum tersedia pada environment server.'
    );
  }

  let sawBilling = false;
  let sawAuth = false;
  let lastError: unknown = null;

  for (const cred of creds) {
    try {
      return await connectCredential(cred);
    } catch (err) {
      lastError = err;
      const status = getErrStatus(err);
      if (err instanceof BillingError || status === 402) {
        sawBilling = true;
      } else if (err instanceof AuthenticationError || status === 401 || status === 403) {
        sawAuth = true;
      }
      if (!isFailoverEligible(err)) {
        throw new SuperserveSandboxError(
          'exec_failed',
          redactSensitiveSecrets(
            err instanceof Error ? err.message : 'Gagal terhubung ke cloud sandbox.'
          ),
          status
        );
      }
    }
  }

  if (sawBilling) {
    throw new SuperserveSandboxError(
      'billing_exhausted',
      'Kredit cloud sandbox saat ini telah habis. Silakan isi ulang kuota sandbox atau gunakan fallback lokal.',
      402
    );
  }
  if (sawAuth) {
    throw new SuperserveSandboxError(
      'auth_failed',
      'Autentikasi API key cloud sandbox ditolak.',
      401
    );
  }
  throw new SuperserveSandboxError(
    'exec_failed',
    redactSensitiveSecrets(
      lastError instanceof Error ? lastError.message : 'Cloud sandbox tidak dapat dijangkau.'
    ),
    getErrStatus(lastError)
  );
}

export async function execSuperserveSandboxTool(params: {
  action?: 'exec' | 'write' | 'read' | 'list';
  command?: string;
  filePath?: string;
  content?: string;
  env?: SuperserveEnvMap;
}): Promise<{
  ok: boolean;
  provider: 'superserve';
  credentialSlot: 'primary' | 'backup';
  sandboxId: string;
  action: string;
  commandLabel: string;
  output: string;
  files: string[];
}> {
  const action = params.action || 'exec';
  const { sandbox, usedLabel, sandboxId } = await connectSuperserveWithFailover(params.env);

  const listFilesBestEffort = async (): Promise<string[]> => {
    try {
      const res = await sandbox.commands.run(
        'ls -1a /workspace 2>/dev/null || ls -1a',
        { timeoutMs: 8000 }
      );
      return (res.stdout || '')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line && line !== '.' && line !== '..')
        .slice(0, 60);
    } catch {
      return [];
    }
  };

  if (action === 'list') {
    const res = await sandbox.commands.run(
      'mkdir -p /workspace && ls -la /workspace',
      { timeoutMs: 12000 }
    );
    const files = await listFilesBestEffort();
    const text = redactSensitiveSecrets((res.stdout || res.stderr || '(sandbox kosong)').trim());
    return {
      ok: true,
      provider: 'superserve',
      credentialSlot: usedLabel,
      sandboxId,
      action: 'list',
      commandLabel: 'ls -la /workspace',
      output: text.slice(0, 6000),
      files,
    };
  }

  if (action === 'write') {
    if (!params.filePath) {
      throw new SuperserveSandboxError('validation_error', 'filePath wajib diisi untuk action=write.');
    }
    const safePath = normalizeSandboxFilePath(params.filePath);
    const body = String(params.content ?? '').slice(0, 512 * 1024);
    await sandbox.files.write(safePath, body, { timeoutMs: 20000 });
    const files = await listFilesBestEffort();
    return {
      ok: true,
      provider: 'superserve',
      credentialSlot: usedLabel,
      sandboxId,
      action: 'write',
      commandLabel: `write ${safePath} (${body.length} chars)`,
      output: `Berhasil menulis ${safePath} ke Cloud Sandbox.`,
      files,
    };
  }

  if (action === 'read') {
    if (!params.filePath) {
      throw new SuperserveSandboxError('validation_error', 'filePath wajib diisi untuk action=read.');
    }
    const safePath = normalizeSandboxFilePath(params.filePath);
    const rawText = await sandbox.files.readText(safePath, { timeoutMs: 20000 });
    const files = await listFilesBestEffort();
    return {
      ok: true,
      provider: 'superserve',
      credentialSlot: usedLabel,
      sandboxId,
      action: 'read',
      commandLabel: `cat ${safePath}`,
      output: redactSensitiveSecrets(rawText.slice(0, 12000)),
      files,
    };
  }

  const safeCmd = validateSandboxCommand(params.command || 'ls -la /workspace');
  const wrappedCmd = `mkdir -p /workspace && cd /workspace && ${safeCmd}`;
  const result = await sandbox.commands.run(wrappedCmd, { timeoutMs: 25000 });
  const combined = redactSensitiveSecrets(
    [result.stdout, result.stderr].filter((s) => s && s.trim()).join('\n').trim() ||
      `Exit code ${result.exitCode}`
  );
  const files = await listFilesBestEffort();

  return {
    ok: result.exitCode === 0,
    provider: 'superserve',
    credentialSlot: usedLabel,
    sandboxId,
    action: 'exec',
    commandLabel: safeCmd,
    output: combined.slice(0, 8000),
    files,
  };
}

export async function probeSuperserveSandboxHealth(env?: SuperserveEnvMap): Promise<{
  configured: boolean;
  status: 'connected' | 'billing_exhausted' | 'auth_failed' | 'unconfigured' | 'error';
  sandboxIdMasked: string;
  sandboxName?: string;
  message: string;
}> {
  const creds = resolveSuperserveCredentials(env);
  if (creds.length === 0) {
    return {
      configured: false,
      status: 'unconfigured',
      sandboxIdMasked: '',
      message: 'Cloud sandbox credentials not configured.',
    };
  }

  const rawId = creds[0]?.sandboxId || '';
  const masked =
    rawId.length > 10 ? `${rawId.slice(0, 6)}…${rawId.slice(-4)}` : rawId ? '***' : '';

  try {
    const conn = await connectSuperserveWithFailover(env);
    return {
      configured: true,
      status: 'connected',
      sandboxIdMasked: masked || `${conn.sandboxId.slice(0, 6)}…`,
      sandboxName: conn.sandbox.name,
      message: `Cloud sandbox connected (${conn.usedLabel}).`,
    };
  } catch (err) {
    if (err instanceof SuperserveSandboxError) {
      return {
        configured: true,
        status:
          err.code === 'billing_exhausted'
            ? 'billing_exhausted'
            : err.code === 'auth_failed'
            ? 'auth_failed'
            : err.code === 'unconfigured'
            ? 'unconfigured'
            : 'error',
        sandboxIdMasked: masked,
        message: err.message,
      };
    }
    return {
      configured: true,
      status: 'error',
      sandboxIdMasked: masked,
      message: 'Cloud sandbox probe failed.',
    };
  }
}
