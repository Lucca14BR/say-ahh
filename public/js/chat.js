// Tela "Conversa": contatos, cenários, a conversa ao vivo com a família, tutor, microfone, frases úteis e resumo.
// O laço da "Visita em casa" e a consulta no consultório vêm do app anterior, só trocaram de tela.
import { $, el, icon } from './dom.js';
import { post } from './api.js';
import { app } from './app-state.js';
import { profile, settings, progress, history as store, review } from './store.js';
import { MIN_MESSAGES_FOR_XP } from './progress.js';
import { speakState, SPEAK_TEXT, shouldAutoListen } from './speak-mode.js';
import { playWav, stopAudio, isAudioPlaying, speakText, micSupported, startRecording, transcribe, openStream, streamSupported } from './voice.js';
import { startRing, stopRing, play as playSfx } from './sfx.js';
import { callView, formatDuration } from './call.js';
import { CHAR_UI, addFamilyBubble, addUserBubble, addNarration, addPhoto } from './bubbles.js';
import { SCENARIOS, scenarioById, scenarioMode } from './scenarios.js';
import { PHRASE_GROUPS } from './phrases.js';
import { openSummary } from './summary-ui.js';
import { addFamilyIntro } from './story.js';
import { mountStage, stageSay, stageNarrate, stageStop } from './stage.js';
import { CLINIC, openingLine, callerCast, shouldShowImage, roundContinues, canNudge, createNudgeTimer } from '/clinic.js';

const PARENT_ROLES = ['mãe', 'pai'];

let selected = null;            // contato escolhido na lista
let current = null;             // conversa aberta: contato + cenário
let history = [];               // { speaker, text }: o que o servidor recebe
let log = [];                   // a conversa inteira, com fotos: o que vai para o histórico
let session = null;             // { id, userMessages, corrections, expressions, savedLen, shownLen, counted, xpGained }
let running = false;
let pendingLine = null;         // Promise da próxima fala (pedida enquanto a atual toca)
let clinic = null;              // estado da consulta aberta
let mic = null;                 // gravação em andamento
let micStarting = false;
let loop = 0;                   // identifica o laço da conversa em casa: um laço velho nunca mexe na conversa nova
let callPhase = null;           // ligação: 'ringing' (tocando) | 'active' (em chamada) | null
let callMuted = false;          // microfone desligado durante a ligação
let callStartedAt = 0;
let transcribing = false;       // o servidor está transformando a voz em texto
let speakOn = false;            // Modo fala ligado
let idleSince = Date.now();     // desde quando a conversa está esperando a usuária
let lastAutoEntries = -1;       // tamanho do histórico na última vez que o microfone abriu sozinho
let micGen = 0;                 // sobe quando a conversa para: gravação em andamento é descartada

const cfg = () => app.cfg;
const level = () => profile.get().level;
const isClinic = () => Boolean(current && current.scenario === 'clinic');
const modeNow = () => (current?.mode || 'visit');
const isText = () => modeNow() === 'text';
const chatLog = () => $('chat-log');
const scrollDown = () => { const c = chatLog(); c.scrollTop = c.scrollHeight; };
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const names = (ids) => {
  const n = ids.map((id) => cfg().characters[id].name);
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}` : n[0];
};

// ---------- cenário escolhido ----------
const scenarioKind = () => (settings.get().scenario === 'home' ? 'home' : 'clinic');   // a consulta é o padrão

function currentTopic() {
  if (!isClinic()) return '';
  const s = settings.get();
  const sc = scenarioById(s.scenarioId);
  return sc.free ? String(s.topic || '').slice(0, 200) : sc.topic;
}

function scenarioLabel(kind) {
  if (kind !== 'clinic') return 'Visita em casa';
  const s = settings.get();
  const sc = scenarioById(s.scenarioId);
  return sc.free ? (String(s.topic || '').trim().slice(0, 40) || 'Consulta') : sc.label;
}

// ---------- chamadas ao servidor ----------
const startLine = (extra = {}) => post('/api/line', {
  family: current.id, history: history.slice(), textModel: settings.get().textModel,
  scenario: current.scenario, mode: modeNow(), topic: currentTopic(), shownImages: clinic?.shown || [], level: level(), ...extra,
});

function pushEntry(speaker, text) {
  const entry = { speaker, text };
  history.push({ speaker, text });
  log.push(entry);
  return entry;
}

// ---------- contatos ----------
// Miniatura da família: pais em cima lado a lado, filhos embaixo.
function tileHtml(members) {
  const parents = members.filter((m) => PARENT_ROLES.includes(cfg().characters[m].role));
  const kids = members.filter((m) => !PARENT_ROLES.includes(cfg().characters[m].role));
  const place = (ids, size, cy, gap) => ids.map((id, i) => {
    const cx = 26 + (i - (ids.length - 1) / 2) * gap;
    return `<svg style="width:${size}px;height:${size}px;left:${cx - size / 2 - 2}px;top:${cy - size / 2 - 2}px"><use href="#${CHAR_UI[id].av}"/></svg>`;
  }).join('');
  return `<div class="tile">${place(parents, 22, 16, 20)}${place(kids, 18, 38, 18)}</div>`;
}

function contactButton(p) {
  const b = el('button', 'contact');
  b.type = 'button'; b.dataset.id = p.id;
  const info = el('div', 'info');
  info.append(el('div', 't'), el('div', 's'));
  if (p.kind === 'family') {
    b.insertAdjacentHTML('afterbegin', tileHtml(p.members));
    b.appendChild(info);
    info.firstChild.textContent = p.label;
    info.lastChild.textContent = names(p.members);
    b.dataset.search = norm(`${p.label} ${names(p.members)}`);
  } else {
    const id = p.members[0], c = cfg().characters[id], ui = CHAR_UI[id];
    b.insertAdjacentHTML('afterbegin', `<svg class="pavatar"><use href="#${ui.av}"/></svg>`);
    b.appendChild(info);
    info.firstChild.textContent = c.name;
    info.lastChild.textContent = `${c.role[0].toUpperCase() + c.role.slice(1)} · sotaque ${c.accent}`;
    const pill = el('span', 'pill', c.tag);
    pill.style.background = ui.tint; pill.style.color = ui.color;
    b.appendChild(pill);
    b.dataset.search = norm(`${c.name} ${c.role} ${c.accent}`);
  }
  b.addEventListener('click', () => select(p));
  return b;
}

function select(p) {
  selected = p;
  document.querySelectorAll('.contact').forEach((b) => b.classList.toggle('selected', b.dataset.id === p.id));
  $('cta').disabled = false;
  $('cta').querySelector('span').textContent = `Conversar com ${p.label}`;
  updateScenarioBox();
}

function updateScenarioBox() {
  const isFamily = Boolean(selected && selected.kind === 'family');
  const kind = scenarioKind();
  const sid = scenarioById(settings.get().scenarioId).id;
  $('scenario-box').hidden = !isFamily;
  document.querySelectorAll('#scenario-box [data-scenario]').forEach((b) => b.classList.toggle('on', b.dataset.scenario === kind));
  const chips = $('scenario-chips');
  chips.hidden = !(isFamily && kind === 'clinic');
  document.querySelectorAll('#scenario-chips button').forEach((b) => b.classList.toggle('on', b.dataset.sc === sid));
  $('topic-input').hidden = !(isFamily && kind === 'clinic' && scenarioById(sid).free);
}

function renderContacts() {
  const fam = $('fam-list'), ppl = $('people-list');
  fam.replaceChildren(...cfg().families.map(contactButton));
  ppl.replaceChildren(...cfg().people.map(contactButton));
  const chips = $('scenario-chips');
  chips.replaceChildren(...SCENARIOS.map((sc) => {
    const b = el('button', '', sc.label);
    b.type = 'button'; b.dataset.sc = sc.id;
    b.addEventListener('click', () => { settings.save({ scenarioId: sc.id }); updateScenarioBox(); if (sc.free) $('topic-input').focus(); });
    return b;
  }));
  $('topic-input').value = settings.get().topic || '';
  select(cfg().families[0]);
}

function filterContacts(query) {
  const q = norm(query).trim();
  let fam = 0, ppl = 0;
  document.querySelectorAll('#fam-list .contact').forEach((b) => { const ok = !q || b.dataset.search.includes(q); b.hidden = !ok; fam += ok; });
  document.querySelectorAll('#people-list .contact').forEach((b) => { const ok = !q || b.dataset.search.includes(q); b.hidden = !ok; ppl += ok; });
  $('sec-fam').hidden = $('fam-list').hidden = !fam;
  $('sec-people').hidden = $('people-list').hidden = !ppl;
  $('contact-empty').hidden = fam + ppl > 0;
}

// ---------- conversa: tela ----------
const lastFamilyLine = () => {
  for (let i = history.length - 1; i >= 0; i--) if (history[i].speaker !== 'user' && history[i].speaker !== 'narrator') return history[i].text;
  return '';
};

function showFamily(speaker, text) {
  const bubble = addFamilyBubble(chatLog(), cfg(), speaker, text);
  stageSay(speaker, text, bubble);
  // a mensagem da usuária foi "lida" quando a família responde
  chatLog().querySelectorAll('.tick:not(.read)').forEach((t) => t.classList.add('read'));
  scrollDown();
  return bubble;
}

function showNarration(text) {
  const node = addNarration(chatLog(), text);
  stageNarrate(text, node);
  scrollDown();
  return node;
}

function addTyping() {
  const row = el('div', 'typing-row');
  const dots = el('div', 'msg lernly typing');
  dots.innerHTML = '<span></span><span></span><span></span>';
  const who = current.kind === 'person' ? `${cfg().characters[current.members[0]].name} está digitando...` : 'digitando...';
  row.append(dots, el('span', 'typing-label', who));
  chatLog().appendChild(row);
  scrollDown();
  return row;
}

function addError(text) {
  chatLog().appendChild(el('div', 'chat-status', text));
  scrollDown();
}

function updateToggle() {
  const t = $('toggle');
  const solo = Boolean(current && current.kind === 'person');   // conversa individual: só "Encerrar", abre o resumo
  const label = solo ? 'Encerrar' : running ? 'Parar' : 'Iniciar';
  t.classList.toggle('on', solo || running);
  t.innerHTML = icon(solo || running ? 'square' : 'play') + `<span>${label}</span>`;
  t.title = label;
  $('live-dot').classList.toggle('on', running);
  if (current) $('chat-sub').textContent = running ? 'ao vivo' : (current.kind === 'person' ? 'online' : 'pausado');
}

function fail(err) {
  addError('Erro: ' + err.message);
  running = false;
  pendingLine = null;
  if (clinic) clinic.timer.disarm();
  updateToggle();
}

const charPitch = (speaker) => cfg().characters[speaker]?.pitch || 1;

// Sem a chave do Deepgram a conversa segue só em texto: nenhuma fala é pedida e há uma pausa para ler.
// Pede a voz da fala. Com voz em fluxo a promessa resolve assim que o primeiro pedaço chega; se falhar, cai na voz completa.
const speakReq = (speaker, text) => {
  if (!cfg().voiceReady || isText()) return Promise.resolve(null);
  const whole = () => post('/api/speak', { speaker, text }).then((d) => d.audio);
  return streamSupported() ? openStream(speaker, text, level()).catch(whole) : whole();
};
const readPause = (text) => new Promise((r) => setTimeout(r, isText() ? 500 + String(text).length * 12 : 900 + String(text).length * 35));
const playAudio = (audio, node, rate, text) => (audio ? (typeof audio === 'string' ? playWav(audio, node, { pitch: rate, level: level() }) : audio.play(node)) : readPause(text));

// ---------- conversa: lógica ----------
// Em família, enquanto uma fala toca, a próxima já é pedida: a conversa flui quase sem pausa.
// Na conversa individual, a pessoa fala uma vez e espera a resposta da usuária.
async function conversationLoop() {
  const solo = current.kind === 'person';
  const my = ++loop;
  const alive = () => my === loop && running;
  while (alive()) {
    if (!pendingLine) pendingLine = startLine();
    const typing = addTyping();
    let turn;
    try { turn = await pendingLine; } catch (err) { typing.remove(); if (my === loop) fail(err); return; }
    typing.remove();
    if (!alive()) return;

    pushEntry(turn.speaker, turn.line);
    const bubble = showFamily(turn.speaker, turn.line);
    const audioPromise = speakReq(turn.speaker, turn.line);
    pendingLine = solo ? null : startLine();
    try {
      const audio = await audioPromise;
      if (!alive()) return;
      await playAudio(audio, bubble, charPitch(turn.speaker), turn.line);
    } catch (err) { if (my === loop) fail(err); return; }
    if (!alive()) return;
    if (solo) { running = false; updateToggle(); autoSuggest(); return; }
  }
}

function startConversation() {
  running = true;
  updateToggle();
  if (isClinic()) { resumeClinic(); return; }
  conversationLoop();
}

function stopConversation() {
  running = false;
  stageStop();
  pendingLine = null;
  loop++;                // encerra o laço da conversa em casa que ainda esteja esperando a IA
  micGen++;              // uma gravação em andamento é descartada
  if (mic) mic.stop();
  if (clinic) {   // pausa a consulta: cancela a cobrança e qualquer rodada em andamento
    clinic.timer.disarm();
    clinic.epoch++;
    clinic.session++;
    clinic.busy = 0;
    clinic.playing = Promise.resolve();
  }
  stopAudio();
  document.querySelectorAll('.msg.speaking, .narration.speaking').forEach((b) => b.classList.remove('speaking'));
  document.querySelectorAll('.typing-row').forEach((t) => t.remove());
  updateToggle();
}

function sendUserText(text, fromMic = false, unclear = []) {
  const clean = text.trim();
  if (!clean || !current) return;
  const familyLine = lastFamilyLine();
  pushEntry('user', clean);
  lastAutoEntries = history.length;   // o automático só volta quando chegar uma fala nova da família
  resetSuggest();
  session.userMessages++;
  const { slot } = addUserBubble(chatLog(), clean, { fromMic, unclear, onHear: playTutor });
  scrollDown();
  if (isClinic()) answerClinic();
  else if (current.kind === 'person') { stopAudio(); running = true; pendingLine = null; updateToggle(); conversationLoop(); }   // a pessoa para de falar e responde a ela
  else if (running) pendingLine = startLine();   // recalcula a próxima fala com a mensagem da usuária
  else startConversation();
  runTutor(clean, familyLine, slot, fromMic, unclear.map((u) => u.word));   // em paralelo: não atrasa a conversa
}

// ---------- tutor ao vivo ----------
async function playTutor(text, btn) {
  btn.disabled = true;
  try { await speakText(text, { voiceReady: cfg().voiceReady }); } finally { btn.disabled = false; }
}

function renderTutor(slot, fb) {
  if (fb.ok) {
    slot.className = 'tutor-ok';
    slot.insertAdjacentHTML('afterbegin', icon('check'));
    slot.appendChild(el('span', '', 'Tutor: tudo certo!'));
    return;
  }
  slot.className = 'tutor';
  const th = el('div', 'th');
  th.insertAdjacentHTML('afterbegin', icon('graduation-cap'));
  th.appendChild(el('span', '', 'TUTOR'));
  slot.appendChild(th);
  if (fb.corrected) {
    const row = el('div', 'better');
    row.appendChild(el('span', '', fb.corrected));
    if (cfg().voiceReady) {
      const b = el('button', 'listen');
      b.type = 'button'; b.title = 'Ouvir'; b.setAttribute('aria-label', 'Ouvir a frase correta');
      b.innerHTML = icon('volume-2');
      b.addEventListener('click', () => playTutor(fb.corrected, b));
      row.appendChild(b);
    }
    slot.appendChild(row);
  }
  if (fb.tip) slot.appendChild(el('div', 'tip', fb.tip));
}

async function runTutor(text, familyLine, slot, spoken, unclear) {
  if (settings.get().tutor === false) return;   // ligado por padrão
  const s = session;
  try {
    const fb = await post('/api/tutor', { text, familyLine, spoken, unclear, textModel: settings.get().textModel, level: level(), scenario: current?.scenario, members: current?.members, mode: modeNow() });
    renderTutor(slot, fb);
    scrollDown();
    if (!fb.ok && (fb.corrected || fb.tip) && s) {
      s.corrections.push({ original: text, corrected: fb.corrected || '', tip: fb.tip || '' });
      review.addFix({ original: text, corrected: fb.corrected || '', tip: fb.tip || '' });
      if (s.id) store.update(s.id, { corrections: s.corrections });
    }
  } catch (err) { console.warn('Tutor indisponível:', err.message); }
}

// ---------- consulta no consultório ----------
// A família espera a Dra. falar. Cada mensagem dela abre uma "rodada" de até 2 falas; se ela demora,
// um membro cobra (no máx. 2 vezes seguidas). Regras puras em /clinic.js.
const audioPlaying = () => isAudioPlaying();
const stripStars = (s) => s.replace(/^\*\s*|\s*\*$/g, '');

function newClinic() {
  // session: sobe quando a consulta é pausada ou fechada; áudio que ainda estava baixando não toca depois disso.
  const c = { epoch: 0, session: 0, nudgesInRow: 0, linesSinceImage: CLINIC.imageGap, shown: [], busy: 0, playing: Promise.resolve(), timer: null };
  c.timer = createNudgeTimer({
    delayMs: (cfg().nudgeSeconds || 25) * 1000,
    canFire: () => canNudge({
      paused: !running, audioPlaying: audioPlaying() || c.busy > 0, recording: Boolean(mic),
      typing: $('input').value.trim() !== '', nudgesInRow: c.nudgesInRow,
    }),
    onFire: () => fireNudge(c),
  });
  return c;
}

function armNudge() {
  if (clinic && running && clinic.nudgesInRow < CLINIC.maxNudges) clinic.timer.arm();
}

// Entra no consultório: o narrador abre a cena e a família espera.
function openClinic() {
  clinic = newClinic();
  running = true;
  updateToggle();
  const c = clinic;
  if (modeNow() === 'phone') { armNudge(); return; }   // o toque do telefone já foi a abertura: a Dra. atende e fala primeiro
  const text = openingLine(current.members.map((m) => cfg().characters[m].name), modeNow());
  pushEntry('narrator', stripStars(text));
  c.busy++;
  const sessionNo = c.session;
  const alive = () => sessionNo === c.session && running && clinic === c;
  c.playing = (async () => {
    const node = showNarration(text);
    try {
      const audio = await speakReq('narrator', stripStars(text));
      if (!alive()) return;
      await playAudio(audio, node, cfg().narratorPitch || 1, stripStars(text));
    } catch (err) { if (alive()) fail(err); }
  })();
  c.playing.then(() => { c.busy = Math.max(0, c.busy - 1); if (clinic === c) armNudge(); });
  if (modeNow() === 'text') answerClinic();   // no WhatsApp o paciente escreve primeiro, como numa mensagem que chega
}

// "Iniciar" depois de pausar: não repete nada, só recomeça a contagem.
function resumeClinic() {
  clinic.nudgesInRow = 0;
  armNudge();
}

const recordTurn = (turn, isNudge = false) => {
  if (clinic && turn.image && !isNudge && cfg().imagesReady) {   // a próxima fala da rodada já sabe que esse assunto saiu
    clinic.shown.push(turn.image);
    if (clinic.shown.length > 6) clinic.shown.shift();
  }
  if (turn.narration) pushEntry('narrator', turn.narration);
  turn.entry = pushEntry(turn.speaker, turn.line);
};

// Mostra e fala uma fala da família (com a narração antes, se houver). A foto chega em paralelo.
async function playTurn(c, turn, isNudge) {
  const sessionNo = c.session;
  const alive = () => sessionNo === c.session && running && clinic === c;   // false depois de Parar ou Voltar
  const narrAudio = turn.narration ? speakReq('narrator', turn.narration) : null;
  const lineAudio = speakReq(turn.speaker, turn.line);
  narrAudio?.catch(() => {}); lineAudio.catch(() => {});

  let photo = Promise.resolve(null);
  if (!isNudge) {
    const show = shouldShowImage({ wantsImage: Boolean(turn.image) && cfg().imagesReady, linesSinceImage: c.linesSinceImage });
    c.linesSinceImage++;
    if (show) {
      photo = fetch('/api/image?q=' + encodeURIComponent(turn.image))
        .then((r) => r.json()).then((d) => d.image || null)
        .catch((err) => { console.warn('Foto indisponível:', err.message); return null; });
    }
  }

  if (turn.narration) {
    const node = showNarration(`* ${turn.narration} *`);
    const audio = await narrAudio;
    if (!alive()) return;
    await playAudio(audio, node, cfg().narratorPitch || 1, turn.narration);
    if (!alive()) return;
  }
  const bubble = showFamily(turn.speaker, turn.line);
  photo.then((img) => {
    if (!img || !alive()) return;
    if (addPhoto(chatLog(), bubble, img)) {
      c.linesSinceImage = 0;
      if (turn.entry) turn.entry.photo = { url: img.url, alt: img.alt || '', photographer: img.photographer || '', photographerUrl: img.photographerUrl || '' };
      scrollDown();
    }
  });
  const audio = await lineAudio;
  if (!alive()) return;
  await playAudio(audio, bubble, charPitch(turn.speaker), turn.line);
}

// Uma rodada: a família responde à última mensagem da Dra., em até 2 falas.
async function runRound(c) {
  const epoch = c.epoch;
  const stale = () => epoch !== c.epoch || !running || clinic !== c;
  const ask = () => { const p = startLine(); p.catch(() => {}); return p; };
  c.busy++;
  try {
    let turnsDone = 0;
    let next = ask();
    for (;;) {
      const typing = addTyping();
      let turn;
      try { turn = await next; } finally { typing.remove(); }
      if (stale()) return;
      turnsDone++;
      recordTurn(turn);
      const more = roundContinues({ turnsDone, done: turn.done });
      if (more) next = ask();   // já pede a próxima enquanto esta toca
      c.playing = playTurn(c, turn, false);
      await c.playing;
      if (!more || stale()) return;
    }
  } catch (err) {
    if (epoch === c.epoch) fail(err);
  } finally {
    c.busy = Math.max(0, c.busy - 1);
    if (epoch === c.epoch) { armNudge(); autoSuggest(); }
  }
}

// A família cobra: "Doctor? Are you still there?"
async function fireNudge(c) {
  const epoch = c.epoch;
  c.busy++;
  c.nudgesInRow++;
  try {
    const turn = await startLine({ nudge: true });
    if (epoch !== c.epoch || !running) return;
    recordTurn(turn, true);
    c.playing = playTurn(c, turn, true);
    await c.playing;
  } catch (err) {
    if (epoch === c.epoch) fail(err);
  } finally {
    c.busy = Math.max(0, c.busy - 1);
    if (epoch === c.epoch) armNudge();
  }
}

// A Dra. falou: cancela cobrança e rodada pendente; o áudio em curso termina e começa uma rodada nova.
function answerClinic() {
  const c = clinic;
  c.epoch++;
  c.nudgesInRow = 0;
  c.timer.disarm();
  if (!running) { running = true; updateToggle(); }
  const epoch = c.epoch;
  c.playing.catch(() => {}).then(() => { if (epoch === c.epoch && clinic === c) runRound(c); });
}

// ---------- fim da conversa: histórico, XP e resumo ----------
function buildRecord() {
  return {
    title: `${current.label} — ${current.scenarioLabel}`, scenario: current.scenario, level: level(),
    userMessages: session.userMessages, entries: log, corrections: session.corrections, expressions: session.expressions,
  };
}

async function fetchExpressions() {
  const { expressions } = await post('/api/summary', {
    history: log.map(({ speaker, text }) => ({ speaker, text })).slice(-40), level: level(),
    scenario: current.scenario, textModel: settings.get().textModel,
  });
  return expressions;
}

// show: true abre a janela de resumo; false só guarda no histórico (ao sair da tela no meio da conversa).
function finishSession({ show }) {
  const s = session;
  if (!s || !current || s.userMessages < 1) return;
  const changed = log.length !== s.savedLen;
  if (changed) {
    const record = buildRecord();
    if (s.id) store.update(s.id, record); else s.id = store.save(record).id;
    s.savedLen = log.length;
    if (!s.counted && s.userMessages >= MIN_MESSAGES_FOR_XP) {   // conta uma vez, quando a conversa já tem mensagens suficientes
      s.counted = true;
      s.xpGained = progress.recordSession({ userMessages: s.userMessages }).xpGained;
      app.refresh();
    }
  }
  if (!show || (!changed && s.shownLen === log.length)) return;
  s.shownLen = log.length;
  openSummary({
    data: { id: s.id, title: current.label + ' — ' + current.scenarioLabel, userMessages: s.userMessages, corrections: s.corrections, expressions: s.expressions, xpGained: s.xpGained || 0, tutorOn: settings.get().tutor !== false },
    loadExpressions: s.expressions.length ? null : fetchExpressions,
    onExpressions: (list) => { s.expressions = list; list.forEach((x) => review.addExpression(x)); if (s.id) store.update(s.id, { expressions: list }); },
  });
}

// ---------- navegação ----------
function showConv(open) {
  $('conv-live').hidden = !open;
  $('conv-empty').hidden = open;
  $('screen-chat').classList.toggle('in-conv', open);
}

function openConversation(p) {
  endCall();
  if (current) { stopConversation(); finishSession({ show: false }); }
  const kind = p.kind === 'family' ? scenarioKind() : 'home';
  const mode = kind === 'clinic' ? scenarioMode(settings.get().scenarioId) : 'visit';
  current = { ...p, scenario: kind, mode, members: callerCast(p.members, mode), scenarioLabel: p.kind === 'family' ? scenarioLabel(kind) : 'Conversa' };
  clinic = null; history = []; log = [];
  session = { id: null, userMessages: 0, corrections: [], expressions: [], savedLen: -1, shownLen: -1, counted: false, xpGained: 0 };
  chatLog().replaceChildren(el('div', 'day', 'Hoje'));
  addFamilyIntro(chatLog(), cfg(), current.members, kind, mode);
  mountStage(kind, current.members, cfg());
  applySpeakMode();
  resetSuggest();
  $('chat-name').textContent = mode === 'visit' ? p.label : cfg().characters[current.members[0]].name;   // ligação e WhatsApp: o nome de quem fala
  $('chat-sub').textContent = names(current.members);
  $('chat-group').innerHTML = current.members.map((m) => `<svg><use href="#${CHAR_UI[m].av}"/></svg>`).join('');
  closePhrases();
  showConv(true);
  updateToggle();
  if (isClinic() && mode === 'phone') startCall();   // ligação: toca primeiro, a Dra. atende
  else if (isClinic()) openClinic();   // na consulta a família espera a Dra. falar
  else startConversation();       // em casa a família já começa a falar ao entrar
}

// Voltar aos contatos (celular) ou trocar de conversa: encerra, guarda e mostra o resumo.
function leaveConversation() {
  if (!current) return;
  endCall();
  stopConversation();
  finishSession({ show: true });
  clinic = null; current = null;
  showConv(false);
}

// Saiu da tela de conversa no meio dela: para o áudio e guarda no histórico sem abrir janela.
export function pauseChat() {
  if (!current) return;
  if (callPhase === 'ringing') { endCall(); clinic = null; current = null; showConv(false); return; }   // ligação não atendida: some
  endCall();
  if (mic) mic.stop();
  stopConversation();
  finishSession({ show: false });
}

export function startChat(kind) {
  settings.save({ scenario: kind });
  if (!selected) select(cfg().families[0]);
  if (selected.kind !== 'family') select(cfg().families[0]);
  updateScenarioBox();
}

// ---------- microfone ----------
async function onMicClick({ auto = false } = {}) {
  if (!current || micStarting) return;
  if (mic) { mic.stop(); return; }
  micStarting = true;
  const gen = micGen;
  let ctl;
  try { ctl = await startRecording(auto ? { silenceMs: callPhase === 'active' ? 800 : 1000 } : undefined); }
  catch { addError('Não consegui usar o microfone. Permita o acesso nas configurações do navegador.'); return; }
  finally { micStarting = false; }
  if (gen !== micGen) { ctl.stop(); return; }   // a conversa acabou enquanto o navegador pedia permissão
  mic = ctl;
  $('mic').classList.add('listening');
  const { blob } = await ctl.done;
  mic = null;
  $('mic').classList.remove('listening');
  if (gen !== micGen) return;                   // parou, saiu ou trocou de conversa: descarta
  if (!blob) { if (!auto) addError('Não ouvi nada. Toque no microfone e fale de novo.'); return; }

  const wait = el('div', 'via');
  wait.insertAdjacentHTML('afterbegin', icon('mic'));
  wait.appendChild(el('span', '', 'transcrevendo...'));
  chatLog().appendChild(wait);
  scrollDown();
  transcribing = true;
  try {
    const { text, unclear } = await transcribe(blob);
    transcribing = false;
    wait.remove();
    if (gen !== micGen) return;
    if (!text) { addError('Não consegui entender. Tente falar de novo, um pouco mais perto do microfone.'); return; }
    sendUserText(text, true, unclear);
  } catch (err) {
    transcribing = false;
    wait.remove();
    addError('Erro: ' + err.message);
  }
}

// ---------- Modo fala ----------
// A cena com um botão de microfone grande. Ao gravar, o botão fica verde piscando com "FALE".
// Com "Automático" ligado, o microfone abre sozinho quando a família termina de falar (como uma ligação).
const micReady = () => Boolean(cfg().voiceReady && micSupported());
const speakWanted = () => speakOn || callPhase === 'active';   // numa ligação o Modo fala liga sozinho
const speakAllowed = () => micReady() && !isText();
const turnBased = () => Boolean(current && (current.kind === 'person' || isClinic()));

function applySpeakMode() {
  const can = speakAllowed();
  const on = speakWanted() && can;
  $('conv-live').classList.toggle('speak-mode', on);
  $('speak-panel').hidden = !on;
  $('speak-toggle').hidden = !can;
  $('speak-toggle').classList.toggle('on', on);
  $('speak-toggle').setAttribute('aria-pressed', String(on));
  $('speak-auto').checked = settings.get().autoListen === true;
  applyStageVisibility();
  if (on) { idleSince = Date.now(); speakTick(); }
}

function speakTick() {
  if (callPhase === 'active') $('call-time').textContent = formatDuration((Date.now() - callStartedAt) / 1000);
  if (!speakWanted() || !current || $('speak-panel').hidden) return;
  const state = speakState({
    recording: Boolean(mic) || micStarting,
    transcribing,
    muted: callMuted,
    thinking: Boolean(chatLog().querySelector('.typing-row')),
    speaking: audioPlaying() || Boolean(clinic && clinic.busy > 0),
  });
  const panel = $('speak-panel');
  if (panel.dataset.state !== state) {
    panel.dataset.state = state;
    $('speak-big').textContent = SPEAK_TEXT[state].big;
    $('speak-hint').textContent = SPEAK_TEXT[state].hint;
    $('speak-mic').disabled = state !== 'idle' && state !== 'listening';
    $('stage').classList.toggle('is-thinking', state === 'thinking' || state === 'transcribing');
  }
  if (state !== 'idle') idleSince = Date.now();
  if (shouldAutoListen({ auto: settings.get().autoListen === true || callPhase === 'active', state, turnBased: turnBased(), entries: history.length, lastAutoEntries, micReady: micReady(), idleMs: Date.now() - idleSince })) {
    lastAutoEntries = history.length;
    onMicClick({ auto: true });
  }
}

// ---------- Ligação (telefone) ----------
// A ligação toca, a Dra. atende, conversa e desliga. Durante a chamada o Modo fala e o automático ligam sozinhos.
function paintCall() {
  const v = callView({ phase: callPhase, muted: callMuted });
  $('call-screen').hidden = !v.screen;
  $('call-bar').hidden = !v.bar;
  $('call-mute').querySelector('span').textContent = v.muteLabel;
  $('call-mute').querySelector('use').setAttribute('href', callMuted ? '/icons.svg#i-mic-off' : '/icons.svg#i-mic');
  $('call-mute').classList.toggle('on', callMuted);
  $('call-mute').setAttribute('aria-pressed', String(callMuted));
}

function startCall() {
  const id = current.members[0];
  callPhase = 'ringing';
  callMuted = false;
  $('call-name').textContent = cfg().characters[id].name;
  $('call-avatar').innerHTML = `<svg><use href="#${CHAR_UI[id].av}"/></svg>`;
  paintCall();
  startRing();
}

function answerCall() {
  if (callPhase !== 'ringing') return;
  stopRing();
  callPhase = 'active';
  callStartedAt = Date.now();
  lastAutoEntries = -1;     // o microfone já abre sozinho para a Dra. dizer "Hello"
  idleSince = Date.now();
  paintCall();
  openClinic();
  applySpeakMode();
}

function endCall() {
  stopRing();
  const was = callPhase;
  callPhase = null;
  callMuted = false;
  paintCall();
  if (was) applySpeakMode();
}

function hangUp() { playSfx('hangup'); leaveConversation(); }
function declineCall() { leaveConversation(); }

function toggleMute() {
  callMuted = !callMuted;
  if (callMuted) { micGen++; if (mic) mic.stop(); }   // o que estava sendo gravado é descartado
  else lastAutoEntries = -1;
  paintCall();
}

// ---------- frases úteis ("Preciso de ajuda") ----------
const NOW_TAB = { id: 'agora', label: 'Agora' };
let phraseGroup = NOW_TAB.id;

function renderPhrases() {
  const tabs = $('phrases-tabs'), list = $('phrases-list');
  tabs.replaceChildren(...[NOW_TAB, ...PHRASE_GROUPS].map((g) => {
    const b = el('button', g.id === phraseGroup ? 'on' : '', g.label);
    b.type = 'button';
    b.addEventListener('click', () => { phraseGroup = g.id; renderPhrases(); });
    return b;
  }));
  if (phraseGroup === NOW_TAB.id) { renderNow(list); return; }
  const group = PHRASE_GROUPS.find((g) => g.id === phraseGroup);
  list.replaceChildren(...group.phrases.map((p) => {
    const row = el('div', 'phrase-row');
    const use = el('button', 'phrase-use');
    use.type = 'button';
    use.append(el('b', '', p.en), el('span', '', p.pt));
    use.addEventListener('click', () => { putInInput(p.en); closePhrases(); });
    const say = el('button', 'phrase-say');
    say.type = 'button'; say.title = 'Ouvir'; say.setAttribute('aria-label', `Ouvir: ${p.en}`);
    say.innerHTML = icon('volume-2');
    say.addEventListener('click', async () => { say.disabled = true; try { await speakText(p.en, { voiceReady: cfg().voiceReady }); } finally { say.disabled = false; } });
    row.append(use, say);
    return row;
  }));
}

// ---------- sugestão ao vivo do tutor ----------
// O tutor lê a conversa e propõe 2 ou 3 frases para a Dra. dizer agora. Aparece na aba "Agora" de "Preciso de ajuda"
// e, se ligado em Configurações, sozinho depois de cada fala da família.
let suggestGen = 0;
let suggestState = null;   // null | { loading, list, error }

function resetSuggest() {
  suggestGen++;
  suggestState = null;
  paintSuggest();
}

async function loadSuggestions() {
  if (!current) return;
  const gen = ++suggestGen;
  suggestState = { loading: true, list: null, error: '' };
  paintSuggest();
  try {
    const { suggestions } = await post('/api/suggest', {
      history: history.slice(-12), scenario: current.scenario, mode: modeNow(), topic: currentTopic(), level: level(),
      textModel: settings.get().textModel, members: current.members,
    });
    if (gen !== suggestGen) return;
    suggestState = { loading: false, list: suggestions, error: '' };
  } catch (err) {
    if (gen !== suggestGen) return;
    suggestState = { loading: false, list: null, error: err.message };
  }
  paintSuggest();
}

function autoSuggest() {
  if (current && settings.get().autoSuggest === true) loadSuggestions();
}

function suggestRow(sg) {
  const row = el('div', 'phrase-row');
  const use = el('button', 'phrase-use');
  use.type = 'button';
  use.append(el('b', '', sg.en), el('span', '', sg.pt));
  if (sg.hint) use.appendChild(el('em', 'phrase-hint', sg.hint));
  use.addEventListener('click', () => { putInInput(sg.en); closePhrases(); $('suggest-strip').hidden = true; });
  const say = el('button', 'phrase-say');
  say.type = 'button'; say.title = 'Ouvir'; say.setAttribute('aria-label', `Ouvir: ${sg.en}`);
  say.innerHTML = icon('volume-2');
  say.addEventListener('click', async () => { say.disabled = true; try { await speakText(sg.en, { voiceReady: cfg().voiceReady }); } finally { say.disabled = false; } });
  row.append(use, say);
  return row;
}

function renderNow(list) {
  if (!suggestState) { loadSuggestions(); return; }
  const rows = [];
  if (suggestState.loading) rows.push(el('div', 'sheet-note', 'O tutor está lendo a conversa...'));
  else if (suggestState.error) rows.push(el('div', 'sheet-note warn', suggestState.error));
  else rows.push(...suggestState.list.map(suggestRow));
  if (!suggestState.loading) {
    const again = el('button', 'sheet-again', suggestState.error ? 'Tentar de novo' : 'Outras ideias');
    again.type = 'button';
    again.addEventListener('click', loadSuggestions);
    rows.push(again);
  }
  list.replaceChildren(...rows);
}

// Atualiza a aba "Agora" (se aberta) e a faixa de sugestões automáticas.
function paintSuggest() {
  if (!$('phrases-sheet').hidden && phraseGroup === NOW_TAB.id && suggestState) renderNow($('phrases-list'));
  const strip = $('suggest-strip');
  const show = settings.get().autoSuggest === true && suggestState && suggestState.list && $('phrases-sheet').hidden;
  strip.hidden = !show;
  if (!show) return;
  strip.replaceChildren(
    el('span', 'strip-label', 'Você pode dizer:'),
    ...suggestState.list.slice(0, 2).map((sg) => {
      const b = el('button', 'strip-chip', sg.en);
      b.type = 'button'; b.title = sg.pt;
      b.addEventListener('click', () => { putInInput(sg.en); strip.hidden = true; });
      return b;
    }),
  );
}

function applyStageVisibility() {
  const hidden = (settings.get().stageHidden === true && !speakWanted()) || isText();   // no WhatsApp não há cena; no Modo fala a cena sempre aparece
  $('stage').hidden = hidden;
  $('stage-toggle').classList.toggle('off', hidden);
  $('stage-toggle').setAttribute('aria-pressed', String(!hidden));
}

function putInInput(text) {
  const input = $('input');
  input.value = text;
  autosize();
  input.focus();
}

function openPhrases() { $('suggest-strip').hidden = true; renderPhrases(); $('phrases-sheet').hidden = false; $('phrases-btn').classList.add('on'); }
function closePhrases() { $('phrases-sheet').hidden = true; $('phrases-btn').classList.remove('on'); paintSuggest(); }

function autosize() {
  const input = $('input');
  input.style.height = 'auto';
  input.style.height = Math.min(input.scrollHeight, 132) + 'px';
}

// ---------- início ----------
export function initChat() {
  $('toggle').addEventListener('click', () => {
    if (current && current.kind === 'person') { stopConversation(); finishSession({ show: true }); return; }
    if (!running) { startConversation(); return; }
    stopConversation();
    finishSession({ show: true });
  });
  $('cta').addEventListener('click', () => selected && openConversation(selected));
  $('back').addEventListener('click', leaveConversation);
  $('mic').addEventListener('click', () => onMicClick());
  $('speak-mic').addEventListener('click', () => onMicClick());
  $('call-answer').addEventListener('click', answerCall);
  $('call-decline').addEventListener('click', declineCall);
  $('call-hangup').addEventListener('click', hangUp);
  $('call-mute').addEventListener('click', toggleMute);
  $('speak-toggle').addEventListener('click', () => { speakOn = !speakOn; settings.save({ speakMode: speakOn }); applySpeakMode(); });
  $('speak-auto').addEventListener('change', (e) => { settings.save({ autoListen: e.target.checked }); idleSince = Date.now(); });
  speakOn = settings.get().speakMode === true;
  setInterval(speakTick, 250);
  $('phrases-btn').addEventListener('click', () => ($('phrases-sheet').hidden ? openPhrases() : closePhrases()));
  $('phrases-close').addEventListener('click', closePhrases);
  $('stage-toggle').addEventListener('click', () => { settings.save({ stageHidden: settings.get().stageHidden !== true }); applyStageVisibility(); });
  $('contact-search').addEventListener('input', (e) => filterContacts(e.target.value));
  $('topic-input').addEventListener('input', (e) => settings.save({ topic: e.target.value }));
  document.querySelectorAll('#scenario-box [data-scenario]').forEach((b) => b.addEventListener('click', () => {
    settings.save({ scenario: b.dataset.scenario });
    updateScenarioBox();
  }));
  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('input');
    sendUserText(input.value);
    input.value = '';
    autosize();
  });
  $('input').addEventListener('input', autosize);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('phrases-sheet').hidden) closePhrases(); });
  $('input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('form').requestSubmit(); }
  });
}

// Chamado quando /api/config chega.
export function chatReady() {
  $('voice-warn').hidden = cfg().voiceReady;
  if (!cfg().voiceReady || !micSupported()) {
    $('mic').disabled = true;
    $('mic').title = !cfg().voiceReady ? 'O microfone precisa da chave do Deepgram no .env' : 'Seu navegador não consegue gravar áudio.';
  }
  applySpeakMode();
  renderContacts();
}
