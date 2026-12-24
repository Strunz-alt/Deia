import { canvas, fine, memo, outline, tone, type Cx } from './base';
import { cut } from './atlas';
import { ENGINES } from '../../siege/engines';

/** Máquinas de guerra, a tres píxeles por unidad del mundo como el resto. Si la hoja trae `maquina_<id>` se usa ese dibujo; mientras no esté, salen de acá. */
const W = '#8a5f38', D = '#5e3f26', L = '#b08350', I = '#6d7280', H = '#9c6b46', S = '#a7a196', ROPE = '#cdb98a';
const box = (x: Cx, c: string, a: number, b: number, w: number, h: number) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
/** Viga entre dos puntos, con su cara iluminada. */
function beam(x: Cx, x0: number, y0: number, x1: number, y1: number, w = 3, c = W): void { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) { const a = Math.round(x0 + ((x1 - x0) * i) / n), b = Math.round(y0 + ((y1 - y0) * i) / n); box(x, c, a, b, w, w); box(x, tone(c, 0.25), a, b, w, 1); } }
function wheel(x: Cx, cx: number, cy: number, r = 4): void { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j); if (d <= r + 0.2) box(x, d > r - 1.2 ? D : i === 0 || j === 0 ? L : tone(D, -0.3), cx + i, cy + j, 1, 1); } box(x, I, cx, cy, 1, 1); }
const DRAW: Record<string, [number, number, (x: Cx, f: number, col: string) => void]> = {
  ariete: [48, 30, (x, f) => {
    const p = f ? 5 : 0; for (const a of [8, 36]) beam(x, a, 9, a, 23); beam(x, 5, 23, 38, 23); beam(x, 2 + p, 17, 38 + p, 17, 4, L); box(x, I, 38 + p, 16, 5, 6); box(x, tone(I, 0.35), 38 + p, 16, 5, 1);
    for (const a of [14, 30]) box(x, ROPE, a + p / 2, 11, 1, 6); for (let r = 0; r < 8; r++) { box(x, r % 3 === 2 ? tone(H, -0.22) : H, 6 - (r >> 1), 3 + r, 34 + (r & ~1), 1); } for (let a = 10; a < 40; a += 9) box(x, tone(H, -0.3), a, 3, 1, 8); for (const a of [11, 22, 33]) wheel(x, a, 25);
  }],
  catapulta: [42, 36, (x, f) => {
    beam(x, 3, 26, 36, 26, 4); beam(x, 12, 25, 20, 13); beam(x, 28, 25, 20, 13); box(x, ROPE, 17, 22, 6, 4); if (f) { beam(x, 20, 23, 25, 3, 2, L); box(x, D, 23, 1, 6, 4); } else { beam(x, 20, 23, 5, 15, 2, L); box(x, D, 2, 13, 6, 3); box(x, S, 3, 10, 4, 4); } for (const a of [9, 32]) wheel(x, a, 30);
  }],
  trabuquete: [54, 58, (x, f) => {
    beam(x, 4, 52, 46, 52, 4); beam(x, 14, 51, 25, 20); beam(x, 38, 51, 27, 20); beam(x, 19, 38, 33, 38, 2);
    if (f) { beam(x, 32, 27, 17, 3, 3, L); box(x, ROPE, 15, 2, 1, 9); box(x, I, 29, 30, 10, 9); box(x, tone(I, 0.3), 29, 30, 10, 1); } else { beam(x, 37, 13, 7, 42, 3, L); box(x, ROPE, 7, 44, 1, 6); box(x, S, 7, 47, 5, 4); box(x, I, 34, 15, 10, 10); box(x, tone(I, 0.3), 34, 15, 10, 1); box(x, D, 36, 18, 6, 1); } wheel(x, 26, 21, 2);
  }],
  torre: [40, 68, (x, f, col) => {
    box(x, D, 6, 9, 28, 50); for (let j = 0; j < 50; j++) for (let i = 0; i < 28; i++) if (i % 7 !== 6) box(x, tone(j % 16 > 13 ? D : W, i < 9 ? 0.12 : i > 20 ? -0.18 : 0), 6 + i, 9 + j, 1, 1);
    for (const j of [24, 40]) { box(x, H, 6, j, 28, 7); box(x, tone(H, -0.25), 6, j + 6, 28, 1); } for (const j of [15, 33, 49]) box(x, '#2a1d1c', 18, j, 4, 5); for (let i = 6; i < 34; i += 6) box(x, W, i, 5, 4, 5);
    if (f) { box(x, L, 32, 12, 8, 2); box(x, D, 32, 14, 8, 1); } else box(x, L, 32, 6, 3, 9); box(x, D, 19, 0, 1, 6); box(x, col, 20, 0, 8, 4); for (const a of [11, 28]) wheel(x, a, 62, 5);
  }],
  balista: [36, 26, (x, f) => { beam(x, 14, 14, 9, 23, 2); beam(x, 17, 14, 23, 23, 2); beam(x, 3, 12, 28, 12, 3, L); for (const d of [-1, 1]) beam(x, 24, 13, f ? 27 : 19, 13 + d * 10, 2, D); box(x, ROPE, f ? 25 : 12, 5, 1, 17); if (!f) { box(x, I, 28, 12, 6, 2); } }],
};
/** `f`: 0 en reposo, 1 en pleno golpe. `half`: a medio armar, el andamio y las maderas. */
export const engineSprite = (e: number, f = 0, col = '#d8433b', half = false): HTMLCanvasElement => { const id = ENGINES[e].id; return (half ? null : cut(`maquina_${id}`, f)) ?? memo(`maq${id}|${f}|${half}|${id === 'torre' ? col : ''}`, () => {
  const [w, h, draw] = DRAW[id], [c, x] = canvas(w, h + 2); draw(x, f, col); if (half) { x.clearRect(0, 0, w, Math.round(h * 0.55)); for (const a of [2, w - 5]) beam(x, a, Math.round(h * 0.2), a, h - 3, 2, L); beam(x, 2, Math.round(h * 0.4), w - 5, Math.round(h * 0.4), 2, L); }
  return fine(outline(c, 0.72));
}); };
