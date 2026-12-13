// Mensagens sobre a chave do Gemini (GEMINI_API_KEY). Nunca repetem a chave.
const HOW = 'Crie uma nova em https://aistudio.google.com/apikey e ponha no arquivo .env em GEMINI_API_KEY (nunca no .env.example).';

// O Gemini respondeu 401/403: a chave é inválida ou foi desativada (o Google desativa chaves que aparecem em lugar público, como o GitHub).
export function rejectedKeyMessage() {
  return `O Gemini recusou a chave: ela está errada ou foi desativada (o Google desativa chaves que aparecem no GitHub). ${HOW} Depois reinicie o app.`;
}

// Devolve um aviso em português (sem repetir a chave) ou null se a chave parece certa.
export function geminiKeyProblem(key) {
  const k = String(key ?? '');
  if (!k.trim()) return `A chave do Gemini está vazia. ${HOW}`;
  if (/^["']|["']$/.test(k.trim())) return 'A chave do Gemini no .env está entre aspas. Tire as aspas.';
  if (/\s/.test(k.trim())) return 'A chave do Gemini no .env tem espaço no meio. Copie de novo, sem espaços.';
  return null;
}

// O Gemini recusou a chave (401/403)?
export function isBadGeminiKey(err) {
  if (!err) return false;
  if (err.status === 401 || err.status === 403) return true;
  return /"code":\s*40[13]\b|UNAUTHENTICATED|API key not valid/.test(String(err.message || ''));
}
