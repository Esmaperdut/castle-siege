// js/sound/bankWorker.js
// Renders the sound bank off the main thread; each sound is posted as soon as it is ready.
import { bankJobs } from './recipes.js';
import { sideJobs } from './garrisonSounds.js';
import { cutClips } from './clips.js';

// side: only what this garrison has of its own. all: the page decodes the recordings (workers can't) and sends them, or null
const { all, side } = await new Promise((ok) => { self.onmessage = (e) => ok(e.data); self.postMessage({ ready: true }); });
const clips = cutClips(all);
for (const j of side ? sideJobs(side, clips) : bankJobs(clips)) {
  const { data, sr } = j.run();
  self.postMessage({ name: j.name, i: j.i, note: j.note, data, sr }, data.map((d) => d.buffer));
}
self.postMessage({ done: true });
