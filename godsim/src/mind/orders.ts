import { fullName, relate } from '../entities/life';
import type { Sim } from '../sim/sim';
import type { Memory, Person } from '../sim/state';
import { GOALS, goalName, makeGoal, settleGoal, wishes, type GoalKind } from './goals';
import { MEM, charge, forgive, remember, tell, type MemKind } from './memory';

/** Órdenes del jugador sobre lo que alguien recuerda y lo que busca. `n` es la otra persona o, para olvidar, perdonar y contar, el lugar del recuerdo. */
export type MindOp = 'meta' | 'soltar' | 'olvidar' | 'perdonar' | 'contar' | 'recordar';
export interface MindCommand { k: 'mente'; op: MindOp; id: number; n?: number; v?: string }
/** Recuerdos que se pueden poner sobre otra persona conocida. */
export const IMPLANT: MemKind[] = ['favor', 'maestro', 'agravio', 'traicion'];
export const HINTS = new Set<string>(IMPLANT);
/** Metas que se pueden fijar a mano: las que tienen sentido hoy para esa persona. */
export const openGoals = (sim: Sim, p: Person): GoalKind[] => [...new Set([...wishes(sim, p).map(([g]) => g.k as GoalKind).filter((k) => k !== 'venganza')])];

export function mindLock(sim: Sim, c: MindCommand): string {
  const p = sim.person(c.id); if (!p || p.dead) return 'Esa persona ya no vive.'; const m = p.mem[c.n ?? -1], o = sim.person(c.n ?? 0);
  switch (c.op) {
    case 'meta': if (!sim.adult(p)) return 'Todavía es menor de edad.'; if (c.v === 'venganza') return !o || o.dead || o === p ? 'Falta contra quién.' : ''; return !GOALS[c.v as GoalKind] || !openGoals(sim, p).includes(c.v as GoalKind) ? 'Hoy no podría proponerse eso.' : '';
    case 'soltar': return p.goal ? '' : 'No persigue nada.'; case 'olvidar': return m ? '' : 'No recuerda eso.'; case 'perdonar': return !m ? 'No recuerda eso.' : !m.a || m.e >= 0 ? 'No hay nada que perdonar.' : '';
    case 'contar': return !p.mem.length ? 'No tiene nada que contar.' : !o || o.dead || o === p ? 'Falta a quién.' : sim.age(o) < 5 ? 'Es muy chico para entender.' : ''; case 'recordar': return !HINTS.has(c.v ?? '') ? 'Ese recuerdo no se puede poner.' : !o || o === p ? 'Falta sobre quién.' : '';
  }
}
export function mindCommand(sim: Sim, c: MindCommand): void {
  if (mindLock(sim, c)) return; const p = sim.person(c.id)!, o = sim.person(c.n ?? 0), m: Memory | undefined = p.mem[c.n ?? -1];
  if (c.op === 'meta') { if (p.goal) settleGoal(sim, p, false, 'una voluntad ajena le cambió el rumbo', true); p.goal = c.v === 'venganza' ? makeGoal('venganza', sim.tick, o!.id, fullName(o!), 0, 'sin poder explicar de dónde le viene el odio') : wishes(sim, p).find(([g]) => g.k === c.v)![0]; if (c.v === 'venganza') relate(p, o!.id, -60); sim.bio(p, `Una mañana despertó con una sola idea: ${goalName(p.goal)}.`); }
  else if (c.op === 'soltar') settleGoal(sim, p, false, 'una voluntad ajena se la quitó', true); else if (c.op === 'olvidar') { p.mem = p.mem.filter((q) => q !== m); if (p.goal?.k === 'venganza' && p.goal.a === m.a) p.goal = null; const r = p.rel.find((q) => q.id === m.a); if (r && Math.sign(r.v) === Math.sign(charge(m))) r.v = Math.round(r.v * 0.3); }
  else if (c.op === 'perdonar') forgive(sim, p, m); else if (c.op === 'contar') tell(sim, p, o!);
  else { const k = c.v as MemKind; remember(sim, p, k, { a: o, s: k === 'agravio' ? 'un robo' : k === 'traicion' ? 'nadie más lo recuerda' : k === 'favor' ? 'una ayuda que nadie más recuerda' : '' }); relate(p, o!.id, MEM[k].e * 0.7); }
}
