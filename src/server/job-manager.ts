import crypto from 'node:crypto';
import type { Response } from 'express';

export type JobStatus = 'running' | 'done' | 'error' | 'cancelled';

export interface JobEventEnvelope {
  seq: number;
  timestamp: string;
  data: Record<string, unknown>;
}

export interface SearchJobRecord {
  jobId: string;
  ownerUid: string;
  sessionId?: string;
  query: string;
  status: JobStatus;
  createdAt: number;
  lastActivityAt: number;
  finishedAt?: number;
  nextSeq: number;
  events: JobEventEnvelope[];
  abortController: AbortController;
  listeners: Set<(evt: JobEventEnvelope) => void>;
  idleTimer?: ReturnType<typeof setTimeout>;
}

export interface JobManagerOptions {
  /** Maximum silent inactivity period (ms) before assuming upstream stalled. Default: 180_000 (3m) */
  inactivityTimeoutMs?: number;
  /** Completed job retention TTL (ms) for replay/reconnect. Default: 900_000 (15m) */
  completedTtlMs?: number;
  /** Max buffered events per job. Default: 2000 */
  maxEventsPerJob?: number;
}

export class SearchJobManager {
  private readonly jobs = new Map<string, SearchJobRecord>();
  private readonly inactivityTimeoutMs: number;
  private readonly completedTtlMs: number;
  private readonly maxEventsPerJob: number;

  constructor(options: JobManagerOptions = {}) {
    this.inactivityTimeoutMs = Math.max(15_000, options.inactivityTimeoutMs ?? 180_000);
    this.completedTtlMs = Math.max(10_000, options.completedTtlMs ?? 900_000);
    this.maxEventsPerJob = Math.max(100, options.maxEventsPerJob ?? 2000);
  }

  createJob(params: {
    ownerUid: string;
    sessionId?: string;
    query: string;
    inactivityTimeoutMs?: number;
  }): SearchJobRecord {
    this.pruneExpired();
    const jobId = `job_${crypto.randomBytes(10).toString('hex')}`;
    const now = Date.now();
    const record: SearchJobRecord = {
      jobId,
      ownerUid: params.ownerUid || 'guest',
      sessionId: params.sessionId,
      query: params.query,
      status: 'running',
      createdAt: now,
      lastActivityAt: now,
      nextSeq: 1,
      events: [],
      abortController: new AbortController(),
      listeners: new Set(),
    };

    this.jobs.set(jobId, record);
    this.resetInactivityTimer(record, params.inactivityTimeoutMs);
    this.emit(jobId, { type: 'job', jobId, status: 'running', sessionId: params.sessionId });
    return record;
  }

  private resetInactivityTimer(record: SearchJobRecord, customTimeoutMs?: number): void {
    if (record.idleTimer) {
      clearTimeout(record.idleTimer);
      record.idleTimer = undefined;
    }
    if (record.status !== 'running') return;
    const timeout = Math.max(15_000, customTimeoutMs ?? this.inactivityTimeoutMs);
    record.idleTimer = setTimeout(() => {
      if (record.status !== 'running') return;
      const idleSec = Math.round((Date.now() - record.lastActivityAt) / 1000);
      if (Date.now() - record.lastActivityAt < timeout - 250) {
        this.resetInactivityTimer(record, customTimeoutMs);
        return;
      }
      record.status = 'error';
      record.finishedAt = Date.now();
      record.abortController.abort(new Error(`Upstream inactive for ${idleSec}s`));
      this.pushEvent(record, {
        type: 'partial_interrupted',
        message: `Respons jeda ${idleSec} detik — hasil sejauh ini tetap disimpan dan bisa dilanjutkan.`,
      });
      this.pushEvent(record, { type: 'done', status: 'interrupted' });
      this.scheduleCleanup(record);
    }, timeout);
    record.idleTimer.unref?.();
  }

  touchActivity(jobId: string): void {
    const record = this.jobs.get(jobId);
    if (!record || record.status !== 'running') return;
    record.lastActivityAt = Date.now();
    this.resetInactivityTimer(record);
  }

  private pushEvent(record: SearchJobRecord, data: Record<string, unknown>): JobEventEnvelope {
    const envelope: JobEventEnvelope = {
      seq: record.nextSeq++,
      timestamp: new Date().toISOString(),
      data,
    };
    record.lastActivityAt = Date.now();
    record.events.push(envelope);

    // Compact oldest chunk deltas only if buffer grows beyond limit while keeping job/meta/latest intact
    if (record.events.length > this.maxEventsPerJob) {
      const head = record.events.slice(0, 8);
      const tail = record.events.slice(-(this.maxEventsPerJob - 8));
      record.events = [...head, ...tail];
    }

    for (const listener of record.listeners) {
      try {
        listener(envelope);
      } catch {
        // Ignore closed listener
      }
    }
    return envelope;
  }

  emit(jobId: string, data: Record<string, unknown>): JobEventEnvelope | null {
    const record = this.jobs.get(jobId);
    if (!record) return null;
    if (record.status !== 'running' && data.type !== 'done' && data.type !== 'error' && data.type !== 'cancelled') {
      return null;
    }

    const evt = this.pushEvent(record, data);
    if (record.status === 'running') {
      this.resetInactivityTimer(record);
    }

    if (data.type === 'done') {
      if (record.status === 'running') {
        record.status = 'done';
      }
      record.finishedAt = Date.now();
      if (record.idleTimer) {
        clearTimeout(record.idleTimer);
        record.idleTimer = undefined;
      }
      this.scheduleCleanup(record);
    } else if (data.type === 'error' && record.status === 'running') {
      record.status = 'error';
      record.finishedAt = Date.now();
      if (record.idleTimer) {
        clearTimeout(record.idleTimer);
        record.idleTimer = undefined;
      }
      this.scheduleCleanup(record);
    }

    return evt;
  }

  cancelJob(jobId: string, ownerUid: string): { ok: boolean; status?: JobStatus; error?: string } {
    const record = this.jobs.get(jobId);
    if (!record) return { ok: false, error: 'Job not found' };
    if (record.ownerUid !== ownerUid) return { ok: false, error: 'Forbidden' };
    if (record.status !== 'running') {
      return { ok: true, status: record.status };
    }
    record.status = 'cancelled';
    record.finishedAt = Date.now();
    if (record.idleTimer) {
      clearTimeout(record.idleTimer);
      record.idleTimer = undefined;
    }
    record.abortController.abort(new Error('Cancelled by user'));
    this.pushEvent(record, { type: 'cancelled', reason: 'Permintaan dihentikan oleh pengguna.' });
    this.pushEvent(record, { type: 'done', status: 'cancelled' });
    this.scheduleCleanup(record);
    return { ok: true, status: 'cancelled' };
  }

  getJob(jobId: string, ownerUid: string): SearchJobRecord | null {
    const record = this.jobs.get(jobId);
    if (!record) return null;
    if (record.ownerUid !== ownerUid) return null;
    return record;
  }

  subscribe(
    jobId: string,
    ownerUid: string,
    afterSeq: number,
    onEvent: (evt: JobEventEnvelope) => void
  ): { ok: true; unsubscribe: () => void; status: JobStatus } | { ok: false; error: string } {
    const record = this.jobs.get(jobId);
    if (!record) return { ok: false, error: 'Job not found' };
    if (record.ownerUid !== ownerUid) return { ok: false, error: 'Forbidden' };

    for (const evt of record.events) {
      if (evt.seq > afterSeq) {
        onEvent(evt);
      }
    }

    if (record.status !== 'running') {
      return { ok: true, status: record.status, unsubscribe: () => {} };
    }

    record.listeners.add(onEvent);
    return {
      ok: true,
      status: record.status,
      unsubscribe: () => {
        record.listeners.delete(onEvent);
      },
    };
  }

  attachExpressSse(
    jobId: string,
    ownerUid: string,
    res: Response,
    afterSeq = 0
  ): boolean {
    const record = this.getJob(jobId, ownerUid);
    if (!record) return false;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const writeEnvelope = (evt: JobEventEnvelope) => {
      if (res.writableEnded || res.destroyed) return;
      try {
        const payload = { ...evt.data, seq: evt.seq };
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      } catch {
        // ignore broken pipe
      }
    };

    const heartbeat = setInterval(() => {
      if (res.writableEnded || res.destroyed) {
        clearInterval(heartbeat);
        return;
      }
      try {
        res.write(`: heartbeat ${Date.now()}\n\n`);
      } catch {
        clearInterval(heartbeat);
      }
    }, 8_000);
    heartbeat.unref?.();

    const sub = this.subscribe(jobId, ownerUid, afterSeq, (evt) => {
      writeEnvelope(evt);
      if (evt.data.type === 'done') {
        clearInterval(heartbeat);
        if (!res.writableEnded) res.end();
      }
    });

    if (!sub.ok) {
      clearInterval(heartbeat);
      return false;
    }

    if (sub.status !== 'running') {
      clearInterval(heartbeat);
      if (!res.writableEnded) res.end();
      return true;
    }

    res.on('close', () => {
      clearInterval(heartbeat);
      sub.unsubscribe();
    });

    return true;
  }

  private scheduleCleanup(record: SearchJobRecord): void {
    const timer = setTimeout(() => {
      this.jobs.delete(record.jobId);
    }, this.completedTtlMs);
    timer.unref?.();
  }

  pruneExpired(): void {
    const now = Date.now();
    for (const [id, rec] of this.jobs.entries()) {
      if (rec.finishedAt && now - rec.finishedAt > this.completedTtlMs) {
        if (rec.idleTimer) clearTimeout(rec.idleTimer);
        this.jobs.delete(id);
      }
    }
  }
}

export const searchJobManager = new SearchJobManager();
