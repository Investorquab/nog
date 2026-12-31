// What Nog hears in the group, and what he does about it.
//
// Until the group says he may listen, he only takes in what is said to him. Everything else is dropped unread.
// While he listens, the last lines stay in his head and are never written down. What he keeps is a few small notes,
// such as "Tobi gives up football every Saturday", and anybody can see them and have them forgotten.
import { banned } from './check.js';
import { parse } from './brain.js';
import { GROUP, MULL, picture } from './words.js';
import { and, nameOf, same, spoken } from './say.js';

const HEAD = 40;                 // lines he can hold
const ANSWERS = 60;              // things he says back in a day
const CHIMES = 5;                // times he joins in by himself in a day
const REST = 25 * 60_000;        // and how long he is quiet in between
const NOTES = 8;                 // about one person
const PICTURE = 2 * 86_400_000;  // between pictures he sends
const MEDIA = 25;                // voice notes and pictures he takes in, in a day

const YES = /^\W*(yes|yeah|yep|yup|sure|ok(ay)?|go on|why not|of course|fine|please do)\b|\b(turn|switch) (it|that|listening) on\b|\byou (can|may) listen\b/i;
const NO = /^\W*(no|nah|nope|never|rather not|please don'?t)\b|\b(stop|don'?t|do not|quit) (listening|listen)\b|\b(turn|switch) (it|that|listening) off\b|\bwe want it off\b|\bears (closed|off)\b/i;
const MAYBE = /\b(yes|yeah|yep|yup|sure|ok|okay|no|nah|nope|don'?t|listen\w*|on|off|fine|why not|go on)\b/i;

const NOALBUM = /\b(no|stop (the|this|your|keeping (an|the))|don'?t (want|keep) (an|the)|without an) album\b/i;
const KEEPALBUM = /\b(keep|start|bring back|we want) (an|the|our) album\b/i;
const ALBUM = 10;                // pages he shows in a day

export class Ears {
  constructor(nog) { this.n = nog; this.talk = []; this.fresh = 0; this.busy = Promise.resolve(); }

  get on() { return this.n.s.get('listen') === true; }
  remember(who, text) { this.talk = [...this.talk, `${who}: ${text}`].slice(-HEAD); }

  /** Counts something that may only happen so often in a day. */
  room(what, most) { const k = `${what}:${this.n.today()}`, n = this.n.s.get(k) ?? 0; if (n >= most) return false; this.n.s.run('delete from kv where k like ? and k <> ?', `${what}:%`, k); this.n.s.set(k, n + 1); return true; }

  async ask() {
    this.n.s.set('asking', Date.now());
    await this.n.t.say(this.n.s.get('group'), [
      'One question, for all of you. Shall I listen while you talk?',
      'If you say yes, I laugh along, I learn your running jokes, and they turn up in the phones. If you say no, I only hear what is said to me.',
      'Answer this in your own words. You can change your mind whenever you like, and one person is enough to stop me.'].join('\n\n'));
  }

  /** Whether Telegram gives him everything that is said, or only what is said to him. */
  async allowed() { return this.n.s.get('hears') === true || this.n.t.boss(this.n.s.get('group')); }

  async set(on, told = null) {
    const { s, t } = this.n, group = s.get('group');
    s.set('listen', on); s.run("delete from kv where k = 'asking'");
    this.fresh = 0;
    if (!on) this.talk = [];
    const kept = s.one('select count(*) n from note').n;
    const text = on
      ? `Good. I am listening${told ? `, because ${told} asked me to` : ''}. I keep the running jokes and forget the rest. Say "Nog, stop listening" and I will.${(await this.allowed()) ? '' : '\n\nTelegram only lets me hear everything if you make me an admin here. You can switch off every single right it offers me.'}`
      : `Ears closed${told ? `, because ${told} asked me to` : ''}. From now on I only hear you when you answer me or tag me.${kept ? ` I still know ${kept === 1 ? 'one small thing' : `${kept} small things`} about you. Tell me to forget them and they are gone.` : ''}`;
    await t.say(group, text);
  }

  notes() { return this.n.s.all('select n.id, n.text, p.name about from note n join person p on p.id = n.about where p.gone = 0 order by n.id'); }
  list() {
    const l = this.notes();
    if (!l.length) return `Nothing yet.${this.on ? '' : ' I am not listening.'}`;
    return `This is all I have noticed.\n\n${l.map((x) => `${x.id}. ${x.about}: ${x.text}`).join('\n')}\n\nTell me which one to forget, or all of them.`;
  }
  forget(which) {
    if (which === 'all') { this.talk = []; return this.n.s.run('delete from note').changes; }
    return (Array.isArray(which) ? which : [which]).map(Number).filter(Number.isInteger).reduce((n, id) => n + Number(this.n.s.run('delete from note where id = ?', id).changes), 0);
  }
  /** Small, kind, about somebody who plays, and not known already. Everything else is dropped. */
  keep(list) {
    const { s } = this.n, family = s.people();
    for (const x of (Array.isArray(list) ? list : []).slice(0, 3)) {
      const text = spoken(x?.text, null), about = family.find((p) => same(p.name, String(x?.about ?? '')));
      if (!text || text.length > 140 || !about || banned(text)) continue;
      const have = s.all('select id, text from note where about = ? order by id', about.id);
      if (have.some((h) => same(h.text, text))) continue;
      if (have.length >= NOTES) s.run('delete from note where id = ?', have[0].id);
      s.run('insert into note (about, text, at) values (?, ?, ?)', about.id, text, Date.now());
    }
  }

  // ---- a message in the group ----------------------------------------------------------------------------------

  async hear(m) {
    const { s, t, bot } = this.n, group = s.get('group'), me = s.person(m.from.id);
    const answered = m.reply_to_message?.from?.username === bot, typed = (m.text ?? m.caption ?? '').trim();
    const called = answered || typed.toLowerCase().includes(`@${bot}`.toLowerCase()) || /\bnog\b/i.test(typed);
    const asking = Date.now() - (s.get('asking') ?? 0) < 86_400_000 && typed.length < 120 && MAYBE.test(typed);
    if (!called && !asking) return this.on && me?.name ? this.overhear(m, me.name) : undefined;

    const who = me?.name || nameOf(m.from.first_name) || 'Somebody', theirs = (await this.words(m, called)).slice(0, 500);
    if (!theirs) return;
    // One person is enough, and he doesn't need a model to understand it.
    if (this.n.album && called && NOALBUM.test(theirs)) { this.n.s.set('album:off', true); return t.say(group, 'No more album, then. The pages that are in it stay where they are. If you want it back, say "Nog, keep the album".', null, m.message_id); }
    if (this.n.album && called && KEEPALBUM.test(theirs)) { this.n.s.run("delete from kv where k = 'album:off'"); return t.say(group, 'Good. One page of every phone, from now on.', null, m.message_id); }
    if (!this.room('said', ANSWERS)) return NO.test(theirs) && this.on ? this.set(false) : undefined;
    void t.typing(group);
    const mine = answered ? (m.reply_to_message.text ?? '').slice(0, 300) : '', paint = this.mayPaint();
    let a = null;
    try {
      const said = await this.n.brain.ask(this.n.c.talker, GROUP, [
        this.around(), this.lately(),
        mine ? `${who} is answering this, which you said: ${JSON.stringify(mine)}` : called ? `${who} is talking to you.` : `You asked the group whether you may listen. ${who} said something that may be the answer, or may be meant for somebody else. If it isn't for you, use "do":"nothing".`,
        paint ? 'You may send a picture, if it is worth it.' : 'No pictures now.',
        `${who} says: ${JSON.stringify(theirs)}`].filter(Boolean).join('\n\n'), { most: 700, tries: 2, wait: 25_000 });
      try { a = parse(said); } catch { a = { do: 'talk', say: said }; }
    } catch (e) {
      // Without a model he still understands yes and no.
      this.n.log(`group: ${e.message}`);
      const about = asking || /\blisten|shall i/i.test(`${theirs} ${mine}`);
      a = about && NO.test(theirs) ? { do: 'deaf' } : about && YES.test(theirs) ? { do: 'listen' } : null;
      if (!a) return called && this.room('sorry', 1) ? t.say(group, 'I am out of words today. The game still works.', null, m.message_id) : undefined;
    }
    if (a.do === 'nothing' && !called) return this.on && me ? this.overhear(m, me.name) : undefined;
    if (a.do === 'listen') return this.on ? t.say(group, 'I am listening already.', null, m.message_id) : this.set(true);
    if (a.do === 'deaf') return this.set(false);
    if (a.do === 'notes') return t.say(group, this.list(), null, m.message_id);
    if (a.do === 'forget') { const n = this.forget(a.which); return t.say(group, n ? `Gone. I have forgotten ${n === 1 ? 'it' : 'them'}.` : 'I could not find that one. Ask me what I know, and tell me the number.', null, m.message_id); }
    const say = (x) => t.say(group, x, null, m.message_id);
    if (a.do === 'album') return this.show(a.who, say);
    if (a.do === 'find') return me ? this.n.findFirst(say) : say('Come in first. The button is up there.');
    if (a.do === 'done') return me ? this.n.giveBack(say) : say('Come in first. The button is up there.');
    const line = spoken(a.say, null);
    if (!line) return;
    this.remember(who, theirs); this.remember('Nog', line);
    if (paint && a.picture && await this.paint(a.picture, line, m.message_id)) return;
    return t.say(group, line, null, m.message_id);
  }

  /** An old page, fetched from Box. */
  async show(who, say) {
    const album = this.n.album, name = this.n.s.people().find((p) => who && same(p.name, String(who)))?.name;
    if (!album) return say('I don\'t keep an album. When a phone goes in the river, it is gone.');
    if (!album.pages.length) return say('There is nothing in the album yet. The first page comes with the next phone that belongs to one of you.');
    if (!this.room('album', ALBUM)) return say('That is enough looking back for one day.');
    let p;
    try { p = await album.show(name); } catch (e) { this.n.log(`album: ${e.message}`); return say('The album is stuck in the drawer. Ask me again in a bit.'); }
    if (!p) return say(`${name} is not in there yet. Give it time.`);
    if (p.name.endsWith('.txt')) return say(p.bytes.toString('utf8').slice(0, 1500));
    return this.n.t.photo(this.n.s.get('group'), p.bytes, `${p.title}. I threw it in the river, but I kept this.`);
  }

  /** Somebody talking to the others. He takes it in, and now and then he can't help himself. */
  async overhear(m, name) {
    const text = (await this.words(m, false)).slice(0, 300);
    if (!text) return;
    this.remember(name, text); this.fresh++;
    const quiet = Date.now() - (this.n.s.get('chimed') ?? 0) < REST, hour = this.n.hour();
    const chime = this.fresh >= 6 && !quiet && hour >= 7 && hour < 23 && this.n.c.luck() && this.room('chimed', CHIMES);
    if (chime) this.n.s.set('chimed', Date.now());
    if (chime || this.fresh >= HEAD - 5) { this.fresh = 0; this.busy = this.mull(chime).catch((e) => this.n.log(`mull: ${e.message}`)); }
  }

  /** Reads back what was said, keeps what is worth keeping, and says one thing if there is one to say. */
  async mull(aloud) {
    const { s, t, brain, c } = this.n, paint = aloud && this.mayPaint();
    if (this.talk.length < 3) return;
    const a = await brain.json(aloud ? c.talker : c.listener, MULL, [
      this.around(), this.lately(),
      aloud ? 'You may join in with one line, if you have a good one.' : 'Don\'t say anything this time. Only look for things to remember.',
      paint ? 'You may send a picture with it.' : 'No pictures now.'].join('\n\n'), { most: 900, tries: 1, wait: 40_000 });
    if (!this.on) return;                          // they may have changed their mind while he was thinking
    this.keep(a.notes);
    const line = aloud ? spoken(a.say, null) : null;
    if (!line) return;
    this.remember('Nog', line);
    if (paint && a.picture && await this.paint(a.picture, line)) return;
    await t.say(s.get('group'), line);
  }

  mayPaint() { return this.n.c.chatPictures && Boolean(this.n.brain.models?.painter) && Date.now() - (this.n.s.get('painted') ?? 0) > PICTURE; }
  async paint(what, line, reply) {
    const shows = spoken(what, null);
    if (!shows) return false;
    const bytes = await this.n.brain.draw(picture(shows));
    if (!bytes) return false;
    this.n.s.set('painted', Date.now());
    try { await this.n.t.photo(this.n.s.get('group'), bytes, line, reply); return true; } catch (e) { this.n.log(`photo: ${e.message}`); return false; }
  }

  /** What a message says. A voice note is written down, and a picture becomes a line about what is in it. */
  async words(m, must) {
    const typed = (m.text ?? m.caption ?? '').trim(), heard = await this.n.media(m, () => this.room('media', MEDIA)).catch((e) => { this.n.log(`media: ${e.message}`); return null; });
    if (heard) return `${typed}${typed ? ' ' : ''}${heard}`;
    return typed || (must && (m.voice || m.photo) ? '(something you could not open)' : '');
  }

  lately() { return this.talk.length ? `Just now:\n${this.talk.join('\n')}` : ''; }

  /** What Nog may know while he chats: only things the whole group has heard. Never whose phone is out, or what is still a secret. */
  around() {
    const { s } = this.n, last = s.one("select * from day where state = 'over' order by id desc limit 1"), owner = last?.owner && s.byId(last.owner);
    const known = s.all("select s.text, a.name about, t.name teller from secret s join person a on a.id = s.about join person t on t.id = s.teller join day d on d.id = s.day where d.state = 'over' and a.gone = 0 order by s.id desc limit 10");
    const got = last ? s.all('select p.name from guess g join person p on p.id = g.person where g.day = ? and g.who = ? and p.gone = 0', last.id, last.answer).map((p) => p.name) : [];
    const notes = this.notes(), listen = s.get('listen');
    return [
      `In the group: ${s.people().map((p) => p.name).join(', ') || 'nobody has come in yet'}.`,
      s.open() ? 'The game now: a phone is out, and people are guessing whose it is.' : last ? 'The game now: nothing to guess. The last phone has gone back. The next one comes in the morning.' : 'The game now: it has not started. You are waiting for people to whisper to you in private.',
      `Listening: ${listen === true ? 'on' : listen === false ? 'off' : 'they have not decided'}.`,
      last && !owner?.gone ? `The last phone was ${last.answer}'s. ${got.length ? `${and(got)} got it right.` : 'Nobody got it right.'}` : '',
      known.length ? `What everybody already knows:\n${known.map((k) => `- About ${k.about}: ${k.text}${k.teller ? ` (${k.teller} told)` : ''}`).join('\n')}` : '',
      this.n.album?.pages.length ? `The album has ${this.n.album.pages.length} ${this.n.album.pages.length === 1 ? 'page' : 'pages'}: ${[...new Set(this.n.album.pages.map((p) => p.title))].slice(-12).join(', ')}.` : '',
      notes.length ? `What you have noticed yourself, with its number:\n${notes.map((x) => `${x.id}. ${x.about}: ${x.text}`).join('\n')}` : '',
    ].filter(Boolean).join('\n\n');
  }
}
