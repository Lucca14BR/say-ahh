// Tela "Revisar": passa pelos cartões que vencem hoje. Primeiro a frente, depois a resposta, e a usuária diz se acertou.
import { $, el, icon, mascot } from './dom.js';
import { app } from './app-state.js';
import { review } from './store.js';
import { speakText } from './voice.js';

const BATCH = 10;
let queue = [];
let index = 0;
let got = 0;

const dlg = () => $('review-dialog');

function frame(children) {
  const total = queue.length;
  const head = el('div', 'rv-head');
  const title = el('strong', '', 'Revisar');
  const count = el('span', 'rv-count', total ? `${Math.min(index + 1, total)} de ${total}` : '');
  const close = el('button', 'rv-close');
  close.type = 'button'; close.setAttribute('aria-label', 'Fechar');
  close.innerHTML = icon('x');
  close.addEventListener('click', closeReview);
  head.append(title, count, close);
  const bar = el('div', 'rv-bar');
  const fill = el('div', 'rv-fill');
  fill.style.width = total ? `${(index / total) * 100}%` : '0%';
  bar.appendChild(fill);
  dlg().replaceChildren(head, bar, ...children);
}

function emptyState() {
  const s = review.stats();
  const box = el('div', 'rv-done');
  box.insertAdjacentHTML('afterbegin', mascot('happy', 'rv-mascot'));
  box.appendChild(el('h3', '', s.total ? 'Cartões em dia!' : 'Ainda não há cartões'));
  box.appendChild(el('p', '', s.total
    ? `Você acertou ${got} agora. ${s.learned} de ${s.total} já estão bem aprendidos.`
    : 'Quando o tutor corrigir uma frase sua, ela vira um cartão aqui para você treinar depois.'));
  const ok = el('button', 'rv-primary', 'Fechar');
  ok.type = 'button';
  ok.addEventListener('click', closeReview);
  box.appendChild(ok);
  frame([box]);
}

function showCard(revealed) {
  const c = queue[index];
  if (!c) return emptyState();
  const card = el('div', 'rv-card');
  card.appendChild(el('div', 'rv-label', c.kind === 'fix' ? 'Você disse:' : 'Como se diz em inglês?'));
  card.appendChild(el('p', c.kind === 'fix' ? 'rv-front rv-wrong' : 'rv-front', c.front));
  const actions = el('div', 'rv-actions');
  if (!revealed) {
    card.appendChild(el('p', 'rv-ask', c.kind === 'fix' ? 'Como ficaria natural? Pense e toque para ver.' : 'Tente lembrar e toque para ver.'));
    const show = el('button', 'rv-primary', 'Mostrar a resposta');
    show.type = 'button';
    show.addEventListener('click', () => showCard(true));
    actions.appendChild(show);
  } else {
    card.appendChild(el('div', 'rv-label', 'Melhor assim:'));
    const row = el('div', 'rv-answer');
    row.appendChild(el('p', 'rv-back', c.back));
    if (app.cfg?.voiceReady) {
      const say = el('button', 'rv-say');
      say.type = 'button'; say.title = 'Ouvir'; say.setAttribute('aria-label', 'Ouvir a frase');
      say.innerHTML = icon('volume-2');
      say.addEventListener('click', async () => { say.disabled = true; try { await speakText(c.back, { voiceReady: true }); } finally { say.disabled = false; } });
      row.appendChild(say);
    }
    card.appendChild(row);
    if (c.tip) card.appendChild(el('p', 'rv-tip', c.tip));
    const grade = (ok) => { review.grade(c.id, ok); if (ok) got++; index++; showCard(false); };
    const no = el('button', 'rv-no', 'Errei');
    const yes = el('button', 'rv-yes', 'Acertei');
    no.type = yes.type = 'button';
    no.addEventListener('click', () => grade(false));
    yes.addEventListener('click', () => grade(true));
    actions.append(no, yes);
  }
  frame([card, actions]);
}

export function openReview() {
  queue = review.due().slice(0, BATCH);
  index = 0; got = 0;
  if (!queue.length) emptyState(); else showCard(false);
  if (!dlg().open) dlg().showModal();
}

export function closeReview() {
  if (dlg().open) dlg().close();
  app.refresh?.();
}

export function initReview() {
  dlg().addEventListener('cancel', () => app.refresh?.());
}
