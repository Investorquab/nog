// The one door to the internet.
import { timingSafeEqual } from 'node:crypto';
import { createReadStream, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.js';
import { SAFE, body, file, place, send } from '../phone/server.js';

const WEB = path.join(ROOT, 'web'), SHARED = path.join(ROOT, 'phone', 'public');
const equal = (a, b) => { const x = Buffer.from(String(a ?? '')), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

export function web({ nog, street, store, demo, shelf, config, log = console.log }) {
  return async (req, res) => {
    try {
      const at = place(req.url);
      if (req.method === 'GET') {
        if (at === '/') return file(res, WEB, 'index.html');
        if (at === '/nog.mp4' && film(req, res)) return;
        if (at === '/healthz') return send(res, 200, { ok: true });
        if (at.startsWith('/p/')) {
          const p = street?.phone(at.slice(3));
          if (p) return send(res, 302, '', { location: `${p.url}#k=${p.token}` });
          return file(res, WEB, 'gone.html');
        }
        if (/^\/demo\/[\w-]+\/whose$/.test(at)) { const j = demo.whose(at.split('/')[2]); return j ? send(res, 200, j) : send(res, 404, { error: 'That one is gone.' }); }
        if (at.startsWith('/demo/')) { const j = demo.ask(at.slice(6)); return j ? send(res, 200, j) : send(res, 404, { error: 'That one is gone.' }); }
        if (at === '/about.json') return send(res, 200, demo.about());
        if (shelf.serve(req, res)) return;
        if (file(res, WEB, at.slice(1)) || file(res, SHARED, at.slice(1))) return;
      }
      if (req.method === 'POST') {
        if (shelf.serve(req, res)) return;
        if (at === '/tg') {
          if (!nog || !equal(req.headers['x-telegram-bot-api-secret-token'], store.key('hook'))) return send(res, 401, 'No');
          await street.hear(await body(req, 200_000));
          return send(res, 200, 'ok');
        }
        if (at === '/demo') return send(res, 200, await demo.whisper(address(req), await body(req, 2000)));
        if (at === '/fish') return send(res, 200, await demo.fish(address(req), await body(req, 4000)));
        if (at.startsWith('/ring/')) {
          if (!nog || !equal(req.headers['x-nog-key'], store.key('inside'))) return send(res, 401, 'No');
          if (at === '/ring/tick') return send(res, 200, { did: await street.tick() });
          return send(res, 200, { did: await nog.ring(at.slice(6), { again: req.headers['x-nog-again'] === '1' }) });
        }
      }
      send(res, 404, 'Nothing here.');
    } catch (e) {
      if (!e.status) log(`web: ${e.stack}`);
      if (!res.headersSent) send(res, e.status ?? 500, { error: e.status ? e.message : 'Something broke on my side.' }); else res.end();
    }
  };
}

/** The film. Phones ask for it in pieces, and some won't play it at all if they can't have them. */
function film(req, res) {
  const f = path.join(WEB, 'nog.mp4');
  if (!existsSync(f)) return false;
  const all = statSync(f).size, m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? ''), head = { ...SAFE, 'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=3600' };
  let from = 0, to = all - 1;
  if (m && (m[1] || m[2])) {
    if (m[1]) { from = Number(m[1]); if (m[2]) to = Math.min(to, Number(m[2])); } else from = Math.max(0, all - Number(m[2]));
    if (!(from <= to)) { res.writeHead(416, { ...SAFE, 'content-range': `bytes */${all}` }); res.end(); return true; }
    res.writeHead(206, { ...head, 'content-range': `bytes ${from}-${to}/${all}`, 'content-length': to - from + 1 });
  } else res.writeHead(200, { ...head, 'content-length': all });
  createReadStream(f, { start: from, end: to }).on('error', () => res.destroy()).pipe(res);
  return true;
}

const address = (req) => String(req.headers['fly-client-ip'] ?? req.headers['x-forwarded-for'] ?? req.socket.remoteAddress).split(',')[0].trim();
