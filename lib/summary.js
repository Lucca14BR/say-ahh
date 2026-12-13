// Resumo de uma conversa: limpa o histórico que vem da tela e pede ao Gemini 3 ou 4 expressões novas.
// Funções puras: o servidor é quem chama o Gemini.
import { transcript } from './clinic.js';
import { levelStyle } from './levels.js';

const MAX_MESSAGES = 40;
const MAX_TEXT = 300;
const MAX_EXPRESSIONS = 4;
const MAX_EXPRESSION_CHARS = 120;

// Só fala de verdade: usuária, narrador ou um personagem conhecido. O resto (e o que não é texto) cai fora.
export function cleanHistory(history, validSpeakers) {
  if (!Array.isArray(history)) return [];
  return history
    .filter((m) => m && typeof m === 'object' && typeof m.text === 'string' && m.text.trim()
      && (m.speaker === 'user' || m.speaker === 'narrator' || validSpeakers.includes(m.speaker)))
    .map((m) => ({ speaker: m.speaker, text: m.text.trim().slice(0, MAX_TEXT) }))
    .slice(-MAX_MESSAGES);
}

export function buildSummaryPrompt({ history, characters, level, userLabel = 'Guest' }) {
  const system = [
    'You help a Brazilian dentist, Dr. Patrícia, review an English practice conversation she just had with a family.',
    'Pick 3 or 4 useful English expressions from the conversation that are worth learning: things the family said, or short phrases she could have used.',
    `Each must be natural, complete, at most ${MAX_EXPRESSION_CHARS} characters, and different from the others. "pt" is the natural Brazilian Portuguese translation.`,
    levelStyle(level),
    'Return only JSON: {"expressions": [{"en": "<expression>", "pt": "<translation>"}]}',
  ].join('\n');
  const contents = `Conversation (latest last):\n${transcript(history, characters, userLabel)}\n\nWhich expressions are worth learning?`;
  return { system, contents };
}

// Valida o JSON do Gemini. Lança Error("empty ...") se nada aproveitável (o servidor mostra só as correções).
export function normalizeSummary(raw) {
  const list = raw && typeof raw === 'object' && Array.isArray(raw.expressions) ? raw.expressions : [];
  const seen = new Set();
  const out = [];
  for (const e of list) {
    if (!e || typeof e !== 'object') continue;
    const en = typeof e.en === 'string' ? e.en.trim() : '';
    const pt = typeof e.pt === 'string' ? e.pt.trim() : '';
    if (!en || !pt || en.length > MAX_EXPRESSION_CHARS || pt.length > MAX_EXPRESSION_CHARS) continue;
    const key = en.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ en, pt });
    if (out.length === MAX_EXPRESSIONS) break;
  }
  if (!out.length) throw new Error('empty summary');
  return { expressions: out };
}
