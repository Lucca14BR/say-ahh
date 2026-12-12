# Consulta no consultório (narrador + fotos) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar o cenário "Consulta no consultório" às famílias do Say Ahh: a família espera a Dra. falar, cobra com frase curta se ela demora, um narrador com voz própria descreve ações e fotos do Pexels ilustram a cena.

**Architecture:** O servidor continua um `http` puro. A lógica nova e testável vai para módulos pequenos: `lib/clinic.js` (prompt e validação do "diretor" do consultório), `lib/pexels.js` (busca, download e cache de fotos) e `public/clinic.js` (regras puras da tela: rodada, cobrança, intervalo de fotos). `server.js` só liga as rotas; `public/index.html` ganha seletor de cenário, narração, cartão de foto e um laço de consulta separado do laço de "Visita em casa", que não muda.

**Tech Stack:** Node 24 (`node:test` embutido, sem dependência nova), Gemini (texto), Deepgram (voz), Pexels (fotos), HTML/JS sem framework.

**Spec:** `docs/2026-12-12-consulta-narrador-fotos-design.md` (ler junto; as seções citadas abaixo como "§" são dele).

## Global Constraints

- Sem repositório git: **não há passo de commit**. Cada tarefa termina com `npm test` e `node --check server.js`. Nunca publicar nada.
- Chaves só no `.env` (ignorado pelo git). **Nunca imprimir valor de chave**; testes de integração sobem o servidor com ambiente próprio, sem chaves reais.
- Sem dependência nova: só `node:test`, `node:http`, `node:fs`, `fetch` nativos.
- "Visita em casa" e contatos individuais ficam **idênticos** ao de hoje.
- Cenário `clinic` só para presets `kind: 'family'`.
- Valores fixos: espera de cobrança **25 s** (`NUDGE_SECONDS`, padrão 25); no máximo **2** cobranças seguidas; rodada de até **2** falas; foto só com **≥ 2** falas da família desde a última (valor inicial do contador: 2); fala até **20** palavras; narração até **12** palavras (o servidor descarta acima de **15**); busca Pexels `per_page=5`, `orientation=landscape`, cabeçalho `Authorization` com a chave crua; baixa `src.large` só de `images.pexels.com`; cache de busca **24 h** em memória; cache de arquivos `cache/images/<id>.jpg` com no máximo **100** arquivos; cartão de foto com largura máxima **240 px**.
- Textos exatos: abertura `* {nomes} sit down in the clinic and wait for the doctor. *` (nomes: "Mark and Lily", "Emma, Mark and Lily"); tema padrão `a routine dental checkup`; legenda `Photo by {fotógrafo} · Pexels`; nas configurações `Fotos fornecidas por Pexels`; links do Pexels só se começarem com `https://www.pexels.com/`; `.env.example` ganha `PEXELS_API_KEY=cole_sua_chave_do_pexels_aqui`.
- Texto vindo da IA ou do Pexels entra na tela só por `textContent`/`setAttribute`, nunca como HTML.

## Review Focus

1. Gemini devolve JSON sem `line`, vazio ou que não é objeto → erro tratado como hoje (balão de erro), nunca fala vazia. (Task 1)
2. A Dra. escreve no meio de uma rodada ou enquanto a família fala → fala já pedida é descartada, o áudio atual termina, nova rodada começa. (Task 5)
3. Pexels sem resultado, com erro HTTP (429), com host de imagem inesperado ou resposta que não é imagem → nenhuma foto, conversa segue. (Task 3)
4. Busca ou caminho hostil (`q` com `../`, símbolos, 5 000 caracteres; `/img/..%2F.env`) → limpo ou 404, nunca lê fora do cache. (Task 3)
5. Sair da conversa ou pausar com o contador de cobrança armado → nenhuma cobrança dispara depois. (Tasks 4 e 5)

---

### Task 1: Diretor do consultório (lib/clinic.js) + rota `/api/line`

**Files:**
- Create: `lib/clinic.js`, `lib/pexels.js` (só `cleanQuery` por enquanto), `tests/clinic.test.js`, `tests/helpers.js`, `tests/routes.test.js`
- Modify: `server.js` (`transcript`, `pickNextLine` mantêm o comportamento; nova `pickClinicLine`; `handleLine`), `package.json` (script `test`)

**Interfaces:**
- Produces:
  - `cleanQuery(q: unknown): string` em `lib/pexels.js`: minúsculas, tudo fora de `[a-z0-9 -]` vira espaço, espaços colapsados, corta em 60 caracteres; `''` se nada sobra ou se não for string.
  - `transcript(history: {speaker:string,text:string}[], characters: object, userLabel = 'Guest'): string` em `lib/clinic.js`. Linhas: personagem → `"Emma: Hi"`; `narrator` → `"[Narrator]: ..."`; `user` → `"{userLabel}: ..."`. `server.js` passa a usar esta função (o texto gerado para "Visita em casa" não muda).
  - `buildClinicPrompt({members, characters, history, topic, nudge, withImages}): {system: string, contents: string}`
  - `normalizeClinicTurn(raw: unknown, {members, lastSpeaker, withImages, nudge}): {speaker, line, narration, image, done}`; lança `Error` com "empty" na mensagem se `raw` não é objeto ou `line` fica vazio.
  - `tests/helpers.js`: `startFake(handler): Promise<{url, stop()}>` (servidor `node:http` numa porta livre) e `startApp(env): Promise<{base, stop()}>` (sobe `node server.js` com `PORT` livre, ambiente = `process.env` sem `GEMINI_API_KEY`/`DEEPGRAM_*`/`PEXELS_*`, mais `GEMINI_API_KEY=test-key` e o `env` recebido; espera `GET /api/config` responder 200, até 5 s; `stop()` mata só esse processo filho).

- [ ] **Step 1: Escrever `tests/clinic.test.js` (falhando).** Elenco de teste: `CHARS = {emma:{name:'Emma',role:'mãe',personality:'p1'}, mark:{name:'Mark',role:'pai',personality:'p2'}, lily:{name:'Lily',role:'filha',personality:'p3'}}`, `members = ['emma','mark','lily']`. Testes e asserções:
  - `transcript` com `[{emma,'Hi'},{narrator,'Lily smiles.'},{user,'Open wide'}]` e `userLabel='Doctor'` é exatamente `'Emma: Hi\n[Narrator]: Lily smiles.\nDoctor: Open wide'`; sem `userLabel`, a última linha usa `Guest`.
  - Prompt: tema vazio → `system` casa `/a routine dental checkup/`; tema `'10-year-old who skips brushing'` aparece no `system`; tema de 300 `x` não deixa `'x'.repeat(201)` no texto; `withImages:false` → `system` **não** casa `/"image"/`; `withImages:true` casa; `nudge:true` → `system+contents` casa `/still there/i`; o `system` cita `Doctor`, `max 12 words` e `max 20 words`; `contents` usa só as últimas 16 entradas do histórico.
  - `normalizeClinicTurn` com `ctx = {members, lastSpeaker:null, withImages:true, nudge:false}`: entrada `{speaker:'mark',line:' Hello, Doctor! ',narration:'Mark waves.',image:'Dentist chair!!',done:true}` → `{speaker:'mark',line:'Hello, Doctor!',narration:'Mark waves.',image:'dentist chair',done:true}`; speaker desconhecido → `members[0]`; `speaker` igual a `lastSpeaker` → outro membro (também com só 2 membros `['mark','lily']`); `done` ausente → `false`; `withImages:false` → `image:''`; `nudge:true` → `narration:''`, `image:''`, `done:true`; narração de 16 palavras → `''`; `line` vazio, `null` e string → lançam `/empty/i`.
- [ ] **Step 2: Rodar e ver falhar.** `npm test` (antes, em `package.json`: `"test": "node --test \"tests/*.test.js\""`). Esperado: falha por módulo inexistente.
- [ ] **Step 3: Implementar `lib/pexels.js` (`cleanQuery`) e `lib/clinic.js`** com as interfaces acima. O prompt do consultório (§5.3) deve dizer, em inglês: a família é paciente/visita e não conduz nem muda de assunto; chama a Dra. de "Doctor"; responde e obedece o que ela pede; crianças agem como crianças; fala curta; nunca cumprimenta de novo; adulto responde pelas crianças quando ela não cita ninguém pelo nome; quem ela cita responde; narração só de ação física de um membro da família, nunca da Dra.; `done:true` quando a fala é a última da rodada; com `nudge`, um membro pergunta em até 8 palavras se o médico ainda está ali (frase contendo "still there"), sem narração nem imagem; campo `image` só quando `withImages`, sempre com contexto odontológico, sem nomes nem texto da Dra. `normalizeClinicTurn` limpa `image` com `cleanQuery`.
- [ ] **Step 4: Rodar e ver passar.** `npm test` → `clinic.test.js` verde.
- [ ] **Step 5: Escrever `tests/helpers.js` e `tests/routes.test.js` (falhando).** Casos que não chamam o Gemini: `POST /api/line {family:'solo-emma', scenario:'clinic', history:[]}` → 400 com `error` casando `/família/i`. Nenhum teste automático chama o Gemini (o caminho "home" com `scenario` desconhecido é conferido no Step 8 e na Task 5).
- [ ] **Step 6: Em `server.js`:** importar `transcript` de `lib/clinic.js` (apagar a cópia local, o `pickNextLine` passa `CHARACTERS`); criar `pickClinicLine(members, history, {topic, nudge, withImages}, model)` (monta com `buildClinicPrompt`, chama `ai.models.generateContent` como `pickNextLine`, `responseMimeType:'application/json'`, `LOW_THINKING`, valida com `normalizeClinicTurn`; `lastSpeaker` = última entrada do histórico cujo speaker é id do elenco); em `handleLine`, se `scenario === 'clinic'`: preset precisa ser `kind:'family'` (senão 400 `'A consulta só existe para famílias.'`), `topic` cortado em 200 caracteres, `nudge` booleano, `withImages = PEXELS_ON` (por enquanto `false` fixo; a Task 3 liga), resposta `{speaker,name,line,narration,image,done}`; qualquer outro valor de `scenario` segue o caminho atual sem mudança.
- [ ] **Step 7: Rodar `npm test` e `node --check server.js`.** Esperado: tudo verde.
- [ ] **Step 8: Teste real com o Gemini (manual).** `PORT=3108 node --env-file-if-exists=.env server.js` em segundo plano; `POST /api/line` com `family:'mae-pai-filho-filha'`, `scenario:'clinic'`, `history:[{speaker:'user',text:'Open your mouth, please.'}]` → JSON com `speaker` do elenco, `line` não vazio. Repetir com `nudge:true` → `narration:''`, `done:true`. Parar o servidor pelo PID.

### Task 2: Voz do narrador

**Files:**
- Modify: `server.js` (`NARRATOR_VOICE`, `handleSpeak`, `/api/config`)
- Test: `tests/routes.test.js`

**Interfaces:**
- Consumes: `startApp`, `startFake` (Task 1).
- Produces: `POST /api/speak {speaker:'narrator', text}` → `{audio}` igual ao do tutor; `GET /api/config` ganha `narratorRate: number` (1).

- [ ] **Step 1: Teste (falhando).** Com `startFake` imitando o Deepgram (devolve alguns bytes e guarda `req.url`) e `startApp({DEEPGRAM_API_KEY:'dg-test', DEEPGRAM_URL: fake.url})`: `POST /api/speak {speaker:'narrator', text:'Lily smiles.'}` → 200, `audio` é string não vazia, e a URL vista pelo falso contém `model=aura-2-orion-en`; `{speaker:'nobody',text:'x'}` → 400; `/api/config` tem `narratorRate === 1`.
- [ ] **Step 2: Rodar e ver falhar.** `npm test`.
- [ ] **Step 3: Implementar.** `const NARRATOR_VOICE = { voice: 'aura-2-orion-en', rate: 1 }`; em `handleSpeak`, `speaker === 'narrator'` usa essa voz; `/api/config` expõe `narratorRate`.
- [ ] **Step 4: Rodar `npm test` e `node --check server.js`.** Verde.
- [ ] **Step 5: Conferir a voz de verdade (manual).** Com a chave real, `POST /api/speak` do narrador → HTTP 200 e WAV válido. Se `aura-2-orion-en` não existir, trocar por `aura-2-atlas-en` na constante e no teste. Confirmar que a voz não é igual à de nenhum personagem nem do tutor (`aura-2-thalia/draco/hyperion/iris/asteria`). Enviar o áudio de amostra à Dra. (`SendUserFile`) para ela vetar; sem pressa para o resto.

### Task 3: Fotos do Pexels (lib/pexels.js, `/api/image`, `/img/<id>.jpg`)

**Files:**
- Modify: `lib/pexels.js`, `server.js`, `.env.example`, `.gitignore`
- Test: `tests/pexels.test.js`, `tests/routes.test.js`

**Interfaces:**
- Consumes: `cleanQuery` (Task 1), `startFake`, `startApp`.
- Produces:
  - `isPexelsUrl(u: unknown): boolean` (`u` string começando com `https://www.pexels.com/`).
  - `pruneCache(dir: string, maxFiles: number): Promise<void>` (apaga os mais antigos por data de modificação).
  - `createPexels({key, baseUrl = 'https://api.pexels.com', cacheDir, maxFiles = 100, imageHost = 'images.pexels.com', ttlMs = 86400000, fetchFn = fetch}): {enabled: boolean, findPhoto(query: string): Promise<null | {id: number, alt: string, photographer: string, photographerUrl: string, pageUrl: string}>}`. `findPhoto` nunca lança: erro de rede, HTTP ≠ 200, zero resultados, host de imagem diferente de `imageHost`, resposta que não seja `image/*` → `null` (aviso curto no `console.warn`, **sem a chave**). Salva em `cacheDir/<id>.jpg`.
  - Rotas: `GET /api/image?q=` → 200 `{image: null}` ou `{image: {url:'/img/<id>.jpg', alt, photographer, photographerUrl, pageUrl}}`; 400 se `q` vazio após `cleanQuery`; sem chave → `{image:null}`. `GET /img/<digitos>.jpg` → `image/jpeg` com `Cache-Control: public, max-age=86400`; qualquer outro formato de caminho → 404.
  - `/api/config` ganha `imagesReady: boolean`, `nudgeSeconds: number` (env `NUDGE_SECONDS`, padrão 25). Env novas: `PEXELS_API_KEY`, `PEXELS_URL` (só para testes), `IMAGE_CACHE_DIR` (padrão `cache/images`, só para testes).

- [ ] **Step 1: `tests/pexels.test.js` (falhando)** com `startFake` imitando Pexels (`/v1/search` devolve JSON com `photos:[{id, alt, photographer, photographer_url, url, src:{large: '<fake>/photo.jpg'}}]`, `/photo.jpg` devolve bytes `image/jpeg`; conta os pedidos; guarda cabeçalhos e query). Casos: envia `Authorization` igual à chave crua, `per_page=5`, `orientation=landscape`; escolhe a primeira foto com `alt`, baixa e grava `<cacheDir>/<id>.jpg` e devolve os metadados; segunda busca com a mesma consulta (`'Toothbrush '` e `'toothbrush'`) não gera novo pedido; zero resultados → `null`; 429 → `null` sem lançar; `src.large` em host diferente de `imageHost` → `null` e nenhum download; `Content-Type: text/html` → `null` e nenhum arquivo; `pruneCache` com 5 arquivos e `maxFiles=3` mantém os 3 mais novos; `cleanQuery('../../.env')`, `'A'.repeat(5000)` (≤ 60), `'Toothbrush!!  Blue'` → `'toothbrush blue'`, `42` → `''`; `isPexelsUrl` aceita `https://www.pexels.com/photo/1/` e rejeita `http://www.pexels.com/`, `https://evil.com/https://www.pexels.com/`, `javascript:alert(1)`.
- [ ] **Step 2: Rodar e ver falhar.** `npm test`.
- [ ] **Step 3: Implementar `lib/pexels.js`.** Cache de busca é um `Map` por consulta limpa com carimbo de tempo.
- [ ] **Step 4: `tests/routes.test.js` (falhando).** Com `startApp({PEXELS_API_KEY:'px-test', PEXELS_URL: fake.url, IMAGE_CACHE_DIR: <pasta temporária>})`: `/api/config` → `imagesReady:true`, `nudgeSeconds:25`; com `NUDGE_SECONDS:4` → 4; sem chave → `imagesReady:false`. `/api/image?q=toothbrush` → `image.url` casa `/^\/img\/\d+\.jpg$/` e `GET` dessa URL devolve 200, `content-type` `image/jpeg` e os mesmos bytes; `/api/image` sem `q` → 400; sem chave → `{image:null}`; `/img/..%2F.env`, `/img/abc.jpg`, `/img/999999.jpg` (não existe) → 404.
- [ ] **Step 5: Implementar as rotas e a config em `server.js`;** `pickClinicLine` agora recebe `withImages = pexels.enabled`; `.env.example` ganha a linha do Pexels com comentário em português ("só as fotos da consulta; sem a chave tudo funciona, sem fotos"); `.gitignore` ganha `cache/`. Nunca logar a chave.
- [ ] **Step 6: Rodar `npm test` e `node --check server.js`.** Verde.
- [ ] **Step 7: Teste real com a chave do `.env` (manual).** Servidor em segundo plano na porta 3108; `GET /api/image?q=toothbrush` → `image` preenchido; `GET` da URL devolve JPEG; `cache/images/` tem o arquivo. Parar o servidor pelo PID.

### Task 4: Regras puras da tela (`public/clinic.js`)

**Files:**
- Create: `public/clinic.js`, `tests/clinic-rules.test.js`

**Interfaces:**
- Produces (módulo ES; também publica `window.SayAhhClinic` quando `window` existe, para o `<script>` clássico do `index.html`):
  - `CLINIC = Object.freeze({maxNudges: 2, maxTurns: 2, imageGap: 2})`
  - `joinNames(names: string[]): string`: `['Mark','Lily']` → `'Mark and Lily'`; `['Emma','Mark','Lily']` → `'Emma, Mark and Lily'`; um nome → ele mesmo.
  - `openingLine(names: string[]): string` → `* ${joinNames(names)} sit down in the clinic and wait for the doctor. *`
  - `shouldShowImage({wantsImage: boolean, linesSinceImage: number}): boolean` (`wantsImage && linesSinceImage >= CLINIC.imageGap`)
  - `roundContinues({turnsDone: number, done: boolean}): boolean` (`!done && turnsDone < CLINIC.maxTurns`)
  - `canNudge({paused, audioPlaying, recording, typing, nudgesInRow}): boolean` (verdadeiro só se nenhum dos quatro primeiros e `nudgesInRow < CLINIC.maxNudges`)
  - `createNudgeTimer({delayMs, canFire: () => boolean, onFire: () => void, timers = {set: setTimeout, clear: clearTimeout}}): {arm(): void, disarm(): void}`: `arm()` cancela o anterior e agenda; ao vencer, se `canFire()` é falso, agenda de novo em vez de disparar; se verdadeiro, chama `onFire()` uma vez (não re-agenda sozinho). `disarm()` cancela e impede disparo pendente.

- [ ] **Step 1: `tests/clinic-rules.test.js` (falhando).** `joinNames` e `openingLine` com os exemplos; `shouldShowImage`: `(true,2)` verdadeiro, `(true,1)` falso, `(false,5)` falso; `roundContinues`: `(0,false)` e `(1,false)` verdadeiros, `(1,true)` e `(2,false)` falsos; `canNudge`: base `{paused:false,audioPlaying:false,recording:false,typing:false,nudgesInRow:1}` verdadeiro, cada um dos quatro booleanos `true` torna falso, `nudgesInRow:2` falso; `createNudgeTimer` com `timers` falsos (guardam callback e delay; o teste "vence" o tempo chamando o callback): `arm()` agenda `delayMs`; vencer com `canFire` falso → agenda de novo e `onFire` não é chamado; vencer com `canFire` verdadeiro → `onFire` uma vez; `arm()` duas vezes cancela o primeiro; `disarm()` depois de armar e vencer o callback antigo **não** chama `onFire`.
- [ ] **Step 2: Rodar e ver falhar.** `npm test`.
- [ ] **Step 3: Implementar `public/clinic.js`.** `export` nomeado para cada item e `if (typeof window !== 'undefined') window.SayAhhClinic = {...}`.
- [ ] **Step 4: Rodar `npm test`.** Verde.

### Task 5: Tela da consulta (`public/index.html`)

**Files:**
- Modify: `public/index.html`

**Interfaces:**
- Consumes: `window.SayAhhClinic` (Task 4), `/api/line` (`scenario`, `topic`, `nudge`), `/api/speak` com `'narrator'`, `/api/image`, `cfg.imagesReady`, `cfg.nudgeSeconds`, `cfg.narratorRate` (`cfg` = resposta de `/api/config`).
- Carregar com `<script type="module" src="/clinic.js"></script>` (executa antes do `init()` terminar, porque ele espera um `fetch`; usar `window.SayAhhClinic` só dentro de funções chamadas depois de uma ação da usuária).

Itens (ler antes: `startLine`, `select`/`renderContacts`, `addBubble`, `updateToggle`, `fail`, `playWav`, `conversationLoop`, `startConversation`, `stopConversation`, `lastFamilyLine`, `sendUserText`, `openChat`, `closeChat`):

- [ ] **Step 1: Seletor de cenário.** Acima do botão `#cta`: `#scenarioBox` com dois botões (`data-scenario="home"` "Visita em casa", `data-scenario="clinic"` "Consulta no consultório") e `#topicInput` ("Tema da consulta (opcional)", só visível com `clinic`). Em `select(p)`, a caixa só aparece se `p.kind === 'family'`. Escolha e tema são gravados em `settings.scenario` / `settings.topic` (mesmo `localStorage` das configurações) e restaurados no `init`.
- [ ] **Step 2: `startLine(extra = {})`** passa a enviar `scenario: current.scenario`, `topic: settings.topic || ''` e `...extra`. `openChat(p)`: `current = {...p, scenario: p.kind === 'family' && settings.scenario === 'clinic' ? 'clinic' : 'home'}`. Os chamadores atuais de `startLine()` continuam valendo.
- [ ] **Step 3: Narração e foto na tela.** `addNarration(text): HTMLElement`: linha centralizada, cinza, itálica, texto `* texto *`, via `textContent`. `addPhoto(afterBubble, image)`: cartão ≤ 240 px com `<img>` (`src` = `image.url`, `alt` = `image.alt`) e legenda `Photo by {fotógrafo} · Pexels`; fotógrafo liga a `image.pageUrl` e "Pexels" a `https://www.pexels.com/`, `target="_blank" rel="noopener"`; só cria o link se `isPexelsUrl`-equivalente (`startsWith('https://www.pexels.com/')`) passar. Estilos no `<style>` existente. Nas configurações, linha `Fotos fornecidas por Pexels` com link para `https://www.pexels.com/`.
- [ ] **Step 4: Estado e laço da consulta**, separados do laço de casa (`if (current.scenario === 'clinic')` desvia **antes** de qualquer lógica atual; "Visita em casa" não muda). Estado `clinic = {epoch, nudgesInRow, linesSinceImage: CLINIC.imageGap, playing: Promise, timer}` criado em `openChat`:
  - `openClinic()`: `running = true`; mostra e fala (`/api/speak` `narrator`, taxa `cfg.narratorRate`) `openingLine(nomes)`, grava no `history` como `{speaker:'narrator', text}`; depois `armNudge()`.
  - `runRound()`: captura `epoch`; até `maxTurns` vezes: pede `startLine()` (com indicador "digitando..."), descarta se `epoch` mudou; `playTurn(turn)`; se `roundContinues` e há mais turnos, o próximo é pedido enquanto a fala atual toca (como no laço de casa). Ao fim, `armNudge()`.
  - `playTurn(turn)`: grava `narration` (se houver) e a fala no `history` (`narrator` e o personagem), mostra narração e balão, pede os dois áudios em paralelo e toca narrador, depois personagem; em paralelo, se `shouldShowImage({wantsImage: Boolean(turn.image) && cfg.imagesReady, linesSinceImage})`, chama `/api/image` e, se vier foto, `addPhoto` sob o balão (falha ou `image:null` = nada, só `console.warn`); atualiza `linesSinceImage` (zera se mostrou foto, senão +1; falas de cobrança não contam).
  - `armNudge()`: só arma se `nudgesInRow < CLINIC.maxNudges`. `canFire` usa `canNudge({paused: !running, audioPlaying: <há áudio tocando>, recording: Boolean(mic), typing: input.value.trim() !== '', nudgesInRow})`. `onFire`: `nudgesInRow++`, `playTurn(await startLine({nudge: true}))` (cobrança), depois `armNudge()`. Atraso = `cfg.nudgeSeconds * 1000`.
  - `sendUserText` em consulta: `clinic.epoch++`, `nudgesInRow = 0`, `timer.disarm()`, espera `clinic.playing` terminar (o áudio atual não é cortado) e então `runRound()`. O tutor segue em paralelo como hoje.
  - `lastFamilyLine()` ignora `narrator`.
  - Botão Parar/Iniciar em consulta: parar = `running=false`, `timer.disarm()`, `epoch++`; continuar = `running=true`, `armNudge()` (sem repetir falas). `closeChat()` faz `timer.disarm()` e `epoch++`. Erro em qualquer chamada usa `fail(err)`.
- [ ] **Step 5: Verificar no painel do navegador** (servidor em segundo plano na porta 3108 com `NUDGE_SECONDS=4`, chaves reais do `.env`; abrir `http://localhost:3108/` na aba existente `tab-14`, tamanho celular). Esperado, cada item observado no DOM e na rede (som não é verificável aqui; dizer isso no relatório):
  1. Família + "Consulta no consultório" + tema → entrar → aparece a abertura do narrador e **nenhuma** fala da família.
  2. Após ~4 s: uma cobrança curta; após mais ~4 s depois do áudio, a segunda; depois, silêncio por 15 s (nenhuma terceira).
  3. Escrever `Open your mouth, please.` → no máximo 2 falas da família, narração entre asteriscos quando houver, nova espera.
  4. Escrever mensagem **enquanto** uma fala toca → só uma nova rodada começa, sem falas misturadas.
  5. Digitar sem enviar por 15 s → nenhuma cobrança.
  6. Sair da conversa (seta de voltar) e esperar 10 s → nenhuma requisição `/api/line`.
  7. Pergunta que peça objeto ("Does your toothpaste have fluoride?") → foto com legenda e links certos, ou nada; nenhuma foto antes de 2 falas da família desde a anterior.
  8. "Visita em casa" e um contato individual → comportamento de hoje, sem narrador, foto ou seletor (individual).
  9. Sem `PEXELS_API_KEY` no ambiente do servidor de teste → nenhuma foto, nenhum erro na tela.
  Parar o servidor pelo PID ao terminar.

### Task 6: Fechamento

**Files:**
- Modify: `PLANO - Say Ahh.md`

- [ ] **Step 1: Atualizar `PLANO - Say Ahh.md`:** nova seção "Consulta no consultório" (cenário só para famílias, narrador, cobrança 25 s/2 vezes, fotos Pexels com cache e crédito, `PEXELS_API_KEY` opcional, `NUDGE_SECONDS`), e a lista de pendências (voz do narrador a confirmar pela Dra.; licença do Pexels não trata de cópia local; foto pode vir fora do esperado).
- [ ] **Step 2: Verificação final.** `npm test`, `node --check server.js`; confirmar que `.env.example` e `.gitignore` têm as linhas novas e que `grep -c "px-test\|dg-test" .env.example` é 0; confirmar que nenhum servidor iniciado por este plano segue rodando (portas usadas livres).
