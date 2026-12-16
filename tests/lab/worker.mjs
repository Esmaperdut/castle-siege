// One lab job per worker: castle data is shared module state, so a fresh worker per job keeps
// castle options (extra stairs) from leaking between jobs.
import { parentPort, workerData } from 'node:worker_threads';

const job = workerData;
const S = await import('./scenarios.mjs');
try {
  S.applyCastleOptions(job.castle || 'greyhorn', job.variant || 'base');
  const t0 = Date.now();
  const res = S.SCENARIOS[job.scenario](job);
  parentPort.postMessage({ ok: true, job, res, ms: Date.now() - t0 });
} catch (e) {
  parentPort.postMessage({ ok: false, job, err: String(e && e.stack || e) });
}
