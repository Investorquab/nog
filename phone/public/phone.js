import { choices, el, nog, phone } from './kit.js';

const main = document.getElementById('main');
const hash = new URLSearchParams(location.hash.slice(1)), pass = hash.get('k') ?? '';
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
  if (s.back && hash.has('back')) await back(); else if (s.guess) locked(); else look();
} catch (e) {
  show(el('section', { class: 'paper' }, nog(e.status === 403 ? 'This is somebody else\'s way in. Ask me for your own.' : 'It will not turn on. Give it a minute and open it again.'), el('p', {}, e.status === 403 ? 'Everybody gets their own link from Nog, in private.' : 'If that does not help, the phone may have gone back already.')));
}

function look() {
  // The battery is the day. When it is empty the phone goes back, and the computer it lives on is thrown away.
  const power = s.until ? Math.max(1, Math.min(100, Math.round(((s.until - Date.now()) / Math.max(1, s.until - s.made)) * 100))) : 12;
  show(phone(s.phone, { power, know: s.guess ? locked : ask, label: s.guess ? 'Back to my guess' : undefined }), ...(s.back ? [el('div', { class: 'loose' }, el('button', { type: 'button', class: 'plain', onclick: back }, 'Open the back of the phone'))] : []));
}

// The computer it lives on. The page can ask it two questions, and it can't be told to do anything.
async function back() {
  let b;
  try { b = await call('back'); } catch { return show(el('section', { class: 'paper' }, title('It is stuck'), el('p', {}, 'The back did not come off.'), el('button', { type: 'button', class: 'big', onclick: back }, 'Try again'), el('button', { type: 'button', class: 'plain', onclick: look }, 'Turn it over again'))); }
  const word = el('input', { id: 'word', maxlength: 40, minlength: 2, required: true, autocomplete: 'off', autocapitalize: 'off', placeholder: s.names[0] }), found = el('div', { role: 'status', 'aria-live': 'polite' });
  const kb = (n) => (n < 1024 ? `${n} bytes` : `${Math.round(n / 1024)} kB`);
  const search = async (w) => {
    word.value = w; found.replaceChildren(el('p', {}, 'Looking.'));
    try {
      const r = await call('find', { word: w }), mine = r.hits.some((h) => h.file === 'state.json');
      found.replaceChildren(el('p', {}, r.count ? `"${w}" is in ${r.count} ${r.count === 1 ? 'place' : 'places'}, in the ${r.files} files that have words in them.${mine && s.names.some((n) => n.toLowerCase() === w.toLowerCase()) ? ' It is on the list of names. So is everybody.' : ''}` : `"${w}" is nowhere in the ${r.files} files that have words in them.`),
        ...r.hits.map((h) => el('p', { class: 'hit' }, el('b', {}, h.file), h.text)));
    } catch { found.replaceChildren(el('p', {}, 'That did not work. Two letters or more.')); }
  };
  show(el('section', { class: 'paper back' }, title('The back of the phone'),
    el('p', {}, 'This phone is a real computer', b.name ? [' called ', el('b', {}, b.name)] : '', `. Nog made it at ${time(b.made)}${b.until ? ` and destroys it at ${time(b.until)}` : ', and destroys it after the reveal'}. Everybody in the game wants to cheat, so the answer was never put in here. Go and look for it.`),
    el('form', { onsubmit: (e) => { e.preventDefault(); search(word.value.trim()); } }, el('label', { for: 'word' }, 'Search every file Nog put on it'), el('div', { class: 'ask' }, word, el('button', { class: 'big' }, 'Search'))),
    el('div', { class: 'tags' }, [...s.names, 'owner', 'password'].map((n) => el('button', { type: 'button', onclick: () => search(n) }, n))), found,
    el('dl', {},
      el('dt', {}, 'What Nog put in it'), el('dd', {}, `What you saw on the screen, ${b.names.length} names, and ${b.links} ${b.links === 1 ? 'link' : 'links'}, scrambled.`),
      el('dt', {}, 'The internet'), el('dd', {}, b.net.answer === 'found' ? `It found ${b.net.host}. It should not be able to.` : `It looked for ${b.net.host} at ${time(b.net.at)} and could not find it (${b.net.answer}). It has no way out.`),
      el('dt', {}, 'Keys'), el('dd', {}, b.keys.length ? `These settings sound like keys: ${b.keys.join(', ')}` : 'None. No setting on it is called a key, a token or a password.'),
      el('dt', {}, 'Every file Nog put on it'), el('dd', {}, el('ul', {}, b.files.map((f) => el('li', {}, f.name, el('span', {}, kb(f.size))))))),
    el('p', { class: 'less' }, 'You can look, but you can\'t change anything. The search leaves out other people\'s guesses and the links, and tells you nothing about them.'),
    el('button', { type: 'button', class: 'big', onclick: () => (s.guess ? locked() : look()) }, 'Turn it over again')));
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
    el('p', {}, !s.you ? `Now tell whoever sent you this. They can see whose it was. This phone goes in the river${s.until ? ` at ${time(s.until)}` : ' tonight'}.` : s.until ? `Nog tells everybody in the group at ${time(s.until)}. Then this phone goes in the river.` : 'Nog tells everybody in the group when you have all guessed. Then this phone goes in the river.'),
    el('button', { type: 'button', class: 'plain', onclick: look }, 'Look at the phone again')));
}
