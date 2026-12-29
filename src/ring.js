// The alarm clock's finger. Fly.io's automations run this, and it asks the Nog that is already up to do the job.
//   node src/ring.js tick             whatever is due, in every group
//   node src/ring.js evening again    one thing now, for his own family
import { config } from './config.js';
import { Store } from './store.js';
const [, , job, again] = process.argv, c = config();
const r = await fetch(`http://localhost:${c.port}/ring/${job}`, { method: 'POST', headers: { 'x-nog-key': new Store(c.data).key('inside'), ...(again ? { 'x-nog-again': '1' } : {}) }, signal: AbortSignal.timeout(840_000) });
console.log(job, r.status, await r.text());
process.exit(r.ok ? 0 : 1);
