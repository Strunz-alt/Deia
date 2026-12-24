import { cut } from './atlas';
import { hash2 } from '../../core/rng';
import { canvas, fine, inked, memo, outline, tone, trim, type Pal } from './base';

/** Animales chicos: [cuerpo, patas en tres cuadros, paleta]. */
const A: Record<number, [string[], string[], Pal]> = {
  0: [['...b.b.', '...b.b.', '...bbb.', '.bbbbeb', 'wbbbbbb', '.BBBBB.'], ['.bb..b.', 'bb...bb', '..bbb..'], { b: '#c09a72', B: '#a07c58', w: '#fff8ee', e: '#2a1a20' }],
  10: [['....r.', '....rr', 'w..wwe', 'ww.wwo', 'wwwwr.', '.WWW..'], ['..oo..', '.o..o.', '..o...'], { w: '#fff6e4', W: '#dccfb6', r: '#e0463a', o: '#f0a53a', e: '#2a1a20' }],
};
/** Cuadrúpedos por proporciones, medidas en píxeles finos: así un ciervo es fino y un oso es macizo. */
interface Beast { c: string; /** Vientre, crin o segundo tono. */ c2: string; /** Largo y alto del cuerpo, patas (largo, ancho). */ L: number; H: number; leg: number; lw: number; /** Cuello: cuánto sube y avanza; cabeza y hocico. */ up: number; fw: number; head: number; snout: number; tail: 'corta' | 'larga' | 'mota' | 'tupida' | 'nula'; extra?: (r: R, hx: number, hy: number, bx: number, by: number) => void; coat?: (i: number, j: number) => string | undefined }
type R = (c: string, a: number, b: number, w?: number, h?: number) => void;
const HORN = '#cfc3a2', Q: Record<number, Beast> = {
  1: { c: '#94683f', c2: '#c9ab82', L: 17, H: 8, leg: 10, lw: 2, up: 8, fw: 4, head: 5, snout: 3, tail: 'mota', extra: (r, x, y) => { for (const [a, b, w, h] of [[-1, -6, 1, 5], [2, -6, 1, 5], [-3, -8, 1, 4], [-2, -5, 1, 1], [4, -8, 1, 4], [3, -5, 1, 1], [0, -8, 1, 2], [-4, -6, 1, 1], [5, -6, 1, 1]]) r('#8b7550', x + a, y + b, w, h); r('#7a5432', x - 3, y - 1, 2, 1); } },
  2: { c: '#d3cbb8', c2: '#4a4342', L: 16, H: 11, leg: 5, lw: 2, up: 2, fw: 3, head: 5, snout: 2, tail: 'nula', coat: (i, j) => (hash2(i >> 1, j >> 1, 5) > 0.6 ? '#bdb39d' : undefined), extra: (r, x, y) => { r('#4a4342', x - 2, y - 1, 6, 6); r('#5d5553', x - 1, y - 1, 4, 1); r('#4a4342', x - 4, y + 1, 2, 1); r('#1d1716', x + 2, y + 1, 1, 1); r('#c9c0ac', x - 2, y - 3, 4, 2); } },
  3: { c: '#5c4030', c2: '#3c2a22', L: 22, H: 13, leg: 7, lw: 3, up: 1, fw: 5, head: 7, snout: 3, tail: 'larga', extra: (r, x, y, bx, by) => { for (let j = 0; j < 12; j++) r(tone('#3c2a22', (hash2(j, 3) - 0.5) * 0.2), bx + 13 - (j >> 2), by - 1 + j, 9 - (j >> 2)); r(HORN, x - 1, y - 4, 1, 3); r(HORN, x, y - 2, 2, 1); r(HORN, x + 4, y - 4, 1, 3); r(HORN, x + 3, y - 2, 1, 1); } },
  4: { c: '#7a5236', c2: '#2f221c', L: 20, H: 9, leg: 10, lw: 2, up: 8, fw: 4, head: 5, snout: 5, tail: 'tupida', extra: (r, x, y) => { for (let j = 0; j < 11; j++) r('#2f221c', x - 3 - (j >> 1), y - 1 + j, 2, 1); r('#7a5236', x - 1, y - 2, 1, 2); r('#7a5236', x + 1, y - 2, 1, 2); r('#d8d0c0', x + 4, y + 1, 2, 1); } },
  5: { c: '#56453a', c2: '#382c26', L: 18, H: 10, leg: 5, lw: 2, up: -1, fw: 3, head: 7, snout: 5, tail: 'corta', extra: (r, x, y, bx, by) => { for (let i = 0; i < 15; i++) r('#2e2420', bx + 1 + i, by - 1 - (i & 1), 1, 2); r('#e3dcc8', x + 6, y + 3, 1, 2); r('#8d6a5c', x + 9, y + 3, 1, 2); r('#382c26', x - 1, y - 2, 2, 2); } },
  6: { c: '#7c7f84', c2: '#b9b6ae', L: 17, H: 7, leg: 7, lw: 2, up: 3, fw: 3, head: 6, snout: 4, tail: 'tupida', coat: (_i, j) => (j < 2 ? '#5b5d63' : undefined), extra: (r, x, y) => { r('#5b5d63', x - 1, y - 3, 2, 3); r('#5b5d63', x + 2, y - 3, 2, 3); r('#b9b6ae', x + 3, y + 3, 5, 1); r('#1a171a', x + 8, y + 2, 1, 1); } },
  7: { c: '#4f392b', c2: '#7d6048', L: 23, H: 14, leg: 6, lw: 4, up: 0, fw: 3, head: 8, snout: 4, tail: 'nula', extra: (r, x, y, bx, by) => { r('#4f392b', bx + 14, by - 2, 7, 3); r('#4f392b', x - 1, y - 2, 3, 2); r('#4f392b', x + 4, y - 2, 2, 2); r('#7d6048', x + 7, y + 4, 4, 3); r('#1a1210', x + 10, y + 3, 2, 1); } },
  8: { c: '#b8873f', c2: '#e0cfa8', L: 19, H: 7, leg: 6, lw: 2, up: 2, fw: 3, head: 6, snout: 2, tail: 'larga', coat: (i, j) => (hash2(i >> 1, j >> 1, 8) > 0.66 ? '#5c3f22' : undefined), extra: (r, x, y) => { r('#b8873f', x, y - 2, 2, 2); r('#b8873f', x + 4, y - 2, 2, 2); r('#e0cfa8', x + 4, y + 4, 4, 1); r('#2a1c14', x + 7, y + 3, 1, 1); } },
  9: { c: '#b08d5c', c2: '#927248', L: 20, H: 9, leg: 11, lw: 2, up: 7, fw: 6, head: 5, snout: 4, tail: 'corta', extra: (r, _x, _y, bx, by) => { for (let j = 0; j < 6; j++) r(tone('#a07d4c', -j * 0.03 + 0.1), bx + 10 - Math.round(Math.sqrt(j) * 2.4), by - 5 + j, 1 + Math.round(Math.sqrt(j) * 4.8)); } },
};
function quad(b: Beast, frame: number): HTMLCanvasElement {
  const W = 62, G = 46, [c, x] = canvas(W, G + 1), r: R = (k, a, y, w = 1, h = 1) => { x.fillStyle = k; x.fillRect(Math.round(a), Math.round(y), w, h); };
  const bx = 31 - (b.L >> 1) - 3, by = G - b.leg - b.H, oval = (k: string, cx: number, cy: number, rx: number, ry: number, coat = b.coat) => { for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) { const d = (i / (rx + 0.4)) ** 2 + (j / (ry + 0.4)) ** 2; if (d > 1) continue; const q = coat?.(Math.round(cx + i - bx), Math.round(cy + j - by)), l = -j / (ry + 1) * 0.24 - i / (rx + 1) * 0.06 + (hash2(cx + i, cy + j, 3) - 0.5) * 0.07; r(tone(q ?? k, l > 0 ? l * 0.9 : l * 1.3), cx + i, cy + j); } };
  // Patas: las del lado lejano, más oscuras. En el paso se abren y se juntan.
  const st = frame === 1 ? 2 : frame === 2 ? -1 : 0, leg = (a: number, d: number, far: boolean) => { const k = tone(b.c, far ? -0.42 : -0.16); for (let j = 0; j < b.leg + 2; j++) r(k, a + Math.round(d * (j / (b.leg + 1))), G - b.leg - 2 + j, b.lw); r(tone(b.c2, -0.45), a + d, G - 1, b.lw, 1); };
  leg(bx + 2 + b.lw, -st, true); leg(bx + b.L - b.lw - 1, st, true); leg(bx + 1, st, false); leg(bx + b.L - b.lw * 2 - 2, -st, false);
  if (b.tail === 'larga') { for (let j = 0; j < 9; j++) r(tone(b.c, -0.15), bx - 1 - Math.round(Math.sin(j / 3) * 1.6), by + 2 + j, 1); r(b.c2 === '#e0cfa8' ? '#5c3f22' : b.c2, bx - 2, by + 10, 2, 2); } else if (b.tail === 'tupida') for (let j = 0; j < 9; j++) r(tone(b.L > 18 ? b.c2 : b.c, -0.08 - j * 0.02), bx - 2 - (j > 1 && j < 7 ? 1 : 0), by + 2 + j, 3); else if (b.tail === 'mota') r('#ded4c0', bx - 1, by + 1, 2, 3); else if (b.tail === 'corta') r(tone(b.c, -0.25), bx - 1, by + 2, 1, 4);
  const hy2 = b.H >> 1, hr = Math.max(4, Math.round(b.L * 0.27)); oval(b.c, bx + (b.L >> 1), by + hy2, b.L >> 1, hy2); oval(b.c, bx + b.L - hr, by + hy2 - 1, hr, hy2); oval(b.c, bx + hr - 1, by + hy2, hr, hy2 - 1);
  for (let i = 4; i < b.L - 5; i++) r(tone(b.c2, -0.1), bx + i, by + b.H - 2, 1, 1);
  // Cuello y cabeza de perfil.
  const nx = bx + b.L - 3, hx = nx + b.fw, hy = by - b.up, n = Math.max(3, Math.abs(b.up) + 3), nw = Math.max(4, Math.round(b.H * 0.55)); for (let j = 0; j <= n; j++) { const t = j / n; for (let i = 0; i < nw; i++) r(tone(b.c, 0.1 - (i / nw) * 0.24), nx - nw + 3 + b.fw * t + i, by + 4 - (b.up + 3) * t); }
  const h2 = b.head >> 1; oval(b.c, hx + h2 - 1, hy + h2, h2 + 0, h2, undefined); for (let j = 0; j < h2 + 1; j++) r(tone(b.c, 0.06 - j * 0.09), hx + h2, hy + h2 - 1 + j, h2 + b.snout - (j === h2 ? 1 : 0)); r('#17110f', hx + h2 + b.snout + h2 - 1, hy + h2 - 1, 1, 1); r('#17110f', hx + h2, hy + h2 - 1, 1, 1);
  b.extra?.(r, hx, hy, bx, by); return fine(trim(outline(c, 0.72)));
}
const BEASTS = ['conejo', 'ciervo', 'oveja', 'uro', 'caballo', 'jabali', 'lobo', 'oso', 'jaguar', 'camello', 'gallina'];
export const animalSprite = (sp: number, frame: number) => cut('animal_' + BEASTS[sp], frame) ?? memo(`a${sp}|${frame}`, () => (Q[sp] ? quad(Q[sp], frame) : inked([...A[sp][0], A[sp][1][frame]], A[sp][2], 0.7, 0.3)));
