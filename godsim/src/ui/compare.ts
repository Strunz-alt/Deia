import { reserveOf } from '../law/reserves';
import { GOVS } from '../politics/kingdom';
import type { Sim } from '../sim/sim';
import { R, type Kingdom, type Settlement } from '../sim/state';
import { esc, link } from './html';
import { crest, ico, townPic } from './icons';
import { landOf } from './glance';
import { foodDays } from './town';

/** Ciudades o reinos lado a lado, con las mismas cifras que muestran sus fichas. */
export interface CompareUi { what: 'ciudades' | 'reinos'; sort: string; up: boolean; /** Sólo las ciudades de este reino, 0 todas. */ k: number }
export const newCompareUi = (): CompareUi => ({ what: 'ciudades', sort: 'pop', up: false, k: 0 });
/** Una columna: el valor es nulo si el mundo todavía no lo midió. */
export interface Col<T> { id: string; name: string; tip: string; val: (sim: Sim, q: T) => number | null; show?: (v: number) => string; bad?: (v: number) => boolean; /** Qué decir cuando no hay valor. */ none?: string }

const n0 = (v: number) => Math.round(v).toLocaleString('es-AR'), n2 = (v: number) => v.toLocaleString('es-AR', { maximumFractionDigits: 2 }), pct = (v: number) => `${Math.round(v * 100)} %`;
export const CITY_COLS: Col<Settlement>[] = [
  { id: 'pop', name: 'Habitantes', tip: 'Cuánta gente vive ahí', val: (_, s) => s.pop },
  { id: 'food', name: 'Comida', tip: 'Días de comida guardada', val: (_, s) => foodDays(s), show: (v) => `${n0(v)} días`, bad: (v) => v < 20 },
  { id: 'y', name: 'Producto', tip: 'Producto del último año por habitante', val: (_, s) => (s.eco.kf < 0 || !s.pop ? null : s.eco.y / s.pop), show: n2 },
  { id: 'un', name: 'Desocupación', tip: 'Adultos sin trabajo', val: (_, s) => (s.eco.kf < 0 ? null : s.eco.un), show: pct, bad: (v) => v > 0.18 },
  { id: 'wage', name: 'Salario real', tip: 'Jornal comparado con lo que cuestan las cosas', val: (_, s) => (s.work.wage > 0 ? s.work.wage : null), show: pct, bad: (v) => v < 0.8 },
  { id: 'house', name: 'Vivienda', tip: 'Lugar en viviendas por cada habitante', val: (_, s) => (s.pop ? s.housing / s.pop : null), show: pct, bad: (v) => v < 0.8 },
  { id: 'gold', name: 'Oro', tip: 'Oro en depósito', val: (_, s) => s.stock[R.GOLD] },
  { id: 'arms', name: 'En armas', tip: 'Soldados y guardias', val: (sim, s) => sim.mem(s.id).filter((p) => !p.dead && (p.job === 'soldado' || p.job === 'guardia')).length },
  { id: 'wall', name: 'Murallas', tip: 'Cuánto queda en pie', val: (_, s) => (s.wallsMax ? s.walls / s.wallsMax : null), show: pct, bad: (v) => v < 0.4, none: 'no tiene' },
  { id: 'loyal', name: 'Lealtad', tip: 'De 0 a 100', val: (_, s) => s.loyalty, bad: (v) => v < 30 },
  { id: 'unrest', name: 'Malestar', tip: 'De 0 a 100', val: (_, s) => s.unrest, bad: (v) => v > 60 },
];
export const REALM_COLS: Col<Kingdom>[] = [
  { id: 'pop', name: 'Habitantes', tip: 'Toda su gente', val: (_, k) => k.pop },
  { id: 'towns', name: 'Ciudades', tip: 'Ciudades vivas', val: (sim, k) => sim.livingSetts(k.id).length },
  { id: 'land', name: 'Territorio', tip: 'Casillas del mapa', val: (sim, k) => landOf(sim, k.id) },
  { id: 'army', name: 'En armas', tip: 'Tropa y guarniciones', val: (_, k) => k.army },
  { id: 'y', name: 'Producto', tip: 'Producto del último año por habitante', val: (_, k) => (k.eco.y > 0 && k.pop ? k.eco.y / k.pop : null), show: n2 },
  { id: 'grow', name: 'Crecimiento', tip: 'Cambio del producto por habitante en un año', val: (_, k) => (k.eco.hist.length > 4 ? k.eco.grow : null), show: (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v * 100))} %`, bad: (v) => v < -0.02 },
  { id: 'un', name: 'Desocupación', tip: 'Adultos sin trabajo', val: (_, k) => (k.eco.y > 0 ? k.eco.un : null), show: pct, bad: (v) => v > 0.18 },
  { id: 'gold', name: 'Reservas', tip: 'Oro y grano del Estado, contados en grano', val: (sim, k) => reserveOf(sim, k).all, bad: (v) => v < 1 },
  { id: 'debt', name: 'Deuda', tip: 'Capital que falta devolver', val: (_, k) => k.eco.bonds.reduce((n, b) => n + b.sum, 0) },
  { id: 'stab', name: 'Estabilidad', tip: 'De 0 a 100', val: (_, k) => k.legal.stab, bad: (v) => v < 35 },
  { id: 'legit', name: 'Legitimidad', tip: 'De 0 a 100', val: (_, k) => k.legit, bad: (v) => v < 35 },
  { id: 'corr', name: 'Corrupción', tip: 'De 0 a 100', val: (_, k) => k.legal.corr, bad: (v) => v > 25 },
  { id: 'laws', name: 'Leyes', tip: 'Leyes en vigor', val: (_, k) => k.legal.laws.filter((l) => !l.off).length },
];
/** Filas ordenadas por una columna. Lo que no se midió queda siempre al final. */
export function ranked<T>(sim: Sim, l: T[], c: Col<T>, up: boolean): T[] { const v = new Map(l.map((q) => [q, c.val(sim, q)] as const)); return [...l].sort((a, b) => { const x = v.get(a)!, y = v.get(b)!; return x === null ? (y === null ? 0 : 1) : y === null ? -1 : up ? x - y : y - x; }); }

export const compareControls = (u: CompareUi): string => `<div class="pick">${([['ciudades', 'Ciudades'], ['reinos', 'Reinos']] as const).map(([id, n]) => `<button data-act="cmp" data-id="what:${id}" aria-pressed="${u.what === id}">${ico(id)}${n}</button>`).join('')}</div>`;
function table<T extends { id: number; name: string }>(sim: Sim, u: CompareUi, l: T[], cols: Col<T>[], head: (q: T) => string): string {
  const by = cols.find((c) => c.id === u.sort) ?? cols[0], best = new Map(cols.map((c) => { const v = l.map((q) => c.val(sim, q)).filter((q): q is number => q !== null); return [c.id, v.length > 1 ? Math.max(...v) : NaN] as const; }));
  return `<div class="scroll"><table class="cmp"><thead><tr><th>${u.what === 'ciudades' ? 'Ciudad' : 'Reino'}</th>${cols.map((c) => `<th aria-sort="${c === by ? (u.up ? 'ascending' : 'descending') : 'none'}"><button class="lk" data-act="cmp" data-id="sort:${c.id}" title="${esc(c.tip)}">${c.name}${c === by ? (u.up ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}</tr></thead><tbody>${ranked(sim, l, by, u.up).map((q) => `<tr><th>${head(q)}</th>${cols.map((c) => { const v = c.val(sim, q); return v === null ? `<td class="mute" title="${c.none ?? "Todavía no hay información"}">${c.none ?? "sin datos"}</td>` : `<td class="${c.bad?.(v) ? 'warn' : v === best.get(c.id) && v ? 'top1' : ''}">${(c.show ?? n0)(v)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
}
export function comparePanel(sim: Sim, u: CompareUi): string {
  const note = '<p class="mute">Tocá una columna para ordenar. En negrita, el valor más alto; en rojo, lo que está mal.</p>';
  if (u.what === 'reinos') { const l = sim.livingKings(); return l.length ? note + table(sim, u, l, REALM_COLS, (k) => `${crest(k, 'sm')}<span>${link('reino', k.id, k.name)}<small>${GOVS[k.gov].label}</small></span>`) : '<p class="mute">Todavía no hay reinos.</p>'; }
  const all = sim.livingSetts(), l = u.k ? all.filter((s) => s.kingdom === u.k) : all, ks = sim.livingKings().filter((k) => all.some((s) => s.kingdom === k.id)); if (!all.length) return '<p class="mute">Todavía no hay ciudades.</p>';
  return (ks.length > 1 ? `<div class="pick">${[{ id: 0, name: 'Todos los reinos' }, ...ks].map((k) => `<button data-act="cmp" data-id="k:${k.id}" aria-pressed="${u.k === k.id}">${esc(k.name)}</button>`).join('')}</div>` : '') + note + table(sim, u, l, CITY_COLS, (s) => `${townPic(sim, s, 'face sm')}<span>${link('asentamiento', s.id, s.name)}<small>${esc(sim.king(s.kingdom)?.name ?? 'sin reino')}</small></span>`);
}
/** Cambia lo que se compara o cómo se ordena. */
export function setCompare(u: CompareUi, v: string): void { const [k, x] = v.split(':'); if (k === 'what') { u.what = x as CompareUi['what']; u.sort = 'pop'; u.up = false; } else if (k === 'k') u.k = +x; else if (u.sort === x) u.up = !u.up; else { u.sort = x; u.up = false; } }
