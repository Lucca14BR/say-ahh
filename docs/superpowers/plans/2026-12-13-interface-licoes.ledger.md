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

Task 6-10: complete — interface (index.html, base.css/app.css, 20 módulos em public/js), verificada no painel 1280x800 e 375x812 com respostas de IA simuladas (sem console errors). Suíte 115/115.
- Ruling: missão só conclui (XP, desbloqueio) com >=60% — custo se errado: quem acerta 50% precisa repetir.
- Ruling: passo de fala pulado sai do total avaliado — custo se errado: nota ligeiramente mais alta sem microfone.
- Ruling: XP/contagem da conversa só na primeira vez que ela é encerrada; encerrar de novo atualiza o mesmo registro do histórico — custo se errado: conversa longa retomada não rende XP extra.
- Ruling: o histórico guarda o log completo (com fotos); ao servidor só vai {speaker,text} — custo se errado: nenhum dado extra sai do navegador.
- Ruling: lições da IA entram depois das fixas — custo se errado: a Dra. precisa terminar as fixas antes de abrir a criada.
- Ruling: sem Deepgram, "ouvir" usa a voz do navegador (speechSynthesis) — custo se errado: voz diferente da família.
- Ruling: painel opaco e centralizado na missão (falha do Lernly) e fontes maiores — custo se errado: visual levemente diferente do Lernly.

Final review: subagente (modelo mais capaz), 23 achados. Corrigidos (Crítico/Importante 1–9), conferidos no painel com respostas simuladas (sem testes unitários: a tela não tem harness de DOM):
- Final: fixed 1 laço da casa sem identificador (troca de contato misturava conversas) — `loop` por conversa; verificado: a fala pendente da família A não entra na B.
- Final: fixed 2 resposta durante a fala da pessoa ficava sem réplica — a pessoa para e responde; verificado: a réplica chega e o histórico enviado tem a mensagem da usuária.
- Final: fixed 3 gravação do mic sobrevivia a Parar/troca — `micGen` descarta.
- Final: fixed 4 busca de contatos não escondia (hidden vs display) — `[hidden]{display:none!important}`; verificado ("lily" 3+1, "xyz" 0).
- Final: fixed 5 XP/contagem da conversa só quando há ≥3 mensagens (antes contava com 1–2 e travava) — Ruling: conversas com menos de 3 mensagens não contam como "conversa" nem na conquista — custo se errado: conversa curta não conta.
- Final: fixed 6 microfone da missão após o feedback (nota >100%, painéis duplicados) — verificado: 1 painel.
- Final: fixed 7 conversa individual no desktop sem como encerrar — botão "Encerrar" abre o resumo.
- Final: fixed 8 sem Deepgram a conversa quebrava — segue só em texto com pausa de leitura; verificado: 0 chamadas /api/speak, sem erro.
- Final: fixed 9 foco/acessibilidade — telas escondidas e fundo da missão/onboarding ficam `inert`, foco vai e volta, rótulos nos campos, Esc fecha as frases, `role=status` no feedback; `playWav` resolve ao pausar (achado 20).
Final: minor (deferred): 10 busca global abre lição bloqueada; 11 startChat não sai da conversa aberta (celular); 12 atalhos do Início param no detalhe da lição; 13 "Ouvir" da lição continua após fechar a missão e a cobrança ignora o áudio do tutor; 14 Enter duplo cria duas lições da IA; 15 resumo manda só os últimos 40 do log (pode ficar sem fala da usuária); 16 "tutor desligado" no histórico usa a configuração atual; 17 continuar uma conversa apagada do histórico não salva mais; 18 Configurações com servidor fora do ar dá TypeError; 19 resto da acessibilidade (aria-pressed, listbox da busca, aria-labelledby, Esc fora das frases); 21 lições da IA do localStorage não revalidadas; 22 salvar configurações no detalhe do histórico volta à lista; 23 corrida do microfone dentro de uma lição ao tocar duas vezes no pedido de permissão (parcialmente tratada).

- Ruling: mascote trocado pela capivara dentista (folha gerada pelo dono no GPT, guardada em design/mascote-capivara-dentista-folha.webp); poses recortadas da folha (1254 px) e ampliadas 1,5x — custo se errado: um pouco menos nítidas que as do Lernly; gerar poses individuais em alta resolução melhora.
