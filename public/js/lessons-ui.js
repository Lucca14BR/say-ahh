// Tela "Lições": a trilha do nível, o detalhe de cada lição e a criação de lições com IA.
import { $, el, esc, icon, mascot } from './dom.js';
import { post } from './api.js';
import { app } from './app-state.js';
import { profile, progress, settings, customLessons } from './store.js';
import { levelLabel, LEVELS, levelOrDefault } from './levels.js';
import { withStatus, findLesson, nextLesson } from './lessons-index.js';
import { startMission } from './mission-ui.js';
import { validateLesson } from './lesson-schema.js';

const AREA_LABEL = { consultorio: 'Consultório', diaadia: 'Dia a dia' };
const STATUS_TEXT = { done: 'Concluída', current: 'Começar agora', locked: 'Conclua a anterior' };
const STATUS_ICON = { done: 'circle-check', current: 'play', locked: 'lock' };

export function renderLessons() {
  const p = profile.get();
  const items = withStatus();
  const done = items.filter((x) => x.status === 'done').length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;
  const nextLevel = LEVELS[LEVELS.findIndex((l) => l.id === levelOrDefault(p.level)) + 1];

  const cards = items.map(({ lesson, status }) => `
    <div class="lesson-node-wrap">
      <button class="lesson-path-card ${status}" data-lesson="${esc(lesson.id)}" type="button" ${status === 'locked' ? 'disabled' : ''}>
        <span class="lesson-path-icon ${status === 'locked' ? 'locked' : status === 'done' ? 'done' : ''}">${icon(status === 'locked' ? 'lock' : lesson.icon)}</span>
        <span class="lesson-path-body">
          <strong>${esc(lesson.title)}</strong>
          <span class="lesson-path-status ${status}">${icon(STATUS_ICON[status])} ${STATUS_TEXT[status]}</span>
          <span><span class="lesson-tag">${AREA_LABEL[lesson.area]}</span>${lesson.id.startsWith('ia-') ? ' <span class="lesson-tag ai">Criada por IA</span>' : ''}</span>
        </span>
        ${status === 'done' ? `<span class="lesson-path-check">${icon('check')}</span>` : ''}
      </button>
    </div>
    <div class="lesson-path-connector"></div>`).join('');

  $('lessons-list').innerHTML = `
    <div class="lesson-screen-header"><span class="flag-us small" role="img" aria-label="Bandeira dos Estados Unidos"></span><h1>Inglês</h1></div>
    <div class="lesson-level-summary">
      <div class="lesson-level-row">${esc(levelLabel(p.level))}</div>
      <div class="lesson-progress-row"><div class="lesson-progress-track"><div class="lesson-progress-fill" style="width:${pct}%"></div></div><span class="lesson-progress-pct">${done}/${items.length}</span></div>
    </div>
    <div class="lesson-path">
      ${cards}
      <div class="lesson-path-next"><span class="lesson-path-icon">${icon('lock')}</span>${nextLevel ? `Mais lições no nível ${esc(nextLevel.label)}` : 'Você está no nível mais alto'}</div>
    </div>
    <div class="generate-card" id="generate-card">
      <h3>Criar lição com IA</h3>
      <div class="hint">Escreva um tema e a IA monta uma lição no seu nível, com palavras, imagens, frases e mini diálogos.</div>
      <input id="generate-topic" aria-label="Tema da lição" maxlength="120" placeholder="Ex.: aparelho ortodôntico, pedir um café…" autocomplete="off">
      <button id="generate-btn" type="button">${icon('sparkles')} Criar lição</button>
      <div class="generate-status" id="generate-status" role="status"></div>
    </div>`;
}

async function generate() {
  const topic = $('generate-topic').value.trim();
  const status = $('generate-status');
  const btn = $('generate-btn');
  status.classList.remove('error');
  if (topic.length < 3) { status.textContent = 'Escreva um tema com pelo menos 3 letras.'; status.classList.add('error'); return; }
  btn.disabled = true;
  status.textContent = 'Criando a lição… leva alguns segundos.';
  try {
    const level = profile.get().level;
    const { lesson } = await post('/api/lesson', { topic, level, textModel: settings.get().textModel });
    if (validateLesson(lesson).length) throw new Error('A IA devolveu uma lição incompleta. Tente de novo.');
    customLessons.add(level, lesson);
    app.refresh();
    openLesson(lesson.id);
  } catch (err) {
    status.textContent = 'Não consegui criar agora: ' + err.message;
    status.classList.add('error');
    btn.disabled = false;
  }
}

export function openLesson(id) {
  const lesson = findLesson(id);
  if (!lesson) return;
  const items = withStatus();
  const idx = items.findIndex((x) => x.lesson.id === id);
  const status = items[idx].status;
  const done = status === 'done';
  const first = lesson.vocab[0].en;
  const total = lesson.vocab.length;
  const detail = $('lesson-detail');
  detail.innerHTML = `
    <div class="lesson-screen-header">
      <button class="lesson-back" id="lesson-back" type="button" aria-label="Voltar às lições">${icon('arrow-left')}</button>
      <span class="flag-us small" role="img" aria-label="Bandeira dos Estados Unidos"></span>
    </div>
    <div class="lesson-overview-level">${esc(levelLabel(profile.get().level))} · ${AREA_LABEL[lesson.area]}</div>
    <h2 id="lesson-title">${idx + 1}. ${esc(lesson.title)}</h2>
    <p class="lesson-overview-desc">${esc(lesson.intro)}</p>
    <div class="lesson-progress-row"><div class="lesson-progress-track"><div class="lesson-progress-fill" style="width:${done ? 100 : 0}%"></div></div><span class="lesson-progress-pct">${done ? total : 0}/${total}</span></div>
    <div class="lesson-hero-card"><span class="lesson-hero-bubble">${esc(first)}!</span>${mascot('reading', 'mascot-svg')}</div>
    <div class="lesson-words" aria-label="Palavras desta lição">${lesson.vocab.map((v) => `<span class="lesson-word"><span class="lesson-word-emoji" aria-hidden="true">${esc(v.emoji)}</span><span class="lesson-word-text"><strong>${esc(v.en)}</strong><small>${esc(v.pt)}</small></span></span>`).join('')}</div>
    <button class="lesson-start-btn" id="lesson-start-btn" type="button">${done ? 'Praticar de novo' : 'Começar lição'} ${icon('arrow-right', 'btn-icon-sm')}</button>
    <div class="lesson-overview-checklist-title">O que você vai aprender:</div>
    <div class="lesson-overview-checklist">
      <div class="lesson-checklist-item">${icon('book-open')} ${total} palavras novas, com imagem</div>
      <div class="lesson-checklist-item">${icon('message-circle')} ${lesson.phrases.length} frases úteis para montar e falar</div>
      <div class="lesson-checklist-item">${icon('mic')} Pronúncia</div>
      <div class="lesson-checklist-item">${icon('messages-square')} ${(lesson.dialogues || []).length} mini diálogos</div>
    </div>`;
  $('lessons-list').classList.add('hidden');
  detail.classList.add('active');
  app.go('lessons');
  $('lesson-back').addEventListener('click', closeDetail);
  $('lesson-start-btn').addEventListener('click', () => startMission(lesson));
  $('screen-lessons').scrollTop = 0;
}

export function closeDetail() {
  $('lesson-detail').classList.remove('active');
  $('lessons-list').classList.remove('hidden');
}

export function initLessons() {
  $('lessons-list').addEventListener('click', (e) => {
    const card = e.target.closest('[data-lesson]');
    if (card && !card.disabled) return openLesson(card.dataset.lesson);
    if (e.target.closest('#generate-btn')) generate();
  });
  $('lessons-list').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'generate-topic') generate(); });
}

export { nextLesson };
