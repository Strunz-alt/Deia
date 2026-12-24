import type { Sim } from '../sim/sim';
import type { Person } from '../sim/state';
import { FIGHT } from './fight';
import { FAITH } from './faith';
import { MAGE } from './magic';
import { wait } from './me';
import { RULE } from './rule';
import type { Action } from './types';
import { ROAM, WAR } from './war';
import { LIFE, WORK } from './work';

/** Catálogo completo. Se arma al primer uso: los módulos se importan entre sí. */
let list: Action[] | null = null, byId: Record<string, Action> = {};
export function all(): Action[] {
  if (!list) { const life = new Set(['hablar', 'atacar']); list = [...FIGHT, ...MAGE, ...WAR, ...RULE, ...FAITH, ...WORK, ...ROAM, ...LIFE.filter((a) => life.has(a.id)), STOP, ...LIFE.filter((a) => !life.has(a.id))]; byId = Object.fromEntries(list.map((a) => [a.id, a])); }
  return list;
}
const STOP: Action = { id: 'parar', name: 'Parar', icon: 'borrar', desc: 'Dejás lo que estés haciendo.', show: (sim, p) => { const a = sim.st.player; return !!a && (!!a.loop || !!a.still || !!a.goal || !!a.foe || !!p.task); }, run: () => 'Te detenés.' };
export const ACTION = (id: string): Action | undefined => (all(), byId[id]);
/** Por qué una acción no se puede usar ahora: espera, maná o lo que diga ella misma. */
export function lockOf(sim: Sim, p: Person, a: Action): string {
  const w = a.cd ? wait(sim, a.id, a.cd) : 0; if (w) return `Podés repetirlo en ${w} ${w === 1 ? 'día' : 'días'}.`; const l = a.lock?.(sim, p) ?? ''; return l || (a.mana && p.mana < a.mana ? `Hace falta ${a.mana} de maná: tenés ${Math.floor(p.mana)}.` : '');
}
const PELEA = new Set(['pegar', 'fuerte', 'bloqueo', 'esquiva', 'empujon', 'finta', 'apuntar', 'cambiar', 'huir', 'tomar']);
/** Dónde va cada acción en la barra. */
export type Shelf = 'pelea' | 'oficio' | 'mando' | 'vida';
export const shelf = (a: Action): Shelf => (PELEA.has(a.id) ? 'pelea' : LIFE.includes(a) || FIGHT.includes(a) || a === STOP || a.id === 'rezar' || a.id === 'campaña' || a.id === 'partida' || a.id === 'alistarse' || a.id === 'seguidme' || a.id === 'desertar' ? 'vida' : WAR.includes(a) || RULE.includes(a) || a.id === 'juzgar' || a.id === 'audiencia' ? 'mando' : 'oficio');
export const actionsFor = (sim: Sim, p: Person): Action[] => all().filter((a) => a.show(sim, p));
