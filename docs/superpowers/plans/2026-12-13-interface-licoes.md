# Interface, lições e histórico: plano

> Para executar com superpowers:executing-plans (inline, TDD nas regras; telas verificadas no navegador).

**Spec:** `docs/2026-12-13-interface-licoes-design.md`
**Stack:** Node 24 (http puro), ES modules, `node:test`, HTML/CSS/JS sem build. Gemini (texto), Deepgram (voz), Pexels (fotos).

## Global Constraints
- Chaves só no `.env`; nunca em arquivo versionado; nada de chamar Gemini/Deepgram nos testes (usar fakes).
- Textos da IA e das lições entram na tela com `textContent`.
- Módulos puros em `public/js/*.js` (ESM, sem DOM, com `storage` injetável) para o Node testar.
- Não alterar as regras da consulta (`lib/clinic.js`, `public/clinic.js`) além de aceitar `level`.
- Suíte atual: 60 testes verdes; só pode crescer.

## Review Focus
- Streak: virada de dia, pular dias, mesmo dia duas vezes.
- Missão: resposta certa nunca é a única frase longa; sem opções repetidas; lição com dados inválidos não quebra a tela.
- Fala: pontuação/maiúsculas/apóstrofos não reprovam; vazio reprova.
- Histórico: localStorage cheio ou JSON corrompido não derruba o app; limite de 40.
- Parar sem nenhuma mensagem da usuária não cria resumo nem entrada no histórico.
- Level inválido no servidor cai em "intermediate".

## Tarefas
1. **progress.js** (xp, nível, sequência, conquistas, ordenação por objetivo). Teste: `tests/progress.test.js`.
2. **lessons-data.js + lesson-schema.js + missions.js** (15 lições; `validateLesson`; `buildMission`; `speechMatches`). Teste: `tests/lessons.test.js`, `tests/missions.test.js`.
3. **levels.js, scenarios.js, phrases.js + servidor com `level`** (prompt de casa, consulta e tutor; `/api/config` lista os níveis). Teste: `tests/levels.test.js`, ajustes em `tests/routes.test.js`.
4. **lib/summary.js, lib/lessons.js + `/api/summary`, `/api/lesson`** (prompts, normalização, validações 400). Teste: `tests/summary.test.js`.
5. **history.js** (guardar/listar/apagar conversas, limite 40, storage corrompido). Teste: `tests/history.test.js`.
6. **Casca nova**: `public/css/app.css`, `public/icons.svg`, `public/mascots/`, onboarding, barra lateral/abas, Início, Perfil. (navegador)
7. **Lições e missões** na tela (trilha, detalhe, missão, resultado, XP). (navegador)
8. **Conversa na casca nova**: contatos + conversa, cenários, nível, frases. (navegador + suíte)
9. **Resumo e Histórico** na tela. (navegador)
10. **Criar lição com IA**. (navegador, servidor com fake)
11. **Fechamento**: PLANO atualizado, revisão independente, ledger, commit(s).

### Interfaces (resumo)
- `progress.js`: `levelOf(xp)`, `nextStreak({last, streak, today})`, `achievements(stats)`, `orderLessons(lessons, goal)`.
- `missions.js`: `buildMission(lesson, rng)` → passos `{type:'learn'|'choose'|'listen'|'speak'|'dialogue', ...}`; `speechMatches(expected, heard)`.
- `levels.js`: `LEVELS`, `levelOrDefault(id)`, `rateFor(levelId, charRate)`.
- `history.js`: `createHistory(storage)` → `{ save(session), list(), get(id), remove(id) }`.
- Servidor: `POST /api/line|/api/tutor` aceitam `level`; `POST /api/summary {history, level}` → `{expressions:[{en,pt}]}`; `POST /api/lesson {topic, level}` → `{lesson}`.
