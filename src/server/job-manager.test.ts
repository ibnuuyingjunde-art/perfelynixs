import test from 'node:test';
import assert from 'node:assert/strict';
import { SearchJobManager } from './job-manager';

test('SearchJobManager emits sequenced events, enforces owner checks, and replays afterSeq', () => {
  const mgr = new SearchJobManager({ inactivityTimeoutMs: 20_000, completedTtlMs: 30_000 });
  const job = mgr.createJob({ ownerUid: 'user_a', sessionId: 'sess_1', query: 'Cek arsitektur Node' });

  assert.equal(job.status, 'running');
  assert.equal(job.events.length, 1);
  assert.equal(job.events[0].seq, 1);

  assert.equal(mgr.getJob(job.jobId, 'user_b'), null);
  assert.ok(mgr.getJob(job.jobId, 'user_a'));

  const deltaEvt = mgr.emit(job.jobId, { type: 'delta', text: 'Halo' });
  assert.equal(deltaEvt?.seq, 2);

  const replayed: number[] = [];
  const sub = mgr.subscribe(job.jobId, 'user_a', 1, (evt) => {
    replayed.push(evt.seq);
  });
  assert.equal(sub.ok, true);
  assert.deepEqual(replayed, [2]);

  mgr.emit(job.jobId, { type: 'done', status: 'done' });
  assert.deepEqual(replayed, [2, 3]);
  assert.equal(job.status, 'done');
  if (sub.ok) sub.unsubscribe();
});

test('SearchJobManager supports explicit user cancellation and blocks post-done mutations', () => {
  const mgr = new SearchJobManager({ inactivityTimeoutMs: 20_000, completedTtlMs: 30_000 });
  const job = mgr.createJob({ ownerUid: 'user_1', query: 'Long research job' });

  const denied = mgr.cancelJob(job.jobId, 'intruder');
  assert.equal(denied.ok, false);
  assert.equal(denied.error, 'Forbidden');

  const cancelled = mgr.cancelJob(job.jobId, 'user_1');
  assert.deepEqual(cancelled, { ok: true, status: 'cancelled' });
  assert.equal(job.abortController.signal.aborted, true);

  assert.equal(mgr.emit(job.jobId, { type: 'delta', text: 'Should be ignored' }), null);
});
