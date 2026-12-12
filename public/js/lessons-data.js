// As 24 lições de inglês (3 níveis × 8), escritas à mão em um arquivo por nível.
// area: 'consultorio' (inglês para o consultório) ou 'diaadia' (inglês do dia a dia).
import { BEGINNER } from './lessons-beginner.js';
import { INTERMEDIATE } from './lessons-intermediate.js';
import { ADVANCED } from './lessons-advanced.js';

export const LESSONS = [...BEGINNER, ...INTERMEDIATE, ...ADVANCED];

// Lições de um nível, na ordem escrita. Nível desconhecido cai no intermediário.
export function lessonsFor(level) {
  const lvl = ['beginner', 'intermediate', 'advanced'].includes(level) ? level : 'intermediate';
  return LESSONS.filter((l) => l.level === lvl);
}
