import { castFor, swayOf } from '../player/ballots';
import { manual } from '../player/me';
import type { Sim } from '../sim/sim';
import { P, S, type Kingdom, type Person } from '../sim/state';
import type { Ctx } from './catalog';
import { factionOf, stance } from './factions';
import { cash, eligible, fact, has } from './legal';
import type { Bill, InstKind, Institution } from './types';

/** Qué puede hacer cada institución: lo mismo que ejecuta el código. */
export const POWERS: Record<InstKind, string> = {
  corona: 'Sanciona o veta los proyectos, nombra jueces y gobernadores, concede indultos.', senado: 'Vota cada ley. Sus bancas son vitalicias.', asamblea: 'Vota cada ley y elige gobernante. La integra toda la ciudadanía adulta de la capital.',
  magistrados: 'Votan los proyectos y, con derecho de veto, pueden frenarlos. Se eligen cada año.', tribunado: 'Defiende a la gente común: con derecho de veto, frena lo que la perjudica.', ancianos: 'Aconseja antes de cada votación y elige gobernante si no hay otro cuerpo.',
  sacerdotes: 'En una teocracia vota las leyes; con jueces sacerdotales, juzga.', administracion: 'Guarda el tesoro, paga sueldos y lleva las cuentas.', gobernadores: 'Administran cada provincia en nombre de la capital.', funcionarios: 'Calculan, cobran, transportan y registran los impuestos.', tribunales: 'Juzgan delitos y pleitos.',
};
const val = (p: Person) => p.fame + p.skills[S.LEAD] * 0.8 + p.skills[S.LORE] * 0.4 + p.pers[P.SOC] * 0.2;
/** Votación por personas: cada votante elige según vínculo, bando, familia y prestigio de cada candidato. */
export function ballot(sim: Sim, k: Kingdom, cands: Person[], voters: Person[]): number[] {
  const n = cands.map(() => 0), fac = cands.map((c) => factionOf(sim, k, c)); for (const v of voters) { const mine = factionOf(sim, k, v); let bi = 0, bs = -1e9; for (let i = 0; i < cands.length; i++) { const c = cands[i], z = val(c) * 0.35 + (v.rel.find((r) => r.id === c.id)?.v ?? 0) * 0.8 + (fac[i] === mine ? 16 : 0) + (c.fam === v.fam ? 26 : 0) + (c.religion && c.religion === v.religion ? 5 : 0) + (c === v ? 60 : 0) + sim.rng.bell() * 26; if (z > bs) { bs = z; bi = i; } } n[bi]++; } return n;
}
const people = (sim: Sim, k: Kingdom, capital = false): Person[] => { const out: Person[] = []; for (const s of capital ? [sim.sett(k.capital)] : sim.livingSetts(k.id)) if (s) for (const p of sim.mem(s.id)) if (eligible(sim, p)) out.push(p); return out; };
/** Quiénes votan cuando hay elección o ley. */
export const electors = (sim: Sim, k: Kingdom): Person[] => people(sim, k, true);

export const inst = (k: Kingdom, i: InstKind): Institution | undefined => k.legal.inst.find((q) => q.k === i);
export function membersOf(sim: Sim, k: Kingdom, i: InstKind): Person[] { if (i === 'asamblea') return electors(sim, k); if (i === 'corona') { const r = sim.person(k.ruler); return r ? [r] : []; } return (inst(k, i)?.members ?? []).map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead && sim.kingOf(p) === k); }

/** Crea, llena o disuelve instituciones según lo que las leyes vigentes ordenan. */
export function refreshInstitutions(sim: Sim, k: Kingdom): void {
  const lg = k.legal, setts = sim.livingSetts(k.id), want = new Set<InstKind>(['corona']); let all: Person[] | null = null; const pool = () => (all ??= people(sim, k).filter((p) => p.id !== k.ruler));
  if (has(k, 'senado')) want.add('senado'); if (has(k, 'asamblea')) want.add('asamblea'); if (has(k, 'magistraturas')) want.add('magistrados'); if (has(k, 'tribunado')) want.add('tribunado'); if (has(k, 'consejo_ancianos')) want.add('ancianos'); if (k.gov === 'teocracia' || has(k, 'jueces_sacer')) want.add('sacerdotes');
  if (has(k, 'gob_prov')) want.add('gobernadores'); const off: Person[] = [], jud: number[] = []; for (const s of setts) { jud.push(...s.judges); for (const p of sim.mem(s.id)) if (p.job === 'funcionario' && !p.dead) off.push(p); } if (off.length) { want.add('funcionarios'); if (setts.length > 1 || k.pop > 200) want.add('administracion'); } if (jud.length) want.add('tribunales');
  for (const q of lg.inst) if (!want.has(q.k)) for (const id of q.members) { const p = sim.person(id); if (p && (p.office === 'senador' || p.office === 'magistrado' || p.office === 'tribuno')) p.office = ''; }
  lg.inst = lg.inst.filter((q) => want.has(q.k)); for (const i of want) if (!inst(k, i)) lg.inst.push({ k: i, t: sim.tick, members: [], head: 0, funds: 0, infl: 0 });
  const yearly = Math.floor(sim.tick / 10) % 12 === k.id % 12;
  if (yearly && has(k, 'censura')) {
    let n = 0; for (const s of setts) for (const p of sim.mem(s.id)) if ((p.office || p.job === 'funcionario') && p.id !== k.ruler && (p.record > 0 || p.loot > 4)) { p.office = ''; if (p.job === 'funcionario' || p.job === 'juez') p.job = 'ninguno'; p.record = Math.max(1, p.record); for (const q of lg.inst) q.members = q.members.filter((x) => x !== p.id); s.judges = s.judges.filter((x) => x !== p.id); sim.bio(p, 'La censura le quitó el cargo por su conducta.'); n++; }
    if (n) { lg.corr = Math.max(0, lg.corr - n * 2); fact(sim, k, 'gobierno', `La censura aparta de sus cargos a ${n} ${n === 1 ? 'persona' : 'personas'}.`); }
  }
  for (const q of lg.inst) {
    q.members = q.members.filter((id) => { const p = sim.person(id); return !!p && !p.dead && sim.kingOf(p) === k && p.jail <= sim.tick; });
    const fill = (n: number, office: string, score: (p: Person) => number, vote = false, group?: (p: Person) => boolean) => {
      if (vote && yearly && q.members.length) { for (const id of q.members) { const p = sim.person(id); if (p) p.office = ''; } q.members = []; } if (q.members.length >= n) return;
      const free = pool().filter((p) => !p.office && !p.army && !q.members.includes(p.id) && (!group || group(p))).map((p) => [score(p), p] as [number, Person]).sort((a, b) => b[0] - a[0] || a[1].id - b[1].id).map((e) => e[1]), need = n - q.members.length;
      let pick = free.slice(0, need); if (vote && free.length > need) { const c = free.slice(0, need * 2 + 1), v = ballot(sim, k, c, electors(sim, k).filter((p) => !group || group(p))); pick = c.map((p, i) => [v[i], p] as [number, Person]).sort((a, b) => b[0] - a[0] || a[1].id - b[1].id).slice(0, need).map((e) => e[1]); }
      for (const p of pick) { q.members.push(p.id); if (office) { p.office = office; p.fame += 3; if (p.bio.length < 45) sim.bio(p, `Ingresó en ${office === 'senador' ? 'el Senado' : office === 'tribuno' ? 'el tribunado' : 'las magistraturas'} de ${k.name}.`); } }
    };
    if (q.k === 'corona') { const r = sim.person(k.ruler); q.members = r ? [r.id, ...[r.spouse, ...r.children].filter((id) => { const p = sim.person(id); return !!p && sim.adult(p) && sim.kingOf(p) === k; })] : []; q.head = k.ruler; }
    else if (q.k === 'senado') {
      fill(Math.min(60, 5 + Math.floor(k.pop / 60)), 'senador', (p) => cash(p) * 0.6 + (sim.landed.get(p.id) ?? 0) * 6 + p.fame + p.skills[S.LEAD] * 0.4 + (p.civ === 2 ? (has(k, 'privilegios') ? 60 : 15) : 0));
    } else if (q.k === 'magistrados') fill(Math.min(8, 2 + Math.floor(k.pop / 500)), 'magistrado', val, true);
    else if (q.k === 'tribunado') { const low = (p: Person) => { const f = factionOf(sim, k, p); return f === 'comunes' || f === 'campesinos' || f === 'artesanos'; }; fill(Math.min(6, 2 + Math.floor(k.pop / 800)), 'tribuno', val, true, low); }
    else if (q.k === 'ancianos') fill(Math.min(9, 3 + Math.floor(k.pop / 60)), '', (p) => sim.age(p) + p.fame * 0.5);
    else if (q.k === 'sacerdotes') { q.members = []; for (const s of setts) for (const p of sim.mem(s.id)) if (p.job === 'sacerdote' && !p.dead) q.members.push(p.id); }
    else if (q.k === 'funcionarios') q.members = off.map((p) => p.id); else if (q.k === 'tribunales') q.members = jud;
    else if (q.k === 'administracion') q.members = off.filter((p) => p.set === k.capital).map((p) => p.id);
    else if (q.k === 'gobernadores') q.members = setts.filter((s) => s.id !== k.capital && s.mayor).map((s) => s.mayor);
    if (q.k !== 'corona') { let b = 0, bs = -1; for (const p of membersOf(sim, k, q.k)) { const v = val(p); if (v > bs) { bs = v; b = p.id; } } q.head = b; }
    q.infl = q.k === 'corona' ? k.legit : Math.min(100, (q.k === 'asamblea' ? 30 : q.members.length * 4) + (q.head ? sim.person(q.head)!.fame * 0.4 : 0));
  }
}

/** Qué cuerpos intervienen en un proyecto. */
export function pathOf(sim: Sim, k: Kingdom, sacred: boolean): InstKind[] {
  const free = has(k, 'limite_const'); if (k.legal.emergency > sim.tick && !free) return ['corona']; const out: InstKind[] = [], on = (i: InstKind) => !!inst(k, i) && (i === 'asamblea' || inst(k, i)!.members.length > 1);
  if (on('ancianos')) out.push('ancianos'); if ((k.gov === 'teocracia' || sacred) && on('sacerdotes')) out.push('sacerdotes'); if (on('senado')) out.push('senado'); if (on('asamblea')) out.push('asamblea'); if (on('magistrados')) out.push('magistrados');
  // Con el gobierno limitado y sin cuerpo que vote, se convoca a la ciudadanía.
  if (free && !out.some((i) => i !== 'ancianos')) out.push('asamblea'); if (has(k, 'veto_mag') && on('tribunado')) out.push('tribunado'); if (!free || !out.length) out.push('corona'); return out;
}
/** Un cuerpo resuelve: cada integrante vota lo que piensa. Devuelve si pasa y si hubo veto. */
export function deliberate(sim: Sim, k: Kingdom, b: Bill, i: InstKind, c: Ctx): { yes: number; no: number; veto: boolean } {
  const m = membersOf(sim, k, i), o = b.votes.find((v) => v.i === 'ancianos'), advice = o && i !== 'ancianos' ? ((o.yes - o.no) / Math.max(1, o.yes + o.no)) * 9 : 0, mine = castFor(sim, b.id, i), sway = swayOf(sim, mine); let yes = 0, no = 0, veto = false;
  const was = k.legal.laws.find((l) => l.id === b.law)?.ex ?? [], gain = b.op === 'reforma' ? b.ex.filter((f) => !was.includes(f)) : [], lose = b.op === 'reforma' ? was.filter((f) => !b.ex.includes(f)) : [];
  for (const p of m) {
    if (mine && mine.vote !== null && manual(sim, p.id)) { if (mine.vote === 2) veto = true; if (mine.vote === 1) yes++; else if (mine.vote) no++; continue; } if (mine && i !== 'corona' && manual(sim, p.id)) continue; /* No votó a tiempo. */
    let v = stance(sim, k, p, b.law, b.op, b.p, c, b.by) + advice + sway; if (gain.length || lose.length) { const f = factionOf(sim, k, p); v += gain.includes(f) ? 35 : lose.includes(f) ? -35 : gain.length ? -6 : 8; }
    if (i === 'corona') v += c.stab < 40 && b.fac !== 'gobernantes' ? (40 - c.stab) * 1.1 : 0; // Con el pueblo en la calle, quien gobierna cede.
    if (i === 'corona' && gain.length) v += Math.max(0, 50 - (k.legal.fac.find((f) => f.k === gain[0])?.support ?? 50)) * 1.2 + 6;
    if (i === 'tribunado' || (i === 'magistrados' && has(k, 'veto_mag'))) { if (v < -34 && sim.rng.chance(0.2 + p.pers[P.COU] / 250)) veto = true; }
    if (v + sim.rng.bell() * 20 > 0) yes++; else no++;
  }
  return { yes, no, veto };
}
