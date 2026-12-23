// js/sound/bankWorker.js
// Renders the sound bank off the main thread; each sound is posted as soon as it is ready.
import { bankJobs } from './recipes.js';
import { cutClips } from './clips.js';

// the page decodes the recordings (workers can't) and sends them, or null
const all = await new Promise((ok) => { self.onmessage = (e) => ok(e.data); self.postMessage({ ready: true }); });
for (const j of bankJobs(cutClips(all))) {
  const { data, sr } = j.run();
  self.postMessage({ name: j.name, i: j.i, note: j.note, data, sr }, data.map((d) => d.buffer));
}
self.postMessage({ done: true });
