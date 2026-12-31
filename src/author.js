// Writes the phone at night. A model writes, code checks, and a second reader who isn't told the owner has to
// be able to work it out. Three tries. After that there is no phone, and Nog finds a strange one instead.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.js';
import { banned, faults, shape, words } from './check.js';
import { READER, WRITER, again, brief, picture } from './words.js';

export async function write(brain, model, { family, owner, secrets, known = [], before = [], facts }, log = () => {}) {
  const about = brief({ family, owner, secrets, known, before });
  let notes = '';
  for (let i = 1; i <= 3; i++) {
    let phone;
    try { phone = shape(await brain.json(model, WRITER, about + notes, { most: 6000 })); } catch (e) { log(`try ${i}: ${e.message}`); if (e.message.includes('JSON')) continue; throw e; }
    let wrong = faults(phone, owner, secrets);
    if (!wrong.length) {
      const said = await read(brain, { family, phone, facts });
      if (!said.kind) wrong = [`This could hurt somebody (${said.why}). Tease the habit instead.`];
      else if (said.owner !== owner) wrong = [`A careful reader thought it was ${said.owner}'s. Make the traces of the secrets easier to recognise, without naming anybody.`];
    }
    if (!wrong.length) { log(`try ${i}: good`); return phone; }
    log(`try ${i}: ${wrong.join(' ')}`);
    notes = again(wrong);
  }
  return null;
}

export async function read(brain, { family, phone, facts }) {
  const known = family.map((n) => `${n}: ${facts[n]?.length ? facts[n].join(' / ') : 'nothing in particular'}`).join('\n');
  const a = await brain.json(brain.models.listener, READER, `The family, and what is known about them:\n${known}\n\nThe phone:\n${JSON.stringify(phone)}`, { most: 1500 });
  return { owner: family.find((n) => n.toLowerCase() === String(a.owner).trim().toLowerCase()) ?? 'nobody', kind: a.kind === true && !banned(words(phone).join('\n')), why: String(a.why ?? '').slice(0, 120) };
}

/** Draws the pictures and has the voicemail read out, small enough for a phone on a slow connection. */
export async function develop(brain, phone, voice = null) {
  const voicemail = phone.voicemail && record(voice, phone.voicemail), photos = await Promise.all(phone.photos.slice(0, brain.pictures ?? 2).map(async (f) => {
    const bytes = await brain.draw(picture(f.shows));
    return { ...f, ...(bytes ? { src: await small(bytes) } : {}) };
  }));
  return { ...phone, photos, ...(voicemail ? { voicemail: await voicemail } : {}) };
}

/** Phones that were written before come with a recording. For the others somebody has to say it. Without a voice the words are still there. */
async function record(voice, v) {
  const sound = (b) => `data:audio/mpeg;base64,${b.toString('base64')}`;
  if (/^said-[\w-]+\.mp3$/.test(v.src ?? '')) try { return { ...v, src: sound(readFileSync(path.join(ROOT, 'web', v.src))) }; } catch { return { ...v, src: undefined }; }
  const said = await voice?.speak(v.text, v.voice);
  return said ? { ...v, src: sound(said.bytes), secs: said.secs } : v;
}

async function small(bytes) {
  try {
    const { default: sharp } = await import('sharp');
    const out = await sharp(bytes, { limitInputPixels: 40_000_000 }).resize({ width: 720, withoutEnlargement: true }).webp({ quality: 68 }).toBuffer();
    return `data:image/webp;base64,${out.toString('base64')}`;
  } catch {
    const kind = bytes[0] === 0x89 ? 'png' : bytes[0] === 0xff ? 'jpeg' : 'webp';
    return `data:image/${kind};base64,${bytes.toString('base64')}`;
  }
}
