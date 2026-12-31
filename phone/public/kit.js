// Draws a pretend phone out of plain data. Everything a person or a model wrote goes in as text, never as HTML.
export const el = (tag, set = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(set)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return e;
};
/** For our own drawings only. */
const drawing = (svg) => { const t = document.createElement('template'); t.innerHTML = svg; return t.content.firstElementChild; };

export const NOG = '<svg viewBox="0 0 100 112" role="img" aria-label="Nog, a smiling cup with a foam top"><path d="M74 48h10q12 0 12 15t-14 17H72" fill="none" stroke="#1f1a17" stroke-width="8"/><path d="M12 36h64l-6 66q-1 6-7 6H25q-6 0-7-6z" fill="#d3222f" stroke="#1f1a17" stroke-width="4" stroke-linejoin="round"/><path d="M8 38q-5-15 10-17 5-15 22-10 14-9 24 4 17-2 17 13 0 12-11 12-6 9-15 1-8 9-17 1-9 8-17 0-10 3-13-4z" fill="#fff6d8" stroke="#1f1a17" stroke-width="4" stroke-linejoin="round"/><circle cx="33" cy="63" r="5" fill="#1f1a17"/><circle cx="56" cy="61" r="5" fill="#1f1a17"/><path d="M28 78q17 15 33-3" fill="none" stroke="#1f1a17" stroke-width="4.5" stroke-linecap="round"/><path d="M50 52l12-4" stroke="#1f1a17" stroke-width="4" stroke-linecap="round"/></svg>';
const ICON = {
  messages: '<rect width="66" height="66" fill="#0f6b3c"/><path d="M13 16h40v28H31L20 54V44h-7z" fill="#fff"/>',
  photos: '<rect width="66" height="66" fill="#ffcf33"/><circle cx="46" cy="20" r="7" fill="#d3222f"/><path d="M6 54l18-26 13 17 7-8 16 17z" fill="#1f1a17"/>',
  alarms: '<rect width="66" height="66" fill="#d3222f"/><circle cx="33" cy="36" r="18" fill="#fff"/><path d="M33 25v12l8 5" stroke="#1f1a17" stroke-width="4" fill="none"/><path d="M12 20l9-8M54 20l-9-8" stroke="#fff" stroke-width="6"/>',
  searches: '<rect width="66" height="66" fill="#fff"/><circle cx="29" cy="29" r="14" fill="none" stroke="#0b57d0" stroke-width="7"/><path d="M39 39l14 14" stroke="#d3222f" stroke-width="8"/>',
  note: '<rect width="66" height="66" fill="#fff6d8"/><rect width="66" height="15" fill="#b9781f"/><path d="M12 28h42M12 39h42M12 50h26" stroke="#1f1a17" stroke-width="4"/>',
  voicemail: '<rect width="66" height="66" fill="#1f1a17"/><circle cx="20" cy="31" r="10" fill="none" stroke="#fff6d8" stroke-width="6"/><circle cx="46" cy="31" r="10" fill="none" stroke="#fff6d8" stroke-width="6"/><path d="M20 41h26" stroke="#fff6d8" stroke-width="6"/>',
};
/** Three hand-drawn pictures for the family on the public page. */
const ART = {
  car: '<svg viewBox="0 0 320 200" role="img" aria-label="A blue car parked sideways across two parking spaces"><rect width="320" height="200" fill="#8b8f96"/><path d="M50 0v200M130 0v200M210 0v200M290 0v200" stroke="#fff" stroke-width="6"/><g transform="rotate(-27 170 104)"><rect x="92" y="66" width="156" height="76" rx="20" fill="#1c62c4"/><rect x="126" y="73" width="74" height="62" rx="10" fill="#cfe9ff"/><rect x="141" y="73" width="42" height="62" fill="#1c62c4"/><rect x="104" y="58" width="28" height="9" fill="#1f1a17"/><rect x="204" y="58" width="28" height="9" fill="#1f1a17"/><rect x="104" y="141" width="28" height="9" fill="#1f1a17"/><rect x="204" y="141" width="28" height="9" fill="#1f1a17"/><rect x="243" y="74" width="7" height="15" fill="#ffcf33"/><rect x="243" y="119" width="7" height="15" fill="#ffcf33"/></g></svg>',
  pot: '<svg viewBox="0 0 320 200" role="img" aria-label="A badly burnt pot with smoke, next to a brand new pot of the same colour with its price tag on"><rect width="320" height="200" fill="#ffe3b0"/><rect y="150" width="320" height="50" fill="#9b5a2c"/><path d="M60 62q-16-16 0-32t0-26M92 62q-16-16 0-32t0-26" stroke="#77706a" stroke-width="8" fill="none"/><rect x="22" y="82" width="110" height="76" rx="8" fill="#d3222f"/><path d="M22 116q18-22 34-4 14-26 34-2 18-20 42 6v34q0 8-8 8H30q-8 0-8-8z" fill="#1f1a17"/><rect x="8" y="94" width="16" height="12" fill="#1f1a17"/><rect x="130" y="94" width="16" height="12" fill="#1f1a17"/><rect x="188" y="82" width="110" height="76" rx="8" fill="#d3222f"/><rect x="174" y="94" width="16" height="12" fill="#1f1a17"/><rect x="296" y="94" width="16" height="12" fill="#1f1a17"/><rect x="182" y="72" width="122" height="12" rx="5" fill="#a5121e"/><path d="M262 84l10 26" stroke="#1f1a17" stroke-width="2"/><rect x="256" y="108" width="42" height="24" fill="#fff" stroke="#1f1a17" stroke-width="2"/><text x="277" y="125" font-size="14" text-anchor="middle" font-family="sans-serif">NEW</text></svg>',
  thumb: '<svg viewBox="0 0 320 200" role="img" aria-label="A family picture almost completely covered by a thumb"><rect width="320" height="200" fill="#7cc6ee"/><rect y="140" width="320" height="60" fill="#3b9b55"/><circle cx="286" cy="96" r="15" fill="#5a3420"/><rect x="268" y="112" width="38" height="60" rx="8" fill="#ffcf33"/><path d="M-10 210V60q20-70 120-52 130 20 140 110 6 60-30 92z" fill="#9c6240"/><path d="M130 24q74 12 92 68-40 20-86-4-24-30-6-64z" fill="#e7b896"/></svg>',
};

export const nog = (words) => el('div', { class: 'nog' }, drawing(NOG), el('div', { class: 'say' }, words));

const APPS = {
  messages: ['Messages', (p) => [el('p', { class: 't' }, p.messages.with), ...p.messages.lines.map((l) => (l.from === 'time' ? el('p', { class: 't' }, l.text) : el('div', { class: l.from === 'me' ? 'b me' : 'b' }, l.text)))]],
  photos: ['Pictures', (p) => p.photos.map((f) => el('figure', { class: 'pic' }, picture(f), el('figcaption', {}, f.caption)))],
  alarms: ['Alarms', (p) => p.alarms.map((a) => el('div', { class: a.on ? 'row' : 'row off' }, el('div', {}, el('b', {}, a.time), el('span', {}, a.label)), el('i', { class: a.on ? 'tg on' : 'tg', role: 'img', 'aria-label': a.on ? 'On' : 'Off' })))],
  searches: ['Searches', (p) => p.searches.map((s) => el('div', { class: 'row' }, el('span', {}, s)))],
  note: ['Notes', (p) => [el('div', { class: 'page' }, p.note.title ? el('p', { class: 'h' }, p.note.title) : null, p.note.text)]],
  voicemail: ['Voicemail', (p) => message(p.voicemail)],
};
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** What somebody said to the machine. You can hear it, and read it if you can't or don't want to. */
function message(v) { return [el('p', { class: 'h' }, v.from), tape(v), el('p', { class: 'spoken' }, v.text)].filter(Boolean); }
/** The button that plays it. Null when there is nothing to hear. */
export function tape(v) {
  if (!/^(data:audio\/mpeg;base64,[A-Za-z0-9+/=]+|said-[\w-]+\.mp3)$/.test(v.src ?? '')) return null;
  const sound = el('audio', { src: v.src, preload: 'metadata' }), bar = el('progress', { max: 1, value: 0, 'aria-label': 'How far it is' }), left = el('span', {}, clock(v.secs ?? 0));
  const face = (on) => { play.replaceChildren(drawing(`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${on ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 3l14 9-14 9z'}" fill="#fff"/></svg>`)); play.setAttribute('aria-label', on ? 'Pause' : `Play the message from ${v.from}`); };
  const play = el('button', { type: 'button', onclick: () => { if (sound.paused) sound.play().catch(() => { left.textContent = 'It won\'t play here'; }); else sound.pause(); } });
  sound.addEventListener('play', () => face(true));
  sound.addEventListener('pause', () => face(false));
  sound.addEventListener('ended', () => { bar.value = 0; left.textContent = clock(v.secs ?? 0); });
  // Going back, or picking up another phone, hangs up.
  sound.addEventListener('timeupdate', () => { if (!sound.isConnected) return sound.pause(); if (sound.ended || !sound.duration) return; bar.value = sound.currentTime / sound.duration; left.textContent = clock(sound.currentTime); });
  face(false);
  return el('div', { class: 'tape' }, sound, play, bar, left);
}
function picture(f) {
  if (ART[f.art]) return drawing(ART[f.art]);
  if (/^data:image\/(png|jpeg|webp);base64,/.test(f.src ?? '')) return el('img', { src: f.src, alt: f.shows });
  return el('div', { class: 'lost' }, el('small', {}, 'This picture did not load. It is'), f.shows);
}
const count = { messages: (p) => p.messages.lines.filter((l) => l.from === 'them').length, photos: (p) => p.photos.length, alarms: (p) => p.alarms.length, searches: (p) => p.searches.length, note: () => 1, voicemail: () => 1 };

/** A phone you can look through. `power` is how much of its day is left, from 0 to 100. */
export function phone(data, { power = 3, know, label = 'I know whose phone this is' } = {}) {
  const seen = new Set(), glass = el('div', { class: 'glass' });
  const crack = () => drawing('<svg class="crack" viewBox="0 0 110 110" aria-hidden="true"><path d="M110 22L70 34 48 18M70 34L62 70 84 92M62 70L30 78M70 34L96 60" fill="none" stroke="#fff" stroke-width="1.6"/></svg>');
  const battery = () => drawing(`<svg viewBox="0 0 26 13" aria-hidden="true"><rect x="1" y="1" width="21" height="11" rx="3" fill="none" stroke="#fff" stroke-width="1.6"/><rect x="23.4" y="4" width="2" height="5" rx="1" fill="#fff"/><rect x="3.2" y="3.2" width="${Math.max(1.6, 16.6 * Math.min(100, power) / 100)}" height="6.6" rx="1.4" fill="${power <= 20 ? '#ff6b5e' : '#fff'}"/></svg>`);
  let last = null;
  const home = () => {
    const apps = el('div', { class: 'apps' }, Object.entries(APPS).filter(([k]) => k !== 'voicemail' || data.voicemail).map(([k, [name]]) => el('button', { type: 'button', 'data-app': k, onclick: () => open(k) },
      drawing(`<svg viewBox="0 0 66 66" aria-hidden="true">${ICON[k]}</svg>`), name, seen.has(k) ? null : el('i', { 'aria-label': `${count[k](data)} new` }, String(count[k](data))))));
    glass.replaceChildren(crack(), el('div', { class: 'stat' }, el('span', {}, 'No name'), el('span', { class: 'batt', role: 'img', 'aria-label': `Battery ${power} percent` }, `${power}%`, battery())),
      el('div', { class: 'home' }, el('div', { class: 'clock' }, data.clock), el('div', { class: 'date' }, new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())), apps));
    if (last) apps.querySelector(`[data-app=${last}]`)?.focus({ preventScroll: true });
  };
  const open = (k) => {
    seen.add(k); last = k;
    const title = el('span', { tabindex: '-1' }, APPS[k][0]);
    glass.replaceChildren(crack(), el('div', { class: 'app' }, el('header', {}, el('button', { type: 'button', class: 'plain', onclick: home }, 'Back'), title), el('div', { class: 'in', tabindex: '0', role: 'region', 'aria-label': APPS[k][0] }, APPS[k][1](data))));
    title.focus({ preventScroll: true });
  };
  home();
  return el('div', {}, el('div', { class: 'phone' }, glass), know ? el('button', { type: 'button', class: 'big', onclick: know }, label) : null);
}

/** One name out of a few. */
export function choices(people, pick, { chosen } = {}) {
  return el('div', { class: 'who' }, people.map(({ name, who }) => el('button', { type: 'button', 'aria-pressed': chosen === undefined ? null : String(chosen === name), onclick: () => pick(name) }, el('b', {}, name), who || null)));
}
