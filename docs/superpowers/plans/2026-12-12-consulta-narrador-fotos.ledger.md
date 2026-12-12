# SDD ledger — plan: docs/superpowers/plans/2026-12-12-consulta-narrador-fotos.md

Executor: inline (native), sessão atual. Pasta não é repositório git: sem worktree, sem branch, sem commits (o plano já diz isso). Registro de progresso = este arquivo.

Pre-flight: Task 1 produz `cleanQuery`, `transcript`, `buildClinicPrompt`, `normalizeClinicTurn`, `startFake`, `startApp`; Tasks 2-3 consomem os helpers; Task 3 consome `cleanQuery`; Task 5 consome Tasks 2-4. Nenhum conflito de nomes visto.

Ruling: sem git → o passo "task-done" dos scripts do skill vira `npm test` + `node --check server.js` registrados aqui — o plano já definia assim — custo se errado: nenhum.
Task 1: complete (tests: npm test → exit 0 — 18 pass, 0 fail; node --check server.js OK; Gemini real: clinic 0.77s, nudge 0.64s, home unchanged)
Task 2: complete (tests: npm test → exit 0 — 19 pass, 0 fail; node --check OK; Deepgram real: aura-2-orion-en HTTP 200, WAV 24 kHz 2.6 s; amostra enviada à Dra. para veto — não ouvi o áudio)
Task 3: Ruling: o host permitido para baixar a imagem nos testes vem de `PEXELS_URL` (hostname dele) em vez de uma env extra — evita uma variável só para teste; em produção PEXELS_URL não existe e vale `images.pexels.com` — custo se errado: nenhum (só afeta testes).
Task 3: Ruling: `fakePexels`/`JPEG` movidos de tests/pexels.test.js para tests/helpers.js para as rotas reaproveitarem — custo: nenhum.
Task 3: complete (tests: npm test → exit 0 — 34 pass, 0 fail; node --check OK; Pexels real: /api/image toothbrush e "open mouth dentist checkup" OK, JPEG servido 200, cache gravado; foto conferida por mim: paciente de boca aberta no dentista)
Task 4: complete (tests: npm test → exit 0 — 44 pass, 0 fail; node --check OK)
Task 5: found+fixed in browser verification: (a) createNudgeTimer default `{set: setTimeout}` threw "Illegal invocation" in the browser (cobrança nunca disparava) — test RED→GREEN `timer: sem relógio injetado...`, suite 45/45; (b) cartão de foto encolhia no chat flex — `flex-shrink:0` em .photo e .narration.
Task 5: verified in pane (tab-14, NUDGE_SECONDS=4, chaves reais): 1 abertura sem fala da família ✓; 2 cobrança 1 e 2, nenhuma 3ª até 50 s ✓; 3 resposta com narração + fala + foto com crédito/links pexels.com target=_blank rel=noopener ✓; 4 mensagem no meio de rodada: máx 1 áudio simultâneo, histórico em ordem ✓; 5 digitando: 0 cobranças em 12 s ✓; 6 sair da conversa: 0 requisições em 10 s ✓; 7 foto 240x185 com legenda ✓; 8 "Visita em casa" e Lily solo inalterados, sem seletor no solo ✓; 9 sem PEXELS_API_KEY: imagesReady false, nenhum /api/image, nenhuma foto, nenhum erro ✓. Não verificado: som (painel não permite ouvir), microfone.
Task 5: complete (tests: npm test → exit 0 — 45 pass, 0 fail)
Final: minor (deferred): as duas cobranças seguidas usam a mesma frase ("Doctor, are you still there?"); poderia variar a segunda.
Final review (fresh reviewer, subagent): Review Focus 1-5 all held. 2 Important found, fixed in one pass:
Final: fixed (1) personagem chamado duas vezes seguidas era trocado por outra voz — test `lastFamilySpeaker: depois de uma mensagem da Dra....` RED (export ausente)→GREEN, suite 46/46; (lib/clinic.js lastFamilySpeaker, usado em server.js)
Final: fixed (2) áudio ainda baixando tocava depois de Parar/Voltar (e fail() da abertura sem guarda) — reproduzido no painel RED (1 áudio após Parar) →GREEN (0 após Parar; 0 após Voltar na abertura; fluxo normal ainda toca), suite 46/46; contador `clinic.session` + `alive()` em playTurn e na abertura. Sem teste automatizado: o código está no HTML inline (sem runner de navegador no projeto).
Final: Ruling: achado 2 verificado só no painel, não por teste automatizado — a lógica vive no script inline de index.html e o projeto não tem runner de navegador; criar um seria escopo novo — se errado, uma regressão futura nesse trecho só aparece à mão.
Final: minor (deferred): 4 contador busy pode ficar subcontado quando rodada velha termina após Parar (sem efeito observado; armNudge é guardado por epoch)
Final: minor (deferred): 5a falha de cobrança (Gemini) pausa a consulta inteira; poderia ser silenciosa
Final: minor (deferred): 5b se o TTS do narrador falha em playTurn, a fala já está no histórico mas nunca foi mostrada
Final: minor (deferred): 6 privacidade da busca de foto só pelo prompt: nomes do elenco/"doctor" não são removidos em normalizeClinicTurn
Final: minor (deferred): 7 asteriscos na narração não são removidos no servidor (client só tira ao falar)
Final: minor (deferred): 8 se /clinic.js não carregar, a consulta abre morta sem mensagem
Final: minor (deferred): 9 Pexels sem timeout nem teto de tamanho; só a 1ª foto é tentada; escrita simultânea do mesmo arquivo
Final: minor (deferred): as duas cobranças seguidas usam a mesma frase
Final: Ruling: revisor não julgou som/voz do narrador, microfone, qualidade real das respostas, estilo — nada disso dá para checar aqui; ficam com a Dra. ouvir e testar — se errado, só aparece no uso real.
Feedback da Dra. (pós-entrega): fotos imprecisas/que mudam sem sentido; nem toda mensagem precisa de narrador. Fixes, TDD, suite 60/60:
- Foto: prompt ancorado na ÚLTIMA mensagem da Dra. (não na fala da família) + lista de fotos já mostradas; servidor descarta busca de assunto repetido (`sameSubject`); `pickPhoto` escolhe a foto cujo alt melhor combina (15 resultados), sem combinação = sem foto.
- Narração: `canNarrate` no servidor (precisa de 2 falas da família depois de uma narração; abertura fixa não conta) + prompt "quase sempre vazia, só ação física pedida pela Dra.".
- `retryIfEmpty`: o Gemini devolveu fala vazia uma vez na verificação; agora tenta de novo uma vez.
Final: Ruling: espaçamento mínimo entre fotos removido (imageGap 3 -> 0) — com a IA restrita a coisas concretas citadas pela Dra. e o filtro de assunto repetido, o espaçamento só barrava fotos certas (ex.: "abrir a boca" logo após o creme dental) — se errado, pode aparecer foto em mensagens seguidas; basta subir CLINIC.imageGap.
Final: Ruling: busca muito específica sem foto que combine fica sem foto (ex.: "soft bristle toothbrush") — preferível a foto errada, que foi a queixa — se errado, parecem poucas fotos.
Verificado com Gemini+Pexels reais: 2 consultas simuladas de 10 mensagens (narração 3/10 e 2/10, só em ações físicas; fotos corretas) e na tela (foto só em "abrir a boca"; lista enviada). Não verificado: som.
