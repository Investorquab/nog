// Draws one page of the family album: whose phone it was, the best of it, and who told.
import path from 'node:path';
import { ROOT } from './config.js';
import { NOG } from '../phone/public/kit.js';

const W = 1080, EDGE = 56, PAD = 60, IN = W - 2 * (EDGE + PAD);
const INK = '#1f1a17', RED = '#d3222f', GREEN = '#0f6b3c', FOAM = '#fff6d8', MUTE = '#6a625b';
const FONT = { hand: ['Gochi Hand', 'hand.ttf'], text: ['Nogtext', 'text.ttf'], heavy: ['Nogheavy', 'heavy.ttf'] };
const safe = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
/** The letters our fonts have. */
const known = (s) => /^[\s\u0020-\u024F\u1E00-\u1EFF\u2018-\u201E\u2026]*$/.test(s);

const words = (p) => [p.title, p.when, ...p.lines.map((l) => l.text), p.photo?.caption, p.said?.from, p.said?.text, ...p.told, p.guesses].filter(Boolean).join('\n');

/** The page as a picture. Null if this machine can't draw, or doesn't have the letters. */
export async function draw(p) {
  if (!known(words(p))) return null;
  process.env.FONTCONFIG_FILE ??= path.join(ROOT, 'src', 'fonts', 'fonts.conf');
  let sharp;
  try { ({ default: sharp } = await import('sharp')); } catch { return null; }
  const text = async (t, { font = 'text', size = 32, color = INK, width = IN } = {}) => {
    const [family, file] = FONT[font];
    const { data, info } = await sharp({ text: { text: `<span foreground="${color}">${safe(t)}</span>`, font: `${family} ${size}`, fontfile: path.join(ROOT, 'src', 'fonts', file), width: Math.round(width), rgba: true, dpi: 72, wrap: 'word-char', spacing: Math.round(size * 0.12) } }).png().toBuffer({ resolveWithObject: true });
    return { input: data, w: info.width, h: info.height };
  };
  const box = (w, h, fill, r = 0) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${r}" fill="${fill}"/></svg>`);
  const X = EDGE + PAD, on = [];
  let y = EDGE + PAD;
  const add = (t, x = X, top = y) => { on.push({ input: t.input ?? t, left: Math.round(x), top: Math.round(top) }); return t; };
  /** Words on a coloured piece of paper. */
  const note = async (t, { fill, right = false, ...set }) => {
    const b = await text(t, { width: IN * 0.76, ...set }), w = b.w + 52, h = b.h + 36, x = right ? X + IN - w : X;
    add(box(w, h, fill, 24), x); add(b, x + 26, y + 18); y += h + 14;
  };

  y += add(await text(p.title, { font: 'hand', size: 104, width: IN - 150 })).h + 18;
  y += add(await text(p.when, { size: 30, color: MUTE })).h + 36;
  if (p.photo?.src) {
    const pic = await sharp(Buffer.from(p.photo.src.split(',')[1], 'base64'), { limitInputPixels: 40_000_000 }).resize(IN, Math.round(IN * 0.72), { fit: 'cover' }).png().toBuffer();
    add(pic); y += Math.round(IN * 0.72) + 16;
    y += add(await text(p.photo.caption, { size: 32 })).h + 40;
  }
  if (p.lines.length) {
    y += add(await text(p.with, { font: 'heavy', size: 32 })).h + 18;
    for (const l of p.lines) await note(l.text, l.from === 'me' ? { fill: GREEN, color: '#ffffff', right: true } : { fill: '#eceae6' });
    y += 26;
  }
  if (p.said) {
    y += add(await text(`${p.said.from} left a message`, { font: 'heavy', size: 32 })).h + 16;
    y += add(await text(`"${p.said.text}"`, { size: 32 })).h + 44;
  }
  if (p.told.length) {
    y += add(await text('What I was told', { font: 'hand', size: 58, color: RED })).h + 20;
    for (const t of p.told) await note(t, { fill: FOAM, size: 34, width: IN - 52 });
    y += 22;
  }
  const cup = await sharp(Buffer.from(NOG), { density: 200 }).resize({ width: 128 }).png().toBuffer(), foot = await text(p.guesses, { size: 32, width: IN - 170 });
  add(cup, X + IN - 128, y); add(foot, X, y + Math.max(0, (143 - foot.h) / 2)); y += Math.max(143, foot.h) + PAD;

  const H = y + EDGE;
  const cloth = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><pattern id="g" width="72" height="72" patternUnits="userSpaceOnUse"><rect width="72" height="72" fill="#fff"/><rect width="72" height="36" fill="${RED}" opacity=".5"/><rect width="36" height="72" fill="${RED}" opacity=".5"/></pattern></defs><rect width="${W}" height="${H}" fill="url(#g)"/><rect x="${EDGE}" y="${EDGE}" width="${W - 2 * EDGE}" height="${H - 2 * EDGE}" rx="8" fill="#fff"/></svg>`);
  return sharp(cloth).composite(on).jpeg({ quality: 84 }).toBuffer();
}

/** The same page in plain words, for when it can't be drawn. */
export const write = (p) => [p.title, p.when, '', ...(p.photo ? [`A picture: ${p.photo.caption}`, ''] : []), ...(p.lines.length ? [p.with, ...p.lines.map((l) => `${l.from === 'me' ? 'Phone' : 'Them'}: ${l.text}`), ''] : []), ...(p.said ? [`${p.said.from} left a message: "${p.said.text}"`, ''] : []), ...p.told, '', p.guesses, ''].join('\n');

/** What goes over a page that somebody wants forgotten. */
export const blank = () => draw({ title: 'Nothing here', when: 'Somebody asked me to forget this one.', lines: [], told: [], guesses: 'So I did.' });
