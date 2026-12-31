// What is heard and what is kept: the voicemail on a phone, voice notes, and the family album.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { goodPhone, world } from './fakes.js';
import { faults, shape, words } from '../src/check.js';
import { draw, write } from '../src/page.js';
import { SAFE } from '../phone/server.js';

const CALL = 'We are at the gate. We can see your curtains. Your curtains are moving... Are you coming or not?';
const called = () => ({ ...goodPhone(), voicemail: { from: 'Sister Grace', voice: 'woman', text: CALL } });
const day = async (env, writer = called) => { const w = await world(env); w.models.writer = writer; await w.movedIn(); await w.secrets(); await w.nog.ring('morning'); return w; };
const group = (w) => w.tg.to(w.GROUP);

test('the group hears the voicemail in the morning, and it is on the phone', async () => {
  const w = await day({ DEEPGRAM: '1' }), v = group(w).find((m) => m.sendVoice);
  assert.equal(v.caption, 'There was one message on it.');
  assert.equal(v.voice.size, 60_000);
  assert.equal(w.deepgram.said.length, 1);
  assert.equal(w.deepgram.said[0].text, CALL);
  assert.equal(w.deepgram.said[0].q.get('mip_opt_out'), 'true');
  const at = await w.open(1), { phone } = await (await fetch(`${at.url}api/phone`, { headers: { 'x-pass': at.pass } })).json();
  assert.match(phone.voicemail.src, /^data:audio\/mpeg;base64,/);
  assert.equal(phone.voicemail.secs, 10);
  assert.ok(!w.store.one('select phone from day').phone.includes('data:audio'), 'the recording is not kept after it was played');
});

test('no voice, no trouble: the words are still on the phone', async () => {
  for (const [env, fail] of [[{}, null], [{ DEEPGRAM: '1' }, 500], [{ DEEPGRAM: '1' }, 402]]) {
    const w = await world(env); w.deepgram.fail = fail; w.models.writer = called;
    await w.movedIn(); await w.secrets(); await w.nog.ring('morning');
    assert.ok(!group(w).some((m) => m.sendVoice));
    const at = await w.open(1), { phone } = await (await fetch(`${at.url}api/phone`, { headers: { 'x-pass': at.pass } })).json();
    assert.equal(phone.voicemail.text, CALL); assert.equal(phone.voicemail.src, undefined);
  }
});

test('a strange phone brings its own recording, and costs nothing to say', async () => {
  const w = await world({ DEEPGRAM: '1' }); await w.movedIn(); await w.nog.ring('morning');
  assert.ok(group(w).some((m) => m.sendVoice)); assert.equal(w.deepgram.said.length, 0);
});

test('a voicemail can\'t say the name, a secret, or anything cruel', () => {
  const say = (text) => faults(shape({ ...called(), voicemail: { from: 'Grace', voice: 'woman', text } }), 'Dad', ['he says five minutes away when he is still in the bathroom']).join();
  assert.equal(say(CALL), '');
  assert.match(say('Hello Dad this is the plumber and I am outside your door again'), /"Dad" is on the phone/);
  assert.match(say('He told me he is still in the bathroom and that was an hour ago'), /copied from a secret/);
  assert.match(say('Hello this is the clinic about your diabetes and we need you to call'), /health/);
  const long = shape({ ...called(), voicemail: { text: `${'I am still here. '.repeat(60)}`, voice: 'robot', src: 'https://evil.example/x.mp3' } }).voicemail;
  assert.ok(long.text.length <= 340 && long.text.endsWith('.')); assert.equal(long.voice, 'woman'); assert.equal(long.src, undefined, 'a model can\'t point it anywhere');
  assert.equal(shape({ voicemail: 'x' }).voicemail, undefined);
  assert.ok(words(shape(called())).includes(CALL));
});

test('the page plays recordings it was given and nothing from anywhere else', async () => {
  assert.match(SAFE['content-security-policy'], /media-src 'self' data:;/);
  const w = await world(), r = await fetch(`${w.site}/said-dad.mp3`, { headers: { range: 'bytes=0-99' } });
  assert.equal(r.status, 206); assert.equal(r.headers.get('content-type'), 'audio/mpeg'); assert.equal((await r.arrayBuffer()).byteLength, 100);
  for (const bad of ['said-nobody.mp3', 'said-../../src/main.js', 'said-dad.mp3/..%2f']) assert.equal((await fetch(`${w.site}/${bad}`)).status, 404);
});

test('Deepgram writes down a voice note, and knows the names', async () => {
  const w = await world({ DEEPGRAM: '1', FILES: '1' }); await w.movedIn(); w.tg.files.set('v1', Buffer.from('ogg'));
  await w.text(3, undefined, undefined, { voice: { file_id: 'v1', duration: 4 } });
  assert.deepEqual(w.deepgram.heard[0].q.getAll('keyterm'), ['Mum', 'Dad', 'Kemi', 'Tobi']);
  assert.equal(w.store.waiting()[0].text, 'Dad says five minutes away and he is in the shower');
  assert.ok(!w.models.asked.some((a) => a.who === 'hearer'));
});

test('the talking stops when it has talked enough for a day', async () => {
  const w = await world({ DEEPGRAM: '1' });
  w.store.set(`voice:says:${new Date().toISOString().slice(0, 10)}`, 120);
  assert.equal(await w.voice.speak(CALL), null); assert.equal(w.deepgram.said.length, 0);
});

test('one page is kept, after the reveal and never before', async () => {
  const w = await day({ BOX: '1' });
  assert.equal(w.box.calls.length, 0, 'nothing goes to Box while people are guessing');
  await w.guess(1, 'Dad', 'Kemi'); await w.guess(4, 'Mum', null); await w.nog.ring('evening');
  assert.deepEqual([...w.box.folders.values()], ['Nog\'s album']);
  assert.equal(w.box.pages.length, 1);
  assert.match(w.box.pages[0].name, /^\d{4}-\d\d-\d\d Dad's phone\.jpg$/);
  assert.equal(w.box.pages[0].bytes.subarray(0, 2).toString('hex'), 'ffd8');
  const at = group(w).findIndex((m) => m.sendPhoto), river = group(w).findIndex((m) => /in the river/.test(m.text ?? ''));
  assert.ok(at > river); assert.match(group(w)[at].caption, /no album/);
  assert.deepEqual(Object.keys(JSON.parse(w.store.one('select phone from day').phone)), ['kept'], 'nothing else of the phone stays behind');
  assert.ok(w.box.calls.every((c) => /^(POST \/2\.0\/folders|POST \/upload\/files\/content)$/.test(c)));
});

test('strange phones and other groups never get into the album', async () => {
  const w = await world({ BOX: '1', NOG_HOUSES: '2' }); await w.movedIn(); await w.nog.ring('morning'); await w.nog.ring('evening');
  assert.equal(w.box.calls.length, 0);
  await w.post({ my_chat_member: { chat: { id: -2002, type: 'supergroup' }, from: { id: 50 }, new_chat_member: { status: 'member' } } }); await w.street.quiet();
  const [guest] = w.street.guests.values();
  assert.ok(guest); assert.equal(guest.album, null);
});

test('Box is away: the evening goes on, and the page follows later', async () => {
  const w = await day({ BOX: '1' }); w.box.fail = 503; await w.nog.ring('evening');
  assert.ok(group(w).some((m) => /in the river/.test(m.text ?? ''))); assert.equal(w.box.pages.length, 0);
  assert.equal(w.plat.dropped.length, 1, 'the phone is destroyed all the same');
  w.box.fail = null; await Promise.all([w.nog.sweep(), w.nog.sweep()]);
  assert.equal(w.box.pages.length, 1); assert.equal(group(w).filter((m) => m.sendPhoto).length, 1);
  const x = await day({ BOX: '1' }); x.box.fail = 503; await x.nog.ring('evening'); await x.nog.pages(Date.now() + 3 * 86_400_000);
  assert.ok(!x.store.one('select phone from day').phone.includes('page'), 'after two days he gives up and forgets it');
});

test('somebody leaves: their pages are painted over and never shown again', async () => {
  const w = await day({ BOX: '1' }); await w.nog.ring('evening');
  const before = w.box.pages[0].bytes;
  await w.text(3, '/stop'); await w.nog.busy;
  assert.match(w.tg.last(3).text, /painting over the page/);
  assert.notDeepEqual(w.box.pages[0].bytes, before); assert.equal(w.album.pages.length, 0);
  // Box is away at that moment, so he tries again.
  const x = await day({ BOX: '1' }); await x.nog.ring('evening'); const was = x.box.pages[0].bytes; x.box.fail = 500;
  await x.text(3, '/stop'); await x.nog.busy; assert.deepEqual(x.box.pages[0].bytes, was);
  x.box.fail = null; await x.nog.sweep(); assert.notDeepEqual(x.box.pages[0].bytes, was);
});

test('somebody leaves before the reveal: no page about them is ever made', async () => {
  const w = await day({ BOX: '1' }); await w.text(2, '/stop'); await w.nog.ring('evening');
  assert.equal(w.box.pages.length, 0); assert.ok(!w.store.one('select phone from day').phone.includes('page'));
});

test('"Nog, no album" works without a model, for anybody, and can be taken back', async () => {
  const w = await day({ BOX: '1' }); w.models.group = () => ({ status: 500, message: 'off' });
  await w.group(4, 'Nog, no album please'); assert.match(w.tg.last(w.GROUP).text, /No more album/);
  await w.nog.ring('evening'); assert.equal(w.box.calls.length, 0);
  await w.group(1, 'nog keep the album'); assert.equal(w.album.on, true);
  await w.group(4, 'there is no album like that one'); assert.equal(w.album.on, true, 'only when they talk to him');
});

test('he fetches an old page from Box when somebody asks', async () => {
  const w = await day({ BOX: '1' }); w.models.group = () => ({ do: 'album', who: 'Dad' });
  await w.group(1, 'nog show us the album'); assert.match(w.tg.last(w.GROUP).text, /nothing in the album yet/);
  await w.nog.ring('evening'); await w.group(1, 'nog show us dad again');
  assert.ok(w.box.calls.at(-1).startsWith('GET /2.0/files/')); assert.match(w.tg.last(w.GROUP).caption, /^Dad's phone\./);
  w.models.group = () => ({ do: 'album', who: 'Kemi' }); await w.group(1, 'nog show us kemi'); assert.match(w.tg.last(w.GROUP).text, /Kemi is not in there yet/);
  w.box.fail = 500; w.models.group = () => ({ do: 'album', who: '' }); await w.group(1, 'nog the album'); assert.match(w.tg.last(w.GROUP).text, /stuck in the drawer/);
});

test('the folder was thrown away: he makes a new one', async () => {
  const w = await world({ BOX: '1' }); await w.album.put('a.txt', 'a'); w.box.folders.clear(); w.box.files.clear();
  await w.album.put('b.txt', 'b'); assert.equal(w.box.files.size, 1);
  const again = await world({ BOX: '1' }); again.box.folders.set('77', 'Nog\'s album'); await again.album.put('a.txt', 'a'); assert.equal([...again.box.files.values()][0].in, '77', 'a folder that is there already is used');
});

test('a page is safe to draw whatever people type, and has words when it can\'t be drawn', async () => {
  const p = { title: '<b>Ṣọlá</b> & Co\'s phone', when: 'Today', with: '</span><script>', lines: [{ from: 'me', text: '&amp; <img src=x>' }], told: ['Kemi told me: "<span size="999999">big</span>"'], guesses: 'Nobody guessed.' };
  assert.equal((await draw(p)).subarray(0, 2).toString('hex'), 'ffd8');
  assert.equal(await draw({ ...p, title: '爸爸\'s phone' }), null);
  assert.match(write({ ...p, title: '爸爸\'s phone' }), /^爸爸's phone\nToday/);
});

test('a name with something invisible in it is still that name', async () => {
  const w = await world(); await w.movedIn(); await w.secrets(); w.store.run("update person set name = 'Dad \uFE0F' where name = 'Dad'");
  w.models.reader = () => ({ owner: 'Dad', kind: true, why: '' });
  await w.nog.prepare();
  assert.equal(w.store.one('select strange from day').strange, null, 'the careful reader was right, and is believed');
  // The next time he starts, the name is clean.
  const { Nog } = await import('../src/nog.js'); new Nog({ store: w.store, telegram: w.nog.t, brain: w.nog.brain, config: w.c });
  assert.deepEqual(w.store.people().map((p) => p.name), ['Mum', 'Dad', 'Kemi', 'Tobi']);
});

test('somebody who only asks whether the page is there is told yes, and nothing more', async () => {
  const w = await world(), look = (at) => fetch(`${w.site}${at}`, { method: 'HEAD' });
  for (const at of ['/', '/nog.mp4', '/said-dad.mp3', '/film.jpg', '/look.css']) { const r = await look(at); assert.equal(r.status, 200, at); assert.equal((await r.arrayBuffer()).byteLength, 0); }
  for (const at of ['/demo/x/whose', '/about.json', '/ring/tick', '/tg', '/../nog.env', '/nog.env']) assert.equal((await look(at)).status, 404, at);
});

test('when the end of a message is missing he says it again, and only once', async () => {
  for (const [drops, says] of [[0, 1], [1, 2], [9, 2]]) {
    const w = await world({ DEEPGRAM: '1' }); w.deepgram.drops = drops; w.models.writer = called;
    await w.movedIn(); await w.secrets(); await w.nog.ring('morning');
    assert.equal(w.deepgram.said.length, says);
    assert.ok(group(w).some((m) => m.sendVoice), 'a message without its end is better than none');
  }
});
