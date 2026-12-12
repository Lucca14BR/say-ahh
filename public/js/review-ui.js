// Pedaços de tela do resumo: "Para revisar" (correções do tutor) e "Novas expressões". Usados no resumo e no histórico.
import { el, icon } from './dom.js';
import { speakText } from './voice.js';
import { app } from './app-state.js';

export function reviewBox(corrections, { tutorOn = true } = {}) {
  const box = el('section', 'review-box');
  box.appendChild(el('h3', '', 'Para revisar'));
  if (!corrections.length) {
    box.appendChild(el('p', 'empty-note', tutorOn ? 'Nenhuma correção nesta conversa. Muito bem!' : 'O tutor estava desligado, então não há correções.'));
    return box;
  }
  corrections.forEach((c) => {
    const item = el('div', 'rev-item');
    if (c.original) item.appendChild(el('s', '', c.original));
    if (c.corrected) item.appendChild(el('b', '', c.corrected));
    if (c.tip) item.appendChild(el('p', '', c.tip));
    box.appendChild(item);
  });
  return box;
}

// state: 'loading' | 'ready' | 'error'
export function expressionsBox(expressions, state = 'ready') {
  const box = el('section', 'review-box');
  box.appendChild(el('h3', '', 'Novas expressões'));
  if (state === 'loading') {
    box.append(el('div', 'skeleton'), el('div', 'skeleton'), el('div', 'skeleton'));
    return box;
  }
  if (!expressions.length) {
    box.appendChild(el('p', 'empty-note', state === 'error' ? 'Não consegui sugerir expressões agora. As correções acima continuam salvas.' : 'Sem expressões novas desta vez.'));
    return box;
  }
  expressions.forEach((x) => {
    const item = el('div', 'expr-item');
    const text = el('div');
    text.append(el('b', '', x.en), el('span', '', x.pt));
    const say = el('button');
    say.type = 'button'; say.title = 'Ouvir'; say.setAttribute('aria-label', `Ouvir: ${x.en}`);
    say.innerHTML = icon('volume-2');
    say.addEventListener('click', async () => { say.disabled = true; try { await speakText(x.en, { voiceReady: app.cfg?.voiceReady }); } finally { say.disabled = false; } });
    item.append(text, say);
    box.appendChild(item);
  });
  return box;
}

// Texto simples para copiar ou colar em outro lugar.
export function summaryText({ title, corrections = [], expressions = [] }) {
  const lines = [`Say Ahh — ${title}`, ''];
  lines.push('Para revisar:');
  if (!corrections.length) lines.push('- (nenhuma correção)');
  corrections.forEach((c) => lines.push(`- ${c.original || ''} → ${c.corrected || ''}${c.tip ? ` (${c.tip})` : ''}`));
  lines.push('', 'Novas expressões:');
  if (!expressions.length) lines.push('- (nenhuma)');
  expressions.forEach((x) => lines.push(`- ${x.en} = ${x.pt}`));
  return lines.join('\n');
}

export async function copyText(text, button) {
  const label = button?.textContent;
  try {
    await navigator.clipboard.writeText(text);
    if (button) { button.textContent = 'Copiado!'; setTimeout(() => { button.textContent = label; }, 1600); }
  } catch {
    if (button) { button.textContent = 'Não consegui copiar'; setTimeout(() => { button.textContent = label; }, 1800); }
  }
}
