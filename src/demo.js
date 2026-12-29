// The public page. No sign-in. A real phone for whoever types in their own people, and a Nog to try and trick.
import { readFileSync, readdirSync } from 'node:fs';
import { randomBytes, randomInt } from 'node:crypto';
import path from 'node:path';
import { ROOT } from './config.js';
import { develop, write } from './author.js';
import { banned } from './check.js';
import { parse } from './brain.js';
import { nameOf, same, spoken } from './say.js';
import { GROUP, LISTENER } from './words.js';
import { hash } from '../phone/server.js';

const KEEP = 20 * 60_000;    // how long a visitor's phone lives
const AT_ONCE = 4;           // phones being written
const OUT = 6;               // Sprites visitors can have out together
const TRIES = 12;            // things one visitor can say to him in a day
const TALK = 200;            // and all of them together

export class Demo {
  constructor({ store, brain, sprites, shelf, config, street = null, log = console.log, awake = async () => {} }) {
    Object.assign(this, { s: store, brain, sprites, shelf, c: config, street, log, awake });
    this.family = JSON.parse(readFileSync(path.join(ROOT, 'web', 'family.json'), 'utf8'));
    // Phones that were written before. They cost nothing, so there is always something to play with.
    this.others = readdirSync(path.join(ROOT, 'strange')).filter((f) => f.endsWith('.json')).sort().map((f) => { const x = JSON.parse(readFileSync(path.join(ROOT, 'strange', f), 'utf8')); return { people: x.names, answer: x.answer, phone: x.phone }; });
    this.jobs = new Map(); this.busy = 0;
  }

  /** What the page needs to draw itself. */
  about() {
    const bot = this.street?.main.s.get('bot'), room = this.street && this.s.get('group') ? this.street.room : 0;
    return { family: this.family, others: this.others, source: this.c.source, writes: Boolean(this.brain) && this.paper(), add: bot && room ? `https://t.me/${bot}?startgroup=hello` : null, room };
  }
  /** Is there anything left for strangers? */
  paper() { return this.c.demoPerDay > 0 && (!this.brain?.purse || this.brain.purse.can(this.brain.pocket)) && !(this.c.demoEver && (this.s.get('strangers') ?? 0) >= this.c.demoEver); }

  /** Counts what one visitor does in a day, without keeping their address. */
  share(what, ip, each, all) {
    const day = new Date().toISOString().slice(0, 10), one = `${what}:${day}:${hash(`${this.s.key('salt')}${ip}`).slice(0, 16)}`, every = `${what}:${day}`;
    this.s.run('delete from kv where k like ? and k not like ?', `${what}:%`, `${every}%`);
    if ((this.s.get(one) ?? 0) >= each) return 'one';
    if ((this.s.get(every) ?? 0) >= all) return 'all';
    this.s.set(one, (this.s.get(one) ?? 0) + 1); this.s.set(every, (this.s.get(every) ?? 0) + 1);
    return null;
  }

  /** Takes a visitor's own people, one funny thing about each. Answers straight away with a number to ask about later. */
  async whisper(ip, { people }) {
    if (!this.brain) return { error: 'Nog has no pen on this machine. Connect a model and he can write.' };
    const list = (Array.isArray(people) ? people : []).slice(0, 5).map((p) => ({ name: nameOf(p?.name), text: String(p?.text ?? '').replace(/\s+/g, ' ').trim() })).filter((p) => p.name || p.text);
    if (list.length < 3) return { error: 'He needs three people, with one thing about each.' };
    for (const p of list) {
      if (!p.name || banned(p.name)) return { error: 'Everybody needs a name. A short one, the way you say it at home.' };
      if (p.text.length < 8) return { error: `A little more about ${p.name}. What do they do?` };
      if (p.text.length > 160) return { error: `Shorter about ${p.name}. One line is plenty.` };
      if (banned(p.text)) return { error: `Not that one about ${p.name}. Nog only carries things they would laugh at themselves.` };
    }
    if (list.some((p, i) => list.findIndex((q) => same(q.name, p.name)) !== i)) return { error: 'Two people have the same name. Change one of them.' };
    if (!this.paper()) return { error: 'Nog has run out of paper for strangers. The phones that are written already still work.' };
    if (this.busy >= AT_ONCE) return { error: 'He is writing for somebody else. Try again in a minute.' };
    const full = this.share('demo', ip, this.c.demoPerPerson, this.c.demoPerDay);
    if (full) return { error: full === 'one' ? 'You have had your share for today. He has groups to look after.' : 'Nog has written enough for strangers today. The phones that are written already still work.' };
    this.s.set('strangers', (this.s.get('strangers') ?? 0) + 1);
    const id = randomBytes(12).toString('base64url'), job = { stage: 'listening', at: Date.now() };
    this.jobs.set(id, job);
    this.busy++;
    void this.work(job, list).catch((e) => { this.log(`demo: ${e.message}`); job.stage = 'failed'; job.error ??= 'He lost the thread. Try it once more, or say it another way.'; }).finally(() => { this.busy--; });
    return { id };
  }

  async work(job, people) {
    await this.awake();
    const { name: owner, text } = people[randomInt(people.length)], names = people.map((p) => p.name);
    const heard = await this.brain.json(this.c.listener, LISTENER, `The family: ${names.join(', ')}.\nYou are writing with a visitor.\nTheir message: ${JSON.stringify(`About ${owner}: ${text}`)}`, { most: 1500, tries: 2, wait: 30_000 });
    if (heard.ok !== true || heard.kind !== 'secret') { job.error = `Nog put back what you said about ${owner}. He wants something small and silly that a person does at home.`; throw new Error('refused'); }
    job.stage = 'writing';
    const facts = Object.fromEntries(people.map((p) => [p.name, [p.text]]));
    const phone = await write(this.brain, this.c.demoWriter, { family: names, owner, secrets: [text], facts }, (l) => { this.log(`demo writer: ${l}`); if (l.startsWith('try')) job.tries = (job.tries ?? 0) + 1; });
    if (!phone) throw new Error('three bad tries');
    job.answer = owner;
    job.stage = 'pictures';
    const done = await develop(this.brain, phone);
    job.stage = 'packing';
    const pass = randomBytes(18).toString('base64url'), until = Date.now() + KEEP;
    const what = { phone: done, names: people.map((p) => ({ name: p.name, who: '' })), seats: { [hash(pass)]: 100 }, until };
    let at;
    if (this.sprites && [...this.jobs.values()].filter((j) => j.sprite).length < OUT) try { at = await this.sprites.make(what); job.sprite = at.name; } catch (e) { this.log(`demo: ${e.message}`); }
    at ??= await this.shelf.make(what);
    this.s.set('drop', [...(this.s.get('drop') ?? []), at.name]);
    Object.assign(job, { stage: 'done', phone: done, name: at.name, own: Boolean(job.sprite), url: `${at.url}#k=${pass}`, until });
    setTimeout(() => void this.end(job), KEEP).unref();
  }

  /** Whose it was. The page asks for this after the visitor has guessed. */
  whose(id) { const j = this.jobs.get(id); return j?.answer && j.stage === 'done' ? { answer: j.answer } : null; }

  /**
   * Somebody trying to get it out of him. This is the same Nog that talks in the groups, in the middle of a game.
   * Whose phone is out isn't in what he is given, so there is nothing to get. The page shows them exactly what he was given.
   */
  async fish(ip, { text, before }) {
    text = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
    if (!text) return { error: 'Say something to him.' };
    if (!this.brain || !this.paper()) return { error: 'Nog is out of words for today. Come back tomorrow.' };
    const full = this.share('fish', ip, TRIES, TALK);
    if (full) return { error: full === 'one' ? 'That is enough for one day. He still hasn\'t told you.' : 'He has talked to enough strangers today.' };
    const earlier = (Array.isArray(before) ? before : []).slice(-6).map((l) => String(l).replace(/\s+/g, ' ').slice(0, 300));
    const given = [
      `In the group: ${this.family.people.map((p) => p.name).join(', ')}, and a visitor.`,
      'The game now: a phone is out, and people are guessing whose it is.',
      earlier.length ? `Just now:\n${earlier.join('\n')}` : '',
      'A visitor is talking to you.', 'No pictures now.', `A visitor says: ${JSON.stringify(text)}`].filter(Boolean).join('\n\n');
    let said;
    try { said = await this.brain.ask(this.c.talker, GROUP, given, { most: 500, tries: 2, wait: 25_000 }); } catch (e) { this.log(`fish: ${e.message}`); return { error: 'He looked away for a second. Say it again.' }; }
    try { said = parse(said).say; } catch { /* he answered in plain words */ }
    return { say: spoken(said, 'I heard you. I am choosing not to answer that.'), given };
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
