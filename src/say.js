// Small things about words that everybody in here needs.
import { timingSafeEqual } from 'node:crypto';
import { banned } from './check.js';

/** The same secret? Takes as long to say no as to say yes. */
export const equal = (a, b) => { const x = Buffer.from(String(a ?? '')), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

export const and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
export const number = (n) => ['nobody', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] ?? String(n);
export const big = (s) => s[0].toUpperCase() + s.slice(1);
/** What is left of an emoji after it is taken out of a name can't be seen, and still counts as a letter. */
const seen = (v) => String(v ?? '').normalize('NFC').replace(/[\p{Cf}\p{Cc}\uFE00-\uFE0F\u20E3\u3164\uFFA0]/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();
export const same = (a, b) => seen(a) === seen(b);
export const nameOf = (v) => { const s = String(v ?? '').replace(/[\uFE00-\uFE0F\u200B-\u200F\u2060\u20E3\u3164\uFFA0]|[^\p{L}\p{M}\p{N} '.-]/gu, '').replace(/\s+/g, ' ').trim(); return s && s.length <= 20 ? s : ''; };
/** What a model says to a person: one short paragraph, no links, no shouting. */
export const spoken = (v, or) => { const s = (typeof v === 'string' ? v : '').trim().replace(/^nog:\s*/i, '').replace(/([^.,?!\s])\s*\n\s*/g, '$1. ').replace(/https?:\S+|www\.\S+|@\w+/gi, '').replace(/\p{Extended_Pictographic}/gu, '').replace(/\s*[\u2014\u2013]\s*/g, ', ').replace(/!+/g, '.').replace(/\s+/g, ' ').replace(/ (?=[.,?])/g, '').trim(); return s && s.length <= 320 && !banned(s) ? s : or; };
