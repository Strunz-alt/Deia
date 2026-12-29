import type { Sim } from '../sim/sim';
import { R, S, type Person, type Settlement } from '../sim/state';
import { TPY } from '../core/calendar';
import { bornStatus } from '../law/family';
import { strain } from './adapt';
import { createPerson, elbow, fullName, g, plenty, recovery, roomFor } from './life';
import { SPECIES } from './species';

/** Piedra que lleva un cuerpo tallado, por unidad de talla. */
export const BODY_STONE = 9;
const wise = (p: Person): boolean => p.job === 'hechicero' || p.job === 'sacerdote' || p.job === 'investigador' || p.job === 'filósofo' || p.job === 'médico';
const maker = (p: Person): boolean => p.job === 'artesano' || p.job === 'albañil' || p.job === 'herrero' || p.job === 'carpintero' || p.job === 'minero';
/** Oficiantes que hacen falta por cada nacimiento del mes. */
const hands = (sim: Sim, m: Person[], sp: number): Person[] => { const b = SPECIES[sp].breed, ok = m.filter((p) => sim.adult(p) && !p.army && !p.exp && p.jail <= sim.tick && (b === 'colmena' ? p.sp === sp : b === 'taller' ? maker(p) : wise(p)));
  return ok.length || b === 'colmena' ? ok : m.filter((p) => sim.adult(p) && !p.army && !p.exp && p.skills[b === 'taller' ? S.CRAFT : S.LORE] > 18).slice(0, 2); };

/**
 * Las razas que no nacen de una pareja. La colmena reparte la puesta entre unas pocas reinas y depende de cuántas obreras críen;
 * los de piedra se tallan con piedra de la despensa; los muertos vuelven por un rito, y si alguien del lugar murió hace poco, es él quien se levanta.
 */
export function broodMonth(sim: Sim, s: Settlement, m: Person[]): void {
  const kinds = new Set<number>(); for (const p of m) if (SPECIES[p.sp].breed !== 'par') kinds.add(p.sp); if (!kinds.size) return; const { rng } = sim;
  for (const sp of kinds) {
    const d = SPECIES[sp], own = m.filter((p) => p.sp === sp && !p.dead && sim.adult(p)), n = own.length; if (n < 2) continue; const able = hands(sim, m, sp); if (!able.length) continue;
    // Tasa por adulto y por mes; el resto son los mismos frenos que pesan sobre cualquier familia.
    let rate = (d.breed === 'colmena' ? 0.011 : d.breed === 'taller' ? 0.0042 : 0.0045) * d.fertility * recovery(sim, s) * (1 - strain(s, sp) * 0.9) * roomFor(sim, sp) * (d.breed === 'colmena' ? plenty(s) : elbow(sim, s));
    if (s.pop > s.housing * 1.25 + 8) rate *= 0.4; if (n < 40) rate *= 1.7;
    let births = n * rate; births = Math.floor(births) + (rng.chance(births % 1) ? 1 : 0); births = Math.min(births, d.breed === 'colmena' ? births : Math.ceil(able.length / 2));
    const queens = d.breed === 'colmena' ? own.filter((p) => !p.sex && sim.age(p) < d.fertEnd && !p.traits.includes('estéril')).sort((a, b) => a.born - b.born || a.id - b.id).slice(0, 1 + Math.floor(n / 45)) : [];
    if (d.breed === 'colmena' && !queens.length) continue;
    for (let k = 0; k < births; k++) {
      if (d.breed === 'taller') { const cost = BODY_STONE * d.size; if (s.stock[R.STONE] < cost + 4) break; s.stock[R.STONE] -= cost; s.cons[R.STONE] += cost; }
      const a = queens.length ? rng.pick(queens) : rng.pick(able), b = rng.pick(own.filter((p) => p !== a && (!queens.length || p.sex))) ?? own.find((p) => p !== a); if (!b) break;
      const back = d.breed === 'rito' ? sim.st.graves.filter((q) => q.set === s.id && sim.tick - q.dead < TPY * 3 && SPECIES[q.sp].food !== 'nada' && SPECIES[q.sp].food !== 'piedra' && !q.up) : [], old = back.length ? rng.pick(back) : null;
      const ma = a.sex ? b : a, pa = a.sex ? a : b, c = createPerson(sim, { sp, x: s.x, y: s.y, sex: old?.sex, mother: ma, father: pa, set: s.id, culture: s.culture, religion: a.religion || s.religion, fam: old?.fam });
      a.children.push(c.id); b.children.push(c.id); sim.st.counters.births++; const kd = sim.king(s.kingdom); if (kd) bornStatus(sim, c, ma, pa, kd);
      if (old) { old.up = c.id; c.name = old.name; c.skills = c.skills.map((v, i) => Math.max(v, Math.round(old.skills[i] * 0.6))); sim.bio(c, `Se levantó en ${s.name} por el rito de ${fullName(a)}. En vida fue ${SPECIES[old.sp].name.toLowerCase()}; murió por ${old.cause}.`); sim.bio(old, `${fullName(a)} lo hizo volver entre ${SPECIES[sp].plural.toLowerCase()}.`.replace('lo hizo', old.sex ? 'lo hizo' : 'la hizo')); }
      else sim.bio(c, d.breed === 'colmena' ? `Salió de la cámara de cría de ${s.name}, puesto por ${fullName(ma)}.` : d.breed === 'taller' ? `${fullName(a)} y ${fullName(b)} lo tallaron en ${s.name}, con ${Math.round(BODY_STONE * d.size)} de piedra.` : `${g(c, 'Convocado', 'Convocada')} en ${s.name} por ${fullName(a)}.`);
    }
  }
}
