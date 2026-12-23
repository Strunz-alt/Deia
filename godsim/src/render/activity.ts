import { PH, W } from '../economy/jobs';
import type { Sim } from '../sim/sim';
import { R, type Drop, type Person } from '../sim/state';
import { RESCOL } from './palette';

type Cx = CanvasRenderingContext2D;
/** Caja relativa a la persona: `k` es hacia dónde mira; los pies están en (x, y). */
const box = (cx: Cx, col: string, x: number, y: number, k: number, dx: number, dy: number, w: number, h: number) => { cx.fillStyle = col; cx.fillRect(k > 0 ? x + dx : x - dx - w, y + dy, w, h); };
const LOGS: number[] = [R.WOOD, R.PLANKS], ROCKS: number[] = [R.STONE, R.IRON, R.COAL, R.GOLD, R.COPPER, R.TIN, R.CLAY];
/** Cuánto carga alguien, sumando el morral. */
const heaped = (p: Person) => p.bag.reduce((n, b) => n + b[1], p.carry >= 0 ? p.carryN : 0);

/** Un bulto en el suelo, según qué es y cuánto hay. */
export function pile(cx: Cx, x: number, y: number, r: number, n: number): void {
  const col = RESCOL[r], many = Math.min(3, 1 + Math.floor(n / 6));
  if (LOGS.includes(r)) for (let j = 0; j < many; j++) { cx.fillStyle = col; cx.fillRect(x - 3 + j * 0.6, y - 1.4 - j * 1.4, 6 - j * 1.2, 1.2); cx.fillStyle = r === R.WOOD ? '#d9b07a' : '#a87c4a'; cx.fillRect(x - 3 + j * 0.6, y - 1.4 - j * 1.4, 0.9, 1.2); }
  else if (ROCKS.includes(r)) for (let j = 0; j < many + 1; j++) { cx.fillStyle = j % 2 ? '#8f8a83' : col; cx.fillRect(x - 2.6 + (j % 3) * 1.8, y - 1.8 - (j > 2 ? 1.5 : 0), 1.8, 1.8); }
  else for (let j = 0; j < many; j++) { cx.fillStyle = '#b89b6a'; cx.fillRect(x - 2.5 + j * 1.8, y - 2.4, 1.9, 2.4); cx.fillStyle = col; cx.fillRect(x - 2.3 + j * 1.8, y - 2.9, 1.5, 1); }
}
export const dropPile = (cx: Cx, d: Drop, ts: number) => pile(cx, d.x * ts + 4, d.y * ts + 6.6, d.r, d.n);

/** Lo que lleva encima se ve: tronco al hombro, baldes, canasto de mineral o bolsa. Los bultos grandes van en carretilla. */
export function carried(cx: Cx, p: Person, x: number, y: number, k: number): void {
  const n = heaped(p); if (n < 0.4) return; const r = p.carry >= 0 ? p.carry : p.bag[0][0], col = RESCOL[r];
  if (n > 13) { box(cx, '#7a5a35', x, y, k, -9, -3, 6, 1.6); box(cx, '#3a2b20', x, y, k, -7.5, -1.6, 1.8, 1.8); box(cx, '#7a5a35', x, y, k, -3.5, -3, 2.5, 0.6); pile(cx, x - 6 * k, y - 2.8, r, n); return; }
  if (LOGS.includes(r)) { box(cx, col, x, y, k, -4, -6.2, 8, 1.5); box(cx, r === R.WOOD ? '#d9b07a' : '#a87c4a', x, y, k, 3.2, -6.2, 0.9, 1.5); if (n > 6) box(cx, col, x, y, k, -3.4, -7.5, 6.6, 1.2); }
  else if (r === R.WATER) { box(cx, '#6b4c2d', x, y, k, -4, -5.4, 8, 0.6); for (const d of [-4.4, 2.8]) { box(cx, '#8a6338', x, y, k, d, -4.6, 1.8, 1.9); box(cx, col, x, y, k, d + 0.2, -4.6, 1.4, 0.6); } }
  else if (ROCKS.includes(r)) { box(cx, '#7a5a35', x, y, k, -4, -5, 2.6, 2.6); box(cx, col, x, y, k, -4, -6, 2.6, 1.3); box(cx, col, x, y, k, -3.4, -6.7, 1.3, 0.8); }
  else { box(cx, '#c9ab76', x, y, k, -3.9, -5.4, 2.4, 2.8); box(cx, col, x, y, k, -3.6, -6, 1.8, 1); if (r === R.LEATHER || r === R.CLOTH || r === R.WOOL) box(cx, col, x, y, k, -3.9, -5.4, 2.4, 2); }
}

/** Herramienta y gesto de la labor en curso. `s` es el cuadro de animación (0-3). */
export function working(cx: Cx, sim: Sim, p: Person, x: number, y: number, k: number, s: number, calm: boolean): void {
  const t = p.task; if (!t) return; const b = (col: string, dx: number, dy: number, w: number, h: number) => box(cx, col, x, y, k, dx, dy, w, h), hit = s === 2 && !calm, up = s < 2;
  const swing = (head: string, wide = 2) => { if (up) { b('#7a5230', 2, -7.5, 0.8, 4.5); b(head, 1.6, -8.3, wide, 1.2); } else { b('#7a5230', 2, -3.6, 3.6, 0.8); b(head, 5, -4.2, 1.2, wide); } };
  const chip = (col: string) => { if (hit) { b(col, 5.5, -5.5, 0.9, 0.9); b(col, 7, -4, 0.8, 0.8); b(col, 4.6, -7, 0.7, 0.7); } };
  if (t.k === 'construir') { if (t.ph === PH.GO && !p.path) { swing('#8f97a3', 1.6); chip('#e6cf9a'); } return; }
  if (t.k === 'socializar' && !p.path) { if (s % 2) b('#fff7da', 2, -9, 1.6, 1.2); return; }
  if (t.k === 'rezar' && !p.path) { b('#ffe9a0', -0.5, -9.5 - s * 0.3, 1, 1); return; }
  if (t.k === 'comer' && !p.path) { b('#d99a4e', 1.5, -4.4, 1.4, 1); return; }
  if (t.k === 'descansar' && !p.path) { cx.fillStyle = 'rgba(255,255,255,.85)'; cx.fillRect(x + 1.5 + s * 0.5, y - 8 - s * 0.7, 1.6, 0.6); cx.fillRect(x + 1.9 + s * 0.5, y - 7.4 - s * 0.7, 0.6, 0.6); cx.fillRect(x + 1.5 + s * 0.5, y - 6.8 - s * 0.7, 1.6, 0.6); return; }
  if (t.k !== 'trabajar') return;
  if (t.ph === PH.PICK || t.ph === PH.UNLOAD) { b('rgba(60,40,30,.55)', 1.5, -1.2 - (s % 2), 2, 1.2); return; }
  if (t.ph !== PH.WORK) return;
  switch (t.a) {
    case W.SHOUT: b('#7a5230', 2.4, -8.4 + (s % 2), 0.7, 6); b(sim.tick % 40 < 20 ? '#ff7a2e' : '#d8433b', 1.8, -9.8 + (s % 2), 2, 1.8); b('#ffd447', 2.4, -10.2 + (s % 2), 0.9, 1); break;
    case W.CHOP: swing('#c3ccd6', 2); chip('#e0b070'); break;
    case W.MINE: swing('#8f97a3', 3); chip(sim.w.oreN[sim.idx(p.x, p.y)] ? '#e9e2d2' : '#b0a89a'); break;
    case W.GATHER: case W.PICK: b('#a87c4a', 2, -2, 2.4, 1.6); b('#d43f63', 2.4, -2.5 - (s % 2) * 1.2, 1, 0.9); break;
    case W.SOW: b('#a87c4a', -3.4, -3.8, 1.8, 1.8); if (!calm) for (let j = 0; j < 3; j++) b('#f0d98a', 2 + j * 1.1, -4 + ((s + j) % 4), 0.6, 0.6); break;
    case W.HARVEST: if (up) { b('#7a5230', 2, -6, 0.7, 5); b('#dfe5ec', 2, -6.4, 3, 0.8); } else { b('#7a5230', 1.6, -3, 3.4, 0.7); b('#dfe5ec', 4.6, -3, 0.8, 2.8); } if (hit) b('#ecc94b', 5.6, -3.6, 1, 1); break;
    case W.FISH: b('#7a5230', 2, -7.6, 0.6, 4.6); b('#7a5230', 2.4, -8, 3.2, 0.6); b('rgba(240,240,240,.75)', 5.4, -7.8, 0.3, 6.6 + (s % 2)); b('#e4572e', 5.1, -1.4 + (s % 2) * 0.6, 0.9, 0.9); break;
    case W.SMITH: swing('#5a6270', 2); b('#3d3f47', 4, -2.2, 3.4, 2.2); b('#ff8c32', 4.6, -2.9, 2, 0.8); if (hit) { chip('#ffd05a'); b('#fff2b0', 6, -8, 0.7, 0.7); } break;
    case W.SMELT: case W.BRICK: b('#7a5230', 2, -3.4, 4, 0.7); b(s % 2 ? '#ffb347' : '#ff7a2e', 5.6, -4.2, 1.8, 1.8); break;
    case W.SAW: b('#dfe5ec', 1.5 + (s % 2) * 1.4, -3.4, 4, 1); b('#7a5230', 1 + (s % 2) * 1.4, -3.8, 1.2, 1.6); b(RESCOL[R.PLANKS], 2, -2, 5, 1.4); break;
    case W.WEAVE: b('#8e6fc0', 2, -3.6, 2.8, 2.2); b('#fff', 2.4 + (s % 2) * 1.4, -4.4, 0.5, 1.4); break;
    case W.COOK: b('#d9b98a', 2, -2.4, 3.6, 1.2); b('#8a5a2f', 1.8, -3.4 + (s % 2) * 0.6, 4, 0.7); break;
    case W.STUDY: b('#f6efdf', 1.6, -4.4, 2.6, 1.8); b('#8a7a60', 2, -4 + (s % 2) * 0.6, 1.6, 0.4); break;
    case W.PRIEST: b('#ffd447', 2.4, -7.6, 0.7, 5); b('#ffd447', 1.6, -6.6, 2.3, 0.7); break;
    case W.HEAL: b('#fff', 2, -4.4, 2.4, 2.2); b('#d8433b', 2.9, -4.2, 0.6, 1.8); b('#d8433b', 2.3, -3.6, 1.8, 0.6); break;
    case W.HERD: b('#7a5230', 2.4, -7.4, 0.7, 7); b('#7a5230', 2.4, -7.8, 1.6, 0.7); break;
    case W.RULE: b('#f6efdf', 1.8, -5, 1.8, 3); b('#a33a3a', 2.2, -2.4, 0.9, 0.9); break;
    case W.DRILL: b('#dfe5ec', up ? 2.4 : 2.4, up ? -8 : -4, up ? 0.8 : 4.6, up ? 4.6 : 0.8); break;
    case W.WATER: b('#8a6338', 2, -2 - (s % 2), 2, 2); b('#57b0d6', 2.2, -2 - (s % 2), 1.6, 0.7); break;
    case W.CART: b('#7a5a35', 2, -2.8, 4, 1.4); b('#3a2b20', 3, -1.6, 1.6, 1.6); break;
    case W.EXPLORE: b('#f6efdf', 1.6, -5, 2.6, 1.9); b('#c0392b', 2.6, -4.4, 0.6, 0.6); break;
  }
}
