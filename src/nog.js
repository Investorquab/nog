// Nog himself: who he talks to, what he says, and when.
import { readFileSync, readdirSync } from 'node:fs';
import { randomBytes, randomInt } from 'node:crypto';
import path from 'node:path';
import { ROOT } from './config.js';
import { banned } from './check.js';
import { develop, write } from './author.js';
import * as page from './page.js';
import { LISTENER } from './words.js';
import { Ears } from './ears.js';
import { and, big, nameOf, number, same, spoken } from './say.js';
import { pause } from './telegram.js';
import { hash } from '../phone/server.js';

const NEED = 3;            // people, before there is a game
const POCKET = 6;          // secrets one person can have waiting
const DAY = 86_400_000;
const LOOKING = 'Right. Give me two minutes. I am looking under the sofa.';
export const valid = (z) => { try { return typeof z === 'string' && Boolean(new Intl.DateTimeFormat('en', { timeZone: z })); } catch { return false; } };

const any = (l) => l[randomInt(l.length)];
const mix = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export const strange = readdirSync(path.join(ROOT, 'strange')).filter((f) => f.endsWith('.json')).sort()
  .map((f) => ({ id: f.slice(0, -5), ...JSON.parse(readFileSync(path.join(ROOT, 'strange', f), 'utf8')) }));

export class Nog {
  constructor({ store, telegram, brain, voice = null, album = null, sprites, shelf, config, code = '', log = console.log, awake = async () => {} }) {
    Object.assign(this, { s: store, t: telegram, brain, voice, album, sprites, shelf, c: config, code, log, awake });
    this.line = Promise.resolve();
    this.ears = new Ears(this);
    // Names from before he took the invisible parts of an emoji out.
    for (const p of this.s.people()) { const n = nameOf(p.name); if (n && n !== p.name) this.s.run('update person set name = ? where id = ?', n, p.id); }
    // Set by the street: does this person live in more than one group, and remember that he wrote to them last.
    this.crowded = () => false; this.wrote = () => {};
  }

  // ---- the door ------------------------------------------------------------------------------------------------

  /** One thing at a time, so that two quick messages can't trip over each other. */
  hear(update) {
    const next = this.line.then(() => this.take(update));
    this.line = next.catch(() => {});
    return next;
  }

  async take(u) {
    if (!Number.isInteger(u.update_id) || !this.s.fresh(u.update_id)) return;
    try {
      this.s.set('heard', Date.now());
      if (u.callback_query) return await this.pressed(u.callback_query);
      const m = u.message;
      if (!m || !m.from || m.from.is_bot) return;
      return m.chat.type === 'private' ? await this.privately(m) : await this.inGroup(m);
    } catch (e) { this.log(`update ${u.update_id}: ${e.message}`); }
  }

  get bot() { return this.s.get('bot'); }
  link(word) { return `https://t.me/${this.bot}?start=${word}${this.code ? `-${this.code}` : ''}`; }
  /** The address that moves Nog into a group. Whoever deploys him gets it, and nobody else. */
  get key() { return `https://t.me/${this.bot}?startgroup=${this.s.key('house')}`; }

  async inGroup(m) {
    const [, word, rest = ''] = /^\/(\w+)(?:@\w+)?\s*(.*)$/s.exec(m.text ?? '') ?? [];
    const group = this.s.get('group');
    if (!this.code && word === 'start' && rest.trim() === this.s.key('house') && (!group || group === m.chat.id)) return this.moveIn(m.chat.id);
    if (m.chat.id !== group) return;
    if (m.chat.title) this.s.set('title', String(m.chat.title).slice(0, 60));
    if (word) return;
    return this.ears.hear(m);
  }

  async moveIn(chat) {
    this.s.set('group', chat);
    await this.t.say(chat, [
      'Hello. I am Nog. I live here now.',
      'Every night you each tell me, in private, one funny thing that somebody else in here does. In the morning I find a phone, and you guess whose it is. In the evening I say whose it was. And who told me.',
      `I need ${number(NEED)} of you. Tap to come in.`].join('\n\n'), [[['Come in', this.link('in')]]]);
    if (this.s.get('listen') === undefined) await this.ears.ask();
  }

  /** Somebody changed what he may do in the group. */
  async promoted(m) {
    if (m.new_chat_member?.status !== 'administrator' || m.old_chat_member?.status === 'administrator') return;
    if (this.ears.on) await this.t.say(this.s.get('group'), 'Now I can hear you. All of you. It is loud in here.');
  }

  // ---- in private ----------------------------------------------------------------------------------------------

  async privately(m) {
    const me = this.s.person(m.from.id), chat = m.chat.id;
    let text = (m.text ?? '').trim();
    const [, word, rest = ''] = /^\/(\w+)\s*(.*)$/s.exec(text) ?? [];

    if (word === 'stop' || word === 'forget') { const pages = me ? this.leave(me) : 0; return this.t.say(chat, `Done. I have forgotten you and everything you told me.${pages ? ` I am painting over ${pages === 1 ? 'the page' : 'the pages'} in the album that you were on.` : ''} If you miss me, the door is in the group.`); }
    if (!me) {
      if (!this.s.get('group')) return this.t.say(chat, 'I am Nog. I play a game with one family, in their group chat. I have not moved in yet.');
      if (!(await this.t.inGroup(this.s.get('group'), m.from.id))) return this.c.houses
        ? this.t.say(chat, 'I am Nog. I live in group chats, and I find lost phones. I only talk to people in my groups. Add me to yours, or try the game on my page.', [[['Add me to your group', `https://t.me/${this.bot}?startgroup=hello`]], [['Play a day with me', this.c.base]]])
        : this.t.say(chat, 'I am Nog. I play a game with one family, and I only talk to people in their group. You can try the game on my page, and get a Nog for your own family.', [[['Play a day with me', this.c.base]]]);
      return this.welcome(m.from, chat);
    }
    if (me.step === 'name') {
      if (word || !text) return this.t.say(chat, 'What do they call you? Just the name.');
      return this.called(me, chat, text);
    }
    if (word === 'start' && rest.startsWith('look')) return this.handOver(me, chat);
    if (word === 'secrets') return this.pocket(me, chat);
    if (word) return this.t.say(chat, `${any(['Evening', 'Hello again'])}, ${me.name}. Tell me something funny that somebody in there does, and I will keep it until it comes out.\n\n/secrets shows what you have told me.\n/stop makes me forget you.`);
    if (!text && m.voice) {
      text = await this.media(m, () => this.ears.room('media', 25)).then((t) => t?.replace(/^\(voice note\) /, '')).catch((e) => { this.log(`voice: ${e.message}`); return null; }) ?? '';
      if (!text) return this.t.say(chat, 'I could not make that one out. Write it down for me?');
      await this.t.say(chat, `I heard: "${text.slice(0, 300)}"`);
    }
    if (!text) return this.t.say(chat, 'I can only take words from you in here. Write it down for me, or say it in a voice note.');
    if (text.length > 600) return this.t.say(chat, 'That is a whole novel. Give me the one line that matters.');
    return this.listen(me, chat, text);
  }

  async welcome(from, chat) {
    this.s.run('insert into person (tg, joined) values (?, ?)', from.id, Date.now());
    const first = nameOf(from.first_name);
    await this.t.say(chat, 'Come in, come in. I am Nog.\n\nWhat do they call you in there? Mum, Dad, Uncle Ben, whatever gets shouted across the house.', first ? [[[first, { data: 'me' }]]] : null);
  }

  async called(me, chat, said, again = false) {
    const name = nameOf(said);
    if (!name || banned(name)) return this.t.say(chat, 'Something shorter. One or two words, the way they really say it.');
    if (this.s.people().some((p) => p.id !== me.id && same(p.name, name))) return this.t.say(chat, `There is a ${name} already. What else do they call you?`);
    this.s.run("update person set name = ?, step = 'in' where id = ?", name, me.id);
    if (again) return this.t.say(chat, `${name} it is.`);
    // Somebody may have told on them before they came in.
    for (const w of this.s.all('select id, teller, whom from secret where about is null and whom is not null')) if (same(w.whom, name) && w.teller !== me.id) this.s.run('update secret set about = ?, whom = null where id = ?', me.id, w.id);
    const n = this.s.people().length;
    await this.t.say(chat, [
      `Good. Here is how it goes, ${name}.`,
      'Tell me something small and funny that somebody else in there does. Always late, sings to the plants, hides the good biscuits. I turn it into a phone.',
      'I keep your name out of it until the evening it comes out. Then I tell everybody who said it. That is the fun part.',
      'So. Who have you got something on?'].join('\n\n'));
    await this.t.say(this.s.get('group'), n < NEED ? `${name} is in. ${big(number(NEED - n))} more and we can start.` : `${name} is in.`, [[['Come in', this.link('in')]]]).catch((e) => this.log(e.message));
    await this.ready();
  }

  async listen(me, chat, text) {
    const family = this.s.people();
    void this.t.typing(chat);
    let a;
    try {
      a = await this.brain.json(this.c.listener, LISTENER, `The family: ${family.map((p) => p.name).join(', ')}.\nYou are writing with ${me.name}.\nTheir message: ${JSON.stringify(text)}`, { most: 1500, tries: 2, wait: 30_000 });
    } catch (e) {
      // Without a model he can still listen. He just has to ask who it was.
      this.log(`listener: ${e.message}`);
      a = { kind: 'secret', about: null, ok: true, reply: '' };
    }
    if (a.kind === 'leave') return this.t.say(chat, 'If you want out, send /stop and I forget everything about you.');
    if (a.kind === 'rename' && a.name) return this.called(me, chat, String(a.name), true);
    if (a.kind === 'undo') return this.pocket(me, chat);
    if (a.kind === 'listen' || a.kind === 'deaf') { await this.ears.set(a.kind === 'listen', me.name); return this.t.say(chat, a.kind === 'listen' ? 'Done. I told the group, so that everybody knows.' : 'Done. I am not listening any more, and I told the group.'); }
    if (a.kind === 'notes') return this.t.say(chat, this.ears.list());
    if (a.kind !== 'secret') return this.t.say(chat, spoken(a.reply, 'I am better at secrets than small talk. Got one?'));
    if (a.ok !== true || banned(text)) return this.t.say(chat, 'Not that one. I only carry things they would laugh at themselves. I have already forgotten it. Something smaller?');
    if (this.s.one('select count(*) n from secret where teller = ? and day is null', me.id).n >= POCKET) return this.t.say(chat, 'My pockets are full of yours already. Let me use a few first.');

    const about = family.find((p) => a.about && same(p.name, String(a.about)));
    const reply = spoken(a.reply, 'Oh, that is good.');
    if (about?.id === me.id) return this.t.say(chat, 'That one is about you. I respect it. But I need something on somebody else.');
    const whom = !about && a.about ? nameOf(String(a.about)) : null;
    const id = Number(this.s.run('insert into secret (teller, about, whom, text, at) values (?, ?, ?, ?, ?)', me.id, about?.id ?? null, whom, text, Date.now()).lastInsertRowid);
    this.s.run('update person set heard = ?, quiet = 0 where id = ?', Date.now(), me.id);
    const back = [['Take it back', { data: `undo:${id}` }]];
    if (!about) {
      const others = family.filter((p) => p.id !== me.id);
      const rows = [];
      others.forEach((p, i) => (i % 2 ? rows.at(-1) : (rows.push([]), rows.at(-1))).push([p.name, { data: `about:${id}:${p.id}` }]));
      return this.t.say(chat, whom ? `${reply}\n\n${whom} is not in yet, so I will hold on to it until they are. Unless you meant one of these.` : `${reply}\n\nWho is that about?`, [...rows, back]);
    }
    await this.t.say(chat, `${reply}\n\n${this.after(me)}${this.where(me)}`, [back]);
    await this.ready();
  }

  /** One more line for somebody who plays in two groups, so that a secret doesn't end up with the wrong people. */
  where(me) { return this.crowded(me.tg) && this.s.get('title') ? `\n\nThis is for "${this.s.get('title')}". For your other group, tap my button in there first.` : ''; }

  after(me) {
    const n = this.s.one('select count(*) n from secret where teller = ? and day is null', me.id).n;
    return n === 1 ? 'I have written it on the inside of my cup. Anything on anybody else?' : any(['That makes ' + number(n) + '. You are worse than I thought.', 'Kept.', 'Not a word from me until it comes out.', 'It goes in the cup with the others.']);
  }

  pocket(me, chat) {
    const mine = this.s.all('select s.id, s.text, p.name from secret s left join person p on p.id = s.about where s.teller = ? and s.day is null order by s.id', me.id);
    if (!mine.length) return this.t.say(chat, 'I have nothing from you that has not come out yet.');
    return this.t.say(chat, `This is what I have from you. Tap one and I forget it.\n\n${mine.map((x, i) => `${i + 1}. ${x.text}`).join('\n')}`, mine.map((x, i) => [[`Forget number ${i + 1}`, { data: `undo:${x.id}` }]]));
  }

  leave(me) {
    if (!me) return 0;
    this.s.tx(() => {
      this.s.run('delete from secret where teller = ? or about = ?', me.id, me.id);
      this.s.run('delete from pass where person = ?', me.id);
      this.s.run('delete from note where about = ?', me.id);
      if (me.name) this.ears.talk = this.ears.talk.filter((l) => !l.startsWith(`${me.name}: `));
      this.s.run("update person set gone = 1, name = '', tg = ? where id = ?", -me.id, me.id);
    });
    const pages = this.album?.forget(me.id) ?? 0;
    if (pages) this.later('album', () => this.album.cover(page.blank));
    return pages;
  }

  async handOver(me, chat) {
    const day = this.s.open();
    const pass = day && this.s.one('select token from pass where day = ? and person = ?', day.id, me.id);
    if (!day) return this.t.say(chat, 'There is no phone out just now. Tell me something, and there will be.');
    if (!pass) return this.t.say(chat, 'You came in after I found this one. The next phone is for you as well.');
    return this.t.say(chat, 'Here. Do not let anybody see your screen.', [[['Open the phone', `${this.c.base}/p/${pass.token}`]]]);
  }

  // ---- buttons -------------------------------------------------------------------------------------------------

  async pressed(q) {
    const me = this.s.person(q.from.id), [what, a, b] = String(q.data ?? '').split(':');
    const chat = q.message?.chat.id, msg = q.message?.message_id;
    if (!me || !chat) return this.t.answer(q.id, 'Come in first. The door is in the group.');
    if (what === 'me' && me.step === 'name') { await this.t.answer(q.id); return this.called(me, chat, q.from.first_name ?? ''); }
    if (what === 'undo') {
      const gone = this.s.run('delete from secret where id = ? and teller = ? and day is null', Number(a), me.id).changes;
      await this.t.answer(q.id);
      return this.t.edit(chat, msg, gone ? 'Forgotten. You never said it.' : 'Too late, that one is already on a phone. Or already gone.').catch(() => {});
    }
    if (what === 'about') {
      const p = this.s.people().find((x) => x.id === Number(b) && x.id !== me.id);
      const ok = p && this.s.run('update secret set about = ?, whom = null where id = ? and teller = ? and day is null', p.id, Number(a), me.id).changes;
      await this.t.answer(q.id);
      if (!ok) return;
      await this.t.edit(chat, msg, `${p.name}. Of course it is.\n\n${this.after(me)}`, [[['Take it back', { data: `undo:${Number(a)}` }]]]).catch(() => {});
      return this.ready();
    }
    if (what === 'first') {
      let said = null;
      await this.findFirst(async (x) => { said = x; }, () => this.t.edit(chat, msg, LOOKING).catch(() => {}));
      return this.t.answer(q.id, said ?? undefined);
    }
    if (what === 'back') {
      const day = this.s.open();
      if (!day || day.id !== Number(a) || !day.first) return this.t.answer(q.id, 'That one has gone back already.');
      let said = null;
      await this.giveBack(async (x) => { said = x; });
      return this.t.answer(q.id, said ?? undefined);
    }
    return this.t.answer(q.id);
  }

  /** The first phone doesn't wait for a morning. Asked for with a button, or in words. */
  async findFirst(say, looking = () => say(LOOKING)) {
    if (this.s.open()) return say('There is one out already. Look inside.');
    if (this.s.get('began')) return say(this.s.one("select 1 from day where state = 'over'") ? 'One a day. The next one comes in the morning.' : 'I am already looking.');
    const people = this.s.people().length;
    if (people < NEED) return say(`I need ${number(NEED)} of you before there is a game. ${people ? `So far there ${people === 1 ? 'is' : 'are'} ${number(people)}.` : 'Nobody has come in yet.'}`);
    if (!this.choose()) return say('Nobody has told me anything yet. Whisper to me in private first.');
    this.s.set('began', Date.now());
    await looking();
    this.later('first phone', async () => {
      try { await this.prepare({ first: true }); await this.morning(); } catch (e) { this.s.run("delete from kv where k = 'began'"); await this.t.say(this.s.get('group'), 'I looked everywhere. No phone yet. I will try again in a bit.', [[['Look again', { data: 'first' }]]]).catch(() => {}); throw e; }
    });
  }

  /** The first phone goes back as soon as everybody has guessed. The others wait for the evening. */
  async giveBack(say) {
    const day = this.s.open();
    if (!day) return say('There is no phone out just now.');
    if (!day.first) return say(`I give it back at ${this.c.evening}. Until then I am saying nothing.`);
    const guesses = await this.home(day).guesses(day.sprite).catch(() => null);
    const missing = this.players(day).filter((p) => !guesses?.[p.seat]).map((p) => this.s.byId(p.person).name).filter(Boolean);
    if (guesses && missing.length) return say(`Not yet. Still waiting for ${and(missing)}.`);
    this.later('evening', async () => { if (this.s.open()?.id === day.id) await this.evening(); });
  }

  /** A voice note as words, or a picture as one line about it. Null when there is nothing, or he can't open it. */
  async media(m, room) {
    const v = m.voice, p = m.photo?.filter((x) => Math.max(x.width, x.height) <= 1300).at(-1) ?? m.photo?.[0];
    if (!(v || p) || !this.t.files || !(this.brain.hear || (v && this.voice)) || (v && v.duration > 90) || !room()) return null;
    const bytes = await this.t.file((v ?? p).file_id);
    const said = v ? await (this.voice ? this.voice.hear(bytes, this.s.people().map((x) => x.name)) : this.brain.hear(this.c.hearer, bytes)) : await this.brain.look(this.c.listener, bytes);
    return said ? `(${v ? 'voice note' : 'picture'}) ${said}` : null;
  }

  /** Work that takes longer than Telegram likes to wait for an answer. The Sprite is held awake for it. */
  later(name, work) {
    this.busy = this.alone(work).catch((e) => this.log(`${name}: ${e.message}`));
    return this.busy;
  }

  /** Writing, finding and revealing never overlap, whoever asks for them. */
  alone(work) {
    const next = (this.desk ?? Promise.resolve()).then(async () => { await this.awake(); return work(); });
    this.desk = next.catch(() => {});
    return next;
  }

  // ---- the day -------------------------------------------------------------------------------------------------

  /** This group's own clock. It comes from the phones people guess on. Until then it is the clock of whoever set Nog up. */
  get zone() { return this.s.get('zone') ?? this.c.zone; }
  today(at = Date.now()) { return new Intl.DateTimeFormat('en-CA', { timeZone: this.zone }).format(at); }
  minutes(at = Date.now()) { const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: this.zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at).split(':').map(Number); return h * 60 + m; }
  hour(at) { return Math.floor(this.minutes(at) / 60); }

  /** On the first day nobody has to wait for tomorrow. */
  async ready() {
    if (this.s.get('began') || this.s.get('offered') || this.s.people().length < NEED) return;
    const w = this.s.waiting();
    if (w.length < NEED || new Set(w.map((x) => x.teller)).size < 2) return;
    this.s.set('offered', Date.now());
    await this.t.say(this.s.get('group'), 'You people talk. I have enough already.\n\nI can find the first phone right now, or you can wait for the morning like everybody else.', [[['Find it now', { data: 'first' }]]]);
  }

  /** The people with the most said about them, but not the same person two days running if it can be helped. */
  choose() {
    const people = this.s.people(), waiting = this.s.waiting().filter((w) => people.some((p) => p.id === w.about) && w.about !== w.teller);
    const last = this.s.one("select owner from day where owner is not null order by id desc limit 1")?.owner;
    const rank = (p) => { const mine = waiting.filter((w) => w.about === p.id); return Math.min(mine.length, 3) + new Set(mine.map((w) => w.teller)).size - (p.id === last ? 4 : 0); };
    const [first] = mix(people.filter((p) => waiting.some((w) => w.about === p.id))).sort((a, b) => rank(b) - rank(a));
    if (people.length < NEED) return null;
    if (!first) {
      // Nobody whispered. If he has been listening, he may know enough himself.
      const notes = this.s.all('select id, about, text from note where day is null order by id');
      const [known] = mix(people).filter((p) => p.id !== last && notes.filter((n) => n.about === p.id).length >= 2).sort((a, b) => notes.filter((n) => n.about === b.id).length - notes.filter((n) => n.about === a.id).length);
      return known ? { owner: known, secrets: notes.filter((n) => n.about === known.id).slice(-3), heard: true } : null;
    }
    return { owner: first, secrets: waiting.filter((w) => w.about === first.id).slice(-4) };
  }

  /** At night. Writes the phone, finds it a computer of its own, and leaves it there until the morning. */
  async prepare({ first = false, odd = false } = {}) {
    if (this.s.one("select id from day where state = 'ready'") || this.s.people().length < 1) return;
    const people = this.s.people(), pick = odd ? null : this.choose();
    let phone = null, owner = null, secrets = [], names, answer, oddity = null;
    const noticed = this.s.all('select n.text, n.about id, p.name about from note n join person p on p.id = n.about where p.gone = 0 order by n.id desc');
    if (pick) {
      const facts = Object.fromEntries(people.map((p) => [p.name, this.s.all('select text from secret where about = ? order by id desc limit 6', p.id).map((x) => x.text).concat(noticed.filter((n) => n.id === p.id).map((n) => n.text))]));
      const known = this.s.all('select s.text, p.name about from secret s join person p on p.id = s.about join day d on d.id = s.day where d.state = ? and p.gone = 0 order by s.id desc limit 8', 'over').concat(noticed.filter((n) => n.id !== pick.owner.id || !pick.heard).slice(0, 8).map(({ text, about }) => ({ text, about })));
      const before = this.s.all("select phone from day where state = 'over' order by id desc limit 6").flatMap((d) => JSON.parse(d.phone).kept ?? []);
      try {
        phone = await write(this.brain, this.c.writer, { family: people.map((p) => p.name), owner: pick.owner.name, secrets: pick.secrets.map((x) => x.text), known, before, facts }, (l) => this.log(`writer: ${l}`));
      } catch (e) { this.log(`writer: ${e.message}`); }
      // They may have left while it was being written.
      if (phone && !this.s.people().some((p) => p.id === pick.owner.id)) phone = null;
      if (phone) { owner = pick.owner.id; answer = pick.owner.name; secrets = pick.secrets; names = people.map((p) => ({ name: p.name, who: '' })); }
    }
    if (!phone) {
      const used = this.s.all('select strange from day where strange is not null order by id desc limit ?', strange.length - 1).map((d) => d.strange);
      const s = any(strange.filter((x) => !used.includes(x.id)));
      phone = structuredClone(s.phone); names = s.names; answer = s.answer; oddity = s.id;
    }
    phone = await develop(this.brain, phone, this.voice);

    const seats = {}, passes = [];
    people.forEach((p, i) => { const token = randomBytes(18).toString('base64url'), seat = owner ? i : i + 100; seats[hash(token)] = seat; passes.push({ token, person: p.id, seat }); });
    const what = { phone, names, seats, until: first ? 0 : this.nextEvening() };
    let at;
    if (this.sprites) try { at = await this.sprites.make(what); } catch (e) { this.log(`no Sprite for this one, keeping it myself: ${e.message}`); }
    at ??= await this.shelf.make(what);
    this.s.tx(() => {
      const id = Number(this.s.run('insert into day (state, owner, strange, phone, names, answer, sprite, url, at, first) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        'ready', owner, oddity, JSON.stringify({ kept: keepsakes(phone), said: phone.voicemail?.src, page: owner && this.album?.on ? best(phone) : undefined }), JSON.stringify(names), answer, at.name, at.url, Date.now(), first ? 1 : 0).lastInsertRowid);
      for (const p of passes) this.s.run('insert into pass values (?, ?, ?, ?)', p.token, id, p.person, p.seat);
      for (const x of secrets) this.s.run(`update ${pick.heard ? 'note' : 'secret'} set day = ? where id = ?`, id, x.id);
    });
  }

  home(day) { return day.sprite.startsWith('nog-phone-') ? this.sprites : this.shelf; }
  players(day) { return this.s.all('select person, seat from pass where day = ?', day.id); }

  /** When the next reveal is, so that the phone can show it as its battery. */
  nextEvening(now = Date.now()) {
    const [h, m] = this.c.evening.split(':').map(Number);
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: this.zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((p) => [p.type, Number(p.value)]));
    const left = ((h * 60 + m - parts.hour * 60 - parts.minute) % 1440 + 1440) % 1440 || 1440;
    return Math.floor(now / 60_000) * 60_000 + left * 60_000;
  }

  async morning() {
    if (!this.s.get('group')) return;
    if (this.s.open()) await this.evening();
    await this.prepare();
    const day = this.s.one("select * from day where state = 'ready' order by id limit 1");
    if (!day) return;
    this.s.run("update day set state = 'out', at = ? where id = ?", Date.now(), day.id);
    const text = day.strange
      ? 'I found a phone. It is not one of yours. Nobody told me enough last night, so I had to look further out.\n\nWhose is it?'
      : 'I found a phone. It belongs to one of you.\n\nWhose is it?';
    const rows = [[['Look inside', this.link('look')]]];
    if (day.first) rows.push([['Everybody has guessed', { data: `back:${day.id}` }]]);
    await this.t.say(this.s.get('group'), text, rows);
    await this.play(day);
    for (const p of this.s.all('select p.tg, p.name, x.token from pass x join person p on p.id = x.person where x.day = ? and p.gone = 0', day.id)) {
      await this.dm(p.tg, `${day.first ? 'Found it' : `Morning, ${p.name}`}. This is your way in, so keep it to yourself. You get one guess.`, [[['Open the phone', `${this.c.base}/p/${p.token}`]]]);
    }
  }

  /** The message somebody left on the phone, for everybody to hear. Nobody has to open anything to start arguing. */
  async play(day) {
    const { said, ...rest } = JSON.parse(day.phone), m = /^data:audio\/mpeg;base64,(.+)$/.exec(said ?? '');
    if (!m) return;
    this.s.run('update day set phone = ? where id = ?', JSON.stringify(rest), day.id);
    await this.t.voice(this.s.get('group'), Buffer.from(m[1], 'base64'), 'There was one message on it.').catch((e) => this.log(`voicemail: ${e.message}`));
  }

  /**
   * One page of every phone that belonged to somebody here. It is made after the reveal, so there is nothing on it that
   * the group hasn't heard. If Box is away he tries again later, and after two days he gives up and forgets it.
   */
  async pages(now = Date.now()) {
    if (!this.album || this.paging) return;
    this.paging = true;
    try { await this.eachPage(now); } finally { this.paging = false; }
  }
  async eachPage(now) {
    for (const day of this.s.all("select * from day where state = 'over' order by id")) {
      const { page: p, ...rest } = JSON.parse(day.phone);
      if (!p) continue;
      const done = () => this.s.run('update day set phone = ? where id = ?', JSON.stringify(rest), day.id);
      if (!this.album.on || this.s.byId(day.owner)?.gone || now - day.over > 2 * DAY) { done(); continue; }
      try {
        const guesses = this.s.all('select g.who, p.name, p.id from guess g join person p on p.id = g.person where g.day = ? and p.gone = 0 order by p.id', day.id);
        const told = this.s.all('select s.text, p.name, p.id from secret s join person p on p.id = s.teller where s.day = ? order by s.id', day.id), heard = this.s.all('select text from note where day = ? order by id', day.id);
        const got = guesses.filter((g) => g.who === day.answer), title = `${day.answer}'s phone`, date = this.today(day.at);
        const what = { ...p, title, when: new Intl.DateTimeFormat('en-GB', { timeZone: this.zone, dateStyle: 'full' }).format(day.at),
          told: [...told.map((s) => `${s.name} told me: "${s.text}"`), ...heard.map((h) => `I heard it myself: "${h.text}"`)],
          guesses: `${!guesses.length ? 'Nobody guessed.' : !got.length ? 'Nobody got it.' : got.length === guesses.length && got.length > 1 ? 'Everybody got it.' : `${and(got.map((g) => g.name))} got it.`} The phone is in the river. I kept this page.` };
        const picture = await page.draw(what), bytes = picture ?? page.write(what);
        await this.album.add({ day: day.id, name: `${date} ${title}.${picture ? 'jpg' : 'txt'}`, title, people: [...new Set([day.owner, ...told.map((s) => s.id), ...guesses.map((g) => g.id)])], bytes });
        done();
        const first = this.album.pages.length === 1, group = this.s.get('group');
        const line = first ? 'The phone is gone. I kept one page of it, for the family album. If you don\'t want an album, say "Nog, no album".' : 'One page for the album.';
        await (picture ? this.t.photo(group, picture, line) : this.t.say(group, line)).catch((e) => this.log(`album: ${e.message}`));
      } catch (e) { this.log(`album: ${e.message}`); }
    }
  }

  async dm(tg, text, buttons) {
    try { await this.t.say(tg, text, buttons); this.wrote(tg); return true; } catch (e) { if (e.lost) this.leave(this.s.person(tg)); else this.log(e.message); return false; }
  }

  /** In the afternoon. Says how it is going, without saying who said what. */
  async nudge() {
    const day = this.s.open();
    if (!day || day.nudged) return;
    const guesses = Object.values(await this.home(day).guesses(day.sprite)), all = this.players(day).length;
    this.s.run('update day set nudged = 1 where id = ?', day.id);
    const n = guesses.length, one = new Set(guesses.map((g) => g.who)).size === 1;
    const text = !n ? 'The phone is still on the table. Nobody has touched it. I am a little hurt.'
      : n === all ? `Everybody has guessed. ${one ? 'You all said the same name.' : 'You do not agree.'} I am saying nothing until tonight.`
      : n === 1 ? 'One of you has guessed already. The rest of you are slow.'
      : `${big(number(n))} of you have guessed. ${one ? 'You all said the same name, which is interesting.' : 'You do not agree, which is wonderful.'}`;
    await this.t.say(this.s.get('group'), text, n === all ? null : [[['Look inside', this.link('look')]]]);
  }

  /** Whose it was, who got it, and who told. If he is interrupted he carries on from the line he had reached. */
  async evening() {
    const day = this.s.open(), group = this.s.get('group');
    if (!day || !group) return;
    let guesses = {};
    if (!this.s.one('select 1 from guess where day = ?', day.id)) {
      try { guesses = await this.home(day).guesses(day.sprite); } catch (e) { this.log(`guesses: ${e.message}`); }
      for (const p of this.players(day)) if (guesses[p.seat]) this.s.run('insert or ignore into guess values (?, ?, ?, ?)', day.id, p.person, guesses[p.seat].who, guesses[p.seat].told ?? null);
    }
    const zones = Object.values(guesses).map((g) => g.zone).filter(valid), zone = zones.sort((a, b) => zones.filter((z) => z === b).length - zones.filter((z) => z === a).length)[0];
    if (this.code && zone) this.s.set('zone', zone);
    const lines = this.reveal(day);
    for (let i = day.step; i < lines.length; i++) {
      if (i) { void this.t.typing(group); await pause(this.c.pause); }
      await this.t.say(group, lines[i], i === lines.length - 1 ? [[['Whisper to Nog', this.link('hi')]]] : null);
      this.s.run('update day set step = ? where id = ?', i + 1, day.id);
    }
    this.s.run("update day set state = 'over', over = ? where id = ?", Date.now(), day.id);
    this.s.run('delete from pass where day = ?', day.id);
    this.s.run('delete from secret where day is not null and at < ?', Date.now() - 60 * DAY);
    await this.home(day).drop(day.sprite).catch((e) => { this.log(`drop: ${e.message}`); this.s.set('drop', [...(this.s.get('drop') ?? []), day.sprite]); });
    await this.pages();
  }

  reveal(day) {
    const right = day.answer.replace(/^The /, 'the '), guesses = this.s.all("select g.who, g.told, p.name, p.id from guess g join person p on p.id = g.person where g.day = ? and p.gone = 0 order by p.id", day.id);
    const lines = ['Right. Sit down, everybody. I have to give this phone back.'];
    const owner = day.owner ? this.s.byId(day.owner) : null;
    if (owner?.gone) return [...lines, 'Its owner came and took it back this afternoon. I am not saying who. A new phone in the morning.'];
    lines.push(`It was ${right}'s phone.`);
    const got = guesses.filter((g) => g.who === day.answer), not = guesses.filter((g) => g.who !== day.answer);
    const told = [];
    if (!guesses.length) told.push('Nobody guessed. I carried it around all day for nothing.');
    if (got.length) told.push(got.length === guesses.length && guesses.length > 1 ? 'Everybody got it.' : `${and(got.map((g) => g.name))} got it.`);
    for (const g of not) told.push(g.id === day.owner ? `${g.name} said ${g.who}, about ${g.name}'s own phone.` : `${g.name} said ${g.who}.`);
    if (told.length) lines.push(told.join(' '));
    const secrets = this.s.all('select s.text, s.teller, p.name from secret s join person p on p.id = s.teller where s.day = ? order by s.id', day.id);
    if (secrets.length) {
      lines.push(secrets.length === 1 ? 'Now. This is what I was told.' : 'Now. This is what I was told, and by whom.');
      for (const s of secrets) lines.push(`${s.name || 'Somebody'} told me: "${s.text}"`);
      const tellers = new Set(secrets.map((s) => s.name));
      const accused = guesses.filter((g) => g.told);
      const caught = accused.filter((g) => tellers.has(g.told)), wrong = accused.filter((g) => !tellers.has(g.told));
      if (caught.length) lines.push(`${and(caught.map((g) => g.name))} knew who had been talking.`);
      if (wrong.length) lines.push(`${wrong.map((g) => `${g.name} blamed ${g.told}`).join('. ')}. ${big(and([...new Set(wrong.map((g) => g.told))]))} said nothing this time.`);
    }
    const heard = this.s.all('select text from note where day = ? order by id', day.id);
    if (heard.length) { lines.push('Nobody had to tell me this time. I heard it in here myself.'); for (const h of heard) lines.push(`"${h.text}"`); }
    lines.push(day.strange ? 'I have thrown it in the river. Tell me something tonight, and tomorrow it will be one of yours.' : `I have wiped the phone and thrown it in the river. ${right}, if you want revenge, you know where I am.`);
    return lines;
  }

  /** After dinner. Asks each person about somebody different, so that being asked gives nothing away. */
  async whisper() {
    const people = this.s.people();
    if (!this.s.get('group') || people.length < 2) return;
    const waiting = this.s.waiting();
    const count = (id) => waiting.filter((w) => w.about === id).length;
    const target = mix(people).sort((a, b) => count(a.id) - count(b.id))[0];
    for (const p of people) {
      // Somebody who talked today, or who hasn't answered in days, is left alone.
      if (Date.now() - p.heard < 18 * 3_600_000 || (p.quiet >= 3 && (p.quiet + 1) % 7)) { this.s.run('update person set quiet = quiet + 1 where id = ? and quiet > 0', p.id); continue; }
      const others = people.filter((x) => x.id !== p.id);
      const about = target.id !== p.id && randomInt(2) ? target : any(others);
      await this.dm(p.tg, any([
        `Evening, ${p.name}. Has ${about.name} done anything today that I should know about? Or anybody. I am not fussy.`,
        `${p.name}. It is quiet in here. What is ${about.name} always doing?`,
        `If ${about.name} lost a phone, what would be on it? You can tell me. For now.`,
        `Everybody thinks they know ${about.name}. What do you know?`,
        `One small thing about ${about.name}, ${p.name}. Or about somebody else, if they were worse.`,
      ]));
      this.s.run('update person set quiet = quiet + 1 where id = ?', p.id);
    }
    const talked = new Set(waiting.map((w) => w.teller)).size;
    if (talked) await this.t.say(this.s.get('group'), `${big(number(talked))} of you ${talked === 1 ? 'has' : 'have'} told me something I have not used yet. The rest of you should be nervous.`, [[['Whisper to Nog', this.link('hi')]]]);
  }

  /** Phones that wouldn't go the first time. */
  async sweep() {
    const left = [];
    for (const name of this.s.get('drop') ?? []) await (name.startsWith('nog-phone-') ? this.sprites : this.shelf)?.drop(name).catch(() => left.push(name));
    this.s.set('drop', left);
    await this.pages();
    if (this.album && this.s.get('album:cover')?.length) await this.album.cover(page.blank);
  }

  /** What this group's clock says it is time for. Late is fine, up to three hours. */
  async due(now = Date.now()) {
    if (!this.s.get('group')) return;
    const at = this.minutes(now), hour = Math.floor(at / 60);
    if (this.s.get('listen') === undefined && !this.s.get('asking') && hour >= 9 && hour < 22) await this.ears.ask();
    if (this.s.people().length < NEED) return;
    for (const [job, time] of [['night', '4:40'], ['morning', '7:30'], ['nudge', '13:10'], ['evening', this.c.evening]]) {
      const [h, m] = time.split(':').map(Number), late = at - h * 60 - m;
      if (late >= 0 && late < 180) await this.ring(job);
    }
  }

  /** He was taken out of the group. Everything he knew about these people goes. */
  async forgetAll() {
    for (const d of this.s.all("select * from day where state <> 'over'")) await this.home(d).drop(d.sprite).catch((e) => this.log(`drop: ${e.message}`));
    this.ears.talk = [];
    if (this.album?.forget()) this.later('album', () => this.album.cover(page.blank));
    this.s.tx(() => {
      for (const t of ['secret', 'note', 'guess', 'pass', 'day', 'person']) this.s.run(`delete from ${t}`);
      for (const k of ['group', 'title', 'listen', 'asking', 'began', 'offered', 'zone', 'painted', 'chimed']) this.s.run('delete from kv where k = ?', k);
      this.s.run("delete from kv where k like 'rang:%'");
    });
  }

  /** The alarm clock calls this. Each thing happens once a day, however often it rings. */
  async ring(what, { again = false } = {}) {
    const jobs = { night: () => this.prepare({ odd: this.weekday() === 6 }), morning: () => this.morning(), nudge: () => this.nudge(), evening: async () => { if (this.ears.on && this.ears.fresh >= 3) { this.ears.fresh = 0; await this.ears.mull(false).catch((e) => this.log(`mull: ${e.message}`)); } await this.evening(); await this.whisper(); await this.sweep(); } };
    if (!jobs[what]) throw new Error(`no such job: ${what}`);
    const mark = `rang:${what}`;
    if (!again && this.s.get(mark) === this.today()) return 'already';
    this.s.set(mark, this.today());
    try { await this.alone(jobs[what]); } catch (e) { this.s.run('delete from kv where k = ?', mark); throw e; }
    return 'done';
  }
  weekday() { return new Date(`${this.today()}T12:00:00Z`).getUTCDay(); }
}

/** A few lines of each phone, so that the next one doesn't repeat them. */
const keepsakes = (p) => [p.searches.at(-1), p.alarms.at(-1)?.label, ...p.photos.map((f) => f.caption), p.messages.with].filter(Boolean);

/** What a page of the album is made of. It waits here until the reveal. */
const best = (p) => { const said = p.messages.lines.filter((l) => l.from !== 'time'), f = p.photos.find((x) => x.src) ?? p.photos[0]; return { with: p.messages.with, lines: said.slice(-3), photo: f && { caption: f.caption, src: f.src }, said: p.voicemail && { from: p.voicemail.from, text: p.voicemail.text } }; };
