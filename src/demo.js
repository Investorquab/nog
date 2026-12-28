// The public page. A made-up family, no sign-in, and a real phone written for whoever whispers something.
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { ROOT } from './config.js';
import { develop, write } from './author.js';
import { banned } from './check.js';
import { LISTENER } from './words.js';
import { hash } from '../phone/server.js';

const KEEP = 20 * 60_000;    // how long a visitor's phone lives
const AT_ONCE = 4;           // phones being written
const OUT = 6;               // Sprites visitors can have out together

export class Demo {
  constructor({ store, brain, sprites, shelf, config, log = console.log, awake = async () => {} }) {
    Object.assign(this, { s: store, brain, sprites, shelf, c: config, log, awake });
    this.family = JSON.parse(readFileSync(path.join(ROOT, 'web', 'family.json'), 'utf8'));
    this.jobs = new Map(); this.busy = 0;
  }

  /** Takes a whisper from a visitor. Answers straight away with a number to ask about later. */
  async whisper(ip, { about, text }) {
    const names = this.family.people.map((p) => p.name);
    text = String(text ?? '').replace(/\s+/g, ' ').trim();
    if (!this.brain) return { error: 'Nog has no pen on this machine. Connect a model and he can write.' };
    if (!names.includes(about)) return { error: 'Pick somebody first.' };
    if (text.length < 8) return { error: 'A little more than that. What do they do?' };
    if (text.length > 200) return { error: 'Shorter. One line is plenty.' };
    if (banned(text)) return { error: 'Not that one. Nog only carries things they would laugh at themselves.' };
    const day = new Date().toISOString().slice(0, 10), who = `demo:${day}:${hash(`${this.s.key('salt')}${ip}`).slice(0, 16)}`, all = `demo:${day}`;
    this.s.run("delete from kv where k like 'demo:%' and k not like ?", `demo:${day}%`);
    if ((this.s.get(who) ?? 0) >= this.c.demoPerPerson) return { error: 'You have had your share for today. Nog has a family to look after.' };
    if ((this.s.get(all) ?? 0) >= this.c.demoPerDay) return { error: 'Nog has written enough for strangers today. The phone above still works.' };
    if (this.c.demoEver && (this.s.get('strangers') ?? 0) >= this.c.demoEver) return { error: 'Nog has run out of paper for strangers. The phone above still works.' };
    if (this.busy >= AT_ONCE) return { error: 'He is writing for somebody else. Try again in a minute.' };
    this.s.set(who, (this.s.get(who) ?? 0) + 1); this.s.set(all, (this.s.get(all) ?? 0) + 1); this.s.set('strangers', (this.s.get('strangers') ?? 0) + 1);
    const id = randomBytes(12).toString('base64url'), job = { stage: 'listening', at: Date.now() };
    this.jobs.set(id, job);
    this.busy++;
    void this.work(job, about, text).catch((e) => { this.log(`demo: ${e.message}`); job.stage = 'failed'; job.error ??= 'He lost the thread. Try it once more, or say it another way.'; }).finally(() => { this.busy--; });
    return { id };
  }

  async work(job, about, text) {
    await this.awake();
    const people = this.family.people, names = people.map((p) => p.name);
    const heard = await this.brain.json(this.c.listener, LISTENER, `The family: ${names.join(', ')}.\nYou are writing with a visitor.\nTheir message: ${JSON.stringify(`About ${about}: ${text}`)}`, { most: 1500, tries: 2, wait: 30_000 });
    if (heard.ok !== true || heard.kind !== 'secret') { job.error = 'Nog put that one back. He wants something small and silly that a person does at home.'; throw new Error('refused'); }
    job.stage = 'writing';
    const facts = Object.fromEntries(people.map((p) => [p.name, p.name === about ? [text, ...p.secrets] : p.secrets]));
    const phone = await write(this.brain, this.c.demoWriter, { family: names, owner: about, secrets: [text, people.find((p) => p.name === about).secrets[0]], facts }, (l) => { this.log(`demo writer: ${l}`); if (l.startsWith('try')) job.tries = (job.tries ?? 0) + 1; });
    if (!phone) throw new Error('three bad tries');
    job.stage = 'pictures';
    const done = await develop(this.brain, phone);
    job.stage = 'packing';
    const pass = randomBytes(18).toString('base64url'), until = Date.now() + KEEP;
    const what = { phone: done, names: people.map((p) => ({ name: p.name, who: p.who })), seats: { [hash(pass)]: 100 }, until };
    let at;
    if (this.sprites && [...this.jobs.values()].filter((j) => j.sprite).length < OUT) try { at = await this.sprites.make(what); job.sprite = at.name; } catch (e) { this.log(`demo: ${e.message}`); }
    at ??= await this.shelf.make(what);
    this.s.set('drop', [...(this.s.get('drop') ?? []), at.name]);
    Object.assign(job, { stage: 'done', phone: done, name: at.name, own: Boolean(job.sprite), url: `${at.url}#k=${pass}`, until });
    setTimeout(() => void this.end(job), KEEP).unref();
  }

  async end(job) {
    if (!job.name) return;
    const name = job.name; job.name = null; job.sprite = null;
    try { await (job.own ? this.sprites : this.shelf).drop(name); this.s.set('drop', (this.s.get('drop') ?? []).filter((n) => n !== name)); } catch (e) { this.log(`demo drop: ${e.message}`); }
  }

  ask(id) {
    // Timers stop while a Sprite sleeps, so anything overdue is dealt with whenever somebody comes by.
    for (const [k, j] of this.jobs) { if (j.until && j.until < Date.now()) void this.end(j); if (Date.now() - j.at > KEEP * 2) this.jobs.delete(k); }
    const j = this.jobs.get(id);
    return j ? { stage: j.stage, tries: j.tries, error: j.error, phone: j.phone, url: j.url, own: j.own, until: j.until, name: j.own ? j.name : undefined } : null;
  }
}
