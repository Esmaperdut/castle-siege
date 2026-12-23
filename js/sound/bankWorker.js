// js/sound/bankWorker.js
// Renders the sound bank off the main thread; each sound is posted as soon as it is ready.
import { bankJobs } from './recipes.js';
import { loadClips } from './clips.js';

for (const j of bankJobs(await loadClips())) {
  const { data, sr } = j.run();
  self.postMessage({ name: j.name, i: j.i, data, sr }, data.map((d) => d.buffer));
}
self.postMessage({ done: true });
