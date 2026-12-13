// A missão de uma lição, em tela cheia: cartões com imagem, testes, frases, ouvir, falar e diálogos.
import { $, el, icon, mascot, lockBackground } from './dom.js';
import { app } from './app-state.js';
import { profile, progress } from './store.js';
import { buildMission, gradedCount, percentOf, speechMatches, orderMatches, retryStep, shuffle } from './missions.js';
import { speakText, micSupported, startRecording, transcribe, stopAudio } from './voice.js';
import { nextLesson } from './lessons-index.js';
import { loadPhoto, prefetchLesson } from './photos.js';
import { play } from './sfx.js';
import { confetti, countUp, fillRing } from './fx.js';

const PASS_PERCENT = 60;           // abaixo disso a lição não conta como concluída
let lesson = null;
let steps = [];
let index = 0;
let correct = 0;
let skipped = 0;
let audioText = '';
let recording = null;
let micStarting = false;
let opener = null;                // quem abriu a missão: recebe o foco de volta
let token = 0;                     // sobe a cada passo: respostas atrasadas do microfone são ignoradas

const body = () => $('practice-body');
const check = () => $('practice-check');

function updateTopbar() {
  $('practice-progress-fill').style.width = `${steps.length ? (index / steps.length) * 100 : 0}%`;
  $('practice-progress-label').textContent = `${Math.min(index + 1, steps.length)}/${steps.length}`;
}

function radioOptions(options, onPick) {
  const wrap = el('div', 'pm-options');
  options.forEach((text) => {
    const b = el('button', 'pm-option');
    b.type = 'button'; b.dataset.value = text; b.dataset.sfx = 'pick';
    b.append(el('span', 'pm-radio'), el('span', 'pm-option-text', text));
    b.addEventListener('click', () => {
      wrap.querySelectorAll('.pm-option').forEach((o) => o.classList.remove('selected'));
      b.classList.add('selected');
      onPick(text);
    });
    wrap.appendChild(b);
  });
  return wrap;
}

function feedback(state, shown) {
  if (document.getElementById('practice-feedback')) return;   // cada passo vale uma resposta só
  token += 1;                                                  // o microfone deste passo não responde mais
  const step = steps[index];
  if (state === 'correct' && !step.retry) correct += 1;
  if (state === 'wrong') { const again = retryStep(step); if (again) { steps.push(again); updateTopbar(); } }
  check().style.display = 'none';
  play(state === 'correct' ? 'correct' : 'wrong');
  body().classList.add(state === 'correct' ? 'fb-correct' : 'fb-wrong');
  const panel = el('div', `practice-feedback show ${state}`);
  panel.id = 'practice-feedback';
  panel.setAttribute('role', 'status');
  const msg = el('span');
  msg.insertAdjacentHTML('afterbegin', icon(state === 'correct' ? 'circle-check' : 'circle-x'));
  msg.appendChild(document.createTextNode(state === 'correct' ? 'Correto!' : `Era: ${shown}`));
  const next = el('button', '', 'Continuar');
  next.type = 'button'; next.id = 'feedback-continue';
  next.addEventListener('click', () => { panel.remove(); advance(); });
  panel.append(msg, next);
  $('practice-screen').appendChild(panel);
  next.focus();
}

function advance() {
  recording?.stop();
  index += 1;
  render();
}

function render() {
  token += 1;
  document.getElementById('practice-feedback')?.remove();
  if (index >= steps.length) return renderResult();
  const step = steps[index];
  updateTopbar();
  const b = body();
  b.replaceChildren();
  b.className = 'practice-body pm-enter';
  check().style.display = 'block';
  check().disabled = false;
  check().textContent = 'Verificar';
  check().onclick = null;
  $('practice-screen').scrollTop = 0;
  if (step.retry) b.appendChild(el('div', 'pm-retry', 'Mais uma vez, para fixar'));
  RENDERERS[step.type](step, b);
}

function hearButton(text, label = 'Ouvir') {
  const hear = el('button', 'pm-hear'); hear.type = 'button';
  hear.insertAdjacentHTML('afterbegin', icon('volume-2'));
  hear.appendChild(document.createTextNode(label));
  hear.addEventListener('click', () => say(text, hear));
  return hear;
}

function nextButton(label = 'Próximo →') {
  check().textContent = label;
  check().onclick = advance;
}

// Foto da palavra (Pexels) com o título embaixo. Enquanto carrega, ou sem foto, fica o emoji.
function attachPhoto(slot, step, { caption = true } = {}) {
  if (!step.photoQ || !app.cfg?.imagesReady) return;
  loadPhoto(step.photoQ).then((p) => {
    if (!p || !slot.isConnected) return;
    const fig = el('figure', 'pm-figure');
    const img = el('img'); img.src = p.url; img.alt = step.en; img.loading = 'eager';
    img.addEventListener('load', () => { if (slot.isConnected) { slot.replaceChildren(fig); fig.classList.add('in'); } });
    fig.appendChild(img);
    if (caption) fig.appendChild(el('figcaption', '', step.en));
    const credit = el('a', 'pm-photo-credit', 'Foto: ' + (p.photographer || 'Pexels'));
    credit.href = p.pageUrl; credit.target = '_blank'; credit.rel = 'noopener';
    fig.appendChild(credit);
    const badge = el('span', 'pm-figure-emoji', step.emoji); badge.setAttribute('aria-hidden', 'true');
    fig.appendChild(badge);
  });
}

function renderLearn(step, b) {
  audioText = step.en;
  const card = el('div', 'pm-learn-card');
  const pic = el('div', 'pm-emoji'); pic.textContent = step.emoji; pic.setAttribute('aria-hidden', 'true');
  const photoSlot = el('div', 'pm-photo-slot'); photoSlot.appendChild(pic);
  attachPhoto(photoSlot, step);
  const row = el('div', 'pm-word-row'); row.appendChild(el('strong', '', step.en));
  card.append(photoSlot, row, el('div', 'pm-translation', step.pt), hearButton(step.en));
  b.appendChild(card);
  if (step.example) {
    const ex = el('div', 'pm-example');
    ex.append(el('div', 'pm-example-label', 'Exemplo'), el('div', 'pm-example-en', step.example.en), el('div', 'pm-example-pt', step.example.pt), hearButton(step.example.en, 'Ouvir a frase'));
    b.appendChild(ex);
  }
  nextButton();
}

function renderPicture(step, b) {
  audioText = step.en;
  let picked = null;
  b.append(el('h2', 'pm-heading', 'Qual é a imagem?'), el('div', 'practice-word', step.en), hearButton(step.en));
  const grid = el('div', 'pm-picture-grid');
  step.options.forEach((emoji, i) => {
    const o = el('button', 'pm-picture-option'); o.type = 'button'; o.dataset.value = emoji; o.dataset.sfx = 'pick';
    o.setAttribute('aria-label', `Imagem ${i + 1}`);
    o.textContent = emoji;
    o.addEventListener('click', () => {
      grid.querySelectorAll('.pm-picture-option').forEach((x) => x.classList.remove('selected'));
      o.classList.add('selected'); picked = emoji; check().disabled = false;
    });
    grid.appendChild(o);
  });
  b.appendChild(grid);
  check().disabled = true;
  check().onclick = () => picked && feedback(picked === step.answer ? 'correct' : 'wrong', step.answer);
}

function renderListenWord(step, b) {
  audioText = step.answer;
  let picked = null;
  const play = el('button', 'pm-play-btn'); play.type = 'button'; play.setAttribute('aria-label', 'Ouvir');
  play.innerHTML = icon('play');
  play.addEventListener('click', () => say(step.answer, play));
  b.append(el('h2', 'pm-heading', 'Qual palavra você ouviu?'), play);
  b.appendChild(radioOptions(step.options, (v) => { picked = v; check().disabled = false; }));
  check().disabled = true;
  check().onclick = () => picked && feedback(picked === step.answer ? 'correct' : 'wrong', step.answer);
}

function renderMatch(step, b) {
  b.append(el('h2', 'pm-heading', 'Combine os pares'), el('div', 'practice-hint', 'Toque numa palavra em inglês e depois na tradução.'));
  const cols = el('div', 'pm-match');
  const left = el('div', 'pm-match-col'); const right = el('div', 'pm-match-col');
  let mistakes = 0; let pending = null; let matched = 0;
  const mk = (text, side, key) => {
    const x = el('button', 'pm-match-item', text); x.type = 'button'; x.dataset.sfx = side === 'en' ? 'pick' : 'none';
    x.addEventListener('click', () => {
      if (x.classList.contains('done') || document.getElementById('practice-feedback')) return;
      if (side === 'en') {
        left.querySelectorAll('.pm-match-item').forEach((o) => o.classList.remove('selected'));
        pending = { node: x, key }; x.classList.add('selected');
        return;
      }
      if (!pending) return;
      if (pending.key === key) {
        pending.node.classList.remove('selected'); pending.node.classList.add('done'); x.classList.add('done');
        pending = null; matched += 1; play('match');
        if (matched === step.pairs.length) feedback(mistakes > 1 ? 'wrong' : 'correct', step.pairs.map(([en, pt]) => `${en} = ${pt}`).join(' · '));
      } else {
        mistakes += 1; play('wrong');
        x.classList.add('wrong');
        setTimeout(() => x.classList.remove('wrong'), 450);
      }
    });
    return x;
  };
  step.pairs.forEach(([en]) => left.appendChild(mk(en, 'en', en)));
  shuffle(step.pairs).forEach(([en, pt]) => right.appendChild(mk(pt, 'pt', en)));
  cols.append(left, right);
  b.appendChild(cols);
  check().style.display = 'none';
}

function renderTip(step, b) {
  const card = el('div', 'pm-tip');
  const ic = el('span', 'pm-tip-icon'); ic.innerHTML = icon('lightbulb');
  card.append(ic, el('strong', '', 'Dica da capivara'), el('p', '', step.text));
  const mas = el('div', 'pm-tip-mascot'); mas.innerHTML = mascot('thinking');
  b.append(card, mas);
  nextButton();
}

function renderPhrases(step, b) {
  b.append(el('h2', 'pm-heading', 'Frases para usar'), el('div', 'practice-hint', 'Ouça cada uma. Daqui a pouco você vai montar e falar algumas.'));
  const list = el('div', 'pm-phrase-list');
  step.list.forEach((p) => {
    const row = el('div', 'pm-phrase');
    const copy = el('div', 'pm-phrase-copy'); copy.append(el('strong', '', p.en), el('span', '', p.pt));
    const btn = el('button', 'pm-phrase-play'); btn.type = 'button'; btn.setAttribute('aria-label', `Ouvir: ${p.en}`);
    btn.innerHTML = icon('volume-2');
    btn.addEventListener('click', () => say(p.en, btn));
    row.append(copy, btn);
    list.appendChild(row);
  });
  b.appendChild(list);
  nextButton();
}

function renderOrder(step, b) {
  audioText = step.answer;
  b.append(el('h2', 'pm-heading', 'Monte a frase'), el('div', 'pm-order-pt', step.pt));
  const line = el('div', 'pm-order-line');
  const bank = el('div', 'pm-order-bank');
  const picked = [];
  const refresh = () => { line.classList.toggle('empty', !picked.length); check().disabled = picked.length !== step.words.length; };
  const chip = (word, i) => {
    const c = el('button', 'pm-chip', word); c.type = 'button'; c.dataset.sfx = 'pick';
    c.addEventListener('click', () => {
      if (document.getElementById('practice-feedback')) return;
      if (c.parentElement === line) { picked.splice(picked.indexOf(i), 1); bank.appendChild(c); } else { picked.push(i); line.appendChild(c); }
      refresh();
    });
    return c;
  };
  step.words.forEach((w, i) => bank.appendChild(chip(w, i)));
  b.append(line, bank);
  refresh();
  check().onclick = () => feedback(orderMatches(step, picked.map((i) => step.words[i])) ? 'correct' : 'wrong', step.answer);
}

function renderFill(step, b) {
  let picked = null;
  b.append(el('h2', 'pm-heading', 'Complete a frase'), el('div', 'pm-fill-sentence', step.en), el('div', 'pm-order-pt', step.pt));
  b.appendChild(radioOptions(step.options, (v) => { picked = v; check().disabled = false; }));
  check().disabled = true;
  check().onclick = () => picked && feedback(picked.toLowerCase() === step.answer.toLowerCase() ? 'correct' : 'wrong', step.answer);
}

function renderChoose(step, b) {
  audioText = step.en;
  let picked = null;
  const slot = el('div', 'pm-photo-slot small');
  b.append(el('h2', 'pm-heading', 'O que significa?'), slot, el('div', 'practice-word', step.en));
  attachPhoto(slot, step, { caption: false });
  b.appendChild(radioOptions(step.options, (v) => { picked = v; check().disabled = false; }));
  check().disabled = true;
  check().onclick = () => picked && feedback(picked === step.answer ? 'correct' : 'wrong', step.answer);
}

function renderListen(step, b) {
  audioText = step.answer;
  let picked = null;
  const mas = el('div', 'pm-listen-mascot'); mas.innerHTML = mascot('listening');
  const play = el('button', 'pm-play-btn'); play.type = 'button'; play.setAttribute('aria-label', 'Ouvir');
  play.innerHTML = icon('play');
  play.addEventListener('click', () => say(step.answer, play));
  b.append(el('h2', 'pm-heading', 'Ouça e selecione'), mas, play, el('div', 'pm-listen-question', 'Qual é a frase que você ouviu?'));
  b.appendChild(radioOptions(step.options, (v) => { picked = v; check().disabled = false; }));
  check().disabled = true;
  check().onclick = () => picked && feedback(picked === step.answer ? 'correct' : 'wrong', step.answer);
}

function renderSpeak(step, b) {
  audioText = step.en;
  const canSpeak = Boolean(app.cfg?.voiceReady) && micSupported();
  const mic = el('button', 'practice-mic-btn'); mic.type = 'button'; mic.setAttribute('aria-label', 'Falar');
  mic.innerHTML = icon('mic', 'btn-icon');
  const hint = el('div', 'practice-hint', canSpeak ? 'Toque no microfone e fale.' : (!app.cfg?.voiceReady ? 'A voz precisa da chave do Deepgram no arquivo .env.' : 'Seu navegador não consegue gravar áudio.'));
  hint.id = 'practice-heard';
  const mas = el('div', 'pm-speak-mascot'); mas.innerHTML = mascot('talking');
  const skip = el('button', 'pm-skip', 'Não consigo falar agora'); skip.type = 'button';
  skip.addEventListener('click', () => { skipped += 1; advance(); });
  b.append(el('h2', 'pm-heading', 'Fale a frase'), mic, el('div', 'pm-speak-phrase', step.en), el('div', 'pm-speak-translation', `(${step.pt})`), mas, hint, skip);
  check().style.display = 'none';
  mic.disabled = !canSpeak;

  const mine = token;
  mic.addEventListener('click', async () => {
    if (document.getElementById('practice-feedback') || micStarting) return;
    if (recording) { recording.stop(); return; }
    micStarting = true;
    let ctl;
    try { ctl = await startRecording(); } catch { hint.textContent = 'Não consegui usar o microfone. Permita o acesso nas configurações do navegador.'; return; } finally { micStarting = false; }
    if (mine !== token) { ctl.stop(); return; }   // já passou para outro passo enquanto pedia permissão
    recording = ctl;
    mic.classList.add('listening');
    hint.textContent = 'Estou ouvindo…';
    const { blob } = await ctl.done;
    recording = null;
    mic.classList.remove('listening');
    if (mine !== token) return;                       // a pessoa já passou para outro passo
    if (!blob) { hint.textContent = 'Não ouvi nada. Toque no microfone e tente de novo.'; return; }
    mic.classList.add('thinking'); mic.disabled = true;
    hint.textContent = 'Conferindo…';
    try {
      const { text } = await transcribe(blob);
      if (mine !== token) return;
      mic.classList.remove('thinking'); mic.disabled = false;
      if (!text) { hint.textContent = 'Não consegui entender. Fale de novo, um pouco mais perto do microfone.'; return; }
      hint.textContent = `Você disse: ${text}`;
      feedback(speechMatches(step.en, text) ? 'correct' : 'wrong', step.en);
    } catch (err) {
      if (mine !== token) return;
      mic.classList.remove('thinking'); mic.disabled = false;
      hint.textContent = 'Erro: ' + err.message;
    }
  });
}

function renderDialogue(step, b) {
  audioText = step.they;
  let picked = null;
  const chat = el('div', 'pm-chat');
  const left = el('div', 'pm-chat-row');
  const av = el('span', 'pm-chat-avatar'); av.innerHTML = mascot('avatar');
  const bubble = el('div', 'pm-chat-bubble', step.they);
  if (step.theyPt) bubble.appendChild(el('small', 'pm-chat-pt', step.theyPt));
  left.append(av, bubble);
  const right = el('div', 'pm-chat-row me');
  const blank = el('div', 'pm-chat-bubble blank', '?');
  right.appendChild(blank);
  chat.append(left, right);
  const chips = el('div', 'pm-chips');
  step.options.forEach((text) => {
    const c = el('button', 'pm-chip', text);
    c.type = 'button'; c.dataset.sfx = 'pick';
    c.addEventListener('click', () => {
      chips.querySelectorAll('.pm-chip').forEach((x) => x.classList.remove('selected'));
      c.classList.add('selected');
      picked = text;
      blank.textContent = text;
      blank.classList.add('filled');
      check().disabled = false;
    });
    chips.appendChild(c);
  });
  b.append(el('h2', 'pm-heading', 'Complete o diálogo'), chat, hearButton(step.they, 'Ouvir a pergunta'), chips);
  check().disabled = true;
  check().onclick = () => picked && feedback(picked === step.answer ? 'correct' : 'wrong', step.answer);
}

const RENDERERS = { learn: renderLearn, picture: renderPicture, choose: renderChoose, listenWord: renderListenWord, match: renderMatch, tip: renderTip, phrases: renderPhrases, order: renderOrder, fill: renderFill, listen: renderListen, speak: renderSpeak, dialogue: renderDialogue };

async function say(text, btn) {
  btn.disabled = true;
  try { await speakText(text, { voiceReady: app.cfg?.voiceReady }); } finally { btn.disabled = false; }
}

function renderResult() {
  const graded = gradedCount(steps) - skipped;
  const percent = percentOf(correct, graded);
  const passed = percent >= PASS_PERCENT;
  let xp = 0;
  play(passed ? 'complete' : 'soft');
  if (passed) xp = progress.completeLesson({ level: lesson.level, id: lesson.id }).xpGained;
  app.refresh();
  $('practice-progress-fill').style.width = '100%';
  $('practice-progress-label').textContent = `${steps.length}/${steps.length}`;
  check().style.display = 'none';

  const b = body();
  b.replaceChildren();
  const mark = el('div', 'summary-mark'); mark.innerHTML = mascot(passed ? 'celebrate' : 'thinking');
  const ring = el('div', 'score-ring');
  ring.innerHTML = `<div class="score-ring-inner"><span class="pct">0%</span><span class="lbl">acerto</span></div>`;
  fillRing(ring, percent); countUp(ring.querySelector('.pct'), percent, { suffix: '%' });
  b.append(mark, ring, el('h3', '', passed ? 'Lição concluída!' : 'Quase lá!'));
  b.appendChild(el('p', 'practice-hint', `${correct} de ${graded} exercícios certos`));
  if (passed) b.appendChild(el('p', xp ? 'result-xp' : 'practice-hint', xp ? `+${xp} XP` : 'Você já tinha concluído esta lição, então não ganha XP de novo.'));
  else b.appendChild(el('p', 'practice-hint', `Acerte pelo menos ${PASS_PERCENT}% para concluir a lição e liberar a próxima. Tente de novo!`));

  const actions = el('div', 'result-actions');
  const upNext = passed ? nextLesson() : null;
  if (upNext) { const n = el('button', '', `Próxima: ${upNext.title}`); n.type = 'button'; n.addEventListener('click', () => { closeMission(); app.openLesson(upNext.id); }); actions.appendChild(n); }
  if (!passed) { const r = el('button', '', 'Tentar de novo'); r.type = 'button'; r.addEventListener('click', () => startMission(lesson)); actions.appendChild(r); }
  const back = el('button', upNext || !passed ? 'ghost' : '', 'Voltar às lições'); back.type = 'button';
  back.addEventListener('click', () => { closeMission(); app.go('lessons', { list: true }); });
  actions.appendChild(back);
  b.appendChild(actions);
  b.classList.add('pm-result');
  if (passed) confetti($('practice-screen'));
}

export function startMission(l) {
  lesson = l;
  steps = buildMission(l);
  prefetchLesson(l);
  index = 0; correct = 0; skipped = 0;
  $('practice-lesson-title').textContent = l.title;
  document.getElementById('practice-feedback')?.remove();
  opener = document.activeElement;
  lockBackground(true);
  $('practice-screen').classList.remove('hidden');
  render();
  $('practice-close').focus();
}

export function closeMission() {
  recording?.stop();
  stopAudio();
  token += 1;
  document.getElementById('practice-feedback')?.remove();
  $('practice-screen').classList.add('hidden');
  lockBackground(false);
  if (opener && document.contains(opener)) opener.focus();
  opener = null;
}

export function initMission() {
  $('practice-close').addEventListener('click', closeMission);
  $('practice-speak-btn').addEventListener('click', () => { if (audioText) speakText(audioText, { voiceReady: app.cfg?.voiceReady }); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('practice-screen').classList.contains('hidden')) closeMission(); });
}
