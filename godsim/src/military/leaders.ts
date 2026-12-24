import { AT, attrBase, psy } from '../entities/body';
import type { Sim } from '../sim/sim';
import { P, S, type Army, type Person, type Unit } from '../sim/state';

/** Dotes de mando y carácter de cada jefe. Todo se deduce de la persona que ya existe: sus habilidades, su cuerpo, su carácter y las batallas que mandó. */
const clamp = (v: number) => Math.max(0, Math.min(100, v));
export const TALENTS = ['Estrategia', 'Táctica', 'Logística', 'Liderazgo', 'Disciplina', 'Reconocimiento', 'Adaptabilidad', 'Experiencia', 'Planificación', 'Terreno'] as const;
export const TAL = { EST: 0, TAC: 1, LOG: 2, LID: 3, DIS: 4, REC: 5, ADA: 6, EXP: 7, PLA: 8, TER: 9 } as const;
export const TEMPERS = ['Valentía', 'Prudencia', 'Ambición', 'Lealtad', 'Impulsividad', 'Paciencia', 'Crueldad', 'Disciplina personal', 'Inteligencia', 'Negociación'] as const;

/** Batallas mandadas, ganadas, perdidas y sorpresas sufridas. */
export const brass = (sim: Sim, id: number): number[] => sim.st.brass[id] ?? [0, 0, 0, 0];
export function record(sim: Sim, id: number, k: 0 | 1 | 2 | 3): void { const l = (sim.st.brass[id] ??= [0, 0, 0, 0]); l[k]++; }

export function talents(sim: Sim, p: Person): number[] {
  const [n, w, l] = brass(sim, p.id), c = p.skills[S.COMBAT], m = p.skills[S.LEAD], e = p.skills[S.LORE], a = (k: number) => attrBase(p, k), exp = clamp((p.xp.soldado ?? 0) / 25 + n * 7 + w * 3 + l * 2);
  return [m * 0.35 + e * 0.35 + a(AT.INT) * 0.2 + exp * 0.2, m * 0.45 + c * 0.2 + a(AT.INT) * 0.15 + exp * 0.25, e * 0.35 + m * 0.25 + p.skills[S.TRADE] * 0.2 + a(AT.INT) * 0.2 + exp * 0.1, m * 0.75 + a(AT.CAR) * 0.2 + Math.min(12, p.fame * 0.12), m * 0.4 + psy(p, 'disciplina') * 0.35 + exp * 0.25,
    a(AT.PER) * 0.5 + p.pers[P.CUR] * 0.2 + m * 0.2 + exp * 0.2, p.pers[P.CUR] * 0.35 + a(AT.INT) * 0.3 + m * 0.2 + exp * 0.2, exp, m * 0.35 + e * 0.3 + psy(p, 'paciencia') * 0.2 + a(AT.INT) * 0.15, a(AT.PER) * 0.35 + p.skills[S.FIELD] * 0.15 + m * 0.2 + exp * 0.35].map((v) => Math.round(clamp(v)));
}
export const temper = (p: Person): number[] => [psy(p, 'valentia'), psy(p, 'prudencia'), psy(p, 'ambicion'), psy(p, 'lealtad'), psy(p, 'impulsividad'), psy(p, 'paciencia'), psy(p, 'crueldad'), psy(p, 'disciplina'), attrBase(p, AT.INT), p.pers[P.SOC] * 0.55 + attrBase(p, AT.CAR) * 0.3 + p.skills[S.TRADE] * 0.2].map((v) => Math.round(clamp(v)));
/** Acierto al leer un campo de batalla, 0 a 100. */
export const skillOf = (sim: Sim, p: Person): number => { const t = talents(sim, p); return clamp(t[TAL.TAC] * 0.45 + t[TAL.EST] * 0.2 + t[TAL.ADA] * 0.1 + t[TAL.EXP] * 0.1 + t[TAL.LID] * 0.15); };
export const skillWord = (v: number): string => (v >= 70 ? 'brillante' : v >= 52 ? 'capaz' : v >= 34 ? 'corriente' : v >= 20 ? 'mediocre' : 'incompetente');

export const relTo = (p: Person, id: number): number => p.rel.find((r) => r.id === id)?.v ?? 0;
/** Cuánto le cuesta a un jefe obedecer a otro: rencor, ambición y grado parecido. */
export const friction = (p: Person, boss: Person): number => clamp(-relTo(p, boss.id) * 0.5 + Math.max(0, psy(p, 'ambicion') - 60) * 0.5 + (p.rank >= boss.rank ? 12 : 0) - boss.skills[S.LEAD] * 0.2 - psy(p, 'lealtad') * 0.15 + 8);
export const feudOf = (v: number): string => (v >= 45 ? 'enemistad abierta' : v >= 28 ? 'rivalidad' : v >= 14 ? 'roces' : 'buen trato');
/** Probabilidad de que el jefe de una unidad no cumpla la orden tal como llegó. */
export function defiance(sim: Sim, u: Unit, boss: Person): number { const p = sim.person(u.lead); if (!p || p === boss) return 0; return Math.max(0, Math.min(0.5, friction(p, boss) / 130 + (psy(p, 'impulsividad') - 65) / 260 - u.disc / 400)); }
/** Parejas de jefes que se llevan mal, para el parte y para la interfaz. */
export function feuds(l: Person[]): [Person, Person, number][] { const out: [Person, Person, number][] = []; for (const p of l) for (const q of l) if (p.id < q.id) { const v = Math.max(friction(p, q), friction(q, p)); if (v >= 28 || relTo(p, q.id) < -25) out.push([p, q, Math.max(v, 28)]); } return out.sort((a, b) => b[2] - a[2]).slice(0, 6); }
/** Jefes presentes en una hueste, de mayor a menor. */
export const officers = (sim: Sim, a: Army): Person[] => { const s = new Set<number>([a.general]); for (const u of sim.st.units) if (u.army === a.id && u.lead) s.add(u.lead); return [...s].map((id) => sim.person(id)).filter((p): p is Person => !!p && p.army === a.id); };
