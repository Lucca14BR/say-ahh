// Conversa com o servidor local.
export async function post(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  let data = {};
  try { data = await res.json(); } catch { /* resposta sem corpo */ }
  if (!res.ok) throw new Error(data.error || 'Erro desconhecido');
  return data;
}

export const getConfig = async () => (await fetch('/api/config')).json();
