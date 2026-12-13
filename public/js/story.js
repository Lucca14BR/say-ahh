// Ficha da família: o cartão de abertura do chat, com quem são e o que fazem.
import { el } from './dom.js';
import { CHAR_UI } from './bubbles.js';

// Dados da ficha (puro, para testar). Membro que a configuração não conhece é ignorado.
export function introModel(cfg, members, scenario, mode = 'visit') {
  const cards = members
    .filter((id) => cfg.characters[id])
    .map((id) => {
      const c = cfg.characters[id];
      return { id, name: c.name, role: c.role, age: Number.isFinite(c.age) ? c.age : null, job: c.job || '', likes: c.likes || '' };
    });
  const solo = cards.length === 1;
  const title = solo ? `Conheça ${cards[0].name}` : 'Conheça a família';
  const scene = scenario !== 'clinic'
    ? 'Você foi visitar a família em casa. Puxe assunto e converse com eles em inglês, como uma visita simpática.'
    : mode === 'phone'
      ? 'O telefone do consultório está tocando: um paciente liga. Você é a Dra. Patrícia e atende, em inglês, como na recepção.'
      : mode === 'text'
        ? 'Um paciente manda mensagem de WhatsApp para o consultório. Você é a Dra. Patrícia e responde por escrito, em inglês.'
        : 'A família chegou ao consultório para uma consulta. Você é a Dra. Patrícia e conduz o atendimento, em inglês. Eles respondem como pacientes.';
  return { title, scene, cards };
}

// Cartão no começo do chat. Todo texto entra por textContent.
export function addFamilyIntro(root, cfg, members, scenario, mode = 'visit') {
  const m = introModel(cfg, members, scenario, mode);
  if (!m.cards.length) return null;
  const box = el('section', 'intro');
  box.setAttribute('aria-label', m.title);
  box.appendChild(el('h3', 'intro-title', m.title));
  box.appendChild(el('p', 'intro-scene', m.scene));
  const grid = el('div', 'intro-grid');
  for (const c of m.cards) {
    const ui = CHAR_UI[c.id] || { av: 'av-mom', color: '#475569', tint: '#e8eef7' };
    const card = el('div', 'intro-card');
    card.style.setProperty('--c', ui.color);
    card.style.setProperty('--t', ui.tint);
    const av = el('span', 'intro-av');
    av.innerHTML = `<svg><use href="#${ui.av}"/></svg>`;
    const info = el('div', 'intro-info');
    info.appendChild(el('b', '', c.name));
    const line = [c.role[0].toUpperCase() + c.role.slice(1), c.age != null ? `${c.age} anos` : '', c.job].filter(Boolean).join(' · ');
    info.appendChild(el('span', 'intro-meta', line));
    if (c.likes) info.appendChild(el('span', 'intro-likes', c.likes));
    card.append(av, info);
    grid.appendChild(card);
  }
  box.appendChild(grid);
  root.appendChild(box);
  return box;
}
