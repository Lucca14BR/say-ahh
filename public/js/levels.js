// Níveis: nomes na tela e velocidade da voz. O texto que a IA recebe fica em lib/levels.js (servidor).
export const DEFAULT_LEVEL = 'intermediate';

export const LEVELS = [
  { id: 'beginner', label: 'Iniciante', desc: 'Frases curtas e palavras do dia a dia. A voz fala mais devagar.', rate: 0.88 },
  { id: 'intermediate', label: 'Intermediário', desc: 'Inglês natural, com vocabulário comum.', rate: 1 },
  { id: 'advanced', label: 'Avançado', desc: 'Expressões, phrasal verbs e a voz um pouco mais rápida.', rate: 1.06 },
];

export const levelOrDefault = (id) => (LEVELS.some((l) => l.id === id) ? id : DEFAULT_LEVEL);
export const levelLabel = (id) => LEVELS.find((l) => l.id === levelOrDefault(id)).label;

// Ritmo final da fala = o do nível. O áudio dos personagens infantis já chega com o tom subido pelo servidor
// (o que também o deixa mais rápido); o navegador desfaz esse "mais rápido" sem mexer no tom.
export const rateFor = (levelId, pitch = 1) => LEVELS.find((l) => l.id === levelOrDefault(levelId)).rate / pitch;
