// Every setting, read once from the environment. None of them is a key: those stay in Fly.io's connectors.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const number = (v, or) => (v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : or);

export function config(env = process.env) {
  const port = number(env.PORT, 8080);
  return {
    port,
    base: (env.NOG_BASE || `http://localhost:${port}`).replace(/\/+$/, ''),
    data: path.resolve(env.NOG_DATA || path.join(ROOT, 'data')),
    org: env.NOG_ORG || '',
    seed: env.NOG_SEED || 'nog-phone',
    blank: env.NOG_BLANK || '',
    zone: env.NOG_ZONE || 'UTC',
    evening: env.NOG_EVENING || '20:00',
    gateway: env.NOG_GATEWAY || 'http://sprite.internal/v1/gateway/list',
    socket: env.NOG_SOCKET || '/.sprite/api.sock',
    // Which connector the models are behind: part of its name or its address.
    brain: (env.NOG_BRAIN || 'openrouter').toLowerCase(),
    writer: env.NOG_WRITER || 'anthropic/claude-opus-5.6',
    listener: env.NOG_LISTENER || 'anthropic/claude-haiku-5.5',
    talker: env.NOG_TALKER || 'anthropic/claude-sonnet-5.6',
    hearer: env.NOG_HEARER || 'google/gemini-2.5-flash-lite',
    painter: env.NOG_PAINTER ?? 'google/gemini-3.1-flash-lite-image',
    source: env.NOG_SOURCE || '',
    // Other groups that may add him, besides his own. Whoever runs him pays for them, so it starts at none.
    houses: number(env.NOG_HOUSES, 0),
    // How many of those places are kept for judges, who come with a link of their own. With any, some of the money is kept too.
    judges: Math.min(number(env.NOG_JUDGES, 0), number(env.NOG_HOUSES, 0)),
    // Dollars for models, all together. 0 is no limit.
    budget: number(env.NOG_BUDGET, 0),
    // Deepgram and Box are used when they are connected, unless these say no.
    voice: env.NOG_VOICE !== 'no',
    album: env.NOG_ALBUM !== 'no',
    chatPictures: env.NOG_CHAT_PICTURES !== 'no',
    settle: number(env.NOG_SETTLE_MS, 2500),
    luck: () => Math.random() < 0.4,
    // What strangers on the public page may cost in a day.
    demoPerDay: number(env.NOG_DEMO_PER_DAY, 60),
    demoEver: number(env.NOG_DEMO_EVER, 0),
    demoPerPerson: number(env.NOG_DEMO_PER_PERSON, 4),
    demoWriter: env.NOG_DEMO_WRITER || 'anthropic/claude-sonnet-5.6',
    pause: number(env.NOG_PAUSE_MS, 5000),
  };
}
