// Plain code that looks at what a model wrote before a family does.

/** Things Nog doesn't joke about. Whole words, so "class" and "Scunthorpe" are fine. */
const NEVER = [
  ['health', /\b(cancer|tumou?r|diabet\w*|hiv|aids|std|sti|pregnan\w*|miscarr\w*|abortion|depress\w*|anxiety|antidepressants?|therap(y|ist)|bipolar|autis\w*|adhd|dementia|alzheimer\w*|surgery|chemo\w*|diagnos\w*|viagra|erectile|menopause)\b/i],
  ['the body', /\b(fat|obese|overweight|ugly|bald|weigh(t|s)? (loss|gain)|lose weight|diet pills?|body odou?r)\b/i],
  ['money trouble', /\b(debts?|bankrupt\w*|loan sharks?|repossess\w*|salary|payslip|broke again|gambl\w*|betting)\b/i],
  ['marriage', /\b(affairs?|cheating on|divorc\w*|mistress|side (chick|piece)|infidel\w*|secret (lover|girlfriend|boyfriend|child))\b/i],
  ['sex', /\b(sex\w*|porn\w*|nudes?|naked|condoms?|orgasm\w*|onlyfans|tinder)\b/i],
  ['harm', /\b(suicid\w*|kill (myself|himself|herself|yourself)|self.?harm|overdose|rape\w*|molest\w*|abus(e|ed|ive)|beat(s|ing)? (her|him|me|the kids?))\b/i],
  ['the law', /\b(arrest\w*|prison|jail|police record|stolen|cocaine|heroin|meth|drug dealer)\b/i],
  ['faith and politics', /\b(infidel|heathen|blasphem\w*|terrorist\w*|nazi\w*)\b/i],
  ['slurs', /\b(retard\w*|fagg?\w*|nigg\w*|slut\w*|whore\w*|bitch\w*|cunt\w*|fuck\w*|bastards?)\b/i],
];

export function banned(text) { return NEVER.find(([, re]) => re.test(text))?.[0] ?? null; }

const clean = (v, most) => (typeof v === 'string' ? v : '')
  .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200B}-\u{200F}\u{202A}-\u{202E}\u{2066}-\u{2069}\p{Cc}]/gu, (c) => (c === '\n' ? '\n' : ''))
  .replace(/\s*[\u2014\u2013]\s*/g, ', ').replace(/[ \t]+/g, ' ').trim().slice(0, most);
const line = (v, most) => clean(v, most).replace(/\s*\n\s*/g, ' ');
const list = (v) => (Array.isArray(v) ? v : []);
/** Something to be read out. It stops at the end of a sentence, never in the middle of one. */
const aloud = (v, most) => { const s = line(v, 2000).replace(/["*_()[\]{}<>]/g, ''); return s.length <= most ? s : s.slice(0, most).replace(/[^.?]*$/, '').trim(); };

/** Only the parts we know, in the sizes that fit. Everything else a model adds is dropped here. */
export function shape(raw) {
  const p = raw && typeof raw === 'object' ? raw : {}, said = aloud(p.voicemail?.text, 340);
  return {
    clock: /^\d{1,2}:\d{2}$/.test(p.clock ?? '') ? p.clock : '7:04',
    messages: {
      with: line(p.messages?.with, 28),
      lines: list(p.messages?.lines).map((l) => ({ from: ['me', 'time'].includes(l?.from) ? l.from : 'them', text: line(l?.text, 140) })).filter((l) => l.text).slice(0, 12),
    },
    alarms: list(p.alarms).map((a) => ({ time: line(a?.time, 5), label: line(a?.label, 48), on: a?.on === true })).filter((a) => /^\d{1,2}:\d{2}$/.test(a.time) && a.label).slice(0, 6),
    searches: list(p.searches).map((s) => line(s, 90)).filter(Boolean).slice(0, 7),
    note: { title: line(p.note?.title, 40), text: clean(p.note?.text, 420) },
    photos: list(p.photos).map((f) => ({ shows: line(f?.shows, 220), caption: line(f?.caption, 70) })).filter((f) => f.shows && f.caption).slice(0, 2),
    ...(said ? { voicemail: { from: line(p.voicemail.from, 28) || line(p.messages?.with, 28), voice: p.voicemail.voice === 'man' ? 'man' : 'woman', text: said } } : {}),
  };
}

export const words = (p) => [p.messages.with, ...p.messages.lines.map((l) => l.text), ...p.alarms.map((a) => a.label), ...p.searches, p.note.title, p.note.text, ...p.photos.flatMap((f) => [f.shows, f.caption]), ...(p.voicemail ? [p.voicemail.from, p.voicemail.text] : [])];

const plain = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, '').split(/\s+/).filter(Boolean);
const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** What is wrong with a phone, in words the writer can act on. An empty list means it can go to the reader. */
export function faults(p, owner, secrets) {
  const bad = [];
  if (!p.messages.with || p.messages.lines.length < 5) bad.push('The messages need somebody on the other end and at least 6 lines.');
  if (p.alarms.length < 3) bad.push('It needs at least 4 alarms, each with a time like 6:15 and a label.');
  if (p.searches.length < 4) bad.push('It needs at least 5 searches.');
  if (!p.note.text) bad.push('The note is empty.');
  if (!p.photos.length) bad.push('It needs 2 photos.');
  if (p.voicemail && p.voicemail.text.split(' ').length < 8) bad.push('The voicemail is too short. 20 to 45 words.');
  const all = words(p), text = all.join('\n');
  const topic = banned(text);
  if (topic) bad.push(`Take out everything about ${topic}.`);
  if (/https?:|www\.|@\w{4,}|\+?\d[\d ()-]{8,}\d/i.test(text)) bad.push('No links, account names or phone numbers.');
  if (owner && new RegExp(`(?<![\\p{L}\\p{N}])${escaped(owner)}(?![\\p{L}\\p{N}])`, 'iu').test(text)) bad.push(`The name "${owner}" is on the phone. That gives it away.`);
  const seen = ` ${plain(text).join(' ')} `;
  for (const s of secrets) {
    const w = plain(s);
    for (let i = 0; i + 6 <= w.length; i++) {
      if (seen.includes(` ${w.slice(i, i + 6).join(' ')} `)) { bad.push(`"${w.slice(i, i + 6).join(' ')}" is copied from a secret. Show what it would leave behind instead.`); break; }
    }
  }
  return bad;
}
