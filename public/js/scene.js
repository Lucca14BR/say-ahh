// Desenhos da cena ao vivo: o fundo (consultório ou sala de casa) e os quatro personagens, tudo em SVG.
// Puro (só devolve texto SVG), então dá para testar no Node.
// Contrato com stage.js/CSS: cada personagem tem viewBox "0 0 100 170", a boca em .m-smile / .m-talk,
// o braço direito em .arm-r (levanta quando fala) e as pálpebras em .lid (piscam).

// size = altura relativa na cena (a Lily é criança, então é menor).
const LOOK = {
  emma: {
    size: 0.94, style: 'long', skin: '#f3c9a8', shade: '#dba383', hair: '#6b3a22', hairHi: '#a8693f', eye: '#5a3a24',
    top: '#be185d', topDark: '#8f1247', inner: '#fff1e8', bottom: '#4a3b66', shoe: '#7c2d4a', sh: 19, tb: 119,
  },
  mark: {
    size: 1, style: 'short', skin: '#eab792', shade: '#cf9772', hair: '#2b2622', hairHi: '#5a4d44', eye: '#3a2c20',
    top: '#2563eb', topDark: '#1a47b0', inner: '#ffffff', bottom: '#2a3550', shoe: '#2a2320', sh: 22, tb: 123, glasses: true,
  },
  alex: {
    size: 0.9, style: 'messy', skin: '#dba27c', shade: '#bf8461', hair: '#3a2514', hairHi: '#6e4a2c', eye: '#3a2a1c',
    top: '#d97706', topDark: '#a95a04', inner: '#fde7b0', bottom: '#3a4a66', shoe: '#f1f5f9', sh: 20, tb: 124,
  },
  lily: {
    size: 0.72, style: 'pigtails', skin: '#f5d1b2', shade: '#deac8a', hair: '#9a5a2e', hairHi: '#d08a4c', eye: '#4a3a8c',
    top: '#7c3aed', topDark: '#5b21b6', inner: '#ffffff', bottom: '#7c3aed', shoe: '#ec4899', sh: 15, tb: 110, dress: true, kid: true,
  },
};

// Quem aparece na cena, na ordem em que o contato foi montado (altura = size).
export function stageActors(members) {
  return members.filter((id) => LOOK[id]).map((id) => ({ id, size: LOOK[id].size }));
}

// ---------- cabeça (desenhada para raio 16 no ponto (50,42); a criança é escalada) ----------
function hairBack(L) {
  if (L.style === 'long') {
    return `<path d="M31 40C25 52 27 66 31 73C36 78 41 70 44 62L56 62C59 70 64 78 69 73C73 66 75 52 69 40Z" fill="url(#hg-${L.id})"/>`;
  }
  if (L.style === 'pigtails') {
    const tail = (s) => `<path d="M${50 + s * 15} 36C${50 + s * 31} 38 ${50 + s * 36} 54 ${50 + s * 31} 68C${50 + s * 27} 76 ${50 + s * 20} 70 ${50 + s * 21} 61C${50 + s * 22} 52 ${50 + s * 19} 46 ${50 + s * 14} 42Z" fill="url(#hg-${L.id})"/>`;
    return tail(-1) + tail(1);
  }
  return '';
}

function hairFront(L) {
  const g = `url(#hg-${L.id})`;
  switch (L.style) {
    case 'long':
      return `<path d="M33 41C31 23 42 18 51 18C62 18 70 26 67 41C66 36 63 31 58 29C52 36 42 36 36 42C35 43 34 42 33 41Z" fill="${g}"/>
<path d="M33 41C30 52 31 62 34 69C37 60 37 51 36 43Z M67 41C70 52 69 62 66 69C63 60 63 51 64 43Z" fill="${g}"/>`;
    case 'short':
      return `<path d="M33.5 40C31.5 22 42 17.5 51 17.5C63 17.5 69.5 25 66.5 40C65 34 62 30 56 29C48 33 40 31 37 35C35 36 34 38 33.5 40Z" fill="${g}"/>
<path d="M44 20C49 19 55 20 59 23" stroke="${L.hairHi}" stroke-width="1.4" stroke-linecap="round" fill="none" opacity=".7"/>`;
    case 'messy':
      return `<path d="M34 41C32 26 41 20 50 20C60 20 68 26 66 41C63 33 58 30 52 31C47 37 40 34 36 39Z" fill="${g}"/>
<path d="M35 27L31 16L41 21L45 10L51 20L58 10L61 21L70 15L66 28Z" fill="${g}"/>
<path d="M33 40C31 46 33 50 34 52 M67 40C69 46 67 50 66 52" stroke="${L.hair}" stroke-width="3" stroke-linecap="round" fill="none"/>`;
    default:
      return `<path d="M33 41C32 23 42 18.5 50 18.5C58 18.5 68 23 67 41C64 33 58 27.5 50 27C42 27.5 36 33 33 41Z" fill="${g}"/>
<path d="M50 19Q49 24 47 28" stroke="${L.hair}" stroke-width="1.2" fill="none" opacity=".6"/>
<circle cx="31.5" cy="37" r="3" fill="#f472b6"/><circle cx="68.5" cy="37" r="3" fill="#f472b6"/>`;
  }
}

function head(L) {
  const eye = (x) => `<ellipse cx="${x}" cy="43" rx="3.6" ry="4" fill="#fff"/><circle cx="${x}" cy="43.4" r="2.6" fill="${L.eye}"/><circle cx="${x}" cy="43.6" r="1.3" fill="#1a1410"/><circle cx="${x + 1}" cy="42.2" r=".85" fill="#fff"/><ellipse class="lid" style="transform-box:fill-box;transform-origin:50% 0;transform:scaleY(0)" cx="${x}" cy="43" rx="3.9" ry="4.3" fill="${L.skin}"/>`;
  const glasses = L.glasses
    ? '<g stroke="#2b2420" stroke-width="1.3" fill="rgba(255,255,255,.18)"><circle cx="43" cy="43" r="5.6"/><circle cx="57" cy="43" r="5.6"/><path d="M48.6 42.6h2.8M37.4 42L33.8 41M62.6 42l3.6-1" fill="none"/></g>'
    : '';
  const stubble = L.id === 'mark' ? '<path d="M38 52C40 61 60 61 62 52C58 57 42 57 38 52Z" fill="#2b2622" opacity=".16"/>' : '';
  return `${hairBack(L)}
<circle cx="34.2" cy="45" r="3.2" fill="${L.skin}"/><circle cx="65.8" cy="45" r="3.2" fill="${L.skin}"/>
<circle cx="34.4" cy="45.2" r="1.5" fill="${L.shade}" opacity=".6"/><circle cx="65.6" cy="45.2" r="1.5" fill="${L.shade}" opacity=".6"/>
<ellipse cx="50" cy="42" rx="16" ry="17" fill="url(#sk-${L.id})"/>
${stubble}${eye(43)}${eye(57)}
<path d="M38.4 36.4q4.6-2.8 9.2-.4M52.4 36q4.6-2.4 9.2.4" stroke="${L.id === 'lily' || L.id === 'emma' ? L.hair : L.hair}" stroke-width="1.7" fill="none" stroke-linecap="round"/>
<path d="M50 46.2q2 3.4-.5 4.6" stroke="${L.shade}" stroke-width="1.2" fill="none" stroke-linecap="round"/>
<circle cx="37.8" cy="50.4" r="3.3" fill="#f08a8a" opacity=".3"/><circle cx="62.2" cy="50.4" r="3.3" fill="#f08a8a" opacity=".3"/>
${glasses}
<path class="m-smile" d="M44.4 53.6Q50 59 55.6 53.6" stroke="#8a3b3b" stroke-width="1.7" fill="none" stroke-linecap="round"/>
<g class="m-talk"><ellipse cx="50" cy="55" rx="3.8" ry="3" fill="#7f2a31"/><ellipse cx="50" cy="56.5" rx="2.3" ry="1.2" fill="#e57373"/></g>
${hairFront(L)}`;
}

// ---------- corpo ----------
function body(L) {
  const sh = L.sh;
  const ty = L.kid ? 66 : 60;
  const tb = L.tb;
  const sw = L.kid ? 7.6 : 9.4;
  const arm = (s) => {
    const sx = 50 + s * (sh - 3);
    const hx = 50 + s * (sh + 3);
    const hy = tb - 6;
    return `<path d="M${sx} ${ty + 8}Q${sx + s * 6} ${(ty + hy) / 2} ${hx} ${hy}" stroke="${L.top}" stroke-width="${sw}" stroke-linecap="round" fill="none"/>
<circle cx="${hx}" cy="${hy + 3}" r="${L.kid ? 4 : 4.6}" fill="${L.skin}"/>`;
  };
  const armL = `<g class="arm-l" style="transform-origin:${50 - (sh - 3)}px ${ty + 8}px">${arm(-1)}</g>`;
  const armR = `<g class="arm-r" style="transform-origin:${50 + (sh - 3)}px ${ty + 8}px">${arm(1)}</g>`;
  const x1 = 50 - sh; const x2 = 50 + sh;
  const torso = L.dress
    ? `<path d="M${x1 + 2} ${ty + 8}Q${x1 + 2} ${ty} ${x1 + 10} ${ty}L${x2 - 10} ${ty}Q${x2 - 2} ${ty} ${x2 - 2} ${ty + 8}L${x2 + 11} ${tb + 22}Q50 ${tb + 30} ${x1 - 11} ${tb + 22}Z" fill="${L.top}"/>`
    : `<path d="M${x1} ${ty + 10}Q${x1} ${ty} ${x1 + 10} ${ty}L${x2 - 10} ${ty}Q${x2} ${ty} ${x2} ${ty + 10}L${x2 - 1} ${tb - 6}Q${x2 - 1} ${tb} ${x2 - 7} ${tb}L${x1 + 7} ${tb}Q${x1 + 1} ${tb} ${x1 + 1} ${tb - 6}Z" fill="${L.top}"/>`;
  const shade = L.dress
    ? `<path d="M50 ${ty}L${x2 - 2} ${ty + 8}L${x2 + 11} ${tb + 22}Q70 ${tb + 28} 50 ${tb + 28}Z" fill="#000" opacity=".1"/>`
    : `<path d="M54 ${ty}L${x2 - 10} ${ty}Q${x2} ${ty} ${x2} ${ty + 10}L${x2 - 1} ${tb - 6}Q${x2 - 1} ${tb} ${x2 - 7} ${tb}L54 ${tb}Z" fill="#000" opacity=".09"/>`;
  const legsTop = L.dress ? tb + 22 : tb - 4;
  const legs = L.dress
    ? `<g stroke-linecap="round" fill="none"><path d="M43.5 ${legsTop}V154M56.5 ${legsTop}V154" stroke="${L.skin}" stroke-width="6"/><path d="M43.5 142V154M56.5 142V154" stroke="#fff" stroke-width="6.4"/><path d="M43.5 146h0M56.5 146h0" stroke="#c4b5fd" stroke-width="6.4"/></g>`
    : `<g stroke-linecap="round" fill="none"><path d="M43 ${legsTop}V156" stroke="${L.bottom}" stroke-width="12"/><path d="M57 ${legsTop}V156" stroke="${L.bottom}" stroke-width="12"/><path d="M50 ${legsTop + 8}V${legsTop + 30}" stroke="#000" stroke-width="1" opacity=".18"/></g>`;
  const shoes = `<path d="M34.5 158.5C34.5 154.5 49 154.5 50 160C50 164.5 48 165.4 44 165.4H38C35.5 165.4 34.5 163.5 34.5 158.5Z" fill="${L.shoe}"/><path d="M65.5 158.5C65.5 154.5 51 154.5 50 160C50 164.5 52 165.4 56 165.4H62C64.5 165.4 65.5 163.5 65.5 158.5Z" fill="${L.shoe}"/><path d="M36 164.4H48M52 164.4H64" stroke="#000" stroke-opacity=".28" stroke-width="1.4" stroke-linecap="round"/>`;
  const extras = {
    emma: `<path d="M43 ${ty}Q50 ${ty + 13} 57 ${ty}L57 ${ty + 6}Q50 ${ty + 20} 43 ${ty + 6}Z" fill="${L.inner}"/><path d="M50 ${ty + 14}V${tb}" stroke="${L.topDark}" stroke-width="1.4"/><circle cx="50" cy="${ty + 24}" r="1.4" fill="#fbbf24"/><circle cx="50" cy="${ty + 36}" r="1.4" fill="#fbbf24"/>`,
    mark: `<path d="M42 ${ty}L50 ${ty + 13}L58 ${ty}L56 ${ty - 1}L50 ${ty + 6}L44 ${ty - 1}Z" fill="${L.inner}"/><path d="M48 ${ty + 9}h4l1.6 22-3.6 4.6-3.6-4.6z" fill="#14307a"/><path d="M50 ${ty + 36}V${tb}" stroke="${L.topDark}" stroke-width="1.2"/><rect x="${50 - sh + 4}" y="${tb - 5}" width="${2 * sh - 8}" height="3.4" fill="#2a2320"/><rect x="48.4" y="${tb - 5.4}" width="3.2" height="4.2" rx=".8" fill="#fbbf24"/>`,
    alex: `<path d="M${x1 + 2} ${ty + 4}Q50 ${ty + 24} ${x2 - 2} ${ty + 4}Q50 ${ty + 12} ${x1 + 2} ${ty + 4}Z" fill="${L.topDark}"/><path d="M45 ${ty + 12}v14M55 ${ty + 12}v14" stroke="${L.inner}" stroke-width="1.5" stroke-linecap="round"/><path d="M${x1 + 6} ${tb - 24}Q50 ${tb - 16} ${x2 - 6} ${tb - 24}L${x2 - 4} ${tb - 4}H${x1 + 4}Z" fill="${L.topDark}" opacity=".55"/>`,
    lily: `<path d="M42 ${ty}Q50 ${ty + 9} 58 ${ty}L56 ${ty + 5}Q50 ${ty + 12} 44 ${ty + 5}Z" fill="${L.inner}"/><path d="M50 ${tb - 18}l2.4 4.8 5.2.7-3.8 3.6.9 5.2-4.7-2.5-4.7 2.5.9-5.2-3.8-3.6 5.2-.7z" fill="#fde68a"/><path d="M${x1 - 6} ${tb + 18}Q50 ${tb + 26} ${x2 + 6} ${tb + 18}" stroke="#a78bfa" stroke-width="1.6" fill="none"/>`,
  }[L.id] || '';
  const neck = `<rect x="45" y="${ty - 8}" width="10" height="12" rx="4" fill="${L.shade}"/>`;
  return { back: `${legs}${shoes}${armL}`, front: `${torso}${shade}${neck}${extras}${armR}` };
}

// Um personagem de corpo inteiro. A boca tem duas versões: sorriso e "falando" (a tela alterna).
export function actorSvg(id) {
  const base = LOOK[id];
  if (!base) return '';
  const L = { ...base, id };
  const b = body(L);
  const scale = L.kid ? 1.22 : 1;
  const hy = L.kid ? 49 : 42;
  const headG = `<g transform="translate(50 ${hy}) scale(${scale}) translate(-50 -42)">${head(L)}</g>`;
  return `<svg class="actor-svg" viewBox="0 0 100 170" aria-hidden="true">
<defs><radialGradient id="sk-${id}" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="${L.skin}"/><stop offset="1" stop-color="${L.shade}"/></radialGradient>
<linearGradient id="hg-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L.hairHi}"/><stop offset=".55" stop-color="${L.hair}"/></linearGradient></defs>
<ellipse cx="50" cy="166" rx="28" ry="3.4" fill="#0f172a" opacity=".2"/>
${b.back}${b.front}
${headG}
</svg>`;
}

// ---------- fundos ----------
// Linhas do chão que convergem para o fundo, para dar profundidade.
const floorLines = (y0, y1, vx, vy, color) => {
  let d = '';
  for (let x = -400; x <= 1200; x += 100) d += `M${x} ${y1}L${vx + (x - vx) * ((y0 - vy) / (y1 - vy))} ${y0}`;
  return `<path d="${d}" stroke="${color}" stroke-width="1.6" opacity=".7"/>`;
};

const VIGNETTE = '<rect width="800" height="240" fill="url(#vg)"/>';
const VG_DEF = '<radialGradient id="vg" cx=".5" cy=".5" r=".75"><stop offset=".65" stop-color="#0b1b3a" stop-opacity="0"/><stop offset="1" stop-color="#0b1b3a" stop-opacity=".22"/></radialGradient>';

function clinicBg() {
  return `<svg class="scene-svg" viewBox="0 0 800 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs>
<linearGradient id="c-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eaf6fb"/><stop offset="1" stop-color="#d2e6f3"/></linearGradient>
<linearGradient id="c-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d7e5f0"/><stop offset="1" stop-color="#b3cadd"/></linearGradient>
<linearGradient id="c-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ec9ff"/><stop offset="1" stop-color="#dff2ff"/></linearGradient>
<linearGradient id="c-seat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#46b7c9"/><stop offset="1" stop-color="#2a8ea1"/></linearGradient>
<linearGradient id="c-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7c9" stop-opacity=".75"/><stop offset="1" stop-color="#fff7c9" stop-opacity="0"/></linearGradient>
<radialGradient id="c-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
${VG_DEF}
</defs>
<rect width="800" height="240" fill="url(#c-wall)"/>
<rect y="124" width="800" height="54" fill="#c3dbee"/><rect y="122" width="800" height="5" fill="#e9f3fa"/>
<rect y="176" width="800" height="64" fill="url(#c-floor)"/><rect y="173" width="800" height="5" fill="#a9c1d6"/>
<path d="M0 192H800M0 213H800" stroke="#a9c1d6" stroke-width="1.6" opacity=".7"/>${floorLines(176, 240, 400, 90, '#a9c1d6')}
<rect x="40" y="18" width="170" height="116" rx="8" fill="#fff"/><rect x="48" y="26" width="154" height="100" rx="4" fill="url(#c-sky)"/>
<ellipse cx="170" cy="54" rx="60" ry="52" fill="url(#c-sun)"/><path d="M62 112q22-28 44 0M100 112q16-20 34 0M150 112q12-16 28 0" fill="#86c99a" opacity=".85"/>
<g stroke="#fff" stroke-opacity=".8" stroke-width="3"><path d="M48 38H202M48 49H202M48 60H202"/></g><path d="M125 26V126M48 76H202" stroke="#fff" stroke-width="5"/>
<path d="M210 134L330 176L250 176L160 134Z" fill="#fff" opacity=".22"/>
<rect x="30" y="134" width="190" height="9" rx="3" fill="#fff"/>
<g><path d="M62 134h26l-3 26H65z" fill="#e0a06a"/><path d="M75 134C60 118 58 100 70 92C74 106 80 112 75 134ZM75 134C92 120 98 104 90 94C84 106 78 114 75 134Z" fill="#4aa36b"/><path d="M75 134C70 122 66 118 58 118C62 126 68 130 75 134ZM75 134C82 124 88 120 96 120C92 128 84 132 75 134Z" fill="#3f9461"/></g>
<rect x="250" y="32" width="86" height="96" rx="6" fill="#fff" stroke="#b6cde4" stroke-width="3"/>
<path d="M293 52C276 52 268 64 272 80C275 94 278 112 284 112C289 112 288 98 293 98C298 98 297 112 302 112C308 112 311 94 314 80C318 64 310 52 293 52Z" fill="#fff" stroke="#7fa6d6" stroke-width="2.4"/><path d="M280 60Q286 56 292 58" stroke="#cfe3ff" stroke-width="3" fill="none" stroke-linecap="round"/>
<path d="M334 72h14M334 86h14M254 66H240M254 90H240" stroke="#7fa6d6" stroke-width="1.6"/><circle cx="350" cy="72" r="2" fill="#7fa6d6"/><circle cx="350" cy="86" r="2" fill="#7fa6d6"/>
<circle cx="392" cy="56" r="19" fill="#fff" stroke="#b6cde4" stroke-width="3"/><path d="M392 56V44M392 56L402 60" stroke="#3a5a86" stroke-width="2.4" stroke-linecap="round"/>
<g><rect x="430" y="82" width="104" height="5" rx="2" fill="#b6cde4"/><rect x="444" y="62" width="14" height="20" rx="3" fill="#fff" stroke="#9fbbd9" stroke-width="2"/><path d="M470 82q4-22 12-22t12 22z" fill="#fff" stroke="#9fbbd9" stroke-width="2"/><rect x="506" y="68" width="18" height="14" rx="3" fill="#7fc7d4"/></g>
<g transform="translate(-30 0)"><path d="M600 0V30L582 54" stroke="#a6b8cf" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="600" cy="30" r="5" fill="#8fa3bd"/><path d="M556 56H612L600 72H568Z" fill="#fff" stroke="#a6b8cf" stroke-width="3"/><path d="M566 74L534 168H650L614 74Z" fill="url(#c-beam)"/></g>
<g><ellipse cx="662" cy="198" rx="66" ry="9" fill="#0b1b3a" opacity=".18"/><rect x="648" y="168" width="26" height="30" rx="6" fill="#9fb3cf"/><ellipse cx="661" cy="198" rx="42" ry="7" fill="#8397b3"/>
<path d="M610 166Q600 118 636 98Q690 88 740 126L750 156Q748 166 730 166Z" fill="url(#c-seat)"/><path d="M716 96Q752 92 768 116L760 132Q744 112 712 112Z" fill="#2a8ea1"/><rect x="750" y="102" width="30" height="22" rx="10" fill="#238599"/>
<rect x="614" y="156" width="120" height="14" rx="7" fill="#2a8ea1"/><path d="M626 150Q650 138 676 150" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none"/><rect x="612" y="150" width="42" height="10" rx="5" fill="#238599"/></g>
<g transform="translate(-40 0)"><rect x="560" y="138" width="44" height="6" rx="3" fill="#b6cde4"/><rect x="570" y="144" width="4" height="46" fill="#9fb3cf"/><rect x="590" y="144" width="4" height="46" fill="#9fb3cf"/><rect x="566" y="186" width="32" height="5" rx="2" fill="#8397b3"/><path d="M566 134l4-12M574 134l2-10M582 134l6-14" stroke="#7fa6d6" stroke-width="2.6" stroke-linecap="round"/></g>
${VIGNETTE}
</svg>`;
}

function homeBg() {
  return `<svg class="scene-svg" viewBox="0 0 800 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs>
<linearGradient id="h-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3e3"/><stop offset="1" stop-color="#f8d9b6"/></linearGradient>
<linearGradient id="h-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcb990"/><stop offset="1" stop-color="#b98a5e"/></linearGradient>
<linearGradient id="h-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9dcff"/><stop offset="1" stop-color="#eaf8ff"/></linearGradient>
<radialGradient id="h-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff3b0" stop-opacity=".8"/><stop offset="1" stop-color="#fff3b0" stop-opacity="0"/></radialGradient>
${VG_DEF}
</defs>
<rect width="800" height="240" fill="url(#h-wall)"/><rect y="128" width="800" height="48" fill="#f1c999"/><rect y="126" width="800" height="5" fill="#fff1dc"/>
<rect y="176" width="800" height="64" fill="url(#h-floor)"/><rect y="173" width="800" height="5" fill="#a97a52"/>
<path d="M0 194H800M0 214H800M0 234H800" stroke="#a97a52" stroke-width="1.4" opacity=".5"/>${floorLines(176, 240, 400, 90, '#a97a52')}
<rect x="44" y="20" width="170" height="112" rx="8" fill="#fff"/><rect x="52" y="28" width="154" height="96" rx="4" fill="url(#h-sky)"/><path d="M129 28V124M52 76H206" stroke="#fff" stroke-width="5"/>
<path d="M66 124q22-26 44 0M120 124q16-20 36 0" fill="#86c99a" opacity=".8"/>
<path d="M30 14Q58 70 42 138H84Q70 70 86 14ZM236 14Q210 70 224 138H182Q198 70 182 14Z" fill="#f08a5d"/><path d="M42 20Q64 70 52 134M226 20Q204 70 214 134" stroke="#d96f42" stroke-width="3" fill="none" opacity=".6"/>
<rect x="268" y="40" width="66" height="84" rx="5" fill="#fff" stroke="#e0b98a" stroke-width="3"/><circle cx="301" cy="72" r="13" fill="#fcd9a8"/><path d="M276 116Q301 84 326 116Z" fill="#8fc79b"/>
<rect x="346" y="56" width="92" height="56" rx="5" fill="#fff" stroke="#e0b98a" stroke-width="3"/><path d="M356 104l22-28 18 22 12-12 22 18z" fill="#f2a65a" opacity=".75"/><circle cx="414" cy="72" r="7" fill="#fcd34d"/>
<g><rect x="470" y="104" width="92" height="76" rx="4" fill="#a87752"/><path d="M470 128H562M470 154H562" stroke="#8a5f3e" stroke-width="3"/><g><rect x="476" y="108" width="8" height="20" fill="#e5534b"/><rect x="486" y="110" width="7" height="18" fill="#3b82f6"/><rect x="495" y="107" width="9" height="21" fill="#fbbf24"/><rect x="506" y="111" width="7" height="17" fill="#22c55e"/><rect x="516" y="108" width="10" height="20" fill="#8b5cf6"/><rect x="528" y="110" width="8" height="18" fill="#ec4899"/><rect x="540" y="107" width="9" height="21" fill="#3b82f6"/></g><g><rect x="476" y="133" width="9" height="20" fill="#14b8a6"/><rect x="487" y="135" width="8" height="18" fill="#f97316"/><rect x="498" y="132" width="10" height="21" fill="#e5534b"/><rect x="512" y="134" width="30" height="19" rx="3" fill="#fde68a"/></g></g>
<g><rect x="590" y="116" width="200" height="66" rx="22" fill="#0f766e"/><rect x="578" y="146" width="34" height="42" rx="14" fill="#0d625c"/><rect x="768" y="146" width="34" height="42" rx="14" fill="#0d625c"/><rect x="604" y="98" width="172" height="44" rx="18" fill="#14908a"/><circle cx="650" cy="138" r="16" fill="#fcd34d"/><circle cx="730" cy="140" r="14" fill="#f472b6"/></g>
<g><rect x="545" y="108" width="6" height="76" fill="#b08968"/><ellipse cx="548" cy="186" rx="14" ry="3.4" fill="#8a6a4e"/><path d="M530 108l18-30 18 30z" fill="#fff0b8"/><ellipse cx="548" cy="104" rx="46" ry="30" fill="url(#h-glow)"/></g>
<ellipse cx="400" cy="226" rx="260" ry="13" fill="#b4533c" opacity=".26"/>
${VIGNETTE}
</svg>`;
}

// Fundo da cena. kind: "clinic" (consultório) ou "home" (sala de casa).
export function sceneBackground(kind) {
  return kind === 'clinic' ? clinicBg() : homeBg();
}
