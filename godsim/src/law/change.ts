import { remember as recall } from '../mind/memory';
import type { Sim } from '../sim/sim';
import type { Kingdom, Person } from '../sim/state';
import { LAW } from './catalog';
import { codeBranch, dropCode, openCode } from './codes';
import { openPlan } from './policy';
import { remember } from './usage';
import { cash, fact, has } from './legal';
import { landOf } from './property';

/** Consecuencias inmediatas de una ley sobre la condición de las personas. Lo demás ocurre con el tiempo. */
export const folk = (sim: Sim, k: Kingdom): Person[] => { const out: Person[] = []; for (const s of sim.livingSetts(k.id)) for (const p of sim.mem(s.id)) if (!p.dead) out.push(p); return out; };

export function free(sim: Sim, p: Person, how: string, civ = 3): void { if (!p.master) return; p.master = 0; recall(sim, p, 'libertad'); p.civ = civ; p.loyal = Math.min(100, p.loyal + 25); p.happy = Math.min(100, p.happy + 25); sim.bio(p, how); }
function freeAll(sim: Sim, k: Kingdom, civ: number, why: string): void {
  let n = 0; for (const p of folk(sim, k)) if (p.master) { free(sim, p, why, civ); n++; } if (!n) return;
  const e = sim.log('ley', `Abolición en ${k.name}: ${n} ${n === 1 ? 'persona recupera' : 'personas recuperan'} la libertad.`, n > 10 ? 4 : 3, { k: [k.id], set: k.capital }); fact(sim, k, 'gobierno', e.s);
}
/** Las familias de más patrimonio, tierra y fama forman la nobleza. */
export function ennoble(sim: Sim, k: Kingdom, share = 0.05): void {
  // Se mide por casa: quienes viven bajo un mismo techo suben o quedan juntos.
  const house = (p: Person) => (p.home ? p.home : -p.id), sum = new Map<number, number>(), size = new Map<number, number>(), all = folk(sim, k).filter((p) => !p.master && p.civ !== 0);
  for (const p of all) { const h = house(p); size.set(h, (size.get(h) ?? 0) + 1); sum.set(h, (sum.get(h) ?? 0) + cash(p) + landOf(sim, p) * 12 + p.fame * 1.5 + (p.id === k.ruler ? 80 : 0)); }
  const want = Math.max(2, Math.round(all.length * share)), chosen = new Set<number>(); let n = all.filter((p) => p.civ === 2).length;
  for (const [h] of [...sum].sort((a, b) => b[1] - a[1] || a[0] - b[0])) { if (n >= want) break; if (!all.some((p) => house(p) === h && p.civ !== 2)) continue; chosen.add(h); n += size.get(h)!; }
  for (const p of all) if (p.civ !== 2 && chosen.has(house(p))) { p.civ = 2; if (sim.adult(p)) sim.bio(p, `Su familia fue reconocida como noble en ${k.name}.`); }
}

export function onEnact(sim: Sim, k: Kingdom, id: string, quiet: boolean, now = false): void {
  if (codeBranch(id)) openCode(sim, k, codeBranch(id)!, now); if (LAW[id].slot === 'econ') openPlan(sim, k, id);
  switch (id) {
    case 'esclav_prohib': freeAll(sim, k, 1, 'La ley abolió la esclavitud: quedó libre.'); break;
    case 'ciud_universal': for (const p of folk(sim, k)) if (!p.master && p.civ !== 2) p.civ = 1; break;
    case 'ciud_conq': for (const s of sim.livingSetts(k.id)) if (s.conquered) for (const p of sim.mem(s.id)) if (!p.master && p.civ === 0) p.civ = 1; break;
    case 'estamental': ennoble(sim, k); break;
    case 'igualdad': for (const p of folk(sim, k)) if (p.civ === 2) p.civ = 1; break;
    case 'indulto': break;
    case 'provincia': for (const s of sim.livingSetts(k.id)) if (s.conquered && s.id !== k.capital) s.status = 'provincia'; break;
  }
  if (id.startsWith('prop_') && !quiet) fact(sim, k, 'gobierno', `Cambia el régimen de la tierra en ${k.name}. Los títulos se rehacen parcela por parcela.`);
}
export function onRepeal(sim: Sim, k: Kingdom, id: string): void {
  if (codeBranch(id)) dropCode(k, codeBranch(id)!); if (k.legal.plan?.id === id) k.legal.plan = null; remember(sim, k, id);
  if (id.startsWith('esclav_') && !has(k, 'esclav_hered') && !has(k, 'esclav_deudas')) freeAll(sim, k, 3, 'La ley que sostenía su esclavitud fue derogada: quedó libre.');
  if (id === 'estamental') for (const p of folk(sim, k)) if (p.civ === 2) p.civ = 1;
  if (id === 'provincia') for (const s of sim.livingSetts(k.id)) if (s.status === 'provincia') { s.status = 'propia'; s.statute = null; }
  if (id === 'autonomia') for (const s of sim.livingSetts(k.id)) if (s.status === 'municipio') s.status = 'propia';
}
