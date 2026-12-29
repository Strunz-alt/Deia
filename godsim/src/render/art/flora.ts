import { cut } from './atlas';
import { hash2 } from '../../core/rng';
import { canvas, fine, inked, memo, outline, tone } from './base';

/** Tipos de árbol; 0 es «no hay». Cada uno tiene tres siluetas. */
export const TREE = { NONE: 0, OAK: 1, OAK_A: 2, OAK_W: 3, PINE: 4, PINE_W: 5, PALM: 6, JUNGLE: 7, ACACIA: 8, DEAD: 9, MAGIC: 10, MAGIC_B: 11 } as const;
type Blob = [number, number, number];
const CROWN: Record<string, Blob[][]> = {
  oak: [[[17, 13, 10], [9, 18, 7], [25, 18, 7.5], [17, 21, 8]], [[14, 12, 9], [23, 16, 9], [9, 20, 6.5], [18, 22, 7]], [[17, 11, 8.5], [10, 17, 8], [24, 17, 8], [17, 22, 8.5]]],
  jungle: [[[17, 11, 11], [7, 17, 7.5], [27, 16, 8], [17, 21, 8]], [[12, 12, 10], [25, 13, 9], [18, 21, 9]], [[17, 10, 9.5], [8, 16, 8], [27, 19, 7.5], [17, 20, 9.5]]],
  acacia: [[[17, 12, 8], [7, 14, 6], [27, 14, 6]], [[12, 11, 7.5], [24, 14, 7.5]], [[17, 13, 7], [7, 15, 5.5], [27, 11, 6.5]]],
};
/** Copa por racimos de hojas: cada racimo tiene su luz, y entre ellos se ve la hondura del follaje. */
function leafy(kind: string, v: number, col: string, bark: string, th: number): HTMLCanvasElement {
  const W = 35, H = kind === 'acacia' ? 38 : 35, [c, x] = canvas(W, H), tw = kind === 'jungle' ? 5 : 4, cols = [0.3, 0.14, 0, -0.18, -0.38, -0.55].map((t) => tone(col, t)), px = (k: string, a: number, b: number, w = 1, h = 1) => { x.fillStyle = k; x.fillRect(a, b, w, h); };
  for (let k = 0; k < th; k++) { const y = H - 1 - k, w = tw + (k < 2 ? 4 - k * 2 : k > th - 5 ? 1 : 0), a = 17 - (w >> 1); px(bark, a, y, w); px(tone(bark, 0.2), a, y); px(tone(bark, -0.35), a + w - 2, y, 2); if (hash2(k, v, 3) > 0.6) px(tone(bark, -0.25), a + 1, y); }
  px(bark, 13, H - th - 1, 2, 3); px(bark, 20, H - th - 2, 2, 4); // Horquetas.
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    let b = -9, bi = 0; CROWN[kind][v].forEach(([cx, cy, r], n) => { const dx = (i - cx) / r, dy = (j - cy) / (r * (kind === 'acacia' ? 0.6 : 0.88)), d = dx * dx + dy * dy, edge = 0.78 + hash2(i >> 1, j >> 1, 9 + v) * 0.34; if (d <= edge) { const l = -dx * 0.55 - dy * 0.8 + (1 - d) * 0.2 - n * 0.04; if (l > b) { b = l; bi = n; } } });
    if (b < -8) continue; const row = Math.floor(j / 4), u = i + (row & 1) * 3 + Math.floor(hash2(row, bi, 7) * 2), q = u % 6, cl = hash2(Math.floor(u / 6), row, 31 + bi) * 0.5 - 0.25 + (j % 4 === 3 || q === 0 ? -0.34 : j % 4 === 0 && q < 5 ? 0.22 : 0), l = b + cl + (hash2(i, j, 40 + v) - 0.5) * 0.34; px(cols[l > 0.8 ? 0 : l > 0.42 ? 1 : l > 0 ? 2 : l > -0.4 ? 3 : l > -0.8 ? 4 : 5], i, j);
  }
  return fine(outline(c, 0.72));
}
function conifer(v: number, snow: boolean): HTMLCanvasElement {
  const W = 27, H = 42, m = 13, [c, x] = canvas(W, H), g = ['#2f9160', '#278256', '#3a9f63'][v], px = (k: string, a: number, b: number, w = 1, h = 1) => { x.fillStyle = k; x.fillRect(a, b, w, h); }; px('#8a5a34', m - 1, H - 6, 4, 6); px('#5f3b22', m + 1, H - 6, 2, 6);
  const top = v * 2; for (let y = top; y < H - 4; y++) { const t = (y - top) / (H - 4 - top), k = (y - top) % 7, half = Math.max(0, t * 10.5 * (0.55 + (k / 6) * 0.55)); for (let i = -Math.ceil(half); i <= half; i++) { if (Math.abs(i) > half - 1 && hash2(i, y, v) > 0.6) continue; const l = -i / (half + 1) * 0.5 - (k > 4 ? 0.5 : k < 2 ? -0.2 : 0) + (hash2(i + 20, y >> 1, 5) - 0.5) * 0.7; px(snow && k < 3 && l > -0.35 ? (l > 0.1 ? '#eef2f4' : '#c9d4da') : tone(g, l > 0.45 ? 0.2 : l > 0.05 ? 0.06 : l > -0.35 ? -0.1 : -0.34), m + i, y); } }
  return fine(outline(c, 0.72));
}
const LEAF_OF = ['', 'roble', 'roble_otono', 'roble_invierno', 'pino', 'pino_nieve', 'palmera', 'selva', 'acacia', 'muerto', 'encantado', 'encantado_b'];
export function treeSprite(kind: number, v: number): HTMLCanvasElement {
  return cut('arbol_' + LEAF_OF[kind], v) ?? memo(`t${kind}|${v}`, () => {
    switch (kind) {
      case TREE.OAK: return leafy('oak', v, ['#4fb53c', '#42a63a', '#66c645'][v], '#94633a', 13); case TREE.OAK_A: return leafy('oak', v, ['#f08a2c', '#e2542f', '#f7b932'][v], '#94633a', 13);
      case TREE.JUNGLE: return leafy('jungle', v, ['#249a4c', '#1c8a48', '#37ad4f'][v], '#7d5736', 14); case TREE.ACACIA: return leafy('acacia', v, ['#a9bf3a', '#9bb036', '#bccb48'][v], '#a0713f', 20);
      case TREE.MAGIC: return leafy('oak', v, ['#5fc7b4', '#49b0a8', '#83ddc2'][v], '#8a7f9e', 15); case TREE.MAGIC_B: return leafy('oak', v, ['#a78be0', '#8f74cf', '#c3a6ee'][v], '#7d7392', 15);
      case TREE.PINE: return conifer(v, false); case TREE.PINE_W: return conifer(v, true);
      case TREE.PALM: return inked([['..ggg..gg...', '.gglgg.glgg.', 'gg.gglgglggg', 'g..gggkgg.gg', '..gg.ckc.g.g', '..g...kk.g..', '......kK....', '......kK....', '.....kK.....', '.....kK.....', '.....kK.....', '....kkK.....', '....kkKK....'], ['...gggg.....', '.gglglgg.gg.', 'gg.ggglggg.g', 'g.gg.kgg.g..', '..g.ckk..gg.', '....kK....g.', '....kK......', '.....kK.....', '.....kK.....', '......kK....', '......kK....', '.....kkKK...'], ['.....ggg....', '..gg.glgg...', '.gglgggggg..', 'gg.gggkg.gg.', 'g.gg.kkc..g.', '..g..kK..g..', '.....kK.....', '.....kK.....', '.....kK.....', '....kkKK....']][v], { g: '#5b8a4c', l: '#83a860', k: '#93754c', K: '#6d5236', c: '#6d4a30' }, 0.66);
      default: { const d = kind === TREE.DEAD, k = d ? '#6d6250' : '#77604a'; return inked([['..k....k..', '..kk..kk..', 'k..kkkk..k', 'kk..kk..kk', '.kkkkkkkk.', '...kkK....', '....kK....', '....kK....', '....kK....', '...kkKK...'], ['....k...k.', '.k..k..kk.', '.kk.kkkk..', '..kkkK..k.', '...kkkkkk.', '....kK....', '....kK....', '....kK....', '...kkKK...'], ['...k..k...', 'k..kkkk.k.', '.k..kk.kk.', '.kkkkkkk..', '....kK....', '....kK....', '....kK....', '...kkKK...']][v], { k, K: tone(k, -0.25) }, 0.6); }
    }
  });
}
