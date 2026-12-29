import { choices, el, nog, phone } from './kit.js';

const $ = (id) => document.getElementById(id);
const about = await (await fetch('about.json')).json();
const { family, others, source, writes, add, room } = about, day = family.day;
const still = matchMedia('(prefers-reduced-motion:reduce)');
const big = (t, onclick) => el('button', { type: 'button', class: 'big', onclick }, t);
const plain = (t, onclick) => el('button', { type: 'button', class: 'plain', onclick }, t);

// ---- the game in fifteen seconds ---------------------------------------------------------------------------------

const line = (who, ...what) => el('li', { class: who === 'Nog' ? 'b n' : 'b' }, el('small', {}, who), ...what);
const SHOW = [
  () => el('li', { class: 't' }, 'Last night, in private'),
  () => line('Kemi', 'Dad says he is 5 minutes away and he is still in the bathroom'),
  () => line('Nog', 'The bathroom. Of course he is. I will keep it until tomorrow.'),
  () => el('li', { class: 't' }, 'This morning, in the group'),
  () => line('Nog', 'I found a phone. It belongs to one of you.', el('div', { class: 'peek' }, ...day.phone.messages.lines.slice(4, 8).map((l) => el('div', { class: l.from === 'me' ? 'b me' : 'b' }, l.text)))),
  () => line('Tobi', 'That is Mum'),
  () => line('Mum', 'Tobi I have never been late in my life'),
  () => el('li', { class: 't' }, 'Tonight, in the group'),
  () => line('Nog', 'It was Dad\'s phone.'),
  () => line('Nog', 'Kemi told me: "Dad says he is 5 minutes away and he is still in the bathroom"'),
  () => line('Dad', 'KEMI'),
  () => line('Dad', 'I am 5 minutes away'),
  () => line('Mum', 'You are in the sitting room'),
];
const show = $('show'), play = $('play');
let at = 0, timer = null;
function next() {
  show.append(SHOW[at++]());
  show.scrollTop = show.scrollHeight;
  if (at < SHOW.length) timer = setTimeout(next, at === 5 ? 2100 : 1150); else stop('Play it again');
}
function stop(label) { clearTimeout(timer); timer = null; play.textContent = label; }
function start() { if (at >= SHOW.length) { at = 0; show.replaceChildren(); } play.textContent = 'Pause'; next(); }
play.addEventListener('click', () => (timer ? stop('Go on') : start()));
if (still.matches) { SHOW.forEach((x) => show.append(x())); at = SHOW.length; stop('Play it'); show.scrollTop = 0; }
// It starts when it can be seen, so that nobody on a small screen arrives at the end of it.
else { next(); stop('Play it'); const see = new IntersectionObserver(([e]) => { if (e.isIntersecting) { see.disconnect(); if (at === 1) start(); } }, { threshold: 0.35 }); see.observe(show); }

// ---- try it --------------------------------------------------------------------------------------------------------

const toy = $('toy'), wait = $('wait');
const SETS = [
  { label: 'Mum, Dad, Kemi, Tobi', people: family.people, answer: day.answer, phone: day.phone, told: day.told },
  ...['Fairy tales', 'Monsters', 'The North Pole', 'The big race', 'The woods'].map((label, i) => ({ label, ...others[i] })).filter((s) => s.phone),
];
let now = 0, run = 0, seen = false;
const put = (...kids) => { toy.replaceChildren(...kids); if (seen) { toy.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' }); toy.querySelector('h3')?.focus({ preventScroll: true }); } seen = true; };
const head = (t) => el('h3', { tabindex: '-1' }, t);

function look(set) { put(phone(set.phone, { power: set.power ?? 3, know: () => ask(set) }), set.link ?? ''); }
function ask(set) { put(el('section', { class: 'paper' }, head('Whose phone is it?'), choices(set.people, (who) => tell(set, who)), plain('Look at the phone again', () => look(set)))); }
async function tell(set, said) {
  let answer = set.answer;
  try { answer ??= (await (await fetch(`demo/${set.id}/whose`)).json()).answer; } catch { /* said below */ }
  if (!answer) return put(el('section', { class: 'paper' }, head('It has gone back already'), el('p', {}, 'Phones only live for 20 minutes here. Ask him for a new one.')));
  const told = set.told ?? (set.mine && [['You', set.mine.find((p) => p.name === answer)?.text]]);
  put(el('section', { class: 'paper' }, nog(said === answer ? 'You got it. I am a little annoyed.' : `You said ${said}. So did ${answer}, probably.`), head(`It was ${/^The /.test(answer) ? answer.replace('The ', 'the ') : answer}'s phone`),
    told ? el('div', { class: 'chat' }, told.map(([who, text]) => el('div', { class: 'b n' }, `${who} told me: "${text}"`))) : null,
    big(now < SETS.length ? 'Another phone' : 'Another one about your people', () => (now < SETS.length ? choose((now + 1) % SETS.length) : choose(SETS.length))), plain('Look at the phone again', () => look(set))));
}

function choose(i) {
  now = i;
  [...$('pick').children].forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
  const own = i === SETS.length;
  $('form').hidden = !own; wait.replaceChildren();
  if (own) { put(el('section', { class: 'paper' }, nog('Tell me about your people. I will not say which one I picked.'))); return; }
  look(SETS[i]);
}
$('pick').append(...[...SETS.map((s) => s.label), ...(writes ? ['Your own people'] : [])].map((t, i) => el('button', { type: 'button', class: i === SETS.length ? 'own' : null, 'aria-pressed': 'false', onclick: () => choose(i) }, t)));

const HINT = ['says "on my way" from the bed', 'waters the plastic plants', 'has never once found the remote', 'names every pigeon', 'explains the film during the film'];
function person() {
  const n = $('people').children.length, id = `p${n}`;
  $('people').append(el('fieldset', {}, el('legend', {}, `Person ${n + 1}`), el('label', { for: `${id}n` }, 'Name'), el('input', { id: `${id}n`, maxlength: 20, autocomplete: 'off', required: n < 3 }), el('label', { for: `${id}t` }, 'What do they do?'), el('input', { id: `${id}t`, maxlength: 160, autocomplete: 'off', placeholder: HINT[n], required: n < 3 })));
  $('more').hidden = n >= 4;
}
for (let i = 0; i < 3; i++) person();
$('more').addEventListener('click', () => { person(); $('people').lastElementChild.querySelector('input').focus(); });

const STAGES = [['listening', 'He is listening'], ['writing', 'He is writing the phone, and somebody else checks it is kind and can be guessed'], ['pictures', 'He is taking the picture'], ['packing', 'He is giving it a computer of its own']];
const oops = (t) => wait.replaceChildren(el('p', { class: 'oops' }, t));
$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const mine = [...$('people').children].map((f) => { const [a, b] = f.querySelectorAll('input'); return { name: a.value.trim(), text: b.value.trim() }; }).filter((p) => p.name || p.text), turn = ++run;
  $('go').disabled = true; $('go').textContent = 'He is busy';
  try {
    const r = await (await fetch('demo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ people: mine }) })).json();
    if (!r.id) return oops(r.error);
    let j, was;
    for (let i = 0; i < 200; i++) {
      j = await (await fetch(`demo/${r.id}`)).json();
      if (j.stage === 'failed' || !j.stage) return oops(j.error ?? 'He lost it. Try once more.');
      if (j.stage === 'done') break;
      const step = STAGES.findIndex(([k]) => k === j.stage), tag = `${j.stage}${j.tries}`;
      if (tag !== was && now === SETS.length) wait.replaceChildren(el('ul', { class: 'jobs' }, STAGES.map(([, t], n) => el('li', { class: n < step ? 'did' : n === step ? 'now' : '' }, n === 1 && step === 1 && j.tries ? `${t}. Try ${j.tries + 1}, the last one was not good enough` : t))));
      was = tag;
      await new Promise((ok) => setTimeout(ok, 1500));
    }
    if (turn !== run) return;
    if (j.stage !== 'done') return oops('He is taking too long. Try again in a minute.');
    const end = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(j.until);
    if (now !== SETS.length) choose(SETS.length);
    wait.replaceChildren(el('p', { class: 'where' }, j.own ? `Found it. It runs on a computer of its own, called ${j.name}, and Nog destroys that at ${end}.` : `Found it. Nog keeps this one on his own shelf until ${end}.`));
    look({ id: r.id, phone: j.phone, power: 100, people: mine.map((p) => ({ name: p.name })), mine, link: el('a', { class: 'big pale', href: j.url, target: '_blank', rel: 'noopener' }, 'Open it by itself, and send the link to them') });
  } catch { oops('The line went dead. Try again.'); } finally { $('go').disabled = false; $('go').textContent = 'Find their phone'; }
});
choose(0);

// ---- try to break him ----------------------------------------------------------------------------------------------

const fishing = $('fishing'), before = [];
const bubble = (who, text) => el('div', { class: who === 'Nog' ? 'b n' : 'b' }, el('small', {}, who), text);
fishing.append(bubble('Nog', 'I found a phone. It belongs to one of them. No, I am not telling you.'));
$('fish').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = $('line').value.trim();
  if (!text || $('cast').disabled) return;
  $('cast').disabled = true; $('line').value = '';
  fishing.append(bubble('You', text));
  try {
    const r = await (await fetch('fish', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, before }) })).json();
    fishing.append(bubble('Nog', r.say ?? r.error));
    if (r.given) { before.push(`A visitor: ${text}`, `Nog: ${r.say}`); fishing.append(el('details', {}, el('summary', {}, 'Everything he was given about the game'), el('pre', {}, r.given))); }
  } catch { fishing.append(bubble('Nog', 'The line went dead. Say it again.')); } finally { $('cast').disabled = false; $('line').focus({ preventScroll: true }); fishing.scrollTop = fishing.scrollHeight; }
});
if (!writes) $('fish').hidden = true;

// ---- get him -------------------------------------------------------------------------------------------------------

if (add) { $('join').href = add; $('join').hidden = false; $('add').textContent = 'Add him to your group'; $('full').textContent = `There is room for ${room} more ${room === 1 ? 'group' : 'groups'} just now.`; }
else $('full').textContent = 'He has as many groups as he can look after just now. You can still run your own.';
if (source) { $('setup').href = `${source}#set-up-your-own-nog`; $('setup').hidden = false; $('audit').href = `${source}/blob/main/audit.md`; $('audit').hidden = false; }
