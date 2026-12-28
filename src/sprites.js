// A new computer for every phone, and the end of it.
//
// Nog lives on a Sprite himself. Service grants let him fork, open and destroy Sprites that carry the label
// "nog-phone", and nothing else. There is no Fly.io token here. Requests go over the socket that every Sprite has
// for asking the platform things.
import { execFile } from 'node:child_process';
import { request } from 'node:http';
import { randomBytes } from 'node:crypto';
import { pause } from './telegram.js';

export class Sprites {
  constructor({ socket, seed, blank, org, door, look }) {
    this.socket = socket; this.seed = seed; this.blank = blank;
    this.door = door ?? ((name) => `http://door--${name}.sprite.internal`);
    this.look = look ?? ((name) => `https://look--${name}--default--${org}.sprites.app`);
  }

  send(name, action, body) {
    const data = JSON.stringify(body);
    const to = /^https?:/.test(this.socket) ? { host: new URL(this.socket).hostname, port: new URL(this.socket).port } : { socketPath: this.socket };
    return new Promise((ok, no) => {
      const req = request({ ...to, method: 'POST', path: `/v1/sprites/${name}/control/${action}`, timeout: 60_000, headers: { host: 'sprite', 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } }, (res) => {
        let text = '';
        res.setEncoding('utf8').on('data', (c) => (text += c)).on('end', () => ok({ status: res.statusCode, text, wait: Number(res.headers['retry-after']) || 0 })).on('error', no);
      });
      req.on('timeout', () => req.destroy(new Error('timed out'))).on('error', no).end(data);
    });
  }

  /** Asks again when the platform is busy. After a timeout the work may be done already, so "exists" and "gone" both count. */
  async control(name, action, body, done) {
    let last = '', unsure = false;
    for (let i = 0; i < 5; i++) {
      if (i) await pause(500 * 2 ** i);
      let r;
      try { r = await this.send(name, action, body); } catch (e) { last = e.message; unsure = true; continue; }
      const failed = r.status >= 300 || /"type"\s*:\s*"error"/.test(r.text);
      if (!failed || (unsure && done.test(r.text))) return;
      last = `${r.status} ${r.text.trim().split('\n').at(-1).slice(0, 300)}`;
      if (action === 'destroy' && done.test(r.text)) return;
      if (![409, 429, 500, 502, 503, 504].includes(r.status) && r.status >= 300) break;
      if (r.wait) await pause(Math.min(r.wait, 20) * 1000);
    }
    throw new Error(`${action} ${name}: ${last}`);
  }

  /** Forks the empty phone, puts today's in it, and says where it is. */
  async make(what) {
    const name = `nog-phone-${randomBytes(5).toString('hex')}`;
    await this.control(this.seed, 'fork', { checkpoint_id: this.blank, new_sprite_name: name }, /already|exists/i);
    try {
      let last;
      for (let i = 0; i < 6; i++) {
        if (i) await pause(1000 * i);
        try {
          const r = await fetch(`${this.door(name)}/fill`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(what), signal: AbortSignal.timeout(60_000) });
          if (r.ok || (r.status === 409 && i)) return { name, url: this.look(name) };
          last = new Error(`fill: ${r.status} ${(await r.text()).slice(0, 200)}`);
        } catch (e) { last = e; }
      }
      throw last;
    } catch (e) { await this.drop(name).catch(() => {}); throw e; }
  }

  async guesses(name) {
    let last;
    for (let i = 0; i < 4; i++) {
      if (i) await pause(1000 * i);
      try {
        const r = await fetch(`${this.door(name)}/guesses`, { signal: AbortSignal.timeout(60_000) });
        if (r.ok) return (await r.json()).guesses;
        last = new Error(`guesses: ${r.status}`);
      } catch (e) { last = e; }
    }
    throw last;
  }

  drop(name) {
    if (!/^nog-phone-[0-9a-f]{10}$/.test(name)) return Promise.reject(new Error(`${name} is not one of ours to throw away`));
    return this.control(name, 'destroy', {}, /not[_ ]found|gone/i);
  }
}

/** A Sprite sleeps when nobody is connected to it. This holds it up while Nog is in the middle of something. */
export function stayAwake() {
  return new Promise((ok) => execFile('bash', ['-lc', 'sprite-env keep-awake --for 5m'], { timeout: 10_000 }, (e) => ok(!e)));
}
