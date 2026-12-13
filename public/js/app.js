// Say Ahh: ponto de partida. Liga as telas, o menu, a busca e o primeiro acesso.
import { $, el, lockBackground } from './dom.js';
import { getConfig } from './api.js';
import { app } from './app-state.js';
import { profile, history as store, review } from './store.js';
import { LEVELS } from './levels.js';
import { currentLessons } from './lessons-index.js';
import { renderHome, initHome } from './home-ui.js';
import { renderLessons, openLesson, closeDetail, initLessons } from './lessons-ui.js';
import { initMission } from './mission-ui.js';
import { renderProfile, initProfile } from './profile-ui.js';
import { renderHistory, openDetail } from './history-ui.js';
import { initSettings, openSettings } from './settings-ui.js';
import { initChat, chatReady, pauseChat, startChat } from './chat.js';
import { initClickSounds } from './sfx.js';
import { initPwa } from './pwa.js';
import { initReview } from './review-deck.js';

let active = 'home';

const renderers = { home: renderHome, lessons: renderLessons, profile: renderProfile };

function go(screen, opts = {}) {
  if (active === 'chat' && screen !== 'chat') pauseChat();   // saiu da conversa: para o áudio e guarda no histórico
  active = screen;
  document.querySelectorAll('.screen').forEach((s) => { const on = s.id === `screen-${screen}`; s.classList.toggle('active', on); s.inert = !on; });   // tela escondida não recebe Tab
  document.querySelectorAll('.nav-btn[data-screen]').forEach((b) => b.classList.toggle('active', b.dataset.screen === screen));
  if (screen === 'lessons') { if (opts.list || !$('lesson-detail').classList.contains('active')) closeDetail(); }
  if (screen === 'history') { if (opts.open) openDetail(opts.open); else renderHistory(); }
  else renderers[screen]?.();
  if (opts.focus === 'generate') { const input = $('generate-topic'); input?.scrollIntoView({ block: 'center' }); input?.focus(); }
  $('content').querySelector('.screen.active')?.scrollTo?.(0, 0);
}

function refresh() {
  if (!profile.exists()) return;
  renderHome();
  renderLessons();
  renderProfile();
  if (active === 'history') renderHistory();
}

app.go = go;
app.refresh = refresh;
app.openLesson = (id) => openLesson(id);
app.startChat = (kind) => startChat(kind);

// ---------- menu ----------
function initNav() {
  document.addEventListener('click', (e) => {
    const screenBtn = e.target.closest('[data-screen]');
    if (screenBtn && !screenBtn.closest('#screen-home, #screen-profile')) go(screenBtn.dataset.screen, { list: true });
    if (e.target.closest('[data-open="settings"]') && !e.target.closest('#screen-profile')) openSettings();
  });
}

// ---------- busca ----------
const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function initSearch() {
  const input = $('global-search');
  const box = $('search-results');
  const close = () => { box.classList.remove('open'); box.replaceChildren(); };
  input.addEventListener('input', () => {
    const q = norm(input.value).trim();
    if (q.length < 2) return close();
    const hits = currentLessons().filter((l) => norm(`${l.title} ${l.vocab.map((v) => `${v.en} ${v.pt}`).join(' ')}`).includes(q)).slice(0, 6);
    box.replaceChildren(...(hits.length ? hits.map((l) => {
      const b = el('button', 'search-result', l.title);
      b.type = 'button';
      b.appendChild(el('small', '', l.intro));
      b.addEventListener('click', () => { input.value = ''; close(); openLesson(l.id); });
      return b;
    }) : [el('div', 'search-result', 'Nada encontrado')]));
    box.classList.add('open');
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.global-search')) close(); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { input.value = ''; close(); } });
}

// ---------- primeiro acesso ----------
function showOnboarding() {
  const overlay = $('onboarding');
  const draft = { name: '', level: 'intermediate', goal: 'ambos' };
  const steps = [...overlay.querySelectorAll('.onb-step')];
  const dots = [...$('onb-dots').children];
  const show = (n) => {
    steps.forEach((s, i) => s.classList.toggle('active', i === n));
    dots.forEach((d, i) => d.classList.toggle('done', i <= n));
    steps[n].querySelector('input, button')?.focus();
  };
  $('onb-levels').replaceChildren(...LEVELS.map((l) => {
    const b = el('button', 'onb-option', l.label);
    b.type = 'button';
    b.appendChild(el('small', '', l.desc));
    b.addEventListener('click', () => { draft.level = l.id; show(2); });
    return b;
  }));
  const name = $('onb-name');
  const next = $('onb-next-0');
  const sync = () => { next.disabled = !name.value.trim(); };
  name.addEventListener('input', sync);
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter' && name.value.trim()) next.click(); });
  next.addEventListener('click', () => { draft.name = name.value.trim(); show(1); });
  overlay.querySelectorAll('[data-goal]').forEach((b) => b.addEventListener('click', () => {
    draft.goal = b.dataset.goal;
    profile.save(draft);
    overlay.classList.add('hidden');
    lockBackground(false);
    refresh();
    go('home');
  }));
  sync();
  lockBackground(true);
  overlay.classList.remove('hidden');
  name.focus();
}

// ---------- início ----------
async function boot() {
  initNav();
  initSearch();
  initHome(); initLessons(); initMission(); initProfile(); initSettings(); initChat(); initClickSounds(); initPwa(); initReview();
  try {
    app.cfg = await getConfig();
  } catch {
    $('screen-home').innerHTML = '<p class="empty-note">Não consegui falar com o servidor. Ele está rodando? (npm start)</p>';
    return;
  }
  chatReady();
  review.importHistory(store.list().map((s) => store.get(s.id)).filter(Boolean));   // correções de conversas antigas viram cartões (uma vez)
  if (profile.exists()) { refresh(); go('home'); } else showOnboarding();
}

boot();
