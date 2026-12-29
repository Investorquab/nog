import { choices, el, nog, phone } from './kit.js';

const main = document.getElementById('main');
const pass = new URLSearchParams(location.hash.slice(1)).get('k') ?? '';
const call = async (at, body) => {
  const r = await fetch(`api/${at}`, { method: body ? 'POST' : 'GET', headers: { 'x-pass': pass, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
  if (!r.ok) throw Object.assign(new Error(at), { status: r.status });
  return r.json();
};
const show = (...kids) => { main.replaceChildren(...kids); scrollTo(0, 0); main.querySelector('h1')?.focus({ preventScroll: true }); };
const title = (t) => el('h1', { tabindex: '-1' }, t);
const time = (ms) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(ms);

let s;
try {
  s = await call('phone');
  s.guess ? locked() : look();
} catch (e) {
  show(el('section', { class: 'paper' }, nog(e.status === 403 ? 'This is somebody else\'s way in. Ask me for your own.' : 'It will not turn on. Give it a minute and open it again.'), el('p', {}, e.status === 403 ? 'Everybody gets their own link from Nog, in private.' : 'If that does not help, the phone may have gone back already.')));
}

function look() {
  // The battery is the day. When it is empty the phone goes back, and the computer it lives on is thrown away.
  const power = s.until ? Math.max(1, Math.min(100, Math.round(((s.until - Date.now()) / Math.max(1, s.until - s.made)) * 100))) : 12;
  show(phone(s.phone, { power, know: s.guess ? locked : ask, label: s.guess ? 'Back to my guess' : undefined }));
}

function ask() {
  show(el('section', { class: 'paper' }, title('Whose phone is it?'), el('p', {}, s.you ? `One guess, ${s.you}. It could be yours.` : 'One guess.'),
    choices(s.names.map((name, i) => ({ name, who: s.who[i] })), s.you ? told : (who) => send(who, null)),
    el('button', { type: 'button', class: 'plain', onclick: look }, 'Look at the phone again')));
}

function told(who) {
  const mine = who === s.you;
  show(el('section', { class: 'paper' }, title(mine ? 'So it is yours. Who told Nog?' : 'And who told Nog?'), el('p', {}, mine ? 'Somebody has been talking about you.' : `Somebody has been talking about ${who}.`),
    choices(s.names.filter((n) => n !== s.you && n !== who).map((name) => ({ name })), (t) => send(who, t)),
    el('button', { type: 'button', class: 'plain', onclick: () => send(who, null) }, s.names.length < 3 ? 'Lock it in' : 'It was me, or I have no idea'),
    el('br'), el('button', { type: 'button', class: 'plain', onclick: ask }, 'Change my guess')));
}

let sending = false;
async function send(who, t) {
  if (sending) return;
  sending = true;
  try { s.guess = (await call('guess', { who, told: t, zone: Intl.DateTimeFormat().resolvedOptions().timeZone })).guess; locked(); }
  catch { show(el('section', { class: 'paper' }, title('That did not go through'), el('p', {}, 'Your guess is not in yet.'), el('button', { type: 'button', class: 'big', onclick: () => send(who, t) }, 'Send it again'))); }
  finally { sending = false; }
}

function locked() {
  const { who, told } = s.guess;
  show(el('section', { class: 'paper' }, nog(who === s.you ? 'You think it is your own phone. Interesting.' : `${who}. Are you sure? Too late.`), title('Your guess is in'),
    el('p', {}, told ? `You said it is ${who}'s, and that ${told} told on them.` : `You said it is ${who}'s.`),
    el('p', {}, !s.you ? `Whoever sent you this can see whose it was. This phone goes in the river${s.until ? ` at ${time(s.until)}` : ' tonight'}.` : s.until ? `Nog tells everybody in the group at ${time(s.until)}. Then this phone goes in the river.` : 'Nog tells everybody in the group when you have all guessed. Then this phone goes in the river.'),
    el('button', { type: 'button', class: 'plain', onclick: look }, 'Look at the phone again')));
}
