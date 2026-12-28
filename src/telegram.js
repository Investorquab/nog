// Telegram, through Fly.io's gateway. The bot's token is in the connector. This program never sees it.
export class Telegram {
  constructor(base, fetcher = fetch) { this.base = base.replace(/\/+$/, ''); this.fetch = fetcher; }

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
      ...(buttons?.length ? { reply_markup: keys(buttons) } : {}),
      ...(reply ? { reply_parameters: { message_id: reply, allow_sending_without_reply: true } } : {}),
    });
  }
  edit(chat, message, text, buttons) {
    return this.call('editMessageText', { chat_id: chat, message_id: message, text, reply_markup: keys(buttons ?? []) });
  }
  typing(chat) { return this.call('sendChatAction', { chat_id: chat, action: 'typing' }).catch(() => {}); }
  answer(id, text) { return this.call('answerCallbackQuery', { callback_query_id: id, ...(text ? { text } : {}) }).catch(() => {}); }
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

const keys = (rows) => ({ inline_keyboard: rows.map((row) => row.map(([text, to]) => (typeof to === 'string' ? { text, url: to } : { text, callback_data: to.data }))) });
export const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
