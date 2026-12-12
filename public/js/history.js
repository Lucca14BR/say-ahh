// Histórico: guarda no navegador a conversa inteira (falas, narração, fotos, correções do tutor e o resumo).
// Módulo puro (sem DOM): recebe o "storage" e o relógio, então o Node consegue testar.
const KEY = 'sayahh-history';
export const MAX_SESSIONS = 40;

const str = (v, max = 1000) => (typeof v === 'string' ? v.slice(0, max) : '');

function cleanPhoto(p) {
  if (!p || typeof p !== 'object' || !str(p.url)) return undefined;
  return { url: str(p.url), alt: str(p.alt, 200), photographer: str(p.photographer, 100), photographerUrl: str(p.photographerUrl, 300) };
}

function cleanSession(s) {
  return {
    title: str(s.title, 120) || 'Conversa',
    scenario: str(s.scenario, 20),
    level: str(s.level, 20),
    userMessages: Number(s.userMessages) || 0,
    entries: (Array.isArray(s.entries) ? s.entries : []).map((e) => {
      const entry = { speaker: str(e?.speaker, 20), text: str(e?.text) };
      const photo = cleanPhoto(e?.photo);
      return photo ? { ...entry, photo } : entry;
    }),
    corrections: (Array.isArray(s.corrections) ? s.corrections : []).map((c) => ({ original: str(c?.original, 500), corrected: str(c?.corrected, 500), tip: str(c?.tip, 300) })),
    expressions: (Array.isArray(s.expressions) ? s.expressions : []).map((x) => ({ en: str(x?.en, 200), pt: str(x?.pt, 200) })),
  };
}

export function createHistory(storage, now = () => Date.now()) {
  let sessions = [];                       // da mais recente para a mais antiga
  try {
    const raw = JSON.parse(storage.getItem(KEY) || '[]');
    if (Array.isArray(raw)) sessions = raw.filter((s) => s && typeof s.id === 'string');
  } catch { sessions = []; }

  // Se o armazenamento estiver cheio, descarta a conversa mais antiga e tenta de novo. Nunca derruba o app.
  function persist() {
    for (;;) {
      try { storage.setItem(KEY, JSON.stringify(sessions)); return true; } catch { /* cheio */ }
      if (sessions.length <= 1) return false;
      sessions.pop();
    }
  }

  return {
    save(session) {
      const t = now();
      const saved = { id: `${t}-${Math.random().toString(36).slice(2, 7)}`, savedAt: t, ...cleanSession(session) };
      sessions.unshift(saved);
      if (sessions.length > MAX_SESSIONS) sessions.length = MAX_SESSIONS;
      const persisted = persist();
      if (!persisted && !sessions.some((s) => s.id === saved.id)) sessions.unshift(saved);   // fica só na memória
      return { ...saved, persisted };
    },
    list: () => sessions.map((s) => ({
      id: s.id, title: s.title, savedAt: s.savedAt, scenario: s.scenario, level: s.level, userMessages: s.userMessages, corrections: s.corrections.length,
    })),
    get: (id) => sessions.find((s) => s.id === id) || null,
    update(id, patch) {
      const s = sessions.find((x) => x.id === id);
      if (!s) return false;
      Object.assign(s, cleanSession({ ...s, ...patch }), { id: s.id, savedAt: s.savedAt });
      persist();
      return true;
    },
    remove(id) {
      const before = sessions.length;
      sessions = sessions.filter((s) => s.id !== id);
      if (sessions.length === before) return false;
      persist();
      return true;
    },
  };
}
