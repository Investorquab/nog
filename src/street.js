// One bot, several groups. Each group gets a Nog with a memory of his own, in a file of its own. Nothing goes from one to another.
//
// Nog's own family is always there, and moves in with its key. Other groups can only add him if NOG_HOUSES says there is room.
import { randomBytes } from 'node:crypto';
import { readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { Store } from './store.js';
import { equal } from './say.js';

const DAY = 86_400_000, HOUR = 3_600_000;
const EACH = 2;     // groups one person can add him to

export class Street {
  constructor({ store, main, make, config, log = console.log, awake = async () => {} }) {
    Object.assign(this, { s: store, main, make, c: config, log, awake });
    this.dir = path.join(config.data, 'houses');
    store.db.exec('create table if not exists house (code text primary key, chat integer not null unique, who integer, at integer not null, away integer)');
    this.guests = new Map();
    for (const h of store.all('select code from house')) this.guests.set(h.code, this.enter(h.code));
    this.waiting = new Map(); this.jury = new Set();
  }

  enter(code) { const nog = this.make(new Store(path.join(this.dir, code)), code, this.judged.includes(code)); this.tie(nog); return nog; }
  tie(nog) { nog.crowded = (tg) => this.homes(tg).length > 1; nog.wrote = (tg) => this.s.set(`at:${tg}`, nog.code); return nog; }
  get all() { return [this.main, ...this.guests.values()]; }
  homes(tg) { return this.all.filter((n) => n.s.person(tg)); }
  get judged() { return this.s.get('judged') ?? []; }
  /** Places left, with the judges' ones. */
  get space() { return Math.max(0, this.c.houses - this.guests.size); }
  /** Places left for everybody else. */
  get room() { return Math.max(0, this.space - Math.max(0, this.c.judges - [...this.guests.keys()].filter((c) => this.judged.includes(c)).length)); }
  /** The group with this number, if a Nog lives there. */
  at(chat) { return this.main.s.get('group') === chat ? this.main : this.guests.get(this.s.one('select code from house where chat = ?', chat)?.code); }

  async hear(u) {
    if (!Number.isInteger(u.update_id)) return;
    if (u.callback_query) {
      const q = u.callback_query, [, code, data] = /^(?:([0-9a-f]{12})\|)?(.*)$/s.exec(String(q.data ?? ''));
      const nog = code ? this.guests.get(code) : this.main;
      return nog ? nog.hear({ ...u, callback_query: { ...q, data } }) : this.main.t.answer(q.id, 'I have moved out of that group.');
    }
    if (u.my_chat_member) return this.moved(u);
    const m = u.message;
    if (!m?.chat) return;
    if (m.chat.type === 'private') return this.privately(u, m);
    if (m.migrate_to_chat_id || m.migrate_from_chat_id) return this.carry(m.migrate_from_chat_id ?? m.chat.id, m.migrate_to_chat_id ?? m.chat.id);
    const nog = this.at(m.chat.id);
    if (nog) return nog.hear(u);
    const word = /^\/start(?:@\w+)?\s+(\S+)/.exec(m.text ?? '')?.[1];
    if (word && this.c.judges && equal(word, this.s.key('judges'))) { this.jury.add(m.chat.id); return this.settle(m.chat, m.from?.id); }
    if (word) { await this.main.hear(u); if (!this.at(m.chat.id)) this.settle(m.chat, m.from?.id); }
  }

  privately(u, m) {
    const tg = m.from?.id, code = /^\/start\s+\w+-([0-9a-f]{12})$/.exec(m.text ?? '')?.[1], homes = this.homes(tg);
    const plain = /^\/start\s+(in|look|hi)$/.test(m.text ?? '');
    const now = this.s.get(`at:${tg}`);
    const nog = (code && this.guests.get(code)) || (plain && this.main) || homes.find((n) => n.code === now) || homes[0] || this.main;
    if (code || plain) this.s.set(`at:${tg}`, nog.code);
    return nog.hear(u);
  }

  async moved(u) {
    const m = u.my_chat_member, chat = m.chat, status = m.new_chat_member?.status, here = ['member', 'administrator'].includes(status) || (status === 'restricted' && m.new_chat_member.is_member);
    if (chat.type === 'private') { if (!here) for (const n of this.homes(m.from.id)) n.leave(n.s.person(m.from.id)); return; }
    if (chat.type === 'channel') return void (here && await this.main.t.call('leaveChat', { chat_id: chat.id }).catch(() => {}));
    const nog = this.at(chat.id);
    // A small group that becomes a big one looks like leaving, for a moment. So he only packs, and forgets later.
    if (nog && !here) return void nog.s.set('away', Date.now());
    if (nog) { nog.s.run("delete from kv where k = 'away'"); return nog.promoted(m); }
    if (here) this.settle(chat, m.from?.id);
  }

  /** Waits a moment before he unpacks, because Telegram may be about to say that this is a group he knows under a new number. */
  settle(chat, who) {
    if (this.waiting.has(chat.id) || !this.main.s.get('group')) return;
    void this.awake();
    this.waiting.set(chat.id, new Promise((ok) => setTimeout(ok, this.c.settle)).then(async () => {
      if (this.at(chat.id)) return;
      const t = this.main.t, mine = who ? this.s.one('select count(*) n from house where who = ?', who).n : 0;
      // Before he says no, he gives Telegram time to bring the word that somebody from the jury came in with.
      if (!this.room && this.space && !this.jury.has(chat.id)) await new Promise((ok) => setTimeout(ok, this.c.settle * 2));
      const judge = this.jury.delete(chat.id);
      if ((judge ? this.space : this.room) && mine < EACH) return this.open(chat, who, judge);
      const text = !this.c.houses ? 'I already live with a family. One is plenty. You can have a Nog of your own, though, the way to do it is on my page.'
        : mine >= EACH ? 'You have me in two groups already. Leave some for the others.'
          : 'I have as many groups as I can look after just now. Try me again in a day or two, or get a Nog of your own. The way to do it is on my page.';
      await t.say(chat.id, text, [[['Get your own Nog', this.c.base]]]).catch(() => {});
      await t.call('leaveChat', { chat_id: chat.id }).catch(() => {});
    }).catch((e) => this.log(`settle: ${e.message}`)).finally(() => this.waiting.delete(chat.id)));
  }
  async quiet() { while (this.waiting.size) await Promise.all(this.waiting.values()); }

  async open(chat, who, judge = false) {
    const code = randomBytes(6).toString('hex');
    if (judge) this.s.set('judged', [...this.judged, code]);
    const nog = this.enter(code);
    this.s.run('insert into house (code, chat, who, at) values (?, ?, ?, ?)', code, chat.id, who ?? null, Date.now());
    this.guests.set(code, nog);
    nog.s.set('bot', this.s.get('bot')); nog.s.set('hears', this.s.get('hears') ?? false);
    await nog.moveIn(chat.id);
  }

  /** The same group, with a new number. */
  carry(from, to) {
    const nog = this.at(from);
    if (!nog || from === to) return;
    const other = this.at(to);
    if (other && other !== nog) this.close(other);
    nog.s.set('group', to); nog.s.run("delete from kv where k = 'away'");
    if (nog.code) this.s.run('update house set chat = ? where code = ?', to, nog.code);
  }

  close(nog) {
    if (!this.guests.delete(nog.code)) return;
    this.s.run('delete from house where code = ?', nog.code);
    if (this.judged.includes(nog.code)) this.s.set('judged', this.judged.filter((c) => c !== nog.code));
    nog.s.db.close();
    rmSync(path.join(this.dir, nog.code), { recursive: true, force: true });
  }

  /** He is gone from the group, so what he knew goes too. */
  async forget(nog) {
    await nog.forgetAll();
    if (nog.code) this.close(nog); else nog.s.run("delete from kv where k = 'away'");
  }

  phone(token) { for (const n of this.all) { const p = n.s.one("select d.url, p.token from pass p join day d on d.id = p.day where p.token = ? and d.state = 'out'", token); if (p) return p; } return null; }

  /** Every half hour: whatever is due, by each group's own clock. */
  async tick(now = Date.now()) {
    await Promise.all(this.all.map(async (nog) => {
      try {
        if (now - (nog.s.get('away') ?? now) > HOUR / 6) return await this.forget(nog);
        const { at } = (nog.code && this.s.one('select at from house where code = ?', nog.code)) || {}, idle = now - (nog.s.get('heard') ?? at ?? now);
        if (at && (idle > 6 * DAY || (nog.s.people().length < 3 && now - at > 2 * DAY))) {
          await nog.t.say(nog.s.get('group'), 'It is quiet in here, and there are others waiting for me. I am off. I have forgotten everything. Add me again whenever you like.').catch(() => {});
          await nog.t.call('leaveChat', { chat_id: nog.s.get('group') }).catch(() => {});
          return await this.forget(nog);
        }
        await nog.due(now);
      } catch (e) { this.log(`tick ${nog.code || 'home'}: ${e.message}`); }
    }));
    // Files of a house that was closed while something still had them open.
    try { for (const d of readdirSync(this.dir)) if (/^[0-9a-f]{12}$/.test(d) && !this.guests.has(d)) rmSync(path.join(this.dir, d), { recursive: true, force: true }); } catch { /* there are no houses yet */ }
    return 'done';
  }
}
