// This is all that runs on the Sprite a phone lives on.
//
// The phone doesn't know whose it is. It knows what is on it, who is in the family, and a hash of each person's
// link. Nog's own Sprite fills it once, through a door that only he can open, and reads the guesses later.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIND = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
export const SAFE = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; media-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex', 'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};
export const hash = (s) => createHash('sha256').update(String(s)).digest('hex');

/** Where a request is going. Nonsense goes nowhere, instead of breaking something. */
export function place(url) { try { return new URL(`http://here${url}`).pathname; } catch { return '/-'; } }

export function send(res, status, body, more = {}) {
  const text = typeof body === 'string' || Buffer.isBuffer(body);
  res.writeHead(status, { ...SAFE, 'content-type': text ? 'text/plain; charset=utf-8' : 'application/json', 'cache-control': 'no-store', ...more });
  res.end(text ? body : JSON.stringify(body));
}
export async function body(req, most) {
  const parts = [];
  let size = 0;
  for await (const c of req) { size += c.length; if (size > most) throw Object.assign(new Error('too big'), { status: 413 }); parts.push(c); }
  let v = null;
  try { v = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}'); } catch { /* the same as anything else that isn't an object */ }
  if (!v || typeof v !== 'object') throw Object.assign(new Error('not JSON'), { status: 400 });
  return v;
}
export function file(res, dir, name, more) {
  if (!/^[\w-]+(\.[\w-]+)+$/.test(name) || !KIND[path.extname(name)] || !existsSync(path.join(dir, name))) return false;
  send(res, 200, readFileSync(path.join(dir, name)), { 'content-type': KIND[path.extname(name)], 'cache-control': name.endsWith('.woff2') ? 'public, max-age=604800' : 'no-cache', ...more });
  return true;
}

/** One phone. Kept in a file, because a Sprite sleeps when nobody is looking. */
export class Phone {
  constructor(at) { this.at = at; this.s = at && existsSync(at) ? JSON.parse(readFileSync(at, 'utf8')) : null; }
  save() { if (!this.at) return; writeFileSync(`${this.at}.new`, JSON.stringify(this.s), { mode: 0o600 }); renameSync(`${this.at}.new`, this.at); }
  /** Once. After that it is somebody's phone. */
  fill({ phone, names, seats, until }) {
    if (this.s) return false;
    if (!phone?.messages || !Array.isArray(names) || names.length < 2 || typeof seats !== 'object') throw Object.assign(new Error('not a phone'), { status: 400 });
    this.s = { phone, names, seats, until: Number(until) || 0, made: Date.now(), guesses: {} };
    this.save();
    return true;
  }
  seat(pass) { const n = this.s?.seats[hash(pass ?? '')]; return Number.isInteger(n) ? n : null; }
  show(seat) {
    const { phone, names, until, made, guesses } = this.s;
    return { phone, names: names.map((n) => n.name), who: names.map((n) => n.who), you: names[seat]?.name ?? null, until, made, guess: guesses[seat] ?? null };
  }
  guess(seat, { who, told, zone }) {
    const names = this.s.names.map((n) => n.name);
    if (this.s.guesses[seat]) return { late: true, guess: this.s.guesses[seat] };
    if (!names.includes(who)) throw Object.assign(new Error('nobody by that name'), { status: 400 });
    this.s.guesses[seat] = { who, told: names.includes(told) && told !== names[seat] ? told : null, ...(typeof zone === 'string' && /^[A-Za-z]+(\/[\w+-]+){0,2}$/.test(zone) && zone.length <= 40 ? { zone } : {}) };
    this.save();
    return { guess: this.s.guesses[seat] };
  }
}

/** The side everybody can see. `prefix` is for when there was no room for another Sprite and Nog keeps the phone himself. */
export function look(phone, dir = path.join(HERE, 'public'), prefix = '') {
  return async (req, res) => {
    try {
      const at = place(req.url).slice(prefix.length) || '/';
      if (req.method === 'GET' && at === '/') return file(res, dir, 'phone.html') || send(res, 404, 'Not here');
      if (at.startsWith('/api/')) {
        if (!phone.s) return send(res, 503, { error: 'empty' });
        const seat = phone.seat(req.headers['x-pass']);
        if (seat === null) return send(res, 403, { error: 'pass' });
        if (req.method === 'GET' && at === '/api/phone') return send(res, 200, phone.show(seat));
        if (req.method === 'POST' && at === '/api/guess') return send(res, 200, phone.guess(seat, await body(req, 2000)));
        return send(res, 404, { error: 'nothing here' });
      }
      if (req.method === 'GET' && file(res, dir, at.slice(1))) return;
      send(res, 404, 'Not here');
    } catch (e) { send(res, e.status ?? 500, { error: e.status ? e.message : 'something broke' }); }
  };
}

/** Nog's side. Only his Sprite has a grant for this door. */
export function door(phone) {
  return async (req, res) => {
    try {
      if (req.method === 'POST' && req.url === '/fill') return send(res, phone.fill(await body(req, 12_000_000)) ? 200 : 409, { ok: true });
      if (req.method === 'GET' && req.url === '/guesses') return send(res, 200, { guesses: phone.s?.guesses ?? {} });
      if (req.method === 'GET' && req.url === '/health') return send(res, 200, { ok: true, empty: !phone.s });
      send(res, 404, { error: 'nothing here' });
    } catch (e) { send(res, e.status ?? 500, { error: e.status ? e.message : 'something broke' }); }
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const phone = new Phone(process.env.PHONE_STATE ?? path.join(HERE, 'state.json'));
  createServer(look(phone)).listen(Number(process.env.LOOK_PORT ?? 8081));
  createServer(door(phone)).listen(Number(process.env.DOOR_PORT ?? 8082));
}
