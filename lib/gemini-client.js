// A chave do Gemini precisa vir do Google AI Studio (começa com "AIza"). A chave "AQ.…" do Google Cloud é recusada.
const HOW = 'Crie uma em https://aistudio.google.com/apikey (ela começa com "AIza") e ponha no arquivo .env em GEMINI_API_KEY.';

// Devolve um aviso em português (sem repetir a chave) ou null se a chave parece certa.
export function geminiKeyProblem(key) {
  const k = String(key ?? '');
  if (!k.trim()) return `A chave do Gemini está vazia. ${HOW}`;
  if (/^["']|["']$/.test(k.trim())) return 'A chave do Gemini no .env está entre aspas. Tire as aspas.';
  if (/\s/.test(k.trim())) return 'A chave do Gemini no .env tem espaço no meio. Copie de novo, sem espaços.';
  if (k.trim().startsWith('AQ.')) return `Esta chave é do Google Cloud ("AQ."), e o Gemini a recusa. ${HOW}`;
  return null;
}

// O Gemini recusou a chave (401/403)?
export function isBadGeminiKey(err) {
  if (!err) return false;
  if (err.status === 401 || err.status === 403) return true;
  return /"code":\s*40[13]\b|UNAUTHENTICATED|API key not valid/.test(String(err.message || ''));
}
