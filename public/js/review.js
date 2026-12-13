// Cartões de revisão: as correções do tutor e as expressões novas viram cartões que voltam em dias certos
// (caixas de Leitner). Módulo puro (sem DOM): recebe o "storage" e o relógio, então o Node consegue testar.
const KEY = 'sayahh-review';
const DAY = 24 * 60 * 60 * 1000;
export const INTERVAL_DAYS = [0, 1, 3, 7, 16, 35];   // caixa 0 = rever já; a última caixa volta em 35 dias
export const MAX_CARDS = 200;
const LEARNED_BOX = 3;

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const key = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function cleanCard(c) {
  if (!c || typeof c !== 'object') return null;
  const kind = c.kind === 'expr' ? 'expr' : 'fix';
  const front = str(c.front, 500), back = str(c.back, 500);
  if (!front || !back || typeof c.id !== 'string') return null;
  const box = Math.min(INTERVAL_DAYS.length - 1, Math.max(0, Math.floor(Number(c.box) || 0)));
  return { id: c.id, kind, front, back, tip: str(c.tip, 300), box, due: Number(c.due) || 0, added: Number(c.added) || 0 };
}

export function createReview(storage, now = () => Date.now()) {
  let cards = [];
  let imported = false;
  try {
    const raw = JSON.parse(storage.getItem(KEY) || 'null');
    if (raw && Array.isArray(raw.cards)) cards = raw.cards.map(cleanCard).filter(Boolean);
    imported = Boolean(raw?.imported);
  } catch { cards = []; }

  const persist = () => {
    for (;;) {
      try { storage.setItem(KEY, JSON.stringify({ cards, imported })); return; } catch { /* cheio */ }
      if (cards.length <= 1) return;
      cards.pop();
    }
  };

  function add(kind, front, back, tip) {
    front = str(front, 500); back = str(back, 500);
    if (!front || !back) return false;
    const id = `${kind}:${key(back)}`;
    if (!key(back) || cards.some((c) => c.id === id)) return false;
    cards.unshift({ id, kind, front, back, tip: str(tip, 300), box: 0, due: now(), added: now() });
    if (cards.length > MAX_CARDS) cards.length = MAX_CARDS;
    persist();
    return true;
  }

  return {
    addFix: (c) => add('fix', c?.original, c?.corrected, c?.tip),
    addExpression: (x) => add('expr', x?.pt, x?.en, ''),
    importHistory(sessions) {
      if (imported) return;
      imported = true;
      for (const s of Array.isArray(sessions) ? sessions : []) {
        (s?.corrections || []).forEach((c) => this.addFix(c));
        (s?.expressions || []).forEach((x) => this.addExpression(x));
      }
      persist();
    },
    due: () => cards.filter((c) => c.due <= now()).sort((a, b) => a.due - b.due),
    get: (id) => cards.find((c) => c.id === id) || null,
    grade(id, correct) {
      const c = cards.find((x) => x.id === id);
      if (!c) return false;
      c.box = correct ? Math.min(INTERVAL_DAYS.length - 1, c.box + 1) : 0;
      c.due = correct ? now() + INTERVAL_DAYS[c.box] * DAY : now();
      persist();
      return true;
    },
    stats: () => ({ total: cards.length, due: cards.filter((c) => c.due <= now()).length, learned: cards.filter((c) => c.box >= LEARNED_BOX).length }),
  };
}
