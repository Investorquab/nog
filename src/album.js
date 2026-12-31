// The family album. Every phone is destroyed in the evening, and one page about it goes into a folder in Box.
//
// Fly.io's gateway holds the way into Box, and lets Nog add, change and read files. It doesn't let him delete any. So
// when somebody wants to be forgotten, he covers the page with an empty one.
const FOLDER = 'Nog\'s album', NOTE = 'What this is.txt';
export const ABOUT = 'Nog finds a phone every morning and destroys it every evening. This is where he keeps one page of each.\n\nOnly phones that belonged to somebody in the family are in here. Say "Nog, no album" in the group and he stops.\n';

export class Album {
  constructor(base, store, fetcher = fetch) {
    this.base = base.replace(/\/+$/, ''); this.s = store; this.fetch = fetcher;
    store.db.exec('create table if not exists page (day integer primary key, file text not null, name text not null, title text not null, people text not null, at integer not null)');
  }
  get on() { return this.s.get('album:off') !== true; }
  get pages() { return this.s.all('select * from page order by day'); }

  async call(at, set = {}, fine = []) {
    const r = await this.fetch(`${this.base}${at}`, { signal: AbortSignal.timeout(40_000), ...set });
    if (r.ok) return r;
    const a = await r.json().catch(() => ({}));
    if (fine.includes(r.status)) return { clash: a.context_info?.conflicts, status: r.status };
    throw Object.assign(new Error(`box: ${r.status} ${a.code ?? a.error ?? ''}`), { status: r.status });
  }
  /** The folder, made once. If there is one already, that one. */
  async folder() {
    const have = this.s.get('album:folder');
    if (have) return have;
    const r = await this.call('/2.0/folders', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: FOLDER, parent: { id: '0' } }) }, [409]);
    const id = r.clash ? [r.clash].flat()[0]?.id : (await r.json()).id;
    if (!/^\d+$/.test(id ?? '')) throw new Error('box: no folder');
    return this.s.set('album:folder', id);
  }
  form(name, bytes, more) {
    const f = new FormData();
    f.append('attributes', JSON.stringify({ name, ...more })); // Box wants this one first
    f.append('file', new Blob([bytes]), name);
    return { method: 'POST', body: f };
  }
  /** Puts a file in the folder, over an old one with the same name. Gives back its number. */
  async put(name, bytes) {
    for (let again = false; ; again = true) try {
      const r = await this.call('/upload/files/content', this.form(name, bytes, { parent: { id: await this.folder() } }), [409]);
      if (!r.clash) return (await r.json()).entries[0].id;
      const id = [r.clash].flat()[0]?.id;
      await this.over(id, name, bytes);
      return id;
    } catch (e) {
      // Somebody threw the folder away. Then he makes a new one, once.
      if (e.status !== 404 || again) throw e;
      this.s.run("delete from kv where k = 'album:folder'");
    }
  }
  async over(id, name, bytes) { if (!/^\d+$/.test(id ?? '')) throw new Error('box: no such file'); await this.call(`/upload/files/${id}/content`, this.form(name, bytes)); }
  async read(id) { return Buffer.from(await (await this.call(`/2.0/files/${id}/content`)).arrayBuffer()); }

  async add({ day, name, title, people, bytes }) {
    if (!this.s.get('album:note')) { await this.put(NOTE, ABOUT); this.s.set('album:note', true); }
    const file = await this.put(name, bytes);
    this.s.run('insert or replace into page values (?, ?, ?, ?, ?, ?)', day, file, name, title, JSON.stringify(people), Date.now());
  }
  /** One page: the newest about somebody, or any. */
  async show(who) {
    const l = this.pages, p = (who && l.findLast((x) => x.title.toLowerCase().startsWith(`${who.toLowerCase()}'s `))) || (!who && l[Math.floor(Math.random() * l.length)]);
    return p ? { title: p.title, name: p.name, at: p.at, bytes: await this.read(p.file) } : null;
  }

  /** Marks the pages with this person on them. Marked pages are never shown again, and `cover` paints over them. */
  forget(person) {
    const mine = this.pages.filter((p) => !person || JSON.parse(p.people).includes(person));
    if (mine.length) this.s.set('album:cover', [...(this.s.get('album:cover') ?? []), ...mine.map(({ file, name }) => ({ file, name }))]);
    for (const p of mine) this.s.run('delete from page where day = ?', p.day);
    return mine.length;
  }
  async cover(blank) {
    const left = [];
    for (const p of this.s.get('album:cover') ?? []) try { await this.over(p.file, p.name, p.name.endsWith('.txt') ? 'Somebody asked me to forget this one.\n' : await blank()); } catch (e) { if (e.status !== 404) left.push(p); }
    this.s.set('album:cover', left);
    return left.length;
  }
}
