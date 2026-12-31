// Deepgram, through Fly.io's gateway. It reads out the message somebody left on a lost phone, and it writes down
// the voice notes people send. The key is in the connector. Every request asks them not to keep what is in it.
const VOICES = {
  woman: ['aura-2-pandora-en', 'aura-2-theia-en', 'aura-2-athena-en', 'aura-2-amalthea-en'],
  man: ['aura-2-draco-en', 'aura-2-hyperion-en', 'aura-2-atlas-en'],
};
const RATE = 48_000;    // bits a second. Plenty for a voicemail
const SAYS = 120, HEARS = 200; // in a day, everybody together

export class Voice {
  constructor(base, store, fetcher = fetch) { this.base = base.replace(/\/+$/, '').replace(/\/v1$/, ''); this.s = store; this.fetch = fetcher; }

  room(what, most) {
    const day = new Date().toISOString().slice(0, 10), k = `voice:${what}:${day}`, n = this.s.get(k) ?? 0;
    if (n >= most) return false;
    this.s.run('delete from kv where k like ? and k <> ?', `voice:${what}:%`, k);
    this.s.set(k, n + 1);
    return true;
  }

  /** A few sentences as sound. Null when it can't: the words are on the phone anyway. */
  async speak(text, who = 'woman') {
    const list = VOICES[who] ?? VOICES.woman;
    if (!text || !this.room('says', SAYS)) return null;
    const q = new URLSearchParams({ model: list[Math.floor(Math.random() * list.length)], encoding: 'mp3', bit_rate: RATE, mip_opt_out: true });
    let short = null;
    for (let i = 0; i < 2; i++) try {
      const r = await this.fetch(`${this.base}/v1/speak?${q}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(25_000) });
      const b = Buffer.from(await r.arrayBuffer());
      if (r.ok && /^audio\//.test(r.headers.get('content-type') ?? '') && b.length > 500 && b.length < 900_000) {
        const said = { bytes: b, secs: Math.max(1, Math.round((b.length * 8) / RATE)) };
        if (short || await this.whole(b, text)) return said;
        short = said;
      } else if (r.status < 500 && r.status !== 429) return short;
    } catch { /* once more */ }
    return short;
  }

  /** Now and then it leaves out the last sentence, and that is where the joke is. So he listens to it, and says it once more if the end is missing. */
  async whole(bytes, text) {
    const plain = (t) => t.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [], end = plain(text).slice(-6);
    try {
      const r = await this.fetch(`${this.base}/v1/listen?${new URLSearchParams({ model: 'nova-3', language: 'en', mip_opt_out: true })}`, { method: 'POST', headers: { 'content-type': 'audio/mpeg' }, body: bytes, signal: AbortSignal.timeout(15_000) });
      if (!r.ok) return true;
      const heard = plain((await r.json()).results?.channels?.[0]?.alternatives?.[0]?.transcript ?? '').slice(-8);
      return end.filter((w) => heard.includes(w)).length >= end.length / 2;
    } catch { return true; }
  }

  /** A voice note, as words. It helps to know the names people are likely to say. */
  async hear(bytes, names = []) {
    if (!this.room('hears', HEARS)) return null;
    const q = new URLSearchParams({ model: 'nova-3', language: 'multi', smart_format: true, mip_opt_out: true });
    for (const n of names.slice(0, 30)) q.append('keyterm', n);
    const r = await this.fetch(`${this.base}/v1/listen?${q}`, { method: 'POST', headers: { 'content-type': 'audio/ogg' }, body: bytes, signal: AbortSignal.timeout(30_000) });
    if (!r.ok) throw new Error(`voice: ${r.status}`);
    const said = (await r.json()).results?.channels?.[0]?.alternatives?.[0]?.transcript;
    return typeof said === 'string' && said.trim() ? said.replace(/\s+/g, ' ').trim().slice(0, 500) : null;
  }
}
