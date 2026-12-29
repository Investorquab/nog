// Several groups with one bot, the switch for listening, and the purse.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { world } from './fakes.js';
import { valid } from '../src/nog.js';

const B = -2002, says = (w, chat) => w.tg.to(chat).map((m) => m.text).join('\n');
const joins = (w, chat, who = 21, status = 'member') => w.post({ my_chat_member: { chat: { id: chat, type: 'group', title: `Group ${chat}` }, from: { id: who }, new_chat_member: { status } } });
const link = (w, chat) => /start=(in-[0-9a-f]{12})/.exec(JSON.stringify(w.tg.to(chat)))?.[1];
const inB = (w, from, text, more) => w.text(from, text, { id: B, type: 'supergroup', title: 'The Flatmates' }, more);
const answer = { reply_to_message: { from: { username: 'nog_test_bot' }, text: 'Shall I listen?' } };

async function second(w, names = ['Ann', 'Ben', 'Cat']) {
  await joins(w, B); await w.street.quiet();
  for (const [i, n] of names.entries()) { w.tg.members.set(21 + i, 'member'); await w.text(21 + i, `/start ${link(w, B)}`); await w.text(21 + i, n); }
  return w.street.at(B);
}

test('two groups, one bot, and nothing goes from one to the other', async () => {
  const w = await world({ NOG_HOUSES: '2' });
  await w.movedIn(); await w.secrets();
  const b = await second(w);
  assert.match(says(w, B), /I live here now[\s\S]*Shall I listen/);
  assert.deepEqual(b.s.people().map((p) => p.name), ['Ann', 'Ben', 'Cat']);
  assert.deepEqual(w.store.people().map((p) => p.name), ['Mum', 'Dad', 'Kemi', 'Tobi']);
  await w.text(22, 'Ann hides the good biscuits'); await w.text(23, 'Ann names every pigeon'); await w.text(21, 'Ben sleeps in his shoes');
  assert.equal(b.s.waiting().length, 3); assert.equal(w.store.waiting().length, 3);
  assert.doesNotMatch(w.models.asked.filter((a) => a.who === 'listener').at(-1).user, /Mum|Kemi/);

  // The button in B finds B's phone, with B's people, and pays with the other pocket.
  const button = w.tg.last(B).reply_markup.inline_keyboard[0][0].callback_data;
  assert.match(button, /^[0-9a-f]{12}\|first$/);
  w.models.reader = () => ({ owner: 'Ann', kind: true, why: '' });
  await w.press(21, button, B); await b.busy;
  assert.equal(b.s.open().answer, 'Ann'); assert.equal(w.store.open(), undefined);
  assert.equal(w.models.asked.filter((a) => a.who === 'writer').at(-1).model, w.c.demoWriter);
  const at = await w.open(22), r = await (await fetch(`${at.url}api/phone`, { headers: { 'x-pass': at.pass } })).json();
  assert.equal(r.you, 'Ben'); assert.equal(r.phone.photos.length, 1);
  assert.doesNotMatch(says(w, w.GROUP), /Ann|Ben/);
});

test('somebody in two groups is told which one a secret is for', async () => {
  const w = await world({ NOG_HOUSES: '1' });
  await w.movedIn();
  w.tg.members.set(3, 'member');
  const b = await second(w, ['Ann', 'Ben']);
  await inB(w, 21, '/hello');
  await w.text(3, `/start ${link(w, B)}`); await w.text(3, 'K');
  await w.text(3, 'Ben hums all day');
  assert.equal(b.s.waiting().length, 1); assert.equal(w.store.waiting().length, 0);
  assert.match(w.tg.last(3).text, /This is for "The Flatmates"/);
  await w.text(3, '/start hi'); await w.text(3, 'Dad hums all day');
  assert.equal(w.store.waiting().length, 1);
});

test('a link to another group does not let a stranger in', async () => {
  const w = await world({ NOG_HOUSES: '1' });
  await w.movedIn(); const b = await second(w);
  await w.text(99, `/start ${link(w, B)}`);
  assert.equal(b.s.person(99), undefined);
  await w.press(99, `${b.code}|first`, B); await w.press(99, 'aaaaaaaaaaaa|first', B); await w.press(3, `${b.code}|undo:1`);
  assert.equal(b.s.get('began'), undefined);
});

test('when he is full, or somebody is greedy, he says so and leaves', async () => {
  const w = await world({ NOG_HOUSES: '3' });
  await joins(w, B); await w.street.quiet();
  assert.equal(w.street.guests.size, 0, 'nobody before his own family');
  await w.movedIn();
  for (const c of [-31, -32, -33]) { await joins(w, c, 50); await w.street.quiet(); }
  assert.equal(w.street.guests.size, 2); assert.match(says(w, -33), /two groups already/);
  await joins(w, -34, 51); await w.street.quiet(); await joins(w, -35, 52); await w.street.quiet();
  assert.match(says(w, -35), /as many groups as I can/);
  assert.ok(w.tg.calls.some((c) => c.method === 'leaveChat' && c.chat_id === -35));
});

test('a place is kept for the judges, and only their word opens it', async () => {
  const w = await world({ NOG_HOUSES: '2', NOG_JUDGES: '1', NOG_BUDGET: '1' });
  await w.movedIn();
  await joins(w, -41, 61); await w.street.quiet();
  assert.equal(w.street.room, 0); assert.equal(w.street.space, 1);
  await joins(w, -42, 62); await w.street.quiet();
  assert.match(says(w, -42), /as many groups as I can/);
  await joins(w, B, 21); await w.text(21, `/start@nog_test_bot ${w.store.key('judges')}`, { id: B, type: 'group', title: 'Jury' }); await w.street.quiet();
  const b = w.street.at(B);
  assert.ok(b); assert.deepEqual(w.street.judged, [b.code]); assert.equal(b.brain.pocket, 'judges'); assert.equal(w.street.at(-41).brain.pocket, 'groups');
  assert.equal(w.street.space, 0);
  w.street.close(b); assert.deepEqual(w.street.judged, []); assert.equal(w.street.space, 1); assert.equal(w.street.room, 0);
});

test('taken out of a group, he forgets everything. A new number is not leaving', async () => {
  const w = await world({ NOG_HOUSES: '2' });
  await w.movedIn(); const b = await second(w), dir = path.join(w.c.data, 'houses');
  // A small group turning into a big one: he looks gone, turns up somewhere new, and then Telegram explains.
  await joins(w, B, 21, 'left'); await joins(w, -100777);
  await w.post({ message: { message_id: 1, from: { id: 21 }, chat: { id: B, type: 'group' }, migrate_to_chat_id: -100777 } });
  await w.street.quiet();
  assert.equal(w.street.at(-100777), b); assert.equal(w.street.guests.size, 1);
  await w.street.tick(); assert.equal(b.s.people().length, 3);
  await joins(w, -100777, 21, 'kicked');
  await w.street.tick(Date.now() + 20 * 60_000);
  assert.equal(w.street.guests.size, 0); assert.deepEqual(readdirSync(dir), []);
  // His own family too, when they are the ones who take him out.
  await w.secrets(); await joins(w, w.GROUP, 1, 'kicked'); await w.street.tick(Date.now() + 20 * 60_000);
  assert.equal(w.store.people().length, 0); assert.equal(w.store.waiting().length, 0); assert.equal(w.store.get('group'), undefined);
  assert.ok(existsSync(path.join(w.c.data, 'nog.db')));
});

test('a restart brings every group back', async () => {
  const w = await world({ NOG_HOUSES: '1' });
  await w.movedIn(); const b = await second(w);
  const { Street } = await import('../src/street.js');
  const again = new Street({ store: w.store, main: w.nog, config: w.c, make: (s, code) => ({ s, code }) });
  assert.deepEqual(again.guests.get(b.code).s.people().map((p) => p.name), ['Ann', 'Ben', 'Cat']);
});

test('each group has its own clock, taken from the phones they guess on', async () => {
  const w = await world({ NOG_HOUSES: '1' });
  await w.movedIn(); const b = await second(w);
  b.s.set('zone', 'America/Los_Angeles');
  const at = Date.parse('2026-12-29T15:35:00Z');            // 7:35 in Los Angeles, 16:35 in Lagos
  assert.equal(b.hour(at), 7); assert.equal(w.nog.hour(at), 16);
  await w.street.tick(at);
  assert.ok(b.s.open()); assert.equal(w.store.open(), undefined);
  const p = await w.open(21), g = await (await fetch(`${p.url}api/guess`, { method: 'POST', headers: { 'x-pass': p.pass }, body: JSON.stringify({ who: b.s.open().answer, zone: 'Europe/Paris' }) })).json();
  assert.equal(g.guess.zone, 'Europe/Paris');
  await b.evening();
  assert.equal(b.s.get('zone'), 'Europe/Paris');
  for (const z of ['x', 'Mars/Base', '', null, '../etc']) assert.equal(valid(z), false, String(z));
});

test('he hears nothing until they say so, in their own words, and one person can stop him', async () => {
  const w = await world({ NOG_HOUSES: '1' });
  await w.movedIn(); const b = await second(w);
  const asked = () => w.models.asked.filter((a) => a.who === 'group' || a.who === 'mull').length;
  await inB(w, 21, 'the match was terrible'); await inB(w, 22, 'who took my charger');
  assert.equal(asked(), 0); assert.deepEqual(b.ears.talk, []);

  w.models.group = () => ({ do: 'nothing' });
  await inB(w, 21, 'no way did you see that'); assert.equal(b.s.get('listen'), undefined, 'not meant for him');
  w.models.group = () => ({ do: 'listen' });
  await inB(w, 21, 'yeah go on then');
  assert.equal(b.s.get('listen'), true); assert.match(w.tg.last(B).text, /I am listening[\s\S]*make me an admin/);
  await inB(w, 21, 'the match was terrible'); await inB(w, 77, 'I never came in');
  assert.deepEqual(b.ears.talk, ['Ann: the match was terrible'], 'only people who play');
  assert.equal(w.store.get('listen'), undefined, 'the other group is not asked for them');

  w.models.group = () => ({ do: 'deaf' });
  await inB(w, 77, 'nog we do not want it, turn it off');
  assert.equal(b.s.get('listen'), false); assert.deepEqual(b.ears.talk, []);
  await inB(w, 21, 'finally some peace'); assert.deepEqual(b.ears.talk, []);
  // And in private.
  w.models.listener = () => ({ kind: 'listen' }); await w.text(22, 'you can listen in the group again');
  assert.equal(b.s.get('listen'), true); assert.match(w.tg.last(B).text, /because Ben asked/);
  w.models.listener = () => ({ kind: 'deaf' }); await w.text(23, 'stop listening please');
  assert.equal(b.s.get('listen'), false);
});

test('with no model he still understands yes and no', async () => {
  const w = await world();
  await w.movedIn();
  w.models.group = () => ({ status: 402, message: 'no credit' });
  await w.group(1, 'yes please', answer); assert.equal(w.store.get('listen'), true);
  await w.group(2, 'Nog, stop listening', {}); assert.equal(w.store.get('listen'), false);
  await w.group(1, 'no', { reply_to_message: { from: { username: 'nog_test_bot' }, text: 'Nice weather' } }); assert.equal(w.store.get('listen'), false);
});

test('he joins in now and then, keeps small kind notes, and drops the rest', async () => {
  const w = await world();
  await w.movedIn(); w.nog.c.luck = () => true; w.nog.hour = () => 12;
  await w.nog.ears.set(true);
  w.models.mull = () => ({ say: 'Tobi retires from football every Saturday', picture: '', notes: [{ about: 'Tobi', text: 'Gives up football every Saturday' }, { about: 'Mum', text: 'Is getting a divorce' }, { about: 'Stranger', text: 'x' }] });
  for (let i = 0; i < 6; i++) await w.group(4, `line ${i}`);
  await w.nog.ears.busy;
  assert.match(w.tg.last(w.GROUP).text, /retires/);
  assert.deepEqual(w.nog.ears.notes().map((n) => `${n.about}: ${n.text}`), ['Tobi: Gives up football every Saturday']);
  const n = w.tg.to(w.GROUP).length;
  for (let i = 0; i < 20; i++) await w.group(4, `more ${i}`);
  await w.nog.ears.busy; assert.equal(w.tg.to(w.GROUP).length, n, 'not twice in a row');
  assert.doesNotMatch(JSON.stringify(w.store.all('select * from kv')), /line 3|more 3/, 'what they said is never written down');

  w.models.group = () => ({ do: 'notes' }); await w.group(1, 'nog what do you know about us', {});
  assert.match(w.tg.last(w.GROUP).text, /1\. Tobi: Gives up football/);
  w.models.group = () => ({ do: 'forget', which: [1] }); await w.group(4, 'nog forget number 1');
  assert.equal(w.nog.ears.notes().length, 0);
  // They change their mind while he is thinking.
  w.models.mull = async () => { w.store.set('listen', false); return { say: 'Too late', notes: [{ about: 'Dad', text: 'Hums' }] }; };
  await w.nog.ears.mull(true); assert.doesNotMatch(says(w, w.GROUP), /Too late/); assert.equal(w.nog.ears.notes().length, 0);
});

test('nobody whispered, so the phone comes from what he heard', async () => {
  const w = await world();
  await w.movedIn();
  for (const t of ['Gives up football every Saturday', 'Is always five minutes away']) w.nog.ears.keep([{ about: 'Tobi', text: t }]);
  await w.nog.ring('morning');
  assert.equal(w.store.open().answer, 'Tobi');
  await w.nog.ring('evening');
  assert.match(says(w, w.GROUP), /I heard it in here myself\.\n"Gives up football/);
  assert.equal(w.nog.choose(), null, 'each note is used once');
  await w.text(4, '/stop'); assert.equal(w.nog.ears.notes().length, 0);
});

test('voice notes and pictures, in private and in the group', async () => {
  const w = await world({ FILES: '1' });
  await w.movedIn();
  w.tg.files.set('voice/a.oga', Buffer.from('ogg')); w.tg.files.set('photos/p.jpg', Buffer.from('jpg'));
  const voice = { voice: { file_id: 'voice/a.oga', duration: 4 } }, photo = { photo: [{ file_id: 'photos/p.jpg', width: 800, height: 600 }] };
  await w.text(3, undefined, undefined, voice);
  assert.match(says(w, 3), /I heard: "Dad says five minutes away/); assert.equal(w.store.waiting().length, 1);
  await w.group(3, undefined, voice); await w.group(3, undefined, photo);
  assert.equal(w.models.asked.filter((a) => /hearer|looker/.test(a.who)).length, 1, 'not opened while he is not listening');
  await w.nog.ears.set(true);
  await w.group(3, undefined, voice); await w.group(4, undefined, { ...photo, caption: 'look at this' });
  assert.deepEqual(w.nog.ears.talk, ['Kemi: (voice note) Dad says five minutes away and he is in the shower', 'Tobi: look at this (picture) A burnt pot next to a new one.']);
  await w.text(3, undefined, undefined, { voice: { file_id: '../../etc/passwd', duration: 2 } });
  assert.match(w.tg.last(3).text, /could not make that one out/);
});

test('he starts the game and gives the phone back when he is asked in words', async () => {
  const w = await world();
  await w.movedIn();
  w.models.group = () => ({ do: 'find' });
  await w.group(1, 'nog find us a phone'); assert.match(w.tg.last(w.GROUP).text, /Nobody has told me anything/);
  await w.secrets(); await w.group(1, 'nog find us a phone'); await w.nog.busy;
  assert.ok(w.store.open());
  w.models.group = () => ({ do: 'done' });
  await w.group(1, 'nog we all guessed'); assert.match(w.tg.last(w.GROUP).text, /Still waiting for/);
  for (const p of [1, 2, 3, 4]) await w.guess(p, 'Dad', null);
  await w.group(1, 'nog we all guessed'); await w.nog.busy;
  assert.match(says(w, w.GROUP), /It was Dad's phone/);
});

test('when the money is gone he stops paying, and the game goes on', async () => {
  const w = await world({ NOG_BUDGET: '1', NOG_HOUSES: '1' });
  await w.movedIn(); await w.secrets(); const b = await second(w);
  w.models.cost = 0.4; await w.group(1, 'nog hello');
  assert.equal(w.purse.spent('family'), 0.4);
  await inB(w, 21, 'nog hello'); assert.equal(w.purse.spent('groups'), 0.4);
  const n = w.models.asked.length; await inB(w, 21, 'nog hello again');
  assert.equal(w.models.asked.length, n, 'their part of the purse is empty'); assert.match(w.tg.last(B).text, /out of words/);
  await b.ring('morning'); assert.ok(b.s.open().strange, 'a phone that is written already');
  await w.group(1, 'nog hello'); assert.ok(w.purse.total > 1);
  const all = w.models.asked.length; await w.nog.ring('morning'); await w.group(1, 'nog hello');
  assert.equal(w.models.asked.length, all); assert.ok(w.store.open().strange);
});
