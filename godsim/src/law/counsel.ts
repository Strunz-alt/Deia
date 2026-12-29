import { fullName } from '../entities/life';
import { learn } from '../economy/jobs';
import { score } from '../society/renown';
import type { Sim } from '../sim/sim';
import { S, type Person, type Settlement } from '../sim/state';
import { cash, transfer } from './legal';
import { CRIMES } from './crime';
import type { Case } from './types';

/**
 * Los abogados: juristas de la ciudad que hablan por una de las partes. Cada parte paga al suyo de su bolsillo; donde rige la defensa
 * letrada, quien no puede pagar tiene uno igual. Lo que consiguen depende de cuánto saben.
 */
const free = (sim: Sim, s: Settlement, c: Case, not: number[]): Person[] => sim.mem(s.id).filter((p) => !p.dead && p.job === 'jurista' && !p.army && !p.master && p.jail <= sim.tick && ![c.suspect, c.victim, c.accuser, c.author, ...not].includes(p.id));
/** Quien puede elegir busca al que más sabe y más nombre tiene, pero no siempre lo consigue. */
function pick(sim: Sim, l: Person[]): Person | undefined { let b: Person | undefined, bv = -1; for (const p of l) { const v = p.skills[S.LORE] + Math.min(40, p.fame) * 0.4 + sim.rng.next() * 40; if (v > bv) { bv = v; b = p; } } return b; }
export function hire(sim: Sim, s: Settlement, c: Case, judge: Person, right: boolean, kept?: Person): [Person | undefined, Person | undefined] {
  const p = sim.person(c.suspect), a = sim.person(c.accuser) ?? sim.person(c.victim), fee = (who: Person, l: Person) => transfer(who, l, Math.min(1.5, cash(who) * 0.08)); let def = kept, acc: Person | undefined;
  if (!def && p && !p.master && (cash(p) > 2 || right)) { def = pick(sim, free(sim, s, c, [judge.id])); if (def && cash(p) > 2) fee(p, def); }
  if (a && !a.dead && a !== p && !a.master && cash(a) > 2) { acc = pick(sim, free(sim, s, c, [judge.id, def?.id ?? 0])); if (acc) fee(a, acc); }
  if (def || acc) c.law = [def?.id ?? 0, acc?.id ?? 0]; else delete c.law; return [def, acc];
}
/** Cuánto mueve la prueba un alegato. */
export const plead = (p: Person | undefined): number => (p ? Math.max(1, Math.min(9, 1 + (p.skills[S.LORE] - 20) * 0.11)) : 0);
/** Terminado el juicio, cada abogado carga con el resultado. */
export function closing(sim: Sim, c: Case, guilty: boolean): void {
  if (!c.law) return; const what = CRIMES[c.crime].name.toLowerCase(), who = sim.anyone(c.suspect), civil = CRIMES[c.crime].cat === 'civil';
  c.law.forEach((id, side) => { const p = sim.person(id); if (!p) return; const won = guilty === !!side; learn(sim, p, S.LORE); if (won) p.fame = Math.min(60, p.fame + 0.5);
    score(sim, 'abogado', p, won, side ? `${civil ? 'ganó la demanda' : 'logró la condena'} por ${what}` : `defendió a ${who ? fullName(who) : 'su parte'} en una causa por ${what}`); });
}
