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
import { Purse } from './purse.js';
import { Voice } from './voice.js';
import { Album } from './album.js';
import { Street } from './street.js';
import { web } from './web.js';

/** Puts Nog together from whatever is connected, and says what is missing. */
export async function build(c = config(), over = {}) {
  const log = over.log ?? ((l) => console.log(`${new Date().toISOString()} ${l}`));
  const store = over.store ?? new Store(c.data);
  const list = over.connections ?? (await connectors(c.gateway));
  const tg = find(list, 'telegram', 'file'), files = find(list.filter((x) => /telegram/i.test(JSON.stringify(x))), 'file'), ai = find(list, c.brain);
  const made = (what) => list.find((x) => x.provider === what)?.gateway_base_url;
  const voice = c.voice && made('deepgram') ? new Voice(made('deepgram'), store) : null;
  // The album is in the Box of whoever runs him, so only their own family gets one.
  const album = c.album && made('box') ? new Album(made('box'), store) : null;
  const real = c.blank && (existsSync(c.socket) || /^https?:/.test(c.socket));
  const purse = new Purse(store, c.budget, c.judges > 0), base = ai ? new Brain(ai, { listener: c.listener, painter: c.painter }) : null;
  const brain = base?.from(purse, 'family') ?? null;
  const sprites = over.sprites ?? (real ? new Sprites({ ...c }) : null);
  const shelf = new Shelf(c.data, c.base);
  const awake = real ? stayAwake : async () => {};
  const missing = brain ?? { models: {}, ask: async () => { throw new Error('no model is connected'); }, json: async () => { throw new Error('no model is connected'); }, draw: async () => null };
  const t = tg ? new Telegram(tg, fetch, files) : null, same = { sprites, shelf, log, awake, voice };
  const nog = t ? new Nog({ ...same, store, telegram: t, brain: missing, album, config: c }) : null;
  // The other groups get the cheaper writer and one picture a phone.
  const guests = base?.from(purse, 'groups', { pictures: 1 }) ?? missing;
  const jury = base?.from(purse, 'judges', { pictures: 1 }) ?? missing;
  const street = nog ? new Street({ store, main: nog, config: c, log, awake, make: (theirs, code, judge) => new Nog({ ...same, store: theirs, code, telegram: t.room(code), brain: judge ? jury : guests, config: { ...c, writer: c.demoWriter } }) }) : null;
  street?.tie(nog);
  const demo = new Demo({ ...same, store, brain: base?.from(purse, 'visitors', { pictures: 1 }) ?? null, jury: base ? jury : null, config: c, street });
  return { c, store, voice, album, nog, street, purse, demo, shelf, sprites, brain, log, has: { telegram: Boolean(tg), files: Boolean(files), model: Boolean(ai), voice: Boolean(voice), album: Boolean(album), sprites: Boolean(sprites) } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const all = await build();
  const { c, store, nog, log } = all;
  createServer(web({ ...all, config: c })).listen(c.port, () => log(`Nog is up on ${c.base} (telegram ${all.has.telegram ? 'yes' : 'no'}, model ${all.has.model ? 'yes' : 'no'}, a Sprite for each phone ${all.has.sprites ? 'yes' : 'no'})`));
  store.key('inside');
  if (nog) {
    try {
      const me = await nog.t.me();
      for (const n of all.street.all) { n.s.set('bot', me.username); n.s.set('hears', me.can_read_all_group_messages === true); }
      if (c.base.startsWith('https://')) await nog.t.call('setWebhook', { url: `${c.base}/tg`, secret_token: store.key('hook'), allowed_updates: ['message', 'callback_query', 'my_chat_member'], max_connections: 20 });
    } catch (e) { log(`telegram: ${e.message}`); }
    nog.sweep().catch((e) => log(e.message));
  }
  all.demo.tidy().catch((e) => log(e.message));
}
