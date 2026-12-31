// Tries every part of Nog for real and says what works: npm run doctor
import { build } from './main.js';
import { hash } from '../phone/server.js';
import { strange } from './nog.js';
import { ABOUT } from './album.js';
import { draw } from './page.js';

const all = await build(undefined, { log: () => {} });
const { c, nog, street, purse, brain, sprites, store } = all;
let bad = 0;
const pass = (t) => console.log(`PASS  ${t}`), fail = (t) => { bad++; console.log(`FAIL  ${t}`); }, note = (t) => console.log(`      ${t}`);
const attempt = async (what, work) => { try { pass(`${what}: ${await work()}`); } catch (e) { fail(`${what}: ${String(e.message).slice(0, 300)}`); } };

if (!nog) { fail('Telegram: this Sprite can\'t see a connector for it. Check the connector\'s access policy.'); }
else await attempt('Telegram', async () => {
  const me = await nog.t.me(); store.set('bot', me.username);
  // Nog tells Telegram his address as he starts, which may be a second ago.
  let h = await nog.t.call('getWebhookInfo');
  for (let i = 0; i < 10 && h.url !== `${c.base}/tg`; i++) { await new Promise((ok) => setTimeout(ok, 1000)); h = await nog.t.call('getWebhookInfo'); }
  if (h.url !== `${c.base}/tg`) throw new Error(`messages go to ${h.url || 'nowhere'}, not here`);
  return `talking as @${me.username}, messages arrive here${h.last_error_message ? ` (last problem: ${h.last_error_message})` : ''}`;
});
if (!brain) fail(`Models: this Sprite can't see a connector called ${c.brain}.`);
else {
  for (const [what, m] of [['Writer', c.writer], ['Listener', c.listener], ['Talker', c.talker]]) await attempt(what, async () => { await brain.ask(m, 'Answer with one word.', 'Say hello.', { most: 200, tries: 1 }); return m; });
  // A picture costs more than all the rest together, so one a day is enough to know that he can.
  const drew = store.get('drew') === new Date().toISOString().slice(0, 10);
  if (c.painter && drew) pass(`Pictures: ${c.painter} worked earlier today`);
  else if (c.painter) await attempt('Pictures', async () => { const b = await brain.draw('A red pot on a kitchen table. No writing.'); if (!b) throw new Error(`${c.painter} drew nothing. Phones will say what the picture shows instead.`); store.set('drew', new Date().toISOString().slice(0, 10)); return `${c.painter}, ${Math.round(b.length / 1024)} kB`; });
}
if (all.voice) await attempt('Voice', async () => {
  const line = 'Knock louder. The water is running.', a = await all.voice.speak(line, 'man');
  if (!a) throw new Error('it said nothing');
  const back = await all.voice.hear(a.bytes);
  // One word misheard is a day like any other. More than that and something is wrong.
  const bare = (t) => String(t ?? '').toLowerCase().match(/[a-z]+/g) ?? [], got = bare(back);
  if (bare(line).filter((w) => !got.includes(w)).length > 1) throw new Error(`it said "${line}" and heard "${back}"`);
  return `said a line and heard it back, ${a.secs} s`;
}); else note('Voice: no Deepgram connector, so voicemails can only be read.');
if (all.album) await attempt('Album', async () => {
  const p = await draw({ title: 'Nog\'s phone', when: 'Today', with: 'Sister Grace', lines: [{ from: 'me', text: 'Five minutes' }], told: ['Kemi told me: "He is in the bathroom"'], guesses: 'Nobody guessed.' });
  if (!p) throw new Error('it can\'t draw a page here, so pages will be plain words');
  const id = await all.album.put('What this is.txt', ABOUT), back = (await all.album.read(id)).toString();
  if (back !== ABOUT) throw new Error('what came back is not what went in');
  return `drew a page, and wrote and read a file in Box. ${all.album.pages.length} pages so far`;
}); else note('Album: no Box connector, so nothing is kept of a phone.');
if (!sprites) fail('Phones: no empty phone to copy, so Nog keeps them at home.');
else await attempt('Phones', async () => {
  const t = Date.now(), s = strange[0], at = await sprites.make({ phone: s.phone, names: s.names, seats: { [hash('doctor')]: 100 }, until: 0 }), made = Date.now() - t;
  try {
    const r = await fetch(`${at.url}/api/phone`, { headers: { 'x-pass': 'doctor' } });
    if (!r.ok) throw new Error(`its page answers ${r.status} at ${at.url}`);
    const d = await fetch(`${at.url}/fill`, { method: 'POST', body: '{}' });
    if (d.status !== 404) throw new Error('the back door is open to the internet');
    if (Object.keys(await sprites.guesses(at.name)).length) throw new Error('it was not empty');
  } finally { await sprites.drop(at.name); }
  return `copied, filled and opened one in ${(made / 1000).toFixed(1)} s, then threw it away`;
});
if (nog) note(all.has.files ? 'Voice notes and pictures: he can open them.' : 'Voice notes and pictures: no connector for Telegram\'s files, so he asks people to write.');
if (c.budget) note(`Spent so far: $${purse.total.toFixed(2)} of $${c.budget}.`);
if (c.houses) note(`Other groups: ${street?.guests.size ?? 0} of ${c.houses}.`);
if (c.judges) note(`For the judges only, with places and money kept for them:\n      ${c.base}/#judge=${store.key('judges')}`);
if (nog && store.get('bot')) { if (store.get('group')) note(`He lives with a family of ${store.people().length}.`); else note(`He has no family yet. Open this on your phone and pick the group:\n      ${nog.key}`); }
process.exit(bad ? 1 : 0);
