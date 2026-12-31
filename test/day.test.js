import test from 'node:test';
import assert from 'node:assert/strict';
import { goodPhone, world } from './fakes.js';

const texts = (w, chat) => w.tg.to(chat).map((m) => m.text);

test('a whole day, from the first hello to the river', async () => {
  const w = await world();
  await w.movedIn();
  assert.match(texts(w, w.GROUP)[0], /I live here now/);
  assert.match(texts(w, w.GROUP).join('\n'), /Mum is in\. Two more/);
  await w.secrets();
  assert.match(w.tg.last(w.GROUP).text, /find the first phone right now/);

  await w.press(2, 'first', w.GROUP);
  await w.nog.busy;
  assert.match(w.tg.last(w.GROUP).text, /It belongs to one of you/);
  assert.equal(w.plat.made.length, 1, 'the phone has a Sprite of its own');
  const day = w.store.open();
  assert.equal(day.answer, 'Dad');

  // The phone is real, and doesn't know whose it is.
  const at = await w.open(3), r = await (await fetch(`${at.url}api/phone`, { headers: { 'x-pass': at.pass } })).json();
  assert.equal(r.you, 'Kemi');
  assert.equal(r.phone.searches.length, 5);
  const inside = JSON.stringify(w.plat.phones.get(day.sprite).phone.s);
  assert.doesNotMatch(inside, /answer|owner|bathroom when|F3/);
  assert.doesNotMatch(inside, new RegExp(w.pass(3)), 'links are stored as hashes');

  await w.guess(3, 'Dad', 'Tobi'); await w.guess(4, 'Mum', 'Kemi'); await w.guess(1, 'Dad', null);
  await w.press(1, `back:${day.id}`, w.GROUP);
  assert.match(w.tg.calls.findLast((c) => c.method === 'answerCallbackQuery').text, /Still waiting for Dad/);
  await w.guess(2, 'Tobi', 'Mum');
  assert.deepEqual((await w.guess(2, 'Dad', null)).guess, { who: 'Tobi', told: 'Mum' }, 'one guess each');

  const from = texts(w, w.GROUP).length;
  await w.press(1, `back:${day.id}`, w.GROUP);
  await w.nog.busy;
  const said = texts(w, w.GROUP).slice(from).join('\n');
  assert.match(said, /It was Dad's phone/);
  assert.match(said, /Mum and Kemi got it/);
  assert.match(said, /Dad said Tobi, about Dad's own phone/);
  assert.match(said, /Kemi told me: "Dad says five minutes away/);
  assert.match(said, /Tobi told me: "Dad sets five alarms/);
  assert.doesNotMatch(said, /films herself/, 'a secret about somebody else stays in');
  assert.match(said, /Kemi and Tobi knew who had been talking|Tobi and Kemi knew/);
  assert.match(said, /Dad blamed Mum\. Mum said nothing this time/);
  assert.deepEqual(w.plat.dropped, [day.sprite], 'the Sprite is destroyed');
  assert.equal((await fetch(`${w.site}/p/${w.pass(3)}`, { redirect: 'manual' })).status, 200);
  assert.deepEqual(w.logs.filter((l) => !l.startsWith('writer')), []);
});

test('the next morning it is somebody else', async () => {
  const w = await world();
  await w.movedIn(); await w.secrets();
  await w.nog.ring('night'); await w.nog.ring('morning');
  assert.equal(w.store.open().answer, 'Dad');
  await w.nog.ring('evening');
  await w.text(3, 'Dad falls asleep in every film');
  await w.nog.ring('night', { again: true }); await w.nog.ring('morning', { again: true });
  assert.equal(w.store.open().answer, 'Kemi', 'not Dad twice running');
});

test('with nothing to go on he finds a strange phone, and keeps quiet about nobody', async () => {
  const w = await world();
  await w.movedIn();
  await w.nog.ring('morning');
  assert.match(w.tg.to(w.GROUP).at(-2).text, /not one of yours/);
  assert.equal(w.tg.last(w.GROUP).caption, 'There was one message on it.');
  const at = await w.open(1), r = await (await fetch(`${at.url}api/phone`, { headers: { 'x-pass': at.pass } })).json();
  assert.equal(r.you, null);
  assert.equal(r.names.length, 4);
  await w.nog.ring('evening');
  assert.match(texts(w, w.GROUP).join('\n'), /It was .*'s phone[\s\S]*Nobody guessed/);
});

test('three bad tries and the secrets are kept for another day', async () => {
  const w = await world();
  await w.movedIn(); await w.secrets();
  w.models.reader = () => ({ owner: 'Mum', kind: true, why: '' });
  await w.nog.ring('night');
  assert.equal(w.models.asked.filter((a) => a.who === 'writer').length, 3);
  assert.match(w.models.asked.filter((a) => a.who === 'writer')[1].user, /careful reader thought it was Mum's/);
  assert.equal(w.store.waiting().length, 3);
  assert.ok(w.store.one("select strange from day where state = 'ready'").strange);
});

test('a phone that gives the name away, copies a secret or hurts is written again', async () => {
  const w = await world();
  await w.movedIn(); await w.secrets();
  const bad = [{ ...goodPhone(), note: { title: 'x', text: "Dad's list" } }, { ...goodPhone(), searches: ['a', 'b', 'c', 'five minutes away when he is still in the bathroom'] }, goodPhone()];
  let i = 0;
  w.models.writer = () => bad[i++];
  await w.nog.ring('night');
  assert.equal(w.store.one("select answer from day where state = 'ready'").answer, 'Dad');
  assert.match(w.logs.join('\n'), /The name "Dad" is on the phone[\s\S]*is copied from a secret/);
});

test('no room for another Sprite: he keeps the phone himself', async () => {
  const w = await world();
  await w.movedIn(); await w.secrets();
  w.plat.fail = (a) => (a === 'fork' ? { status: 402, body: { error: { code: 'free_plan_limit' } } } : null);
  await w.nog.ring('morning');
  assert.match(w.store.open().sprite, /^here-/);
  assert.equal((await w.guess(1, 'Dad', null)).guess.who, 'Dad');
  await w.nog.ring('evening');
  assert.match(texts(w, w.GROUP).join('\n'), /Mum got it/);
});

test('cut off in the middle of the reveal, he carries on and repeats nothing', async () => {
  const w = await world();
  await w.movedIn(); await w.secrets(); await w.nog.ring('morning');
  let n = 0;
  w.tg.fail = (m, b) => (m === 'sendMessage' && b.chat_id === w.GROUP && ++n === 4 ? { error_code: 500, description: 'boom' } : null);
  await assert.rejects(w.nog.ring('evening'));
  await w.nog.ring('evening');
  const said = texts(w, w.GROUP);
  assert.equal(said.filter((t) => t.startsWith('It was')).length, 1);
  assert.equal(said.filter((t) => t.includes('told me:')).length, 2);
});

test('the alarm clock can ring twice', async () => {
  const w = await world();
  await w.movedIn(); await w.secrets();
  assert.equal(await w.nog.ring('morning'), 'done');
  assert.equal(await w.nog.ring('morning'), 'already');
});

test('somebody who leaves is gone, even if it was their phone', async () => {
  const w = await world();
  await w.movedIn(); await w.secrets(); await w.nog.ring('morning');
  await w.text(2, '/stop');
  assert.equal(w.store.one("select count(*) n from secret where text like '%Dad%'").n, 0);
  await w.nog.ring('evening');
  const said = texts(w, w.GROUP).join('\n');
  assert.match(said, /Its owner came and took it back/);
  assert.doesNotMatch(said, /told me: "/);
});

test('a phone that will not go is thrown away next time', async () => {
  const w = await world();
  await w.movedIn(); await w.secrets(); await w.nog.ring('morning');
  const name = w.store.open().sprite;
  w.plat.fail = (a) => (a === 'destroy' ? { status: 403, body: { error: 'no' } } : null);
  await w.nog.ring('evening');
  assert.deepEqual(w.store.get('drop'), [name]);
  w.plat.fail = null;
  await w.nog.sweep();
  assert.deepEqual(w.plat.dropped, [name]);
});

test('in the evening he asks people one by one, and leaves the quiet ones alone', async () => {
  const w = await world();
  await w.movedIn(); await w.secrets();
  w.store.run('update person set heard = 0');
  const before = w.tg.sent.length;
  for (let i = 0; i < 6; i++) await w.nog.whisper();
  const asked = w.tg.sent.slice(before).filter((m) => m.chat_id === 2);
  assert.equal(asked.length, 3, 'three tries without an answer, then a week of peace');
  assert.ok(asked.every((m) => !/undefined/.test(m.text)));
});

test('two people tap "Everybody has guessed" at once, while the clock strikes', async () => {
  const w = await world({ NOG_PAUSE_MS: '15' });
  await w.movedIn(); await w.secrets(); await w.press(1, 'first', w.GROUP); await w.nog.busy;
  const id = w.store.open().id;
  for (const p of [1, 2, 3, 4]) await w.guess(p, 'Dad', null);
  await Promise.all([w.press(1, `back:${id}`, w.GROUP), w.press(2, `back:${id}`, w.GROUP), w.nog.ring('evening')]);
  await w.nog.busy; await w.nog.desk;
  assert.equal(texts(w, w.GROUP).filter((t) => t.startsWith('It was')).length, 1);
  assert.equal(w.plat.dropped.length, 1);
});

test('in the group he knows who is talking, and that the game is over', async () => {
  const w = await world();
  await w.movedIn(); await w.secrets();
  const say = (from, text, more) => w.group(from, text, more), about = { reply_to_message: { from: { username: 'nog_test_bot' }, text: 'It was somebody.' } };
  const asked = () => w.models.asked.filter((a) => a.who === 'group');

  await w.nog.ring('night'); await w.nog.ring('morning');
  await say(3, 'whose is it, I will not tell', about);
  const during = asked().at(-1).user;
  assert.match(during, /a phone is out/);
  assert.match(during, /Kemi says: "whose is it/);
  assert.doesNotMatch(during, /five minutes away|five alarms|films herself|Dad's/, 'he is not told what is still a secret, or whose phone it is');

  await w.nog.ring('evening');
  w.models.group = () => 'Nog: Fair enough.';
  await say(4, 'i knew it', about);
  const after = asked().at(-1).user;
  assert.match(after, /nothing to guess/);
  assert.match(after, /The last phone was Dad's/);
  assert.match(after, /About Dad: Dad says five minutes away.*\(Kemi told\)/);
  assert.match(after, /Just now:\nKemi: whose is it/);
  assert.doesNotMatch(after, /films herself/, 'a secret that has not come out stays in');
  assert.equal(w.tg.last(w.GROUP).text, 'Fair enough.');

  const n = asked().length;
  await say(4, 'what is for dinner');
  assert.equal(asked().length, n, 'he stays out of what is not for him');
  await say(4, 'what is for dinner @nog_test_bot');
  assert.equal(asked().length, n + 1, 'he answers when somebody tags him');
});

test('a name with a picture in it is only the name', async () => {
  const w = await world();
  await w.movedIn();
  await w.text(2, 'call me something else');
  await w.nog.called(w.store.person(2), 2, 'Ada \u{1F43E}\uFE0F', true);
  assert.equal(w.store.person(2).name, 'Ada');
});
