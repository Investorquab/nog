// Stand-ins for the three things outside: Telegram, the models, and the platform. They speak the real protocols
// over real HTTP, so the code under test is the code that ships.
import { createServer } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Back, Phone, door, look } from '../phone/server.js';
import { config } from '../src/config.js';
import { build } from '../src/main.js';
import { web } from '../src/web.js';

export const listen = (handler) => new Promise((ok) => { const s = createServer(handler).listen(0, '127.0.0.1', () => ok({ s, url: `http://127.0.0.1:${s.address().port}` })); s.unref(); });
const read = async (req) => { let t = ''; for await (const c of req) t += c; return t ? JSON.parse(t) : {}; };
const reply = (res, status, b) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(b)); };

export const goodPhone = () => ({
  clock: '7:04',
  messages: { with: 'Sister Grace', lines: [['them', 'Are you at the gate'], ['me', 'Nearly'], ['time', '30 minutes later'], ['them', 'Which gate'], ['me', 'The one after the shower'], ['them', 'I will start without you']].map(([from, text]) => ({ from, text })) },
  alarms: [['5:00', 'Up', false], ['5:10', 'Up properly', false], ['5:30', 'This is the one', false], ['7:40', 'Run', true]].map(([time, label, on]) => ({ time, label, on })),
  searches: ['traffic excuse believable', 'can a watch be slow on purpose', 'how long is five minutes', 'how long is five minutes really', 'bus sounds free download'],
  note: { title: 'Sorry list', text: 'Grace\nThe choir\nThe other choir' },
  photos: [{ shows: 'a wet foot next to a phone on a bathroom floor', caption: 'Leaving now' }, { shows: 'an empty bus stop', caption: 'They left without me' }],
});

export class Telegram {
  sent = []; calls = []; members = new Map(); fail = null; n = 100;
  files = new Map(); admin = false; hears = false;
  handler = async (req, res) => {
    if (req.url.startsWith('/gw/files/')) { const f = this.files.get(req.url.slice(10)); res.writeHead(f ? 200 : 404); return res.end(f); }
    const method = req.url.split('/').pop();
    let b;
    if (/^multipart/.test(req.headers['content-type'] ?? '')) { const f = await new Response(await all(req), { headers: { 'content-type': req.headers['content-type'] } }).formData(); b = Object.fromEntries(f); b.chat_id = Number(b.chat_id); } else b = await read(req);
    this.calls.push({ method, ...b });
    const bad = this.fail?.(method, b);
    if (bad) return reply(res, bad.error_code, { ok: false, ...bad });
    if (method === 'getMe') return reply(res, 200, { ok: true, result: { id: 1, is_bot: true, username: 'nog_test_bot', can_read_all_group_messages: this.hears } });
    if (method === 'getFile') return reply(res, 200, { ok: true, result: { file_path: b.file_id, file_size: 10 } });
    if (method === 'getChatMember' && b.user_id === 1 && this.admin) return reply(res, 200, { ok: true, result: { status: 'administrator' } });
    if (method === 'getChatMember') return reply(res, 200, { ok: true, result: { status: this.members.get(b.user_id) ?? 'left' } });
    if (method === 'sendMessage') { const m = { ...b, message_id: ++this.n }; this.sent.push(m); return reply(res, 200, { ok: true, result: { message_id: m.message_id } }); }
    if (method === 'sendVoice' || method === 'sendPhoto') { const m = { ...b, [method]: true, message_id: ++this.n }; this.sent.push(m); return reply(res, 200, { ok: true, result: { message_id: m.message_id } }); }
    if (method === 'editMessageText') this.sent.push({ ...b, edited: true });
    return reply(res, 200, { ok: true, result: true });
  };
  to(chat) { return this.sent.filter((m) => m.chat_id === chat); }
  last(chat) { return this.to(chat).at(-1); }
}

/** Models that say what they are told to. `listener`, `writer` and `reader` can each be replaced by a test. */
export class Models {
  asked = []; writer = () => goodPhone(); painter = () => null; group = () => 'I heard that.'; mull = () => ({ notes: [], say: '', picture: '' });
  hearer = () => 'Dad says five minutes away and he is in the shower'; looker = () => 'A burnt pot next to a new one.';
  reader = () => ({ owner: /The phone belongs to (.*)\./.exec(this.asked.findLast((a) => a.who === 'writer').user)[1], kind: true, why: '' });
  listener = (user) => {
    const family = /The family: (.*)\./.exec(user)[1].split(', '), text = JSON.parse(/Their message: (.*)$/s.exec(user)[1]);
    return { kind: 'secret', about: family.find((n) => text.toLowerCase().includes(n.toLowerCase())) ?? null, ok: true, name: '', reply: 'Oh, that is good.' };
  };
  handler = async (req, res) => {
    const b = await read(req);
    if (req.url !== '/v1/chat/completions') return reply(res, 404, {});
    if (b.modalities) { const src = this.painter(b.messages[0].content); return reply(res, 200, { choices: [{ message: { images: src ? [{ image_url: { url: src } }] : [] } }] }); }
    const [system, user] = b.messages.map((m) => m.content), who = Array.isArray(user) ? (user[0].type === 'input_audio' ? 'hearer' : 'looker') : system.includes('what they have just been saying') ? 'mull' : system.includes('Tonight you write') ? 'writer' : system.includes('Somebody found a phone') ? 'reader' : system.includes('"kind":"secret"') ? 'listener' : 'group';
    this.asked.push({ who, model: b.model, user, system });
    let a = await this[who](user);
    if (a?.status) return reply(res, a.status, { error: { message: a.message } });
    reply(res, 200, { usage: { cost: this.cost ?? 0 }, choices: [{ message: { content: typeof a === 'string' ? a : `Here:\n\`\`\`json\n${JSON.stringify(a)}\n\`\`\`` } }] });
  };
}

const all = async (req) => { const l = []; for await (const c of req) l.push(c); return Buffer.concat(l); };
/** Deepgram: says what it is given, and hears what a test tells it to. */
export class Deepgram {
  said = []; heard = []; fail = null; drops = 0; hears = () => 'Dad says five minutes away and he is in the shower';
  handler = async (req, res) => {
    const at = new URL(req.url, 'http://x'), b = await all(req), q = at.searchParams;
    if (this.fail) return reply(res, this.fail, { err_code: 'no' });
    if (at.pathname === '/v1/speak') { this.said.push({ q, text: JSON.parse(b).text }); res.writeHead(200, { 'content-type': 'audio/mpeg' }); return res.end(Buffer.alloc(60_000, 7)); }
    if (at.pathname === '/v1/listen' && q.get('language') === 'en') { const t = this.said.at(-1)?.text ?? ''; this.checked = (this.checked ?? 0) + 1; return reply(res, 200, { results: { channels: [{ alternatives: [{ transcript: this.drops-- > 0 ? t.slice(0, t.length / 2) : t }] }] } }); }
    if (at.pathname === '/v1/listen') { this.heard.push({ q, bytes: b }); return reply(res, 200, { results: { channels: [{ alternatives: [{ transcript: this.hears() }] }] } }); }
    reply(res, 404, {});
  };
}
/** Box, as it is through Fly.io's gateway: you can add, change and read. Deleting, renaming and sharing are refused, as on the real one. */
export class Box {
  folders = new Map(); files = new Map(); calls = []; fail = null; n = 1000;
  handler = async (req, res) => {
    const b = await all(req), at = `${req.method} ${req.url}`;
    this.calls.push(at);
    if (this.fail) return reply(res, this.fail, { code: 'away' });
    if (at === 'POST /2.0/folders') { const { name } = JSON.parse(b), have = [...this.folders].find(([, n]) => n === name)?.[0]; if (have) return reply(res, 409, { code: 'item_name_in_use', context_info: { conflicts: [{ type: 'folder', id: have }] } }); const id = String(++this.n); this.folders.set(id, name); return reply(res, 201, { id }); }
    const over = /^POST \/upload\/files\/(\d+)\/content$/.exec(at)?.[1], read = /^GET \/2\.0\/files\/(\d+)\/content$/.exec(at)?.[1];
    if (over || at === 'POST /upload/files/content') {
      const f = await new Response(b, { headers: { 'content-type': req.headers['content-type'] } }).formData(), a = JSON.parse(f.get('attributes')), bytes = Buffer.from(await f.get('file').arrayBuffer());
      if ([...f.keys()][0] !== 'attributes') return reply(res, 400, { code: 'attributes first' });
      if (over) { if (!this.files.has(over)) return reply(res, 404, { code: 'not_found' }); this.files.get(over).bytes = bytes; return reply(res, 201, { entries: [{ id: over }] }); }
      if (!this.folders.has(a.parent.id)) return reply(res, 404, { code: 'not_found' });
      const have = [...this.files].find(([, x]) => x.name === a.name && x.in === a.parent.id)?.[0];
      if (have) return reply(res, 409, { code: 'item_name_in_use', context_info: { conflicts: { type: 'file', id: have } } });
      const id = String(++this.n); this.files.set(id, { name: a.name, in: a.parent.id, bytes }); return reply(res, 201, { entries: [{ id }] });
    }
    if (read) { const f = this.files.get(read); res.writeHead(f ? 200 : 404); return res.end(f?.bytes ?? '{}'); }
    reply(res, 403, { error: 'endpoint is not supported by the Box connector' });
  };
  get pages() { return [...this.files.values()].filter((f) => / phone\./.test(f.name)); }
}

/** The platform: forks the empty phone, runs the real phone program for each fork, and destroys them. */
export class Platform {
  made = []; dropped = []; phones = new Map(); fail = null;
  handler = async (req, res) => {
    const [, name, action] = /^\/v1\/sprites\/([^/]+)\/control\/(\w+)$/.exec(req.url) ?? [], b = await read(req);
    const bad = this.fail?.(action, name);
    if (bad) return reply(res, bad.status, bad.body);
    if (action === 'fork') {
      if (name !== 'nog-phone' || b.id !== 'blank-1') return reply(res, 404, { error: 'not_found' });
      const phone = new Phone(null), a = await listen(door(phone)), l = await listen(look(phone, undefined, '', new Back(phone, { env: { SPRITE_NAME: b.new_sprite_name, PATH: '/bin' }, find: async () => { throw Object.assign(new Error('no'), { code: 'ENOTFOUND' }); } })));
      this.phones.set(b.new_sprite_name, { phone, door: a, look: l }); this.made.push(b.new_sprite_name);
      return reply(res, 200, { type: 'sprite_forked' });
    }
    if (action === 'destroy') {
      const p = this.phones.get(name);
      if (!p) return reply(res, 404, { error: 'not_found' });
      p.door.s.close(); p.look.s.close(); this.phones.delete(name); this.dropped.push(name);
      return reply(res, 200, { ok: true });
    }
    reply(res, 400, { error: 'bad_action' });
  };
}

export async function world(env = {}, { platform = true } = {}) {
  const deepgram = new Deepgram(), box = new Box();
  const [dg, bx] = await Promise.all([listen(deepgram.handler), listen(box.handler)]);
  const tg = new Telegram(), models = new Models(), plat = new Platform(), logs = [];
  const [t, m, p] = await Promise.all([listen(tg.handler), listen(models.handler), listen(plat.handler)]);
  const c = config({ NOG_DATA: mkdtempSync(path.join(tmpdir(), 'nog-')), NOG_BASE: 'http://nog.test', NOG_PAUSE_MS: '0', NOG_SETTLE_MS: '0', NOG_ZONE: 'Africa/Lagos', NOG_PAINTER: '', ...(platform ? { NOG_SOCKET: p.url, NOG_BLANK: 'blank-1', NOG_ORG: 'test' } : {}), ...env });
  const all = await build(c, { log: (l) => logs.push(l), connections: [{ provider: 'custom_api', name: 'Telegram', gateway_base_url: `${t.url}/gw/telegram` }, ...(env.FILES ? [{ provider: 'custom_api', name: 'Telegram files', gateway_base_url: `${t.url}/gw/files` }] : []), { provider: 'openrouter', gateway_base_url: m.url }, ...(env.DEEPGRAM ? [{ provider: 'deepgram', gateway_base_url: dg.url }] : []), ...(env.BOX ? [{ provider: 'box', gateway_base_url: bx.url }] : [])] });
  if (all.sprites) { all.sprites.door = (n) => plat.phones.get(n)?.door.url ?? 'http://127.0.0.1:1'; all.sprites.look = (n) => `${plat.phones.get(n)?.look.url}/`; }
  const site = await listen(web({ ...all, config: c }));
  if (!env.NOG_BASE) c.base = site.url;
  all.shelf.base = site.url;
  all.store.set('bot', 'nog_test_bot');
  let id = 0;
  const post = (update) => fetch(`${site.url}/tg`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': all.store.key('hook') }, body: JSON.stringify({ update_id: ++id, ...update }) });
  const GROUP = -1001;
  const w = {
    ...all, tg, models, plat, deepgram, box, logs, site: site.url, GROUP, post,
    text: (from, text, chat, more) => post({ message: { message_id: ++id, from: { id: from, is_bot: false, first_name: `F${from}` }, chat: chat ?? { id: from, type: 'private' }, text, ...more } }),
    group: (from, text, more) => w.text(from, text, { id: GROUP, type: 'supergroup' }, more),
    press: (from, data, chat = from) => post({ callback_query: { id: String(++id), from: { id: from, is_bot: false, first_name: `F${from}` }, data, message: { message_id: 1, chat: { id: chat } } } }),
    async movedIn(names = ['Mum', 'Dad', 'Kemi', 'Tobi']) {
      await w.group(1, `/start@nog_test_bot ${all.store.key('house')}`);
      for (const [i, n] of names.entries()) { tg.members.set(i + 1, 'member'); await w.text(i + 1, '/start in'); await w.text(i + 1, n); }
    },
    async secrets() {
      await w.text(3, 'Dad says five minutes away when he is still in the bathroom');
      await w.text(4, 'Dad sets five alarms and wakes up for none of them');
      await w.text(1, 'Kemi films herself cooking and then she orders food');
    },
    pass: (who) => /\/p\/([\w-]+)$/.exec([...tg.to(who)].reverse().find((m) => m.reply_markup?.inline_keyboard?.[0]?.[0]?.url?.includes('/p/'))?.reply_markup.inline_keyboard[0][0].url ?? '')?.[1],
    async open(who) { const r = await fetch(`${site.url}/p/${w.pass(who)}`, { redirect: 'manual' }); const to = r.headers.get('location'); return to && { url: to.split('#')[0], pass: to.split('#k=')[1] }; },
    async guess(who, name, told) { const at = await w.open(who); const r = await fetch(`${at.url}api/guess`, { method: 'POST', headers: { 'x-pass': at.pass }, body: JSON.stringify({ who: name, told }) }); return r.json(); },
  };
  return w;
}
