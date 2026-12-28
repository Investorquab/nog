// Asks the Sprite which connectors it may use. No keys here either: the gateway adds them on the way out.
export async function connectors(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    const { connections = [] } = await r.json();
    return connections.filter((c) => c.gateway_base_url);
  } catch { return []; }
}

export function find(list, word) {
  const words = (c) => [c.provider, c.name, c.display_name, c.connection_name, c.base_api_url].filter(Boolean).join(' ').toLowerCase();
  return list.find((c) => words(c).includes(word))?.gateway_base_url ?? null;
}
