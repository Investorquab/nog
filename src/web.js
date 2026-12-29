// The one door to the internet.
import { timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { ROOT } from './config.js';
import { body, file, place, send } from '../phone/server.js';

const WEB = path.join(ROOT, 'web'), SHARED = path.join(ROOT, 'phone', 'public');
const equal = (a, b) => { const x = Buffer.from(String(a ?? '')), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

export function web({ nog, street, store, demo, shelf, config, log = console.log }) {
  return async (req, res) => {
    try {
      const at = place(req.url);
      if (req.method === 'GET') {
        if (at === '/') return file(res, WEB, 'index.html');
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

const address = (req) => String(req.headers['fly-client-ip'] ?? req.headers['x-forwarded-for'] ?? req.socket.remoteAddress).split(',')[0].trim();
