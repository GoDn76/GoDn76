// Drawing code for the GoDn76 Obsidian & Gold profile graphics.
// Used by scripts/build.mjs (and api/views.js). Text is rendered as glyph outlines
// from scripts/font.mjs so every SVG looks identical across platforms.

import * as fonts from './font.mjs';
import { logos } from './icons.mjs';
import { profile } from './content.mjs';

export const LOGIN = process.env.GH_USER || process.env.GITHUB_REPOSITORY_OWNER || profile.user;

// ------------------------------------------------------------------ Obsidian & Gold themes

export const THEMES = {
  dark: {
    bg: '#0D0E12',
    surface: '#14161D',
    border: '#262936',
    gold: '#D4AF37',
    goldBright: '#F5D061',
    ink: '#F3EFE6',
    muted: '#9A9589',
    onAccent: '#0D0E12',
    chessDark: '#161821',
    chessLight: '#272A36',
    shadowOpacity: 0.38,
  },
  light: {
    bg: '#F7F4EE',
    surface: '#FFFFFF',
    border: '#DED8CC',
    gold: '#B8860B',
    goldBright: '#D4AF37',
    ink: '#18181B',
    muted: '#5C5852',
    onAccent: '#FFFFFF',
    chessDark: '#E6DFD3',
    chessLight: '#FAF7F2',
    shadowOpacity: 0.16,
  },
};

// ------------------------------------------------------------------ text as outlines

const n = (v) => String(Math.round(v * 100) / 100);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
export const fmt = (v) => Number(v).toLocaleString('en-US');

function measure(str, face, size, tracking = 0) {
  const font = fonts[face];
  let units = 0;
  const chars = [...str];
  chars.forEach((ch, i) => {
    const glyph = font.glyphs[ch] ?? font.glyphs['?'];
    units += glyph[0] + (font.kern[ch + (chars[i + 1] ?? '')] ?? 0);
  });
  return (units / font.upm) * size + tracking * size * Math.max(0, chars.length - 1);
}

function canvas(width, height, title) {
  const used = new Map();
  const body = [];

  function text(str, { face = 'regular', size, x, y, fill, anchor = 'start', tracking = 0, opacity }) {
    const font = fonts[face];
    const scale = size / font.upm;
    const total = measure(str, face, size, tracking);
    const start = anchor === 'end' ? x - total : anchor === 'middle' ? x - total / 2 : x;
    const chars = [...str];
    let cursor = 0;
    let uses = '';
    chars.forEach((ch, i) => {
      const key = font.glyphs[ch] ? ch : '?';
      const glyph = font.glyphs[key];
      if (glyph[1]) {
        const id = `${face[0]}${key.codePointAt(0).toString(36)}`;
        used.set(id, glyph[1]);
        uses += `<use href="#${id}" x="${Math.round(cursor)}"/>`;
      }
      cursor += glyph[0] + (font.kern[ch + (chars[i + 1] ?? '')] ?? 0) + (tracking * font.upm);
    });
    body.push(`<g fill="${fill}"${opacity ? ` opacity="${opacity}"` : ''} transform="translate(${n(start)} ${n(y)}) scale(${scale.toFixed(5)})">${uses}</g>`);
    return total;
  }

  const add = (markup) => body.push(markup);

  function render({ style = '', defs = '' } = {}) {
    const glyphs = [...used].map(([id, d]) => `<path id="${id}" d="${d}"/>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(width)} ${n(height)}" width="${n(width)}" height="${n(height)}" role="img" aria-labelledby="t">
<title id="t">${esc(title)}</title>
${style ? `<style>${style}</style>\n` : ''}<defs>${glyphs}${defs}</defs>
${body.join('\n')}
</svg>
`;
  }

  return { text, add, render };
}

function wrap(str, face, size, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of String(str).split(/\s+/)) {
    if (!word) continue;
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next, face, size) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function wrapBalanced(str, face, size, maxWidth) {
  const lines = wrap(str, face, size, maxWidth);
  let best = lines;
  for (let width = maxWidth - 10; width > maxWidth / 2; width -= 10) {
    const attempt = wrap(str, face, size, width);
    if (attempt.length > lines.length) break;
    best = attempt;
  }
  return best;
}

// ------------------------------------------------------------------ 3D Chess King banner (22% larger, airy lattice + ambient shimmer)

const KING_PERIOD = 24;
const KING_SCALE = 1.21;

const KING_PROFILE = [
  [-94, 47.0],
  [-89, 48.0],
  [-84, 47.0],
  [-80, 42.0],
  [-74, 38.0],
  [-69, 40.0],
  [-64, 36.0],
  [-58, 28.5],
  [-52, 22.5],
  [-44, 19.0],
  [-34, 17.0],
  [-22, 15.2],
  [-10, 14.5],
  [2, 15.0],
  [11, 17.5],
  [15, 24.5],
  [18.5, 31.0],
  [22, 22.5],
  [26, 26.0],
  [29, 21.0],
  [35, 23.5],
  [42, 27.5],
  [49, 32.5],
  [55, 35.5],
  [59, 32.0],
  [63, 23.5],
  [66, 12.5],
  [69, 6.0],
  [72, 6.5],
  [74.5, 4.5],
].map(([u, r]) => [u * KING_SCALE, r * KING_SCALE]);

// 9 defining silhouette rings for an airy, uncluttered Chess King
const STRUCTURAL_U = [-94, -84, -69, -22, 18.5, 26, 55, 63, 69].map((u) => u * KING_SCALE);

function sampleRadius(u) {
  for (let i = 0; i < KING_PROFILE.length - 1; i++) {
    const [u0, r0] = KING_PROFILE[i];
    const [u1, r1] = KING_PROFILE[i + 1];
    if (u >= u0 && u <= u1) {
      return r0 + ((r1 - r0) * (u - u0)) / (u1 - u0);
    }
  }
  return KING_PROFILE.at(-1)[1];
}

function ringDots(r, count, phase = 0) {
  const pts = [];
  for (let k = 0; k < count; k++) {
    const a = (2 * Math.PI * k) / count + phase;
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return pts;
}

function rectPerimeterDots(hx, hz, stepX = 5.0, stepZ = 3.6) {
  const pts = [];
  const nx = Math.max(1, Math.round((2 * hx) / stepX));
  const nz = Math.max(1, Math.round((2 * hz) / stepZ));
  for (let i = 0; i <= nx; i++) {
    const x = -hx + (2 * hx * i) / nx;
    pts.push([x, hz], [x, -hz]);
  }
  for (let j = 1; j < nz; j++) {
    const z = -hz + (2 * hz * j) / nz;
    pts.push([-hx, z], [hx, z]);
  }
  return pts;
}

function buildKingSlices() {
  const slices = new Map();
  const pushPts = (u, kind, pts) => {
    const key = Math.round(u * 10) / 10;
    if (!slices.has(key)) slices.set(key, { gold: [], ivory: [] });
    slices.get(key)[kind].push(...pts);
  };

  // Wider dot spacing (7.8px) keeps the silhouette rings crisp and uncluttered
  for (const u of STRUCTURAL_U) {
    const r = sampleRadius(u);
    const count = Math.max(10, Math.round((2 * Math.PI * r) / 7.8));
    pushPts(u, 'gold', ringDots(r, count));
  }

  // 12 airy longitudinal meridian ribs with generous vertical spacing
  const RIBS = 12;
  for (let u = -92 * KING_SCALE; u <= 73 * KING_SCALE; u += 7.8) {
    if (STRUCTURAL_U.some((su) => Math.abs(su - u) < 3.6)) continue;
    pushPts(u, 'ivory', ringDots(sampleRadius(u), RIBS));
  }

  // 3D Cross finial on top
  for (const rawU of [76, 81.5, 87, 92.5, 98, 102]) {
    pushPts(rawU * KING_SCALE, 'gold', rectPerimeterDots(4.2 * KING_SCALE, 3.0 * KING_SCALE, 8.4 * KING_SCALE, 6.0 * KING_SCALE));
  }
  for (const rawU of [84.5, 91.5]) {
    pushPts(rawU * KING_SCALE, 'gold', rectPerimeterDots(16.0 * KING_SCALE, 3.0 * KING_SCALE, 6.2 * KING_SCALE, 6.0 * KING_SCALE));
  }
  pushPts(88 * KING_SCALE, 'gold', [
    [-16.0 * KING_SCALE, 3.0 * KING_SCALE], [-16.0 * KING_SCALE, -3.0 * KING_SCALE],
    [16.0 * KING_SCALE, 3.0 * KING_SCALE], [16.0 * KING_SCALE, -3.0 * KING_SCALE],
  ]);
  pushPts(102.5 * KING_SCALE, 'gold', [[0, 0]]);

  return [...slices.entries()].sort((a, b) => a[0] - b[0]);
}

function chessKing({ tiltDeg, rollDeg, theme }) {
  const t = THEMES[theme];
  const tilt = (tiltDeg * Math.PI) / 180;
  const sinTilt = Math.sin(tilt);
  const cosTilt = Math.cos(tilt);
  const slices = buildKingSlices();

  const bands = [
    { id: 'k-b0', cls: 'b0' },
    { id: 'k-b1', cls: 'b1' },
    { id: 'k-b2', cls: 'b2' },
    { id: 'k-b3', cls: 'b3' },
  ];

  const layers = slices.map(([u, { gold, ivory }]) => {
    const cy = -(u * cosTilt);
    const goldD = gold.map(([x, z]) => `M${x.toFixed(1)} ${z.toFixed(1)}h.01`).join('');
    const ivoryD = ivory.map(([x, z]) => `M${x.toFixed(1)} ${z.toFixed(1)}h.01`).join('');
    const bandGroups = bands.map(({ id, cls }) => {
      const gPath = goldD ? `<path class="spin ${cls} g-tone" stroke="${cls === 'b3' ? t.goldBright : t.gold}" d="${goldD}"/>` : '';
      const iPath = ivoryD ? `<path class="spin ${cls}" stroke="${t.ink}" d="${ivoryD}"/>` : '';
      return `<g clip-path="url(#${id})">${iPath}${gPath}</g>`;
    }).join('');
    return `<g transform="translate(0 ${cy.toFixed(2)}) scale(1 ${sinTilt.toFixed(4)})">${bandGroups}</g>`;
  }).join('');

  const reach = 74;
  const clips = `
<clipPath id="k-b0"><rect x="${-reach}" y="${-reach}" width="${2 * reach}" height="${reach - 12}"/></clipPath>
<clipPath id="k-b1"><rect x="${-reach}" y="-12" width="${2 * reach}" height="12"/></clipPath>
<clipPath id="k-b2"><rect x="${-reach}" y="0" width="${2 * reach}" height="17"/></clipPath>
<clipPath id="k-b3"><rect x="${-reach}" y="17" width="${2 * reach}" height="${reach - 17}"/></clipPath>
<radialGradient id="king-aura" cx="50%" cy="50%" r="50%">
  <stop offset="0%" stop-color="${t.goldBright}" stop-opacity="${theme === 'dark' ? '0.20' : '0.12'}"/>
  <stop offset="100%" stop-color="${t.gold}" stop-opacity="0"/>
</radialGradient>
<filter id="king-glow" x="-30%" y="-30%" width="160%" height="160%">
  <feGaussianBlur stdDeviation="1.6" result="blur"/>
  <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>`;

  return {
    markup: `<circle class="king-aura" cx="0" cy="0" r="132" fill="url(#king-aura)"/><g class="king" transform="rotate(${rollDeg})" fill="none" stroke-linecap="round">${layers}</g>`,
    clips,
  };
}

export function banner(theme) {
  const t = THEMES[theme];
  const W = 846, H = 290;
  const c = canvas(W, H, `${profile.name} (${profile.user}). ${profile.tagline}`);
  const isDark = theme === 'dark';
  const { markup, clips } = chessKing({ tiltDeg: 20, rollDeg: -6, theme });

  c.add(`<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="12" fill="${t.bg}" stroke="${t.border}"/>`);
  c.add(`<rect x="28" y=".5" width="76" height="2" rx="1" fill="${t.gold}"/>`);
  c.add(`<g transform="translate(710 ${H / 2 + 4})">${markup}</g>`);

  const lines = wrapBalanced(profile.tagline, 'regular', 16, 515);
  const top = 136 - (lines.length - 1) * 12;
  c.text(profile.handle || profile.user.toUpperCase(), { face: 'strong', size: 12.5, x: 30, y: top - 44, fill: t.gold, tracking: 0.14 });
  c.text(profile.name, { face: 'display', size: 46, x: 28, y: top, fill: t.ink, tracking: -0.005 });
  lines.forEach((line, i) => c.text(line, { face: 'regular', size: 16, x: 30, y: top + 36 + i * 24, fill: t.muted }));

  return c.render({
    style: `
  .king path { vector-effect: non-scaling-stroke; }
  .spin { animation: spin ${KING_PERIOD}s linear infinite; }
  .king { animation: arrive 1.2s ease-out backwards; }
  .king-aura { animation: aura-pulse 5s ease-in-out infinite; }
  .g-tone { animation: spin ${KING_PERIOD}s linear infinite, gold-shimmer 4.5s ease-in-out infinite; }
  .b0 { stroke-opacity: ${isDark ? 0.16 : 0.22}; stroke-width: 1.25; }
  .b1 { stroke-opacity: ${isDark ? 0.36 : 0.44}; stroke-width: 1.60; }
  .b2 { stroke-opacity: ${isDark ? 0.72 : 0.76}; stroke-width: 2.05; }
  .b3 { stroke-opacity: 1; stroke-width: 2.65; }
  .b3.g-tone { ${isDark ? 'filter: url(#king-glow);' : ''} }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes arrive { from { opacity: 0; } }
  @keyframes aura-pulse { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
  @keyframes gold-shimmer { 0%, 100% { stroke-opacity: 0.84; } 50% { stroke-opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .spin, .king, .king-aura, .g-tone { animation: none; } }
`,
    defs: clips,
  });
}

// ------------------------------------------------------------------ link buttons

const GLYPH_ICONS = {
  globe: (s) => `<g fill="none" stroke="${s}" stroke-width="1.5" stroke-linecap="round"><circle cx="8" cy="8" r="6.25"/><path d="M1.75 8h12.5M8 1.75c2 1.7 3 3.8 3 6.25s-1 4.55-3 6.25c-2-1.7-3-3.8-3-6.25s1-4.55 3-6.25Z"/></g>`,
  mail: (s) => `<g fill="none" stroke="${s}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="1.75" y="3.25" width="12.5" height="9.5" rx="2"/><path d="m2.5 4.75 5.5 4 5.5-4"/></g>`,
  linkedin: (s) => `<g fill="${s}"><rect x="2.4" y="6.2" width="2.3" height="7.4" rx=".4"/><circle cx="3.55" cy="3.6" r="1.4"/><path d="M6.6 6.2h2.2v1c.5-.8 1.4-1.2 2.4-1.2 1.9 0 2.8 1.2 2.8 3.2v4.4h-2.3V9.7c0-1-.4-1.6-1.3-1.6s-1.5.7-1.5 1.7v3.8H6.6Z"/></g>`,
  x: (s) => `<path fill="${s}" transform="translate(1.5 1.5) scale(0.5417)" d="${logos.x}"/>`,
};

export function button(link, primary, theme) {
  const t = THEMES[theme];
  const H = 36, PAD = 14, ICON = 16, GAP = 8, SIZE = 13.5;
  const color = primary ? t.onAccent : t.ink;
  const width = Math.ceil(PAD + ICON + GAP + measure(link.label, 'strong', SIZE) + PAD);
  const c = canvas(width, H, link.label);
  c.add(primary
    ? `<rect width="${width}" height="${H}" rx="8" fill="${t.gold}"/>`
    : `<rect x=".5" y=".5" width="${width - 1}" height="${H - 1}" rx="7.5" fill="${t.surface}" stroke="${t.border}"/>`);
  c.add(`<g transform="translate(${PAD} ${(H - ICON) / 2})">${GLYPH_ICONS[link.icon](color)}</g>`);
  c.text(link.label, { face: 'strong', size: SIZE, x: PAD + ICON + GAP, y: H / 2 + 4.9, fill: color });
  return c.render();
}

// ------------------------------------------------------------------ stack cards

const CARD_W = 410;

export function stackLayout(card) {
  const CHIP_H = 28, PAD = 10, ICON = 13, GAP = 6, SIZE = 12.5, CHIP_GAP = 7, ROW_GAP = 7;
  const placed = [];
  let y = 0;
  for (const group of card.groups) {
    placed.push({ kind: 'label', text: group.label, y: y + 11 });
    y += 22;
    let x = 0;
    for (const [label, logo] of group.items) {
      const w = Math.ceil(PAD + (logo ? ICON + GAP : 0) + measure(label, 'regular', SIZE) + PAD);
      if (x > 0 && x + w > CARD_W) {
        x = 0;
        y += CHIP_H + ROW_GAP;
      }
      placed.push({ kind: 'chip', label, logo, x, y, w });
      x += w + CHIP_GAP;
    }
    y += CHIP_H + 20;
  }
  return { placed, height: y - 20, CHIP_H, PAD, ICON, GAP, SIZE };
}

export function stackCard(card, height, theme) {
  const t = THEMES[theme];
  const L = stackLayout(card);
  const c = canvas(CARD_W, height, card.groups.map((g) => `${g.label}: ${g.items.map((i) => i[0]).join(', ')}`).join('. '));
  for (const item of L.placed) {
    if (item.kind === 'label') {
      c.text(item.text, { size: 12, x: 0, y: item.y, fill: t.muted });
      continue;
    }
    c.add(`<rect x="${item.x + 0.5}" y="${item.y + 0.5}" width="${item.w - 1}" height="${L.CHIP_H - 1}" rx="6.5" fill="${t.surface}" stroke="${t.border}"/>`);
    let x = item.x + L.PAD;
    if (item.logo) {
      if (!logos[item.logo]) throw new Error(`No logo named "${item.logo}" in scripts/icons.mjs`);
      c.add(`<path fill="${t.gold}" transform="translate(${x} ${item.y + (L.CHIP_H - L.ICON) / 2}) scale(${(L.ICON / 24).toFixed(4)})" d="${logos[item.logo]}"/>`);
      x += L.ICON + L.GAP;
    }
    c.text(item.label, { size: L.SIZE, x, y: item.y + L.CHIP_H / 2 + 4.5, fill: t.ink, opacity: 0.92 });
  }
  return c.render();
}

// ------------------------------------------------------------------ live GitHub project cards

const STAR_ICON = (s, x, y) => `<path fill="${s}" transform="translate(${n(x)} ${n(y)}) scale(0.68)" d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z"/>`;
const FORK_ICON = (s, x, y) => `<path fill="${s}" transform="translate(${n(x)} ${n(y)}) scale(0.68)" d="M5 5.372v.878c0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75v-.878a2.25 2.25 0 1 1 1.5 0v.878a2.25 2.25 0 0 1-2.25 2.25h-1.5v2.128a2.251 2.251 0 1 1-1.5 0V8.5h-1.5A2.25 2.25 0 0 1 3.5 6.25v-.878a2.25 2.25 0 1 1 1.5 0ZM5 3.25a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Zm6.75.75a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm-3 8.75a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Z"/>`;

export function projectCard(repo, theme) {
  const t = THEMES[theme];
  const H = 136, PAD = 18;
  const c = canvas(CARD_W, H, `${repo.name}. ${repo.description}`);
  c.add(`<rect x=".5" y=".5" width="${CARD_W - 1}" height="${H - 1}" rx="10" fill="${t.surface}" stroke="${t.border}"/>`);
  c.add(`<rect x="${PAD}" y=".5" width="32" height="2" rx="1" fill="${t.gold}"/>`);
  c.text(repo.name, { face: 'display', size: 17.5, x: PAD, y: 36, fill: t.ink, tracking: -0.005 });
  c.text('↗', { size: 16, x: CARD_W - PAD, y: 36, fill: t.gold, anchor: 'end' });

  wrap(repo.description, 'regular', 13, CARD_W - PAD * 2).slice(0, 2).forEach((line, i) => {
    c.text(line, { size: 13, x: PAD, y: 61 + i * 19, fill: t.muted });
  });

  let x = PAD;
  const y = H - 19;
  const langs = repo.languages.length ? repo.languages : ['Repository'];
  langs.forEach((lang, i) => {
    if (i > 0) {
      c.add(`<circle cx="${n(x + 7)}" cy="${y - 4}" r="1.3" fill="${t.border}"/>`);
      x += 14;
    }
    x += c.text(lang, { face: i === 0 ? 'strong' : 'regular', size: 12, x, y, fill: i === 0 ? t.gold : t.ink, opacity: i === 0 ? undefined : 0.85 });
  });

  const forksStr = fmt(repo.forks ?? 0);
  const starsStr = fmt(repo.stars ?? 0);
  const forksW = measure(forksStr, 'regular', 12);
  const starsW = measure(starsStr, 'regular', 12);
  const rightEnd = CARD_W - PAD;
  c.text(forksStr, { size: 12, x: rightEnd, y, fill: t.muted, anchor: 'end' });
  c.add(FORK_ICON(t.muted, rightEnd - forksW - 14, y - 9.5));
  const starTextX = rightEnd - forksW - 24;
  c.text(starsStr, { size: 12, x: starTextX, y, fill: t.muted, anchor: 'end' });
  c.add(STAR_ICON(t.gold, starTextX - starsW - 14, y - 9.5));

  return c.render();
}

// ------------------------------------------------------------------ live contribution & PR stats cards

export function totalCard(stats, theme) {
  const t = THEMES[theme];
  const years = stats.years;
  const total = stats.totalContributions;
  const firstYear = years[0]?.year ?? new Date().getUTCFullYear();
  const current = years.at(-1);
  const best = years.reduce((a, b) => (b.count > a.count ? b : a), years[0] ?? { year: firstYear, count: 0 });

  const H = 176, PAD = 20;
  const c = canvas(CARD_W, H, `${fmt(total)} contributions since ${firstYear}`);
  c.add(`<rect x=".5" y=".5" width="${CARD_W - 1}" height="${H - 1}" rx="10" fill="${t.surface}" stroke="${t.border}"/>`);
  c.add(`<rect x="${PAD}" y=".5" width="32" height="2" rx="1" fill="${t.gold}"/>`);

  c.text(fmt(total), { face: 'display', size: 50, x: PAD, y: 60, fill: t.ink, tracking: -0.015 });
  c.text(`contributions since ${firstYear}`, { size: 14, x: PAD + 2, y: 83, fill: t.muted });

  if (best.count > 0) {
    const w = c.text(fmt(best.count), { face: 'strong', size: 12.5, x: PAD + 2, y: 105, fill: t.gold });
    c.text(` in ${best.year}, the busiest year${best === current ? ' so far' : ''}`, { size: 12.5, x: PAD + 2 + w, y: 105, fill: t.muted });
  }

  c.add(`<line x1="${PAD}" x2="${CARD_W - PAD}" y1="120.5" y2="120.5" stroke="${t.border}"/>`);

  const cols = [
    { label: 'Commits', val: fmt(stats.commits) },
    { label: 'Merged PRs', val: fmt(stats.mergedPRs) },
    { label: 'Open PRs', val: fmt(stats.openPRs) },
    { label: 'Issues / Rev', val: `${fmt(stats.issues)} / ${fmt(stats.reviews)}` },
  ];
  const colW = (CARD_W - PAD * 2) / cols.length;
  cols.forEach((col, i) => {
    const x = PAD + i * colW;
    c.text(col.val, { face: 'strong', size: 14, x, y: 142, fill: i === 1 ? t.goldBright : t.ink });
    c.text(col.label, { size: 11.5, x, y: 159, fill: t.muted });
  });

  return c.render();
}

export function yearsCard(stats, theme) {
  const t = THEMES[theme];
  const years = stats.years;
  const H = 176, PAD = 20, base = 136, maxHeight = 76;
  const peak = Math.max(1, ...years.map((y) => y.count));
  const innerW = CARD_W - PAD * 2;
  const slot = Math.min(72, innerW / Math.max(1, years.length));
  const offset = PAD + (innerW - slot * years.length) / 2;
  const barWidth = Math.max(10, Math.min(20, slot * 0.34));

  const c = canvas(CARD_W, H, `Contributions by year: ${years.map((y) => `${y.year} ${fmt(y.count)}`).join(', ')}`);
  c.add(`<rect x=".5" y=".5" width="${CARD_W - 1}" height="${H - 1}" rx="10" fill="${t.surface}" stroke="${t.border}"/>`);
  c.add(`<rect x="${PAD}" y=".5" width="32" height="2" rx="1" fill="${t.gold}"/>`);
  c.text('Yearly velocity', { face: 'strong', size: 12.5, x: PAD, y: 28, fill: t.muted });
  c.text(`${fmt(stats.pullRequestContributions)} PR events`, { size: 12, x: CARD_W - PAD, y: 28, fill: t.gold, anchor: 'end' });

  years.forEach(({ year, count }, i) => {
    const cx = offset + slot * i + slot / 2;
    const h = count === 0 ? 2 : Math.max(3, (count / peak) * maxHeight);
    const top = base - h;
    const isPeak = count === peak;
    c.add(`<rect x="${n(cx - barWidth / 2)}" y="${n(top)}" width="${n(barWidth)}" height="${n(h)}" rx="2" fill="${isPeak ? t.goldBright : t.gold}"${isPeak ? '' : ' opacity=".45"'}/>`);
    c.text(fmt(count), { face: isPeak ? 'strong' : 'regular', size: 11.5, x: cx, y: top - 7, fill: isPeak ? t.ink : t.muted, anchor: 'middle' });
    c.text(String(year), { size: 12, x: cx, y: base + 20, fill: t.muted, anchor: 'middle' });
  });
  c.add(`<line x1="${PAD}" x2="${CARD_W - PAD}" y1="${base + 0.5}" y2="${base + 0.5}" stroke="${t.border}"/>`);
  return c.render();
}

// ------------------------------------------------------------------ Checkered Low-Poly 3D Chess Contribution Board + Patrolling Chess Pawn

const PITCH = 0.68; // steeper open camera angle (vs flat 0.50)
const PATROL_STEP_SEC = 0.62; // snappy 0.62s per move (~40% hold on square, ~60% hop)

function poly(pts, fill, stroke, strokeWidth = 0.45) {
  const p = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return `<polygon points="${p}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round"` : ''}/>`;
}

// Project local 3D point (x, y, z) using the board's steeper pitch and piece scale.
function makeProj(cx, cy, s = 1) {
  return (x, y, z) => [cx + (x - y) * s, cy + (x + y) * PITCH * s - z * s];
}

function frustum(p, z0, z1, r0, r1, shades, sides = 6) {
  const out = [];
  const ring = (z, r) => Array.from({ length: sides }, (_, k) => {
    const a = (2 * Math.PI * k) / sides + Math.PI / 4;
    return [r * Math.cos(a), r * Math.sin(a), z];
  });
  const b = ring(z0, r0);
  const top = ring(z1, r1);

  for (let k = 0; k < sides; k++) {
    const next = (k + 1) % sides;
    const midA = ((2 * Math.PI * (k + 0.5)) / sides) + Math.PI / 4;
    const nx = Math.cos(midA);
    const ny = Math.sin(midA);
    if (nx + ny <= -0.08) continue;
    const fill = nx < ny ? shades.left : shades.right;
    out.push(poly([p(...b[k]), p(...b[next]), p(...top[next]), p(...top[k])], fill, shades.edge, 0.35));
  }
  out.push(poly(top.map((pt) => p(...pt)), shades.top, shades.edge, 0.35));
  return out.join('');
}

function pyramidTop(p, z0, z1, r0, shades, sides = 6) {
  const out = [];
  const apex = p(0, 0, z1);
  const ring = Array.from({ length: sides }, (_, k) => {
    const a = (2 * Math.PI * k) / sides + Math.PI / 4;
    return [r0 * Math.cos(a), r0 * Math.sin(a), z0];
  });
  for (let k = 0; k < sides; k++) {
    const next = (k + 1) % sides;
    const midA = ((2 * Math.PI * (k + 0.5)) / sides) + Math.PI / 4;
    const nx = Math.cos(midA), ny = Math.sin(midA);
    if (nx + ny <= -0.08) continue;
    const fill = nx < ny ? shades.left : shades.right;
    out.push(poly([p(...ring[k]), p(...ring[next]), apex], fill, shades.edge, 0.35));
  }
  return out.join('');
}

function box3D(p, cx, cy, z0, z1, hx, hy, shades) {
  const top = [p(cx - hx, cy - hy, z1), p(cx + hx, cy - hy, z1), p(cx + hx, cy + hy, z1), p(cx - hx, cy + hy, z1)];
  const left = [p(cx - hx, cy + hy, z0), p(cx + hx, cy + hy, z0), p(cx + hx, cy + hy, z1), p(cx - hx, cy + hy, z1)];
  const right = [p(cx + hx, cy - hy, z0), p(cx + hx, cy + hy, z0), p(cx + hx, cy + hy, z1), p(cx + hx, cy - hy, z1)];
  return poly(left, shades.left, shades.edge, 0.35) + poly(right, shades.right, shades.edge, 0.35) + poly(top, shades.top, shades.edge, 0.35);
}

const PIECE_PALETTES = {
  dark: {
    pawn: { top: '#DCE1EA', left: '#9FA8B7', right: '#6B7483', edge: '#464C57' },
    bishop: { top: '#F5F1E8', left: '#CFC8BA', right: '#958E80', edge: '#625D53' },
    rook: { top: '#E6BC5E', left: '#B98A32', right: '#7D5A18', edge: '#523A0C' },
    queen: { top: '#F8DA78', left: '#D4AF37', right: '#967617', edge: '#654F0D' },
    king: { top: '#FFF0A8', left: '#F5D061', right: '#C99B1D', edge: '#7A5B0A' },
    patrol: { top: '#F5D061', left: '#232736', right: '#14161F', edge: '#F5D061', collar: '#D4AF37' },
  },
  light: {
    pawn: { top: '#9BA4B3', left: '#757E8D', right: '#535B68', edge: '#3A404A' },
    bishop: { top: '#E8E0D2', left: '#BFB5A5', right: '#8E8475', edge: '#665E52' },
    rook: { top: '#D49E35', left: '#A5751D', right: '#744F0E', edge: '#4E3407' },
    queen: { top: '#E6B832', left: '#B8860B', right: '#855E04', edge: '#5A3E02' },
    king: { top: '#F5D061', left: '#C89212', right: '#8F6404', edge: '#5C3F02' },
    patrol: { top: '#D4AF37', left: '#2C3040', right: '#181A24', edge: '#B8860B', collar: '#F5D061' },
  },
};

function drawPiece(kind, cx, cy, theme, pScale = 1) {
  const sh = PIECE_PALETTES[theme][kind];
  const p = makeProj(cx, cy, pScale);
  if (kind === 'pawn') {
    return (
      frustum(p, 0, 3.2, 5.8, 4.7, sh, 6) +
      frustum(p, 3.2, 12.2, 4.0, 2.1, sh, 6) +
      frustum(p, 12.2, 14.0, 3.2, 3.2, sh, 6) +
      pyramidTop(p, 14.0, 20.5, 3.0, sh, 6)
    );
  }
  if (kind === 'bishop') {
    return (
      frustum(p, 0, 3.8, 6.2, 5.0, sh, 6) +
      frustum(p, 3.8, 15.8, 4.1, 2.2, sh, 6) +
      frustum(p, 15.8, 18.0, 3.6, 3.1, sh, 6) +
      frustum(p, 18.0, 23.0, 2.8, 3.5, sh, 6) +
      pyramidTop(p, 23.0, 31.0, 3.5, sh, 6)
    );
  }
  if (kind === 'rook') {
    const base = frustum(p, 0, 4.2, 6.6, 5.3, sh, 4) + frustum(p, 4.2, 18.2, 4.6, 3.9, sh, 4) + frustum(p, 18.2, 22.4, 5.0, 5.0, sh, 4);
    const battlements =
      box3D(p, -2.3, -2.3, 22.4, 26.6, 1.2, 1.2, sh) +
      box3D(p, 2.3, -2.3, 22.4, 26.6, 1.2, 1.2, sh) +
      box3D(p, -2.3, 2.3, 22.4, 26.6, 1.2, 1.2, sh) +
      box3D(p, 2.3, 2.3, 22.4, 26.6, 1.2, 1.2, sh);
    return base + battlements;
  }
  if (kind === 'queen') {
    const body =
      frustum(p, 0, 4.6, 7.0, 5.7, sh, 6) +
      frustum(p, 4.6, 21.5, 4.6, 2.6, sh, 6) +
      frustum(p, 21.5, 24.5, 4.4, 3.5, sh, 6) +
      frustum(p, 24.5, 30.0, 3.3, 5.2, sh, 6);
    const spire = (dx, dy) => box3D(p, dx, dy, 30.0, 34.2, 0.9, 0.9, sh);
    const crown = spire(-2.9, -2.9) + spire(2.9, -2.9) + spire(-2.9, 2.9) + spire(2.9, 2.9) + pyramidTop(p, 30.0, 37.5, 2.6, sh, 6);
    return `<g class="piece-queen">${body}${crown}</g>`;
  }
  const body =
    frustum(p, 0, 5.0, 7.4, 6.0, sh, 6) +
    frustum(p, 5.0, 24.5, 4.9, 3.0, sh, 6) +
    frustum(p, 24.5, 27.8, 4.9, 4.0, sh, 6) +
    frustum(p, 27.8, 34.8, 3.9, 5.6, sh, 6) +
    pyramidTop(p, 34.8, 38.2, 4.8, sh, 6);
  const cross =
    box3D(p, 0, 0, 37.4, 46.8, 1.2, 1.2, sh) +
    box3D(p, 0, 0, 41.0, 43.8, 3.8, 1.2, sh);
  return `<g class="piece-king">${body}${cross}</g>`;
}

// Distinct glowing obsidian & gold-trimmed Patrolling Snake Pawn centered at local (0, 0).
function drawPatrolPawn(theme, pScale = 1) {
  const sh = PIECE_PALETTES[theme].patrol;
  const collarSh = { top: sh.top, left: sh.collar, right: sh.collar, edge: sh.edge };
  const p = makeProj(0, 0, pScale * 1.12);
  return (
    frustum(p, 0, 3.5, 6.2, 5.0, sh, 6) +
    frustum(p, 3.5, 13.0, 4.3, 2.3, sh, 6) +
    frustum(p, 13.0, 15.2, 3.6, 3.6, collarSh, 6) +
    pyramidTop(p, 15.2, 22.8, 3.4, collarSh, 6)
  );
}

function classifyPiece(count, maxCount) {
  if (count <= 0) return null;
  if (count >= 15 || (maxCount >= 6 && count === maxCount)) return 'king';
  if (count >= 10) return 'queen';
  if (count >= 6) return 'rook';
  if (count >= 3) return 'bishop';
  return 'pawn';
}

function isCapturable(kind) {
  return kind === 'pawn' || kind === 'bishop' || kind === 'rook';
}

// Step-by-step chess pawn simulator across multiple starting lanes (rows 3, 1, 5).
// Advances +1 col per move; checks forward-left (row - 1) and forward-right (row + 1)
// for capturable pieces (Pawn, Bishop, Rook; Kings & Queens are immune). Capturing moves
// diagonally onto the target square and switches to that new row/lane.
function simulatePatrol(cols, rows, pieceMap, preferSide = 'left') {
  const startRows = [3, 1, 5].filter((r) => r < rows);
  const events = []; // timeline steps: { col, row, visible, capturedKey }
  const captures = new Map(); // cellKey -> array of landing step indices k

  for (let pIdx = 0; pIdx < startRows.length; pIdx++) {
    let row = startRows[pIdx];
    let col = 0;

    // Step 0 of this pass: arrive/hold on (col=0, row)
    events.push({ col, row, visible: true });

    while (col < cols - 1) {
      const nextCol = col + 1;
      const leftRow = row - 1;
      const rightRow = row + 1;
      const leftKey = leftRow >= 0 ? `${nextCol}-${leftRow}` : null;
      const rightKey = rightRow < rows ? `${nextCol}-${rightRow}` : null;
      const canLeft = leftKey && isCapturable(pieceMap.get(leftKey));
      const canRight = rightKey && isCapturable(pieceMap.get(rightKey));

      let targetRow = row;
      let capturedKey = null;

      if (canLeft && canRight) {
        targetRow = preferSide === 'left' ? leftRow : rightRow;
        capturedKey = preferSide === 'left' ? leftKey : rightKey;
      } else if (canLeft) {
        targetRow = leftRow;
        capturedKey = leftKey;
      } else if (canRight) {
        targetRow = rightRow;
        capturedKey = rightKey;
      }

      col = nextCol;
      row = targetRow;
      const landStep = events.length;
      events.push({ col, row, visible: true, capturedKey });

      if (capturedKey) {
        if (!captures.has(capturedKey)) captures.set(capturedKey, []);
        captures.get(capturedKey).push(landStep);
      }
    }

    // Wrap step (1.0 step unit) to fade out at col=23 and jump invisibly to next pass start
    const nextStartRow = startRows[(pIdx + 1) % startRows.length];
    events.push({ col, row, nextCol: 0, nextRow: nextStartRow, wrap: true });
  }

  return { events, captures };
}

function buildCaptureCss(captures, totalSteps) {
  const pct = (step) => `${((step / totalSteps) * 100).toFixed(3)}%`;
  const rules = [];
  const keyframes = [];

  for (const [key, steps] of captures.entries()) {
    const cls = `cap-${key}`;
    const frames = ['0% { opacity: 1; }'];
    for (const k of steps) {
      // Visible until the Pawn hops onto square k, vanish on landing (k),
      // stay hidden until Pawn has moved 2 squares past (k + 2), then smoothly reappear.
      frames.push(`${pct(Math.max(0.01, k - 0.16))} { opacity: 1; }`);
      frames.push(`${pct(k)} { opacity: 0; }`);
      frames.push(`${pct(Math.min(totalSteps - 0.5, k + 2.0))} { opacity: 0; }`);
      frames.push(`${pct(Math.min(totalSteps - 0.05, k + 2.55))} { opacity: 1; }`);
    }
    frames.push('100% { opacity: 1; }');
    keyframes.push(`@keyframes ${cls} { ${frames.join(' ')} }`);
    rules.push(`.${cls} { animation: ${cls} ${(totalSteps * PATROL_STEP_SEC).toFixed(2)}s linear infinite; }`);
  }

  return { rules: rules.join('\n  '), keyframes: keyframes.join('\n  ') };
}

function buildPatrolCss(events, iso, totalSteps) {
  const pct = (step) => `${((step / totalSteps) * 100).toFixed(3)}%`;
  const frames = [];

  for (let k = 0; k < events.length; k++) {
    const ev = events[k];
    const [x, y] = iso(ev.col + 0.5, ev.row + 0.5);
    if (ev.wrap) {
      const [nx, ny] = iso(ev.nextCol + 0.5, ev.nextRow + 0.5);
      // Hold briefly at end of lane, fade out, teleport while invisible, fade in at next lane
      frames.push(`${pct(k)} { transform: translate(${x.toFixed(1)}px, ${y.toFixed(1)}px); opacity: 1; }`);
      frames.push(`${pct(k + 0.30)} { transform: translate(${x.toFixed(1)}px, ${y.toFixed(1)}px); opacity: 1; }`);
      frames.push(`${pct(k + 0.55)} { transform: translate(${x.toFixed(1)}px, ${y.toFixed(1)}px); opacity: 0; }`);
      frames.push(`${pct(k + 0.70)} { transform: translate(${nx.toFixed(1)}px, ${ny.toFixed(1)}px); opacity: 0; }`);
      frames.push(`${pct(k + 0.96)} { transform: translate(${nx.toFixed(1)}px, ${ny.toFixed(1)}px); opacity: 1; }`);
    } else {
      // 40% crisp hold on current square, 60% smooth hop glide to next square
      frames.push(`${pct(k)} { transform: translate(${x.toFixed(1)}px, ${y.toFixed(1)}px); opacity: 1; }`);
      frames.push(`${pct(k + 0.40)} { transform: translate(${x.toFixed(1)}px, ${y.toFixed(1)}px); opacity: 1; }`);
    }
  }

  const [startX, startY] = iso(events[0].col + 0.5, events[0].row + 0.5);
  frames.push(`100% { transform: translate(${startX.toFixed(1)}px, ${startY.toFixed(1)}px); opacity: 1; }`);
  return `@keyframes patrol-move { ${frames.join(' ')} }`;
}

// Compute active depth intervals [startStep, endStep, depth] so only the Pawn instance
// at the current depth d (using max(d_from, d_to) during the 60% hop) is visible at any instant.
function buildDepthVisibilityCss(events, totalSteps) {
  const raw = [];
  for (let k = 0; k < events.length; k++) {
    const ev = events[k];
    const dHold = ev.col + ev.row;
    if (ev.wrap) {
      const dNext = ev.nextCol + ev.nextRow;
      raw.push({ start: k, end: k + 0.65, d: dHold });
      raw.push({ start: k + 0.65, end: k + 1.0, d: dNext });
    } else {
      const nextEv = events[k + 1];
      const dNext = nextEv ? (nextEv.col + nextEv.row) : dHold;
      const dHop = nextEv && !nextEv.wrap ? Math.max(dHold, dNext) : dHold;
      raw.push({ start: k, end: k + 0.40, d: dHold });
      raw.push({ start: k + 0.40, end: k + 1.0, d: dHop });
    }
  }

  // Merge consecutive segments sharing the same depth
  const merged = [];
  for (const seg of raw) {
    const prev = merged.at(-1);
    if (prev && prev.d === seg.d && Math.abs(prev.end - seg.start) < 1e-6) {
      prev.end = seg.end;
    } else {
      merged.push({ ...seg });
    }
  }

  // Group intervals by depth d
  const byDepth = new Map();
  for (const seg of merged) {
    if (!byDepth.has(seg.d)) byDepth.set(seg.d, []);
    byDepth.get(seg.d).push(seg);
  }

  const pct = (step) => `${((step / totalSteps) * 100).toFixed(4)}%`;
  const totalSec = (totalSteps * PATROL_STEP_SEC).toFixed(2);
  const rules = [];
  const keyframes = [];

  for (const [d, segs] of [...byDepth.entries()].sort((a, b) => a[0] - b[0])) {
    const cls = `vis-d-${d}`;
    const startsAtZero = segs[0].start === 0;
    const frames = [startsAtZero ? '0% { visibility: visible; }' : '0% { visibility: hidden; }'];
    for (const seg of segs) {
      if (seg.start > 0) frames.push(`${pct(seg.start)} { visibility: visible; }`);
      if (seg.end < totalSteps) frames.push(`${pct(seg.end)} { visibility: hidden; }`);
    }
    const endsAtFull = segs.at(-1).end >= totalSteps - 1e-6;
    frames.push(endsAtFull ? '100% { visibility: visible; }' : '100% { visibility: hidden; }');
    keyframes.push(`@keyframes ${cls} { ${frames.join(' ')} }`);
    rules.push(`.${cls} { visibility: hidden; animation: ${cls} ${totalSec}s step-end infinite; }`);
  }

  return { visitedDepths: new Set(byDepth.keys()), rules: rules.join('\n  '), keyframes: keyframes.join('\n  ') };
}

export function chessBoard(weeks, theme, { title = '6-Month Contribution Board' } = {}) {
  const t = THEMES[theme];
  const W = 846;
  const cols = Math.max(1, weeks.length);

  const tw = cols >= 20 ? 23.5 : cols >= 10 ? 35 : 42;
  const th = tw * PITCH;
  const pScale = cols >= 20 ? 0.90 : cols >= 10 ? 1.22 : 1.32;
  const depth = cols >= 20 ? 12 : 14;

  const oy = Math.ceil(Math.max(82, 62 + 48 * pScale - th));
  const ox = W / 2 - ((cols - 7) / 2) * tw;
  const H = Math.ceil(oy + (cols + 7) * th + depth + 54);

  const inMonthCounts = weeks.flatMap((w) => w.contributionDays.map((d) => d.contributionCount));
  const totalWindow = inMonthCounts.reduce((s, v) => s + v, 0);
  const maxCount = Math.max(0, ...inMonthCounts);

  const c = canvas(W, H, `${title}: ${fmt(totalWindow)} contributions with patrolling pawn`);
  c.add(`<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="12" fill="${t.bg}" stroke="${t.border}"/>`);
  c.add(`<rect x="28" y=".5" width="76" height="2" rx="1" fill="${t.gold}"/>`);

  // Header
  c.text(title, { face: 'display', size: 17.5, x: 28, y: 36, fill: t.ink });
  const statTxt = `${fmt(totalWindow)} contributions`;
  const rightMeta = maxCount > 0 ? `  ·  peak ${fmt(maxCount)}/day` : '';
  const metaW = measure(rightMeta, 'regular', 12.5);
  c.text(rightMeta, { size: 12.5, x: W - 28, y: 36, fill: t.muted, anchor: 'end' });
  c.text(statTxt, { face: 'strong', size: 12.5, x: W - 28 - metaW, y: 36, fill: t.gold, anchor: 'end' });

  const iso = (col, row, dz = 0) => [ox + (col - row) * tw, oy + (col + row) * th - dz];

  // Extruded obsidian/alabaster plinth with gold bevel rim
  const pTop = iso(0, 0);
  const pRight = iso(cols, 0);
  const pBot = iso(cols, 7);
  const pLeft = iso(0, 7);
  const bLeft = [pLeft[0], pLeft[1] + depth];
  const bBot = [pBot[0], pBot[1] + depth];
  const bRight = [pRight[0], pRight[1] + depth];

  const plinthLeftFill = theme === 'dark' ? '#101219' : '#D5CDC0';
  const plinthRightFill = theme === 'dark' ? '#0A0B0F' : '#C2B8A8';
  c.add(poly([pLeft, pBot, bBot, bLeft], plinthLeftFill, t.gold, 0.85));
  c.add(poly([pBot, pRight, bRight, bBot], plinthRightFill, t.gold, 0.85));
  c.add(poly([pTop, pRight, pBot, pLeft], 'none', t.gold, 1.15));

  const cells = [];
  const pieceMap = new Map();
  for (let col = 0; col < cols; col++) {
    const days = weeks[col]?.contributionDays || [];
    for (let row = 0; row < 7; row++) {
      const count = days[row]?.contributionCount ?? 0;
      const kind = classifyPiece(count, maxCount);
      cells.push({ col, row, count, kind, order: col + row });
      if (kind) pieceMap.set(`${col}-${row}`, kind);
    }
  }
  cells.sort((a, b) => a.order - b.order || a.col - b.col);

  // Simulate Patrolling Pawn with theme-aware tie-breaker (dark -> left, light -> right)
  const preferSide = theme === 'dark' ? 'left' : 'right';
  const { events, captures } = simulatePatrol(cols, 7, pieceMap, preferSide);
  const totalSteps = events.length;
  const totalSec = (totalSteps * PATROL_STEP_SEC).toFixed(2);
  const capCss = buildCaptureCss(captures, totalSteps);
  const patrolFrames = buildPatrolCss(events, iso, totalSteps);
  const depthVis = buildDepthVisibilityCss(events, totalSteps);

  // 1. Checkered tiles with subtle grout inset
  const pad = 0.045;
  for (const cell of cells) {
    const isDarkSq = (cell.row + cell.col) % 2 === 0;
    const fill = isDarkSq ? t.chessDark : t.chessLight;
    const pts = [
      iso(cell.col + pad, cell.row + pad),
      iso(cell.col + 1 - pad, cell.row + pad),
      iso(cell.col + 1 - pad, cell.row + 1 - pad),
      iso(cell.col + pad, cell.row + 1 - pad),
    ];
    const stroke = cell.kind === 'king' ? t.goldBright : cell.kind === 'queen' ? t.gold : t.border;
    const pStr = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    c.add(`<polygon points="${pStr}" fill="${fill}" stroke="${stroke}" stroke-width="${cell.kind === 'king' ? 1.1 : cell.kind === 'queen' ? 0.85 : 0.45}" stroke-linejoin="round"/>`);
  }

  // 2. Soft shadows + ambient breathing golden glow halos under King & Queen tiles
  for (const cell of cells) {
    if (!cell.kind) continue;
    const [cx, cy] = iso(cell.col + 0.5, cell.row + 0.5);
    const key = `${cell.col}-${cell.row}`;
    const capCls = captures.has(key) ? ` class="cap-${key}"` : '';
    const shadow = `<ellipse cx="${n(cx + 2.4 * pScale)}" cy="${n(cy + 1.2 * pScale)}" rx="${n(7.8 * pScale)}" ry="${n(4.0 * pScale)}" fill="#000000" fill-opacity="${t.shadowOpacity}"/>`;
    if (cell.kind === 'king' || cell.kind === 'queen') {
      const rx = tw * 0.72, ry = th * 0.72;
      c.add(`<ellipse class="aura-breathe" cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#tile-${cell.kind}-aura)"/>${shadow}`);
    } else {
      c.add(capCls ? `<g${capCls}>${shadow}</g>` : shadow);
    }
  }

  // 3. Depth-bucketed 3D layering (d = col + row ascending):
  // Static pieces at depth d render alongside the Patrol Pawn instance for depth d.
  // Any taller piece at d' > d renders AFTER depth d and naturally occludes the Patrol Pawn.
  const maxDepth = (cols - 1) + 6;
  const cellsByDepth = new Map();
  for (const cell of cells) {
    if (!cell.kind) continue;
    if (!cellsByDepth.has(cell.order)) cellsByDepth.set(cell.order, []);
    cellsByDepth.get(cell.order).push(cell);
  }

  for (let d = 0; d <= maxDepth; d++) {
    const layerPieces = cellsByDepth.get(d) || [];
    const hasPatrol = depthVis.visitedDepths.has(d);
    if (!layerPieces.length && !hasPatrol) continue;

    const parts = [];
    for (const cell of layerPieces) {
      const [cx, cy] = iso(cell.col + 0.5, cell.row + 0.5);
      const pieceSvg = drawPiece(cell.kind, cx, cy, theme, pScale);
      const key = `${cell.col}-${cell.row}`;
      parts.push(captures.has(key) ? `<g class="cap-${key}">${pieceSvg}</g>` : pieceSvg);
    }
    if (hasPatrol) {
      parts.push(`<g class="vis-d-${d}"><g class="patrol-move"><use href="#patrol-pawn"/></g></g>`);
    }
    c.add(`<g class="depth-${d}">${parts.join('')}</g>`);
  }



  // Legend at bottom
  const legend = [
    { label: '0 Empty', color: t.chessLight, border: t.border },
    { label: '1–2 Pawn', color: PIECE_PALETTES[theme].pawn.top, border: PIECE_PALETTES[theme].pawn.edge },
    { label: '3–5 Bishop', color: PIECE_PALETTES[theme].bishop.top, border: PIECE_PALETTES[theme].bishop.edge },
    { label: '6–9 Rook', color: PIECE_PALETTES[theme].rook.top, border: PIECE_PALETTES[theme].rook.edge },
    { label: '10–14 Queen', color: PIECE_PALETTES[theme].queen.top, border: PIECE_PALETTES[theme].queen.edge },
    { label: '15+ King', color: PIECE_PALETTES[theme].king.left, border: PIECE_PALETTES[theme].king.edge },
    { label: 'Patrol Pawn', color: PIECE_PALETTES[theme].patrol.left, border: PIECE_PALETTES[theme].patrol.edge },
  ];
  const ly = H - 22;
  const itemWidths = legend.map((item) => 15 + measure(item.label, 'regular', 11));
  const totalLegW = itemWidths.reduce((s, w) => s + w, 0) + (legend.length - 1) * 13;
  let lx = (W - totalLegW) / 2;
  legend.forEach((item, i) => {
    c.add(`<rect x="${n(lx)}" y="${n(ly - 8.5)}" width="10" height="10" rx="2" fill="${item.color}" stroke="${item.border}" stroke-width="0.9"/>`);
    c.text(item.label, { size: 11, x: lx + 14, y: ly, fill: t.muted });
    lx += itemWidths[i] + 13;
  });

  const defs = `
<g id="patrol-pawn">
  <ellipse cx="0" cy="0" rx="${n(tw * 0.58)}" ry="${n(th * 0.58)}" fill="url(#tile-patrol-aura)"/>
  <ellipse cx="${n(2.0 * pScale)}" cy="${n(1.0 * pScale)}" rx="${n(7.4 * pScale)}" ry="${n(3.8 * pScale)}" fill="#000000" fill-opacity="${t.shadowOpacity}"/>
  <g class="patrol-hop">${drawPatrolPawn(theme, pScale)}</g>
</g>
<radialGradient id="tile-king-aura" cx="50%" cy="50%" r="50%">
  <stop offset="0%" stop-color="${t.goldBright}" stop-opacity="${theme === 'dark' ? '0.62' : '0.45'}"/>
  <stop offset="100%" stop-color="${t.gold}" stop-opacity="0"/>
</radialGradient>
<radialGradient id="tile-queen-aura" cx="50%" cy="50%" r="50%">
  <stop offset="0%" stop-color="${t.gold}" stop-opacity="${theme === 'dark' ? '0.42' : '0.28'}"/>
  <stop offset="100%" stop-color="${t.gold}" stop-opacity="0"/>
</radialGradient>
<radialGradient id="tile-patrol-aura" cx="50%" cy="50%" r="50%">
  <stop offset="0%" stop-color="${t.goldBright}" stop-opacity="${theme === 'dark' ? '0.55' : '0.40'}"/>
  <stop offset="100%" stop-color="${t.gold}" stop-opacity="0"/>
</radialGradient>
<filter id="piece-king-glow" x="-40%" y="-40%" width="180%" height="180%">
  <feGaussianBlur stdDeviation="1.9" result="blur"/>
  <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>
<filter id="piece-queen-glow" x="-30%" y="-30%" width="160%" height="160%">
  <feGaussianBlur stdDeviation="1.1" result="blur"/>
  <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>
<filter id="patrol-glow" x="-40%" y="-40%" width="180%" height="180%">
  <feGaussianBlur stdDeviation="1.5" result="blur"/>
  <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>`;

  const style = `
  .aura-breathe { animation: aura-breathe 3.6s ease-in-out infinite; }
  .piece-king { filter: url(#piece-king-glow); animation: piece-breathe 3.6s ease-in-out infinite; }
  .piece-queen { filter: url(#piece-queen-glow); animation: piece-breathe 4.4s ease-in-out infinite; }
  .patrol-move { animation: patrol-move ${totalSec}s linear infinite; }
  .patrol-hop { filter: url(#patrol-glow); animation: patrol-hop ${PATROL_STEP_SEC}s ease-in-out infinite; }
  ${capCss.rules}
  ${depthVis.rules}
  @keyframes aura-breathe { 0%, 100% { opacity: 0.42; } 50% { opacity: 1; } }
  @keyframes piece-breathe { 0%, 100% { opacity: 0.88; } 50% { opacity: 1; } }
  @keyframes patrol-hop { 0%, 40% { transform: translateY(0px); } 70% { transform: translateY(-9px); } 100% { transform: translateY(0px); } }
  ${patrolFrames}
  ${capCss.keyframes}
  ${depthVis.keyframes}
  @media (prefers-reduced-motion: reduce) {
    .aura-breathe, .piece-king, .piece-queen, .patrol-move, .patrol-hop { animation: none; }
    ${[...captures.keys()].map((k) => `.cap-${k}`).join(', ') || '.cap-none'} { animation: none; }
    ${[...depthVis.visitedDepths].map((d) => `.vis-d-${d}`).join(', ') || '.vis-none'} { animation: none; }
  }
`;

  return c.render({ style, defs });
}

// ------------------------------------------------------------------ profile views

const EYE = (s) => `<g fill="none" stroke="${s}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M1.2 7s2.2-4.2 5.8-4.2S12.8 7 12.8 7s-2.2 4.2-5.8 4.2S1.2 7 1.2 7Z"/><circle cx="7" cy="7" r="1.9"/></g>`;

export function viewsCard(count, theme) {
  const t = THEMES[theme];
  const H = 28, PAD = 10, ICON = 14, GAP = 7, SIZE = 12.5;
  const figure = count === null ? '–' : fmt(count);
  const label = ' profile views';
  const width = Math.ceil(PAD + ICON + GAP + measure(figure, 'strong', SIZE) + measure(label, 'regular', SIZE) + PAD);
  const c = canvas(width, H, count === null ? 'Profile views' : `${figure} profile views`);
  c.add(`<rect x=".5" y=".5" width="${width - 1}" height="${H - 1}" rx="6.5" fill="${t.surface}" stroke="${t.border}"/>`);
  c.add(`<g transform="translate(${PAD} ${(H - ICON) / 2})">${EYE(t.gold)}</g>`);
  const x = PAD + ICON + GAP;
  const w = c.text(figure, { face: 'strong', size: SIZE, x, y: H / 2 + 4.5, fill: t.ink });
  c.text(label, { size: SIZE, x: x + w, y: H / 2 + 4.5, fill: t.muted });
  return c.render();
}

export async function profileViews(login, timeout = 15000) {
  const res = await fetch(`https://komarev.com/ghpvc/?username=${encodeURIComponent(login)}&style=flat`, {
    headers: { 'user-agent': `${login}-profile-readme` },
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) throw new Error(`counter answered ${res.status}`);
  const badge = await res.text();
  const figure = [...badge.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1].trim()).reverse().find((text) => /^\d[\d,]*$/.test(text));
  if (!figure) throw new Error('no number in the counter badge');
  return Number(figure.replaceAll(',', ''));
}

export async function publishedViewsCard(theme, repo = process.env.GITHUB_REPOSITORY) {
  if (!repo) return null;
  try {
    const res = await fetch(`https://raw.githubusercontent.com/${repo}/main/assets/views-${theme}.svg`, { signal: AbortSignal.timeout(15000) });
    const svg = res.ok ? await res.text() : '';
    return svg.startsWith('<svg') ? svg : null;
  } catch {
    return null;
  }
}
