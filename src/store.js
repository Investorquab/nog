// What Nog knows, in one SQLite file on his own Sprite.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const TABLES = `
create table if not exists kv (k text primary key, v text not null);
create table if not exists person (
  id integer primary key, tg integer not null unique, name text not null default '', step text not null default 'name',
  joined integer not null, heard integer not null default 0, quiet integer not null default 0, gone integer not null default 0);
create table if not exists secret (
  id integer primary key, teller integer not null references person(id), about integer references person(id),
  whom text, text text not null, at integer not null, day integer);
create table if not exists day (
  id integer primary key, state text not null, owner integer, strange text, phone text not null, names text not null, answer text not null,
  sprite text, url text, at integer not null, step integer not null default 0, first integer not null default 0, nudged integer not null default 0, over integer);
create table if not exists note (id integer primary key, about integer not null references person(id), text text not null, at integer not null, day integer);
create table if not exists pass (token text primary key, day integer not null, person integer not null, seat integer not null);
create table if not exists guess (day integer not null, person integer not null, who text not null, told text, primary key (day, person));
create table if not exists seen (id integer primary key, at integer not null);
`;

export class Store {
  constructor(dir) {
    if (dir !== ':memory:') mkdirSync(dir, { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(dir === ':memory:' ? dir : path.join(dir, 'nog.db'));
    this.db.exec('pragma busy_timeout = 5000; pragma journal_mode = wal; pragma foreign_keys = on; pragma secure_delete = on;');
    this.db.exec(TABLES);
  }
  all(sql, ...a) { return this.db.prepare(sql).all(...a); }
  one(sql, ...a) { return this.db.prepare(sql).get(...a); }
  run(sql, ...a) { return this.db.prepare(sql).run(...a); }
  tx(work) {
    this.db.exec('begin immediate');
    try { const r = work(); this.db.exec('commit'); return r; } catch (e) { this.db.exec('rollback'); throw e; }
  }

  get(k) { const r = this.one('select v from kv where k = ?', k); return r ? JSON.parse(r.v) : undefined; }
  set(k, v) { this.run('insert into kv values (?, ?) on conflict (k) do update set v = excluded.v', k, JSON.stringify(v)); return v; }
  /** A random value that is made once and then stays the same. */
  key(k) { return this.get(k) ?? this.set(k, randomBytes(18).toString('base64url')); }

  /** Telegram sends a message again when it isn't sure we got it. True the first time only. */
  fresh(update) {
    this.run('delete from seen where at < ?', Date.now() - 3 * 86_400_000);
    return this.run('insert or ignore into seen values (?, ?)', update, Date.now()).changes === 1;
  }

  person(tg) { return this.one('select * from person where tg = ? and gone = 0', tg); }
  byId(id) { return this.one('select * from person where id = ?', id); }
  /** Everybody who is playing: they are in, and Nog knows what to call them. */
  people() { return this.all("select * from person where gone = 0 and name <> '' order by id"); }
  waiting() { return this.all('select * from secret where day is null and about is not null order by id'); }
  open() { return this.one("select * from day where state = 'out' order by id desc limit 1"); }
}
