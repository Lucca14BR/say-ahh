# SDD ledger — plan: docs/superpowers/plans/2026-12-13-interface-licoes.md

Base: commit 1487d04 (main). Branch: feature/interface-e-licoes. Projeto sem scripts sdd (executor inline manual).

Pre-flight: tasks 1–5 are independent pure modules; tasks 6–10 consume them (progress, missions, levels, history, summary).

- Ruling: builder-check subagent skipped — o dono aprovou o desenho na conversa ("prossiga") e a revisão final independente continua — custo se errado: uma pergunta de escopo aparece só na construção.
- Ruling: pode-se usar a capivara do Lernly (pedido: "copiar totalmente a interface"; é do próprio dono) — custo se errado: trocar PNGs em public/mascots/.

Task 1: complete — progress.js (XP/nível/sequência/conquistas/ordem por objetivo), tests/progress.test.js 11 ok (RED: módulo ausente; mutação >=25→>=99 reprova).
Task 2: complete — lesson-schema.js, lessons-data.js (15 lições), missions.js; tests/lessons.test.js + missions.test.js 14 ok (mutação listen→phrases[0] reprova).
Task 3: complete — lib/levels.js, lib/home.js (prompt da casa extraído do server), level em clinic/tutor/server, public/js/levels|scenarios|phrases.js; tests/levels.test.js 12 ok (RED: módulo ausente).
Task 4: complete — lib/summary.js, lib/lessons.js, /api/summary, /api/lesson, MIME; tests/summary.test.js 9 ok.
Task 5: complete — public/js/history.js; tests/history.test.js 9 ok. Suíte: 106 → 115.
- Ruling: lição inválida da IA = erro (nada salvo). Ícone da IA fora da lista vira 'sparkles' e área inválida vira 'diaadia' (consertar é melhor que rejeitar por detalhe) — custo se errado: ícone/área genérica numa lição criada.
- Ruling: no nível, a velocidade da voz muda o tom só para personagens com rate ≠ 1 (HTMLAudio não separa os dois) — custo se errado: iniciante ouve a Lily um pouco mais grave.
