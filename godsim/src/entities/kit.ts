import type { Sim } from '../sim/sim';
import { R, RES, type Ench, type Item, type Person, type Slot } from '../sim/state';
import { manual } from '../player/me';
import { loadMax, loadOf } from './body';
import { BLOWS, FAMS, type ArmDef, type Blow, type Suit } from './arsenal';
import { ARMS, suitOf } from './gear';

/** Lo que una persona lleva puesto, como piezas que se sacan, se guardan, se dan y se venden. */
export type Worn = 'arma' | 'segunda' | 'armadura' | 'casco' | 'brazales' | 'escudo';
const worth = (c: [number, number][]) => Math.max(0.5, Math.min(1.6, c.reduce((n, [r, q]) => n + q * (r === R.WEAPONS || r === R.ARMOR ? 1 : 0.45), 0)));
const STUFF = ['madera', 'hierro', 'acero'];
export const ENCH: Record<Ench, string> = { fuego: 'arde: 18 % más de daño', rayo: 'descarga: 18 % más de daño', hielo: 'entumece a quien toca', veneno: 'envenena la herida', sangre: 'devuelve parte del daño como salud' };
const dec = (n: number) => String(Math.round(n * 100) / 100).replace('.', ','), pct = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n * 100)} %`;
/** De qué está hecho y cuánto lleva. */
export const costText = (c: [number, number][]): string => c.map(([r, n]) => `${dec(n)} de ${r === R.WEAPONS ? 'metal forjado' : r === R.ARMOR ? 'chapa y anillos' : RES[r].toLowerCase()}`).join(', ') || 'nada';
/** Fichas en una línea, con todos los números que usa el combate. */
export const armText = (a: ArmDef): string => `${FAMS[a.fam]}. Daño ×${dec(a.dmg)}, ${a.reach > 2 ? `alcance ${a.reach}` : a.reach > 1 ? 'pega desde la segunda fila' : 'cuerpo a cuerpo'}, un golpe cada ${Math.max(1, 3 + a.slow)} días, acierto ${pct(a.acc)}${a.pierce ? `, ${a.pierce > 0 ? 'ignora' : 'pierde'} ${Math.abs(Math.round(a.pierce * 100))} % ${a.pierce > 0 ? 'de la armadura' : 'más contra armadura'}` : ''}${a.split ? `, rompe escudos ${Math.round(a.split * 100)} de cada 100` : ''}${a.cav > 0.1 ? `, ${pct(a.cav)} contra jinetes` : ''}, ${dec(a.wt)} kilos, aguante ×${dec(a.dur)}${a.two ? ', a dos manos' : ''}`;
export const suitText = (u: Suit): string => { const v = Object.entries(u.vs) as [Blow, number][], good = v.filter(([, n]) => n >= 1.1).map(([k]) => BLOWS[k]), bad = v.filter(([, n]) => n <= 0.9).map(([k]) => BLOWS[k]); return `${['', 'Ligera', 'Intermedia', 'Pesada'][u.cls]}. Para el ${Math.round((1 - u.keep) * 100)} % del golpe${good.length ? `, mejor contra ${good.join(' y ')}` : ''}${bad.length ? `, peor contra ${bad.join(' y ')}` : ''}. Conserva el ${Math.round(u.slow * 100)} % del paso y pesa ${dec(u.wt)} kilos.`; };
export interface Piece { slot: Worn; name: string; note: string; wear: number; item: Omit<Item, 'id' | 't' | 'hist' | 'from'> }
const weaponItem = (arm: number, lvl: number, wear?: number, ench?: Ench): Piece['item'] => { const a = ARMS[arm]; return { n: a.name, mat: a.mat ?? STUFF[lvl], ...(a.fem ? { fem: true } : {}), val: 1 + lvl * 2.5 * worth(a.cost) + (ench ? 10 : 0), w: a.wt, q: lvl + 1 + (ench ? 2 : 0), dur: Math.round(100 - (wear ?? 0)), slot: 'arma', g: { arm, lvl, ...(wear ? { wear } : {}), ...(ench ? { ench } : {}) } }; };
export function pieces(p: Person): Piece[] {
  const l: Piece[] = [], arm = (slot: Worn, a: number, lvl: number, w?: number, e?: Ench) => { const i = weaponItem(a, lvl, w, e); l.push({ slot, name: `${i.n} de ${i.mat}`, note: `${armText(ARMS[a])}${e ? `. ${ENCH[e][0].toUpperCase()}${ENCH[e].slice(1)}` : ''}.`, wear: w ?? 0, item: i }); };
  if (p.weapon || p.arm) arm('arma', p.arm, p.weapon, p.wear, p.ench); if (p.alt) arm('segunda', p.alt.arm, p.alt.weapon, p.alt.wear, p.alt.ench); const add = (slot: Slot & Worn, n: string, mat: string, val: number, w: number, lvl: number, note: string, suit = 0) => l.push({ slot, name: n, note, wear: 0, item: { n, mat, val, w, q: lvl + 1, dur: 100, slot, g: { arm: 0, lvl, ...(suit ? { suit } : {}) } } });
  if (p.armor) { const u = suitOf(p); add('armadura', u.name, RES[u.cost[0][0]].toLowerCase(), [0, 2, 6, 11][p.armor], u.wt, p.armor, suitText(u), p.suit); } if (p.helm) add('casco', 'Casco', 'hierro', 3, 2, 1, 'Para el 40 % de lo que va a la cabeza.'); if (p.limb) add('brazales', 'Brazales y grebas', 'hierro', 3, 3, 1, 'Protege brazos, manos, piernas y pies.'); if (p.shield) add('escudo', 'Escudo', 'madera', 2, 4, 1, 'Mucho mejor bloqueo.'); return l;
}
const strip = (p: Person, s: Worn): void => { if (s === 'arma') { const a = p.alt; p.weapon = a?.weapon ?? 0; p.arm = a?.arm ?? 0; p.wear = a?.wear; p.ench = a?.ench; p.alt = undefined; } else if (s === 'segunda') p.alt = undefined; else if (s === 'armadura') p.armor = p.suit = 0; else if (s === 'casco') p.helm = undefined; else if (s === 'brazales') p.limb = undefined; else p.shield = 0; };
const ROOM = 12;
/** Se saca una pieza y la guarda en el bolso. */
export function takeOff(sim: Sim, p: Person, slot: Worn): Item | null { const e = pieces(p).find((q) => q.slot === slot); if (!e || (p.items?.length ?? 0) >= ROOM) return null; const i: Item = { ...e.item, id: sim.id(), from: 'Equipo propio', t: sim.tick, hist: [] }; strip(p, slot); (p.items ??= []).push(i); return i; }
/** Por qué no se puede poner algo, o ''. */
export function fitLock(p: Person, i: Item): string {
  if (!i.g || !i.slot) return 'No es una pieza de equipo.'; if (i.slot === 'escudo' && ARMS[p.arm].two) return `${ARMS[p.arm].name}: se usa a dos manos, no queda brazo para el escudo.`; if (i.slot === 'arma' && p.body?.w.some((w) => w.lost && (w.z === 2 || w.z === 4)) && ARMS[i.g.arm].two) return 'Le falta una mano para empuñar un arma de dos.'; if (i.slot === 'brazales' && p.body?.w.some((w) => w.lost && w.z < 5)) return 'Le falta el miembro que protege.';
  const more = i.slot === 'armadura' ? -suitOf(p).wt : 0; return loadOf(p) + more > loadMax(p) * 1.35 ? 'Pesa demasiado para su fuerza.' : '';
}
/** Se pone una pieza del bolso; lo que tenía en ese lugar vuelve al bolso. `second`: la deja como segunda arma. */
export function putOn(sim: Sim, p: Person, id: number, second = false): string {
  const n = p.items?.findIndex((q) => q.id === id) ?? -1; if (n < 0) return 'Ya no tiene eso.'; const i = p.items![n], why = fitLock(p, i); if (why) return why; p.items!.splice(n, 1); const g = i.g!;
  if (i.slot === 'arma') { if (second) { if (p.alt) takeOff(sim, p, 'segunda'); p.alt = { arm: g.arm, weapon: g.lvl, wear: 100 - i.dur || undefined, ench: g.ench }; } else { const alt = p.alt; p.alt = undefined; if (p.weapon || p.arm) takeOff(sim, p, 'arma'); p.alt = alt; p.arm = g.arm; p.weapon = g.lvl; p.wear = 100 - i.dur; if (!p.wear) p.wear = undefined; p.ench = g.ench; if (ARMS[p.arm].two && p.shield) takeOff(sim, p, 'escudo'); } }
  else { if (pieces(p).some((q) => q.slot === i.slot)) takeOff(sim, p, i.slot as Worn); if (i.slot === 'armadura') { p.armor = g.lvl; p.suit = g.suit ?? 0; } else if (i.slot === 'casco') p.helm = 1; else if (i.slot === 'brazales') p.limb = 1; else if (i.slot === 'escudo') p.shield = 1; } if (!p.items!.length) p.items = undefined; return '';
}
/** Quien no juega nadie se pone solo lo que mejora lo que tiene. */
export function autoFit(sim: Sim, p: Person): void {
  if (!p.items || manual(sim, p.id)) return; for (const i of [...p.items]) if (i.g && !fitLock(p, i)) { const g = i.g, better = i.slot === 'arma' ? !p.magic && g.lvl + (g.ench ? 1 : 0) > p.weapon + (p.ench ? 1 : 0) : i.slot === 'armadura' ? g.lvl > p.armor : i.slot === 'casco' ? !p.helm : i.slot === 'brazales' ? !p.limb : i.slot === 'escudo' && !p.shield; if (better) putOn(sim, p, i.id); }
}
/** Repara el arma con metal del pueblo: cuanto mejor el herrero, más filo devuelve. */
export function mendArm(p: Person, stock: number[], skill: number): boolean { if (!p.wear) return false; const r = stock[R.INGOTS] >= 0.5 ? R.INGOTS : stock[R.IRON] >= 0.5 ? R.IRON : -1; if (r < 0) return false; stock[r] -= 0.5; p.wear = Math.max(0, p.wear - 30 - skill * 0.7); if (!p.wear) p.wear = undefined; return true; }
