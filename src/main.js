import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { Store } from './store.js';
import { Telegram } from './telegram.js';
import { Brain } from './brain.js';
import { connectors, find } from './connectors.js';
import { Sprites, stayAwake } from './sprites.js';
import { Shelf } from './shelf.js';
import { Nog } from './nog.js';
import { Demo } from './demo.js';
import { web } from './web.js';

/** Puts Nog together from whatever is connected, and says what is missing. */
export async function build(c = config(), over = {}) {
  const log = over.log ?? ((l) => console.log(`${new Date().toISOString()} ${l}`));
  const store = over.store ?? new Store(c.data);
  const list = over.connections ?? (await connectors(c.gateway));
  const tg = find(list, 'telegram'), ai = find(list, 'openrouter');
  const real = c.blank && (existsSync(c.socket) || /^https?:/.test(c.socket));
  const brain = ai ? new Brain(ai, { listener: c.listener, painter: c.painter }) : null;
  const sprites = over.sprites ?? (real ? new Sprites({ ...c }) : null);
  const shelf = new Shelf(c.data, c.base);
  const awake = real ? stayAwake : async () => {};
  const missing = brain ?? { models: {}, ask: async () => { throw new Error('no model is connected'); }, json: async () => { throw new Error('no model is connected'); }, draw: async () => null };
  const nog = tg ? new Nog({ store, telegram: new Telegram(tg), brain: missing, sprites, shelf, config: c, log, awake }) : null;
  const demo = new Demo({ store, brain, sprites, shelf, config: c, log, awake });
  return { c, store, nog, demo, shelf, sprites, brain, log, has: { telegram: Boolean(tg), model: Boolean(ai), sprites: Boolean(sprites) } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const all = await build();
  const { c, store, nog, log } = all;
  createServer(web({ ...all, config: c })).listen(c.port, () => log(`Nog is up on ${c.base} (telegram ${all.has.telegram ? 'yes' : 'no'}, model ${all.has.model ? 'yes' : 'no'}, a Sprite for each phone ${all.has.sprites ? 'yes' : 'no'})`));
  store.key('inside');
  if (nog) {
    try {
      store.set('bot', (await nog.t.me()).username);
      if (c.base.startsWith('https://')) await nog.t.call('setWebhook', { url: `${c.base}/tg`, secret_token: store.key('hook'), allowed_updates: ['message', 'callback_query', 'my_chat_member'], max_connections: 4 });
    } catch (e) { log(`telegram: ${e.message}`); }
    nog.sweep().catch((e) => log(e.message));
  }
}
