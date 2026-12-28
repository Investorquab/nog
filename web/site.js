import { choices, el, nog, phone } from './kit.js';

const $ = (id) => document.getElementById(id);
const { family, source, writes } = await (await fetch('about.json')).json();
const day = family.day, toy = $('toy');
let turn = 0, timers = [];

const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
function scene(step, ...kids) {
  timers.forEach(clearTimeout); timers = [];
  [...$('steps').children].forEach((e, n) => (n === step ? e.setAttribute('aria-current', 'step') : e.removeAttribute('aria-current')));
  toy.replaceChildren(...kids);
  if (turn++) { $('play').scrollIntoView({ block: 'start' }); toy.querySelector('h1')?.focus({ preventScroll: true }); }
}
const title = (t) => el('h1', { tabindex: '-1' }, t);
const big = (t, onclick) => el('button', { type: 'button', class: 'big', onclick }, t);

const night = () => scene(0, el('section', { class: 'paper' }, title('Everybody tells Nog one secret'),
  nog('Tell me something funny that somebody in this house does. I will not say who told me. Yet.'),
  el('ul', { class: 'seal' }, day.tellers.map((n) => el('li', {}, el('b', {}, n), el('i', { role: 'img', 'aria-label': 'a secret, crossed out' })))),
  el('p', {}, 'Three secrets, sealed until tomorrow evening. Then everyone goes to bed.'), big('Wake up, it is morning', morning)));

const morning = () => scene(1, el('section', { class: 'paper' }, nog('Good morning. I found a phone. It belongs to one of you.'), title('Whose phone is it?'),
  el('p', {}, 'Look inside, then guess. It takes two minutes, and everybody gets one guess.'), big('Pick up the phone', inside)));

const inside = () => scene(1, phone(day.phone, { power: 3, know: guess }));

const guess = () => scene(1, el('section', { class: 'paper' }, title('Whose phone is it?'), el('p', {}, 'You do not know this family yet, so here is a little help.'),
  choices(family.people, evening), el('button', { type: 'button', class: 'plain', onclick: inside }, 'Look at the phone again')));

function evening(said) {
  const chat = el('div', { class: 'chat', role: 'log' }), right = said === day.answer;
  const card = el('section', { class: 'paper' }, title(`It was ${day.answer}'s phone`), el('p', {}, el('b', {}, right ? 'You got it.' : `You said ${said}. So did ${day.answer}.`), ' Now Nog opens the secrets in the family group.'), chat);
  scene(2, card);
  const lines = [...day.told.map(([who, text]) => ['Nog', `${who} told me: "${text}"`]), ...day.after];
  lines.forEach(([who, text], i) => timers.push(setTimeout(() => {
    chat.append(el('div', { class: who === 'Nog' ? 'b n' : 'b' }, el('small', {}, who), text));
    if (i === lines.length - 1) card.append(big('Whisper something yourself', () => { $('whisper').scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' }); $('pick').firstElementChild.focus({ preventScroll: true }); }), el('button', { type: 'button', class: 'plain', onclick: night }, 'Start the day again'));
  }, still ? 0 : 700 + i * 1500)));
}
night();

// ---- a real one ------------------------------------------------------------------------------------------------

let about = null, busy = false;
const names = () => $('pick').replaceChildren(...family.people.map((p) => el('button', { type: 'button', 'aria-pressed': String(about === p.name), onclick: () => { about = p.name; names(); [...$('pick').children].find((b) => b.textContent === about).focus(); } }, p.name)));
names();
if (source) { $('setup').href = `${source}/blob/main/SETUP.md`; $('setup').hidden = false; }
if (!writes) $('whisper').hidden = true;

const STAGES = [['listening', 'He is listening'], ['writing', 'He is writing the phone, and somebody else checks it is kind and can be guessed'], ['pictures', 'He is taking the pictures'], ['packing', 'He is giving it a computer of its own']];
const wait = $('wait');
const oops = (t) => { wait.replaceChildren(el('p', { class: 'oops' }, t)); };

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (busy) return;
  if (!about) return oops('Pick somebody first.');
  const set = (b) => { busy = b; $('go').disabled = b; $('go').textContent = b ? 'He is busy' : 'Tell Nog'; };
  set(true);
  try {
    const r = await (await fetch('demo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ about, text: $('text').value }) })).json();
    if (!r.id) return oops(r.error);
    let j, was;
    for (let i = 0; i < 200; i++) {
      j = await (await fetch(`demo/${r.id}`)).json();
      if (j.stage === 'failed' || !j.stage) return oops(j.error ?? 'He lost it. Try once more.');
      if (j.stage === 'done') break;
      const now = STAGES.findIndex(([k]) => k === j.stage), tag = `${j.stage}${j.tries}`;
      if (tag !== was) wait.replaceChildren(el('ul', { class: 'jobs' }, STAGES.map(([, t], n) => el('li', { class: n < now ? 'did' : n === now ? 'now' : '' }, n === 1 && now === 1 && j.tries ? `${t}. Try ${j.tries + 1}, the last one was not good enough` : t))));
      was = tag;
      await new Promise((ok) => setTimeout(ok, 1500));
    }
    if (j.stage !== 'done') return oops('He is taking too long. Try again in a minute.');
    const end = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(j.until);
    wait.replaceChildren(el('p', { class: 'where' }, j.own ? `Done. It is running on a Sprite called ${j.name}, and Nog throws that away at ${end}.` : `Done. Nog keeps this one on his own shelf until ${end}.`));
    scene(1, phone(j.phone, { power: 100 }), el('a', { class: 'big', href: j.url, target: '_blank', rel: 'noopener' }, 'Open it, and send the link to somebody'), el('button', { type: 'button', class: 'plain loose', onclick: night }, 'Back to the first phone'));
  } catch { oops('The line went dead. Try again.'); } finally { set(false); }
});
