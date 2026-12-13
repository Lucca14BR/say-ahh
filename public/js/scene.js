// Desenhos da cena: o fundo (consultório ou sala de casa) e os quatro personagens. Tudo em SVG, sem imagens.
// Puro (só devolve texto SVG), então dá para testar no Node.

// size = altura relativa na cena (a Lily é criança, então é menor).
const LOOK = {
  emma: { skin: '#f1c9a5', hair: '#7a4a2e', style: 'long', top: '#be185d', bottom: '#3b3552', head: 15, size: 0.93 },
  mark: { skin: '#e9b98f', hair: '#2f2a26', style: 'short', top: '#1d4ed8', bottom: '#27324a', head: 15.5, size: 1 },
  alex: { skin: '#d99e78', hair: '#3a2a1c', style: 'messy', top: '#b45309', bottom: '#334155', head: 15, size: 0.9 },
  lily: { skin: '#f3cfae', hair: '#9a5b34', style: 'pigtails', top: '#6d28d9', bottom: '#6d28d9', head: 18, size: 0.7, dress: true },
};

// Quem aparece na cena, na ordem em que o contato foi montado (altura = size).
export function stageActors(members) {
  return members.filter((id) => LOOK[id]).map((id) => ({ id, size: LOOK[id].size }));
}

const f = (n) => Math.round(n * 100) / 100;

function hairBack(L, R) {
  if (L.style === 'long') return `<path d="M${50 - R - 3} 44 Q${50 - R - 6} 84 ${50 - R + 4} 86 L${50 + R - 4} 86 Q${50 + R + 6} 84 ${50 + R + 3} 44 Z" fill="${L.hair}"/>`;
  if (L.style === 'pigtails') {
    const y = 56;
    return [-1, 1].map((s) => `<path d="M${50 + s * (R - 2)} 40 Q${50 + s * (R + 12)} 44 ${50 + s * (R + 9)} ${y + 12} Q${50 + s * (R + 4)} ${y + 6} ${50 + s * (R - 3)} 50 Z" fill="${L.hair}"/>`).join('');
  }
  return '';
}

function hairFront(L, R) {
  const r = R + 1.6;
  const cap = `<path d="M${f(50 - r)} 45 A${f(r)} ${f(r)} 0 0 1 ${f(50 + r)} 45 Q${f(50 + r * 0.55)} ${f(44 - R * 0.62)} 50 ${f(44 - R * 0.55)} Q${f(50 - r * 0.55)} ${f(44 - R * 0.62)} ${f(50 - r)} 45 Z" fill="${L.hair}"/>`;
  if (L.style === 'messy') {
    const top = 44 - r;
    return cap + [[38, 0], [46, -2], [54, -2], [62, 0]].map(([x, dy]) => `<path d="M${x - 4} ${f(top + 4 + dy)} L${x} ${f(top - 7 + dy)} L${x + 4} ${f(top + 4 + dy)} Z" fill="${L.hair}"/>`).join('');
  }
  if (L.style === 'pigtails') {
    return cap + [-1, 1].map((s) => `<circle cx="${50 + s * (R + 1)}" cy="40" r="3.2" fill="#fbbf24"/>`).join('');
  }
  return cap;
}

// Um personagem de corpo inteiro. A boca tem duas versões: sorriso e "falando" (a tela alterna).
export function actorSvg(id) {
  const L = LOOK[id];
  if (!L) return '';
  const R = L.head;
  const legs = L.dress
    ? `<rect x="38" y="128" width="9" height="34" rx="4" fill="${L.skin}"/><rect x="53" y="128" width="9" height="34" rx="4" fill="${L.skin}"/><rect x="37" y="148" width="11" height="14" rx="3" fill="#fff"/><rect x="52" y="148" width="11" height="14" rx="3" fill="#fff"/>`
    : `<rect x="36" y="118" width="12.5" height="46" rx="5.5" fill="${L.bottom}"/><rect x="51.5" y="118" width="12.5" height="46" rx="5.5" fill="${L.bottom}"/>`;
  const torso = L.dress
    ? `<path d="M31 76 Q31 64 43 63 L57 63 Q69 64 69 76 L78 134 Q50 142 22 134 Z" fill="${L.top}"/>`
    : `<path d="M29 77 Q29 64 42 63 L58 63 Q71 64 71 77 L72 122 Q72 127 67 127 L33 127 Q28 127 28 122 Z" fill="${L.top}"/>`;
  const extras = {
    mark: '<path d="M43 63 L50 74 L57 63 Z" fill="#fff"/><path d="M48 70 h4 l1.8 20 -3.8 4 -3.8 -4 z" fill="#0f2a8a"/>',
    emma: '<path d="M43 63 Q50 72 57 63" stroke="#fde2ee" stroke-width="2" fill="none"/><circle cx="50" cy="73" r="1.8" fill="#fbbf24"/>',
    alex: '<path d="M32 66 Q50 82 68 66 Q50 74 32 66Z" fill="#92400e"/><path d="M45 74 v10 M55 74 v10" stroke="#fde68a" stroke-width="1.4"/>',
    lily: '<path d="M43 63 Q50 70 57 63" stroke="#ede9fe" stroke-width="2" fill="none"/><circle cx="50" cy="96" r="2.4" fill="#fde68a"/>',
  }[id] || '';
  const glasses = id === 'mark'
    ? '<g stroke="#2b2420" stroke-width="1.2" fill="none"><circle cx="43.5" cy="46" r="5"/><circle cx="56.5" cy="46" r="5"/><path d="M48.5 46h3"/></g>'
    : '';
  const earrings = id === 'emma' ? `<circle cx="${50 - R - 0.5}" cy="53" r="1.5" fill="#fbbf24"/><circle cx="${50 + R + 0.5}" cy="53" r="1.5" fill="#fbbf24"/>` : '';
  return `<svg class="actor-svg" viewBox="0 0 100 170" aria-hidden="true">
<ellipse cx="50" cy="167" rx="27" ry="3" fill="#0f172a" opacity=".16"/>
${hairBack(L, R)}${legs}
<ellipse cx="42" cy="165" rx="9" ry="3.6" fill="#2b2f3a"/><ellipse cx="58" cy="165" rx="9" ry="3.6" fill="#2b2f3a"/>
<rect x="21.5" y="70" width="9.5" height="46" rx="4.7" fill="${L.top}"/><rect x="69" y="70" width="9.5" height="46" rx="4.7" fill="${L.top}"/>
<circle cx="26.2" cy="118.5" r="4.8" fill="${L.skin}"/><circle cx="73.8" cy="118.5" r="4.8" fill="${L.skin}"/>
${torso}${extras}
<rect x="45" y="55" width="10" height="11" rx="3" fill="${L.skin}"/>
<circle cx="${50 - R}" cy="47" r="3" fill="${L.skin}"/><circle cx="${50 + R}" cy="47" r="3" fill="${L.skin}"/>${earrings}
<circle cx="50" cy="44" r="${R}" fill="${L.skin}"/>
${hairFront(L, R)}
<circle cx="43.5" cy="46.5" r="1.9" fill="#2b2420"/><circle cx="56.5" cy="46.5" r="1.9" fill="#2b2420"/>
<path d="M40 41.5 q3.5 -2.2 7 0 M53 41.5 q3.5 -2.2 7 0" stroke="${L.hair}" stroke-width="1.3" fill="none" stroke-linecap="round"/>
<circle cx="39.5" cy="52" r="3" fill="#f08a8a" opacity=".32"/><circle cx="60.5" cy="52" r="3" fill="#f08a8a" opacity=".32"/>
${glasses}
<path class="m-smile" d="M44.5 53 Q50 58.5 55.5 53" stroke="#8a3b3b" stroke-width="1.6" fill="none" stroke-linecap="round"/>
<ellipse class="m-talk" cx="50" cy="54.5" rx="3.6" ry="2.8" fill="#8a2f35"/>
</svg>`;
}

const WIN = (x, y, w, h, sky) => `<rect x="${x - 5}" y="${y - 5}" width="${w + 10}" height="${h + 10}" rx="6" fill="#fff"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${sky}"/><path d="M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}" stroke="#fff" stroke-width="4"/>`;

// Fundo da cena. kind: "clinic" (consultório) ou "home" (sala de casa).
export function sceneBackground(kind) {
  if (kind === 'clinic') {
    return `<svg class="scene-svg" viewBox="0 0 800 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs><linearGradient id="sc-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9f3ff"/><stop offset="1" stop-color="#d4e5fa"/></linearGradient>
<linearGradient id="sc-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd0ff"/><stop offset="1" stop-color="#e0f1ff"/></linearGradient></defs>
<rect width="800" height="240" fill="url(#sc-wall)"/>
<rect y="176" width="800" height="64" fill="#c9d8ea"/><rect y="170" width="800" height="8" fill="#b6c8de"/>
<path d="M0 206h800M0 224h800" stroke="#bccde2" stroke-width="2"/>
${WIN(50, 36, 150, 100, 'url(#sc-sky)')}
<path d="M70 126q14-30 28 0M150 126q10-22 24 0" stroke="#4aa36b" stroke-width="5" fill="none" stroke-linecap="round"/>
<rect x="235" y="44" width="62" height="78" rx="5" fill="#fff" stroke="#b9cbe3" stroke-width="3"/><path d="M266 66c-12 0-17 8-15 18 2 10 4 22 9 22 3 0 3-10 6-10s3 10 6 10c5 0 7-12 9-22 2-10-3-18-15-18z" fill="#cfe3ff" stroke="#8fb3e6" stroke-width="2"/>
<rect x="320" y="50" width="52" height="38" rx="4" fill="#fff" stroke="#b9cbe3" stroke-width="3"/><path d="M330 78l9-12 7 8 6-6 12 10" stroke="#8fb3e6" stroke-width="3" fill="none"/>
<g transform="translate(125 0)"><path d="M610 0v34" stroke="#9fb3cf" stroke-width="6"/><path d="M610 34q-40 0-48 24" stroke="#9fb3cf" stroke-width="6" fill="none"/><ellipse cx="548" cy="64" rx="30" ry="11" fill="#fff" stroke="#9fb3cf" stroke-width="3"/><ellipse cx="548" cy="70" rx="22" ry="6" fill="#fff6c2" opacity=".85"/></g>
<g transform="translate(85 0)"><rect x="612" y="150" width="14" height="30" rx="4" fill="#9fb3cf"/><rect x="576" y="172" width="86" height="12" rx="6" fill="#9fb3cf"/><path d="M590 150q-6-52 28-60 40-8 66 24l8 34z" fill="#3aa6b9"/><rect x="660" y="86" width="34" height="24" rx="10" fill="#2a8ea1"/><rect x="590" y="144" width="108" height="14" rx="7" fill="#2a8ea1"/></g>
<g transform="translate(-290 0)"><rect x="722" y="96" width="56" height="84" rx="6" fill="#fff" stroke="#b9cbe3" stroke-width="3"/><path d="M722 138h56M750 96v84" stroke="#d4e0ef" stroke-width="3"/><rect x="730" y="82" width="40" height="14" rx="4" fill="#e3edf9" stroke="#b9cbe3" stroke-width="2"/></g>
</svg>`;
  }
  return `<svg class="scene-svg" viewBox="0 0 800 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs><linearGradient id="sc-hw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1df"/><stop offset="1" stop-color="#fbdcb9"/></linearGradient>
<linearGradient id="sc-hsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe3ff"/><stop offset="1" stop-color="#eaf7ff"/></linearGradient></defs>
<rect width="800" height="240" fill="url(#sc-hw)"/>
<rect y="176" width="800" height="64" fill="#d9b78f"/><path d="M0 196h800M0 214h800M0 232h800" stroke="#c9a47a" stroke-width="2"/>
${WIN(60, 36, 160, 104, 'url(#sc-hsky)')}
<path d="M42 28q20 60 4 116h30q-8-60 0-116zM244 28q-18 60-2 116h-32q8-60 0-116z" fill="#f2a65a" opacity=".85"/>
<rect x="290" y="52" width="50" height="62" rx="4" fill="#fff" stroke="#e2b98a" stroke-width="3"/><circle cx="315" cy="76" r="10" fill="#fcd9a8"/><path d="M298 108q17-22 34 0z" fill="#9fcf9f"/>
<rect x="354" y="60" width="64" height="44" rx="4" fill="#fff" stroke="#e2b98a" stroke-width="3"/><path d="M364 94l16-20 12 14 8-8 12 14z" fill="#f2a65a" opacity=".7"/>
<g><rect x="480" y="118" width="250" height="64" rx="16" fill="#0f766e"/><rect x="470" y="150" width="30" height="42" rx="12" fill="#0d6962"/><rect x="710" y="150" width="30" height="42" rx="12" fill="#0d6962"/><rect x="500" y="100" width="210" height="40" rx="16" fill="#14908a"/><circle cx="560" cy="135" r="16" fill="#fcd34d"/></g>
<g><rect x="428" y="108" width="6" height="80" fill="#b08968"/><path d="M416 108l12-24 12 24z" fill="#fff6c2"/></g>
<ellipse cx="400" cy="226" rx="230" ry="12" fill="#b4533c" opacity=".25"/>
</svg>`;
}
