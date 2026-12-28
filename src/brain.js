// The models, through a connector that speaks the OpenAI way, as OpenRouter does. They write, read and draw. They never decide anything:
// whatever comes back is checked by plain code before anybody sees it.
import { pause } from './telegram.js';

export class Brain {
  constructor(base, models, fetcher = fetch) {
    // The gateway's address may or may not already end in /v1, depending on how the connector was made.
    this.base = base.replace(/\/+$/, '').replace(/\/v1$/, '');
    this.models = models;
    this.fetch = fetcher;
    this.spent = 0;
  }

  async ask(model, system, user, { most = 4000, tries = 3, wait = 150_000 } = {}) {
    let last;
    for (let i = 0; i < tries; i++) {
      if (i) await pause(800 * 2 ** i);
      try {
        const r = await this.fetch(`${this.base}/v1/chat/completions`, {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ model, max_tokens: most, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
          signal: AbortSignal.timeout(wait),
        });
        const a = await r.json().catch(() => ({}));
        const said = a.choices?.[0]?.message?.content, text = typeof said === 'string' ? said : '';
        if (r.ok && text) { this.spent += a.usage?.cost ?? 0; return text; }
        last = new Error(`${model}: ${r.status} ${a.error?.message ?? 'empty answer'}`);
        if ([400, 401, 402, 403].includes(r.status)) break; // a 404 can be a busy model, so that one is tried again
      } catch (e) { last = e; }
    }
    throw last;
  }

  async json(...a) { return parse(await this.ask(...a)); }

  /** One picture, as bytes. Null when it can't: a phone with a missing picture is still a phone. */
  async draw(prompt) {
    if (!this.models.painter) return null;
    try {
      const r = await this.fetch(`${this.base}/v1/chat/completions`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ model: this.models.painter, modalities: ['image', 'text'], image_config: { aspect_ratio: '4:3' }, messages: [{ role: 'user', content: prompt }] }),
        signal: AbortSignal.timeout(90_000),
      });
      const a = await r.json();
      this.spent += a.usage?.cost ?? 0;
      const url = a.choices?.[0]?.message?.images?.[0]?.image_url?.url ?? '';
      const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(url);
      return m ? Buffer.from(m[2], 'base64') : null;
    } catch { return null; }
  }
}

/** The first JSON object in an answer, whatever is around it. */
export function parse(text) {
  for (let from = text.indexOf('{'); from >= 0; from = text.indexOf('{', from + 1)) {
    let deep = 0, quoted = false;
    for (let i = from; i < text.length; i++) {
      const c = text[i];
      if (quoted) { if (c === '\\') i++; else if (c === '"') quoted = false; }
      else if (c === '"') quoted = true;
      else if (c === '{') deep++;
      else if (c === '}' && --deep === 0) { try { return JSON.parse(text.slice(from, i + 1)); } catch { break; } }
    }
  }
  throw new Error('no JSON in the answer');
}
