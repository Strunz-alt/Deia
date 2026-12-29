import { TPY } from '../core/calendar';
import { Rng, hashSeed } from '../core/rng';
import { godName } from '../entities/names';
import type { Sim } from '../sim/sim';
import { P, type Kingdom, type Person, type Religion } from '../sim/state';
import type { Awe, God, View } from './types';

/**
 * La fe es de cada persona: sale de lo que vio, de lo que le contaron o de lo que enseña su credo.
 * No hay un total guardado: cada vez que hace falta se suma.
 */
export const BELIEVES = 25;
const clamp = (v: number) => Math.round(Math.max(0, Math.min(100, v)) * 10) / 10;
export const seedName = (seed: number): string => godName(new Rng(hashSeed(`dios:${seed}`)));
export const blankGod = (seed: number): God => ({ name: seedName(seed), acts: [], upto: 0 });
export const believes = (p: Person): boolean => (p.awe?.f ?? 0) >= BELIEVES;
/** ¿Ese credo tiene como dios a quien juega? */
export const hasMe = (r: Religion | undefined): boolean => !!r && r.gods.some((g) => g.me);

/** Suma fe, amor y temor a alguien. Lo que vio pesa más que lo que oyó: no cambia de origen hacia abajo. */
export function stir(p: Person, t: number, act: number, s: Awe['s'], f: number, l: number, m: number): void {
  const w = p.awe; if (!w) { if (f > 0) p.awe = { f: clamp(f), l: clamp(l), m: clamp(m), a: act, s, t }; return; }
  p.awe = { f: clamp(w.f + f), l: clamp(w.l + l), m: clamp(w.m + m), a: act || w.a, s: s <= w.s ? s : w.s, t };
}

export interface Mood { /** Cuántos creen, sobre cuántos. */ n: number; all: number; /** Fe sumada. */ f: number; /** Promedios entre quienes creen. */ l: number; m: number }
export function moodOf(people: Person[]): Mood {
  let n = 0, f = 0, l = 0, m = 0, all = 0; for (const p of people) { if (p.dead) continue; all++; const w = p.awe; if (!w) continue; f += w.f; if (w.f < BELIEVES) continue; n++; l += w.l; m += w.m; }
  return { n, all, f, l: n ? l / n : 0, m: n ? m / n : 0 };
}
export const kingdomMood = (sim: Sim, k: Kingdom): Mood => moodOf(sim.livingSetts(k.id).flatMap((s) => sim.mem(s.id)));
/** Cómo lo entendería un credo nacido de esa gente. */
export const viewOf = (m: { l: number; m: number }): View => (m.l - m.m > 10 ? 'protector' : m.m - m.l > 25 ? 'azote' : m.m > m.l ? 'juez' : 'oculto');
export const VIEWS: Record<View, { name: string; say: string; myth: string }> = {
  protector: { name: 'quien protege', say: 'Lo que hace es por el bien de los suyos, aunque duela.', myth: 'cuida de los suyos' },
  juez: { name: 'quien juzga', say: 'Premia y castiga según lo que cada uno hizo.', myth: 'mira lo que cada uno hace y responde' },
  azote: { name: 'quien castiga', say: 'Hay que temerle y no darle motivos.', myth: 'no perdona' },
  oculto: { name: 'quien no se explica', say: 'No da razones, y buscarlas es soberbia.', myth: 'no da razones' },
};

/** Un año: la fe sin alimento se apaga, quien cree lo cuenta y el credo enseña. */
export function aweYear(sim: Sim): void {
  const { rng } = sim, last = [...sim.st.god.acts].reverse().find((a) => a.reads.some((r) => r.who === 'dios')), hush = last ? (sim.tick - last.t) / TPY : 60; // Años sin nada que atribuirle.
  for (const s of sim.livingSetts()) {
    const l = sim.mem(s.id), mood = moodOf(l), taught = l.some((p) => hasMe(sim.religion(p.religion))); if (!mood.f && !taught) continue; const share = mood.n / Math.max(1, mood.all), mine = new Map<number, boolean>();
    const creed = (id: number) => { let v = mine.get(id); if (v === undefined) mine.set(id, (v = hasMe(sim.religion(id)))); return v; };
    for (const p of l) {
      if (p.dead) continue; const w = p.awe, own = p.religion > 0 && creed(p.religion);
      if (w) { const f = w.f * (own ? 0.985 - Math.min(0.035, hush * 0.0008) : 0.94); p.awe = f < 5 ? undefined : { f: clamp(f), l: clamp(w.l * 0.97), m: clamp(w.m * 0.97), a: w.a, s: w.s, t: w.t }; }
      if (believes(p) || sim.age(p) < 8) continue; const pie = p.pers[P.PIE];
      if (own) { if (rng.chance((0.3 + pie / 400) / (1 + hush / 25))) { const v = sim.religion(p.religion)!.view; stir(p, sim.tick, 0, 2, 34 + pie / 5, v === 'azote' ? 12 : v === 'juez' ? 24 : 38, v === 'azote' ? 48 : v === 'juez' ? 34 : 14); } }
      else if (share > 0 && rng.chance(share * (0.04 + pie / 400) * (p.religion ? 0.5 : 1))) stir(p, sim.tick, 0, 1, 27 + rng.next() * 14, mood.l * 0.6, mood.m * 0.6);
    }
  }
}

/** Leyes que pide un pueblo que ama y las que pide uno que teme. */
const GENTLE: Record<string, number> = { indulto: 6, indemnizacion: 5, viudas: 7, hospitalidad: 8, reserva_grano: 6, descanso: 6, esclav_prohib: 8, manumision: 6, sanidad: 5, tutela: 5, tolerancia: 3, pena_muerte: -8, corporales: -6, esclav_deudas: -7, trabajos_forz: -4 };
const STERN: Record<string, number> = { del_sacros: 11, deberes_rel: 11, cultos_prohib: 7, t_diezmo: 8, jueces_sacer: 7, ordalia: 6, pena_muerte: 5, corporales: 5, toque_queda: 4, ex_relig: 6, tolerancia: -9, catedra_libre: -7, int_permit: -4 };
/** Cuánto empuja a cada ley la fe del reino en quien juega, y por qué. */
export function devotion(sim: Sim, k: Kingdom): { of: (id: string) => number; why: string } {
  const m = kingdomMood(sim, k), share = m.n / Math.max(1, m.all), gap = Math.min(1, Math.abs(m.l - m.m) / 25); if (share < 0.15 || gap < 0.2) return { of: () => 0, why: '' };
  const fear = m.m > m.l, t = fear ? STERN : GENTLE, v = Math.min(1, share * 1.4) * gap * 1.3; return { of: (id) => (t[id] ?? 0) * v, why: fear ? `por temor a ${sim.st.god.name}` : `por amor a ${sim.st.god.name}` };
}
/** Dos credos que tienen al mismo dios y lo entienden distinto se toleran menos que dos ajenos. */
export function rift(sim: Sim, a: number, b: number): number { const p = sim.religion(a), q = sim.religion(b); return a !== b && hasMe(p) && hasMe(q) ? (p!.view === q!.view ? 0.6 : 1.5) : 1; }
