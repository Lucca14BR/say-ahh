// Sugestão ao vivo: o tutor olha a conversa e propõe 2 ou 3 frases que a Dra. Patrícia poderia dizer agora.
// Funções puras: o servidor é quem chama o Gemini.
import { transcript, currentPatient } from './clinic.js';
import { levelStyle } from './levels.js';

const MAX_SUGGESTIONS = 3;
const MAX_EN = 160;
const MAX_PT = 160;
const MAX_HINT = 80;

export function buildSuggestPrompt({ history, characters, members, scenario, topic, level, mode = 'visit' }) {
  const clinic = scenario === 'clinic';
  const patient = clinic ? currentPatient(history, members, characters) : null;
  const system = [
    'You are a friendly English tutor beside a Brazilian dentist, Dr. Patrícia, who is practicing English in a live role-play.',
    clinic
      ? 'She plays herself, the dentist, and leads the appointment. The family are her patients.'
      : 'She is a guest visiting a family at their home and chats with them.',
    mode === 'phone' ? 'This is a phone call to her clinic: she answers like a receptionist. Suggest phone-style sentences.' : '',
    mode === 'text' ? 'This is a WhatsApp text chat with a patient: suggest short, polite written messages.' : '',
    patient ? `Current patient: ${characters[patient].name}. Suggest things that fit examining this person, and use their name when it helps.` : '',
    topic ? `Scenario: ${String(topic).slice(0, 200)}` : '',
    'Read the conversation and suggest 2 or 3 different things she could say NEXT: a natural reply to what was just said, a useful next step of the appointment or conversation, or a good question.',
    'Each "en" is one short, natural sentence she can say out loud as written. "pt" is its Brazilian Portuguese translation. "hint" is a very short Portuguese note saying what the sentence does (for example "Pergunte sobre dor").',
    levelStyle(level),
    'Keep them different from each other and do not repeat something she already said.',
    'Return only JSON: {"suggestions": [{"en": "<sentence>", "pt": "<translation>", "hint": "<note>"}]}',
  ].filter(Boolean).join('\n');

  const label = clinic ? 'Doctor' : 'Guest';
  const recent = history.slice(-12);
  const contents = recent.length
    ? `Conversation so far (latest last):\n${transcript(recent, characters, label)}\n\nWhat could the ${label} say next?`
    : 'The conversation has not started. Suggest how the Doctor could start.'.replace('Doctor', label);
  return { system, contents };
}

const clip = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

// Valida o JSON do Gemini. Lança Error("empty ...") se não sobrou nenhuma sugestão aproveitável.
export function normalizeSuggestions(raw) {
  const list = raw && typeof raw === 'object' && Array.isArray(raw.suggestions) ? raw.suggestions : [];
  const seen = new Set();
  const out = [];
  for (const s of list) {
    if (!s || typeof s !== 'object') continue;
    const en = clip(s.en, MAX_EN);
    if (!en) continue;
    const key = en.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ en, pt: clip(s.pt, MAX_PT), hint: clip(s.hint, MAX_HINT) });
    if (out.length === MAX_SUGGESTIONS) break;
  }
  if (!out.length) throw new Error('empty suggestions');
  return out;
}
