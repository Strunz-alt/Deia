import { hash2 } from '../../core/rng';
import { canvas, inked, memo, outline, tone } from './base';

/** Tipos de árbol; 0 es «no hay». Cada uno tiene tres siluetas. */
export const TREE = { NONE: 0, OAK: 1, OAK_A: 2, OAK_W: 3, PINE: 4, PINE_W: 5, PALM: 6, JUNGLE: 7, ACACIA: 8, DEAD: 9 } as const;
type Blob = [number, number, number];
const CROWN: Record<string, Blob[][]> = {
  oak: [[[6, 6, 4.6], [3.6, 8.2, 3], [9, 8, 3.2]], [[5.5, 5.5, 4], [8, 8, 4], [3.5, 9, 2.8]], [[6, 6.5, 5.2], [6, 3.6, 2.8]]],
  jungle: [[[6, 4.5, 4.4], [2.8, 7.5, 3], [9.6, 7, 3.4], [6, 9, 3]], [[4.5, 5, 4], [9, 5.5, 3.8], [6.5, 8.8, 3.6]], [[6, 4, 3.8], [3, 6.8, 3.2], [9.4, 8, 3.2], [6, 8, 3.8]]],
  acacia: [[[6, 5, 3], [2.8, 5.8, 2.4], [9.6, 5.8, 2.4]], [[4, 4.6, 2.8], [8.6, 6, 2.8]], [[6, 5.6, 2.6], [2.6, 6.4, 2], [9.8, 5, 2.6]]],
};
/** Copa hecha de bultos redondos con luz arriba a la izquierda y tres tonos planos. */
function leafy(kind: string, v: number, col: string, trunk: string, th: number, W = 13, H = 17): HTMLCanvasElement {
  const [c, x] = canvas(W, H), bl = CROWN[kind][v], tw = kind === 'jungle' ? 3 : 2, cols = [tone(col, 0.32), tone(col, 0.1), col, tone(col, -0.28)];
  x.fillStyle = trunk; x.fillRect(6 - (tw >> 1), H - th, tw, th); x.fillStyle = tone(trunk, -0.3); x.fillRect(6 - (tw >> 1) + tw - 1, H - th, 1, th); if (kind === 'jungle') { x.fillStyle = trunk; x.fillRect(4, H - 1, 5, 1); }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    let best = -9; for (const [a, b, r] of bl) { const dx = (i - a) / r, dy = (j - b) / r, d = dx * dx + dy * dy; if (d <= 1) best = Math.max(best, -dx * 0.5 - dy * 0.85 + (1 - d) * 0.25); }
    if (best < -8) continue; const l = best + (hash2(i, j, 40 + v) - 0.5) * 0.45; x.fillStyle = cols[l > 0.62 ? 0 : l > 0.22 ? 1 : l > -0.35 ? 2 : 3]; x.fillRect(i, j, 1, 1);
  }
  return outline(c, 0.55);
}
function conifer(v: number, snow: boolean): HTMLCanvasElement {
  const W = 11, H = 17, [c, x] = canvas(W, H), g = snow ? '#4f8a70' : ['#3f8557', '#377a55', '#4a8f55'][v], top = v === 1 ? 2 : 0; x.fillStyle = '#6b4a30'; x.fillRect(5, H - 3, 2, 3);
  const tiers: [number, number, number][] = [[top, 5, 2.5], [top + 4, 5, 4], [top + 8, 6, 5.4]];
  for (const [y, h, w] of tiers) for (let k = 0; k < h; k++) { const half = Math.max(0, Math.round((k + 1) / h * w)); for (let i = -half; i <= half; i++) { if (k === h - 1 && (i + v) % 2) continue; const X = 5 + i; x.fillStyle = snow && (k < 2 || i < -half + 2) ? '#f4f9fb' : k === h - 1 ? tone(g, -0.32) : i < 0 && k < h - 2 ? tone(g, 0.2) : i > half - 2 ? tone(g, -0.2) : g; x.fillRect(X, y + k, 1, 1); } }
  return outline(c, 0.55);
}
export function treeSprite(kind: number, v: number): HTMLCanvasElement {
  return memo(`t${kind}|${v}`, () => {
    switch (kind) {
      case TREE.OAK: return leafy('oak', v, ['#5aa63e', '#4c9a3c', '#6bb046'][v], '#7a5434', 6); case TREE.OAK_A: return leafy('oak', v, ['#e08a32', '#d1602f', '#e8b23c'][v], '#7a5434', 6);
      case TREE.JUNGLE: return leafy('jungle', v, ['#2f9446', '#278540', '#3fa24a'][v], '#6b4a30', 7); case TREE.ACACIA: return leafy('acacia', v, ['#9db042', '#8ea23c', '#b0b848'][v], '#8a6238', 9);
      case TREE.PINE: return conifer(v, false); case TREE.PINE_W: return conifer(v, true);
      case TREE.PALM: return inked([['..ggg..gg...', '.gglgg.glgg.', 'gg.gglgglggg', 'g..gggkgg.gg', '..gg.ckc.g.g', '..g...kk.g..', '......kK....', '......kK....', '.....kK.....', '.....kK.....', '.....kK.....', '....kkK.....', '....kkKK....'], ['...gggg.....', '.gglglgg.gg.', 'gg.ggglggg.g', 'g.gg.kgg.g..', '..g.ckk..gg.', '....kK....g.', '....kK......', '.....kK.....', '.....kK.....', '......kK....', '......kK....', '.....kkKK...'], ['.....ggg....', '..gg.glgg...', '.gglgggggg..', 'gg.gggkg.gg.', 'g.gg.kkc..g.', '..g..kK..g..', '.....kK.....', '.....kK.....', '.....kK.....', '....kkKK....']][v], { g: '#46a84e', l: '#86d068', k: '#b08448', K: '#86602f', c: '#7a4b2a' }, 0.55);
      default: { const d = kind === TREE.DEAD, k = d ? '#7a6a52' : '#8a6a4e'; return inked([['..k....k..', '..kk..kk..', 'k..kkkk..k', 'kk..kk..kk', '.kkkkkkkk.', '...kkK....', '....kK....', '....kK....', '....kK....', '...kkKK...'], ['....k...k.', '.k..k..kk.', '.kk.kkkk..', '..kkkK..k.', '...kkkkkk.', '....kK....', '....kK....', '....kK....', '...kkKK...'], ['...k..k...', 'k..kkkk.k.', '.k..kk.kk.', '.kkkkkkk..', '....kK....', '....kK....', '....kK....', '...kkKK...']][v], { k, K: tone(k, -0.25) }, 0.5); }
    }
  });
}
