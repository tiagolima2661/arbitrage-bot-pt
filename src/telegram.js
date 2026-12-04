/** Envio de alertas para o Telegram (Bot API). */
export async function enviarTelegram(cfg, texto, { fetchImpl = fetch } = {}) {
  const { token, chatId } = cfg.telegram;
  if (!token || !chatId) {
    throw new Error('Falta telegram.token e telegram.chatId no config.json (ou TELEGRAM_TOKEN / TELEGRAM_CHAT_ID).');
  }
  const r = await fetchImpl(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: texto,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    }),
  });
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    throw new Error(`Telegram respondeu ${r.status}: ${t.slice(0, 200)}`);
  }
  return true;
}
