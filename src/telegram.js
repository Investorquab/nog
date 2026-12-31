// Telegram, through Fly.io's gateway. The bot's token is in the connector. This program never sees it.
export class Telegram {
  /** `files` is where Telegram keeps voice notes and pictures. It is a connector of its own, because the token sits elsewhere in the address. */
  constructor(base, fetcher = fetch, files = null) { this.base = base.replace(/\/+$/, ''); this.fetch = fetcher; this.files = files?.replace(/\/+$/, '') ?? null; this.tag = ''; }
  /** The same Telegram, for one group. Its buttons say which group they belong to. */
  room(tag) { return Object.assign(Object.create(this), { tag }); }

  async call(method, body = {}) {
    for (let i = 0; ; i++) {
      let r, answer;
      try {
        r = await this.fetch(`${this.base}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
        answer = await r.json().catch(() => ({}));
      } catch (e) {
        // A message that may have been delivered is not sent twice.
        if (i < 2 && e.cause?.code === 'ECONNREFUSED') { await pause(500 * 2 ** i); continue; }
        throw new TelegramError(method, 0, e.message);
      }
      if (answer.ok) return answer.result;
      const wait = answer.parameters?.retry_after;
      if (r.status === 429 && i < 3 && wait <= 30) { await pause(wait * 1000); continue; }
      throw new TelegramError(method, answer.error_code ?? r.status, answer.description ?? 'no answer');
    }
  }

  me() { return this.call('getMe'); }
  /** `buttons` is a list of rows. A button is [text, address] or [text, { data }]. */
  say(chat, text, buttons, reply) {
    return this.call('sendMessage', {
      chat_id: chat, text, link_preview_options: { is_disabled: true },
      ...(buttons?.length ? { reply_markup: keys(buttons, this.tag) } : {}),
      ...(reply ? { reply_parameters: { message_id: reply, allow_sending_without_reply: true } } : {}),
    });
  }
  edit(chat, message, text, buttons) {
    return this.call('editMessageText', { chat_id: chat, message_id: message, text, reply_markup: keys(buttons ?? [], this.tag) });
  }
  typing(chat) { return this.call('sendChatAction', { chat_id: chat, action: 'typing' }).catch(() => {}); }
  answer(id, text) { return this.call('answerCallbackQuery', { callback_query_id: id, ...(text ? { text } : {}) }).catch(() => {}); }
  photo(chat, bytes, caption, reply) { return this.send('sendPhoto', chat, 'photo', new Blob([bytes]), 'nog.png', caption, reply); }
  /** Something you can play in the chat. */
  voice(chat, bytes, caption) { return this.send('sendVoice', chat, 'voice', new Blob([bytes], { type: 'audio/mpeg' }), 'message.mp3', caption); }
  async send(method, chat, what, blob, name, caption, reply) {
    const f = new FormData();
    f.set('chat_id', String(chat)); f.set('caption', caption);
    if (reply) f.set('reply_parameters', JSON.stringify({ message_id: reply, allow_sending_without_reply: true }));
    f.set(what, blob, name);
    const r = await this.fetch(`${this.base}/${method}`, { method: 'POST', body: f, signal: AbortSignal.timeout(40_000) }), a = await r.json().catch(() => ({}));
    if (!a.ok) throw new TelegramError(method, a.error_code ?? r.status, a.description ?? 'no answer');
    return a.result;
  }
  /** Something somebody sent, as bytes. Up to 3 MB. */
  async file(id) {
    const { file_path: at, file_size: size } = await this.call('getFile', { file_id: id });
    if (!/^[\w./-]+$/.test(at ?? '') || at.includes('..') || size > 3_000_000) throw new Error('not a file he can open');
    const r = await this.fetch(`${this.files}/${at}`, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error(`file: ${r.status}`);
    const b = Buffer.from(await r.arrayBuffer());
    if (b.length > 3_000_000) throw new Error('too big');
    return b;
  }
  /** Is he an admin there? Then Telegram lets him hear everything. */
  async boss(group) { try { this.id ??= (await this.me()).id; return (await this.call('getChatMember', { chat_id: group, user_id: this.id })).status === 'administrator'; } catch { return false; } }
  async inGroup(group, user) {
    try {
      const m = await this.call('getChatMember', { chat_id: group, user_id: user });
      return ['creator', 'administrator', 'member'].includes(m.status) || (m.status === 'restricted' && m.is_member === true);
    } catch { return false; }
  }
}

export class TelegramError extends Error {
  constructor(method, code, what) { super(`${method}: ${code} ${what}`); this.code = code; this.what = what; }
  /** They blocked the bot, or left. */
  get lost() { return this.code === 403; }
}

const keys = (rows, tag) => ({ inline_keyboard: rows.map((row) => row.map(([text, to]) => (typeof to === 'string' ? { text, url: to } : { text, callback_data: tag ? `${tag}|${to.data}` : to.data }))) });
export const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
