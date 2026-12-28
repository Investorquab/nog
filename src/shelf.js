// Where a phone goes when there is no room for another Sprite: Nog keeps it at home. Same phone, same page, same
// rules. It just isn't a computer of its own. It is also how everything runs on a laptop.
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { Phone, look } from '../phone/server.js';

export class Shelf {
  constructor(dir, base) {
    this.dir = path.join(dir, 'phones'); this.base = base; this.open = new Map();
    mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    for (const f of readdirSync(this.dir)) if (/^here-[0-9a-f]{10}\.json$/.test(f)) this.place(f.slice(0, -5));
  }
  place(name) { const p = new Phone(path.join(this.dir, `${name}.json`)); this.open.set(name, { phone: p, serve: look(p, undefined, `/here/${name}`) }); return p; }
  async make(what) { const name = `here-${randomBytes(5).toString('hex')}`; this.place(name).fill(what); return { name, url: `${this.base}/here/${name}/` }; }
  async guesses(name) { return this.open.get(name)?.phone.s?.guesses ?? {}; }
  async drop(name) { if (!/^here-[0-9a-f]{10}$/.test(name)) throw new Error('not on the shelf'); this.open.delete(name); rmSync(path.join(this.dir, `${name}.json`), { force: true }); }
  /** True if the request was for a phone on the shelf. */
  serve(req, res) {
    const name = /^\/here\/(here-[0-9a-f]{10})\//.exec(req.url)?.[1];
    const there = name && this.open.get(name);
    if (!there) return false;
    there.serve(req, res);
    return true;
  }
}
