// Tudo o que fica salvo no navegador desta usuária: perfil, configurações, progresso, histórico e lições criadas.
import { createProgress } from './progress.js';
import { createHistory } from './history.js';
import { createReview } from './review.js';
import { levelOrDefault } from './levels.js';

function safeStorage() {
  try {
    const ls = window.localStorage;
    ls.setItem('sayahh-probe', '1'); ls.removeItem('sayahh-probe');
    return ls;
  } catch {                                  // navegação privada ou bloqueado: segue só na memória
    const mem = new Map();
    return { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
  }
}

export const storage = safeStorage();
export const progress = createProgress(storage);
export const history = createHistory(storage);
export const review = createReview(storage);

const read = (key, fallback) => {
  try { const v = JSON.parse(storage.getItem(key) || 'null'); return v && typeof v === 'object' ? v : fallback; } catch { return fallback; }
};
const write = (key, value) => { try { storage.setItem(key, JSON.stringify(value)); } catch { /* sem espaço */ } };

export const profile = {
  get: () => ({ name: '', level: 'intermediate', goal: 'ambos', ...read('sayahh-profile', {}) }),
  exists: () => Boolean(read('sayahh-profile', null)?.name),
  save(patch) { const next = { ...profile.get(), ...patch }; next.level = levelOrDefault(next.level); write('sayahh-profile', next); return next; },
};

export const settings = {
  get: () => ({ ...read('sayahh-settings', {}) }),
  save(patch) { const next = { ...settings.get(), ...patch }; write('sayahh-settings', next); return next; },
};

// Lições criadas pela IA, por nível.
export const customLessons = {
  list: (level) => (Array.isArray(read('sayahh-custom-lessons', {})[level]) ? read('sayahh-custom-lessons', {})[level] : []),
  add(level, lesson) { const all = read('sayahh-custom-lessons', {}); (all[level] ||= []).push(lesson); write('sayahh-custom-lessons', all); },
};
