// Progresso da aluna: XP, nível, sequência de dias, conquistas. Tudo guardado no navegador.
// Módulo puro (sem DOM): recebe o "storage" e o relógio, então o Node consegue testar.

export const XP_PER_LESSON = 25;
export const XP_PER_SESSION = 15;      // conversa com 3 ou mais mensagens da usuária
export const MIN_MESSAGES_FOR_XP = 3;
export const WORDS_PER_LESSON = 8;
const KEY = 'sayahh-progress';

export const levelOf = (xp) => Math.floor(Math.max(0, Number(xp) || 0) / 100) + 1;

const pad = (n) => String(n).padStart(2, '0');
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Dia anterior de uma chave AAAA-MM-DD (conta em UTC: horário de verão não atrapalha).
function yesterdayKey(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) - 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

// Estudou hoje: mantém, soma 1 se ontem também estudou, ou recomeça em 1.
export function nextStreak({ last, streak, today }) {
  const current = Number.isFinite(Number(streak)) && Number(streak) > 0 ? Math.floor(Number(streak)) : 0;
  if (last === today) return { streak: Math.max(1, current), last: today };
  if (last && last === yesterdayKey(today) && current > 0) return { streak: current + 1, last: today };
  return { streak: 1, last: today };
}

const ACHIEVEMENTS = [
  { id: 'primeiros-passos', title: 'Primeiros passos', desc: 'Conclua sua primeira lição', test: (s) => s.lessonsDone >= 1 },
  { id: 'vocabulario', title: 'Vocabulário', desc: 'Aprenda 25 palavras', test: (s) => s.words >= 25 },
  { id: 'na-consulta', title: 'Na consulta', desc: 'Termine uma conversa', test: (s) => s.sessions >= 1 },
  { id: 'falante', title: 'Falante', desc: 'Envie 10 mensagens', test: (s) => s.messages >= 10 },
  { id: 'foco', title: 'Foco', desc: 'Pratique 7 dias seguidos', test: (s) => s.streak >= 7 },
  { id: 'nivel-3', title: 'Nível 3', desc: 'Alcance 200 XP', test: (s) => s.xp >= 200 },
];

export const achievements = (stats) => ACHIEVEMENTS.map(({ id, title, desc, test }) => ({ id, title, desc, done: Boolean(test(stats)) }));

// O objetivo escolhido no início decide qual área vem primeiro; dentro da área a ordem original é mantida.
export function orderLessons(lessons, goal) {
  if (goal !== 'consultorio' && goal !== 'diaadia') return [...lessons];
  return [...lessons.filter((l) => l.area === goal), ...lessons.filter((l) => l.area !== goal)];
}

const EMPTY = () => ({ xp: 0, streak: 0, last: null, completed: {}, sessions: 0, messages: 0 });

export function createProgress(storage, now = () => new Date()) {
  const load = () => {
    try {
      const raw = JSON.parse(storage.getItem(KEY) || 'null');
      return raw && typeof raw === 'object' ? { ...EMPTY(), ...raw, completed: { ...(raw.completed || {}) } } : EMPTY();
    } catch { return EMPTY(); }
  };
  let state = load();
  // Se o armazenamento estiver cheio ou bloqueado, o app segue funcionando com os dados na memória.
  const save = () => { try { storage.setItem(KEY, JSON.stringify(state)); } catch { /* sem espaço */ } };
  const touch = () => { Object.assign(state, nextStreak({ last: state.last, streak: state.streak, today: dateKey(now()) })); };

  return {
    get: () => ({ ...state }),
    completedIds: (level) => [...(state.completed[level] || [])],
    completeLesson({ level, id }) {
      const done = state.completed[level] || (state.completed[level] = []);
      const first = !done.includes(id);
      if (first) { done.push(id); state.xp += XP_PER_LESSON; }
      touch(); save();
      return { xpGained: first ? XP_PER_LESSON : 0, firstTime: first };
    },
    recordSession({ userMessages }) {
      if (!(userMessages >= 1)) return { xpGained: 0 };
      const gain = userMessages >= MIN_MESSAGES_FOR_XP ? XP_PER_SESSION : 0;
      state.sessions += 1; state.messages += userMessages; state.xp += gain;
      touch(); save();
      return { xpGained: gain };
    },
    stats() {
      const lessonsDone = Object.values(state.completed).reduce((n, ids) => n + ids.length, 0);
      return { lessonsDone, words: lessonsDone * WORDS_PER_LESSON, sessions: state.sessions, messages: state.messages, streak: state.streak, xp: state.xp };
    },
    reset() { state = EMPTY(); save(); },
  };
}
