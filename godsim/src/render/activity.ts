import { PH, W } from '../economy/jobs';
import type { Sim } from '../sim/sim';
import { R, type Drop, type Person } from '../sim/state';
import { RES } from '../sim/state';
import { at, cut, slug } from './art/atlas';
import { FINE } from './art/base';
import { RESCOL } from './palette';

type Cx = CanvasRenderingContext2D;
/** Caja relativa a la persona: `k` es hacia dónde mira; los pies están en (x, y). */
const box = (cx: Cx, col: string, x: number, y: number, k: number, dx: number, dy: number, w: number, h: number) => { cx.fillStyle = col; cx.fillRect(k > 0 ? x + dx : x - dx - w, y + dy, w, h); };
const LOGS: number[] = [R.WOOD, R.PLANKS], ROCKS: number[] = [R.STONE, R.IRON, R.COAL, R.GOLD, R.COPPER, R.TIN, R.CLAY];
/** Cuánto carga alguien, sumando el morral. */
const heaped = (p: Person) => p.bag.reduce((n, b) => n + b[1], p.carry >= 0 ? p.carryN : 0);

/** Un bulto en el suelo, según qué es y cuánto hay. */
export function pile(cx: Cx, x: number, y: number, r: number, n: number): void {
  const own = cut('pila_' + slug(RES[r]), Math.min(2, Math.floor(n / 6))); if (own) { cx.drawImage(own, x - own.width * FINE / 2, y - own.height * FINE + 0.6, own.width * FINE, own.height * FINE); return; }
  const col = RESCOL[r], many = Math.min(3, 1 + Math.floor(n / 6));
  if (LOGS.includes(r)) for (let j = 0; j < many; j++) { cx.fillStyle = col; cx.fillRect(x - 3 + j * 0.6, y - 1.4 - j * 1.4, 6 - j * 1.2, 1.2); cx.fillStyle = r === R.WOOD ? '#d9b07a' : '#a87c4a'; cx.fillRect(x - 3 + j * 0.6, y - 1.4 - j * 1.4, 0.9, 1.2); }
  else if (ROCKS.includes(r)) for (let j = 0; j < many + 1; j++) { cx.fillStyle = j % 2 ? '#8f8a83' : col; cx.fillRect(x - 2.6 + (j % 3) * 1.8, y - 1.8 - (j > 2 ? 1.5 : 0), 1.8, 1.8); }
  else for (let j = 0; j < many; j++) { cx.fillStyle = '#b89b6a'; cx.fillRect(x - 2.5 + j * 1.8, y - 2.4, 1.9, 2.4); cx.fillStyle = col; cx.fillRect(x - 2.3 + j * 1.8, y - 2.9, 1.5, 1); }
}
export const dropPile = (cx: Cx, d: Drop, ts: number) => pile(cx, d.x * ts + 4, d.y * ts + 6.6, d.r, d.n);

/** Lo que lleva encima se ve: tronco al hombro, baldes, canasto de mineral o bolsa. Los bultos grandes van en carretilla. */
export function carried(cx: Cx, p: Person, x: number, y: number, k: number): void {
  const n = heaped(p); if (n < 0.4) return; const r = p.carry >= 0 ? p.carry : p.bag[0][0], col = RESCOL[r];
  const own = cut('carga_' + (n > 13 ? 'carretilla' : LOGS.includes(r) ? 'tronco' : r === R.WATER ? 'baldes' : ROCKS.includes(r) ? 'canasto' : 'bolsa'));
  if (own) { // Lo que se lleva asoma arriba del canasto, la bolsa o la carretilla.
    const [dx, dy] = n > 13 ? [-7, 0.6] : LOGS.includes(r) ? [0, -5.2] : r === R.WATER ? [0, -1.6] : [-3.4, -2.6], w = own.width * FINE, h = own.height * FINE, good = LOGS.includes(r) || r === R.WATER ? null : cut('recurso_' + slug(RES[r]));
    if (good) { const s = n > 13 ? 5 : 3; cx.drawImage(good, x + dx * k - s / 2, y + dy - h - s * 0.45, s, s); } cx.save(); cx.translate(x + dx * k, y + dy); cx.scale(k, 1); cx.drawImage(own, -w / 2, -h, w, h); cx.restore(); return;
  }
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
  /** Herramienta de la hoja en la mano: `rot` la inclina, `low` la deja más abajo. */
  const hold = (id: string, rot = 0, dx = 2.7, dy = -2.2): boolean => { const o = cut('herramienta_' + id); if (!o) return false; cx.save(); cx.translate(x + dx * k, y + dy); cx.scale(k, 1); if (rot) cx.rotate(rot); cx.drawImage(o, -o.width * FINE / 2, -o.height * FINE + 1, o.width * FINE, o.height * FINE); cx.restore(); return true; };
  const wield = (id: string) => hold(id, up ? -0.35 : 1.25);
  /** Globito sobre la cabeza: 0 charla, 1 sueño, 2 hambre, 3 enojo, 4 amor, 5 rezo. */
  const say = (f: number): boolean => { const o = cut('efecto_globo', f); if (!o) return false; const w = o.width * FINE; cx.drawImage(o, x + 1.4 * k - w / 2, y - 14.6 - (s % 2) * 0.5, w, w); return true; };
  const chip = (col: string) => { if (hit) { b(col, 5.5, -5.5, 0.9, 0.9); b(col, 7, -4, 0.8, 0.8); b(col, 4.6, -7, 0.7, 0.7); } };
  if (t.k === 'construir') { if (t.ph === PH.GO && !p.path) { if (!wield('martillo')) swing('#8f97a3', 1.6); chip('#e6cf9a'); } return; }
  if (t.k === 'socializar' && !p.path) { if (s % 4 < 2 && say(0)) return; if (s % 2) b('#fff7da', 2, -9, 1.6, 1.2); return; }
  if (t.k === 'rezar' && !p.path) { if (say(5)) return; b('#ffe9a0', -0.5, -9.5 - s * 0.3, 1, 1); return; }
  if (t.k === 'comer' && !p.path) { b('#d99a4e', 1.5, -4.4, 1.4, 1); return; }
  if (t.k === 'descansar' && !p.path) { if (say(1)) return; cx.fillStyle = 'rgba(255,255,255,.85)'; cx.fillRect(x + 1.5 + s * 0.5, y - 8 - s * 0.7, 1.6, 0.6); cx.fillRect(x + 1.9 + s * 0.5, y - 7.4 - s * 0.7, 0.6, 0.6); cx.fillRect(x + 1.5 + s * 0.5, y - 6.8 - s * 0.7, 1.6, 0.6); return; }
  if (t.k !== 'trabajar') return;
  if (t.ph === PH.PICK || t.ph === PH.UNLOAD) { b('rgba(60,40,30,.55)', 1.5, -1.2 - (s % 2), 2, 1.2); return; }
  if (t.ph !== PH.WORK) return;
  if (cut('herramienta_hacha')) {
    switch (t.a) {
      case W.SHOUT: hold('antorcha', (s % 2) * 0.25 - 0.1, 3, -4.4); break; case W.CHOP: wield('hacha'); chip('#e0b070'); break; case W.MINE: wield('pico'); chip(sim.w.oreN[sim.idx(p.x, p.y)] ? '#e9e2d2' : '#b0a89a'); break;
      case W.GATHER: case W.PICK: hold('balde', 0, 3.6, 0); break; case W.SOW: hold('azada', up ? 0 : 0.7); break; case W.HARVEST: wield('hoz'); if (hit) b('#ecc94b', 5.6, -3.6, 1, 1); break; case W.FISH: hold('cana', 0.5 + (s % 2) * 0.06, 3); break;
      case W.SMITH: wield('martillo'); if (hit) chip('#ffd05a'); break; case W.SMELT: case W.BRICK: hold('pala_horno', 1.2, 2.4, -3); break; case W.SAW: hold('sierra', 1.3, 2.2 + (s % 2) * 1.4, -3); break; case W.WEAVE: hold('huso', (s % 2) * 0.4 - 0.2); break;
      case W.COOK: hold('olla', 0, 3.8, 0.2); { const h = cut('efecto_humo', at('efecto_humo', sim.tick + s, 1)); if (h) { cx.globalAlpha = 0.5; cx.drawImage(h, x + 3.8 * k - 2, y - 9.5, 4, 4); cx.globalAlpha = 1; } } break;
      case W.STUDY: hold('libro', 0, 3); break; case W.PRIEST: hold('baculo'); break; case W.HEAL: hold('botiquin', 0, 3.4, -0.4); break; case W.HERD: hold('cayado'); break; case W.RULE: hold('rollo', 0, 3); break;
      case W.DRILL: { const o = cut('arma_espada'); if (o) { cx.save(); cx.translate(x + 2.7 * k, y - 2.6); cx.scale(k, 1); cx.rotate(up ? -0.3 : 1.3); cx.drawImage(o, -o.width * FINE / 2, -o.height * FINE + 1, o.width * FINE, o.height * FINE); cx.restore(); } break; }
      case W.WATER: hold('balde', 0, 3.4, -(s % 2)); break; case W.CART: { const o = cut('carga_carretilla'); if (o) { cx.save(); cx.translate(x + 7 * k, y + 0.6); cx.scale(-k, 1); cx.drawImage(o, -o.width * FINE / 2, -o.height * FINE, o.width * FINE, o.height * FINE); cx.restore(); } break; }
      case W.EXPLORE: hold('mapa', 0, 3); break;
    } return;
  }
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
