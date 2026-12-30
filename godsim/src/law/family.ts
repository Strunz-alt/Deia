import { remember } from '../mind/memory';
import { tierOf } from '../society/classes';
import { courtly } from '../society/houses';
import { openCase } from './crime';
import { fullName, relate } from '../entities/life';
import type { Sim } from '../sim/sim';
import { R, type Kingdom, type Person, type Settlement } from '../sim/state';
import { orphan } from '../sim/refs';
import { cash, has, hasIn, isSlave, transfer } from './legal';
import { levy, transferToState } from './property';

const alive = (sim: Sim, ids: number[]): Person[] => ids.map((c) => sim.person(c)).filter((q): q is Person => !!q && !q.dead);
/** Herederos con la parte que toca a cada uno, según la ley de sucesiones del lugar. */
export function heirsOf(sim: Sim, p: Person, s?: Settlement): [Person, number][] {
  const law = (id: string) => !!s && hasIn(sim, s, id), mates = alive(sim, [p.spouse, ...p.wives]).filter((q) => q !== p), kids = alive(sim, p.children).filter((q) => !q.master);
  if (!kids.length) { if (mates.length) return mates.map((q) => [q, 1 / mates.length]); const kin = alive(sim, [p.mother, p.father, ...[p.mother, p.father].flatMap((id) => sim.anyone(id)?.children ?? [])]).filter((q) => q !== p && !q.master); return kin.length ? [[kin[0], 1]] : []; }
  let rest = 1; const out: [Person, number][] = []; if (mates.length && law('her_conyugal')) { for (const q of mates) out.push([q, 0.5 / mates.length]); rest = 0.5; }
  if (law('primogenito')) out.push([kids[0], rest]); else if (law('division') || law('aut_compart')) for (const q of kids) out.push([q, rest / kids.length]);
  else if (mates.length && rest === 1) for (const q of mates) out.push([q, 1 / mates.length]); else for (const q of kids) out.push([q, rest / kids.length]);
  return out;
}
/** Reparte oro, grano, tierras, casas, esclavos y créditos de quien muere. Nada se crea ni desaparece. */
export function settleEstate(sim: Sim, p: Person): Person[] {
  const s = sim.sett(p.set), k = s && sim.king(s.kingdom), heirs = isSlave(p) ? [] : heirsOf(sim, p, s), gold = p.gold, grain = p.grain; p.gold = 0; p.grain = 0;
  for (const [q, f] of heirs) { q.gold += gold * f; q.grain += grain * f; if (s && k && gold * 20 + grain > 3) levy(sim, s, k, q, (gold * 20 + grain) * f); }
  if (!heirs.length && s) { const m = p.master > 0 ? sim.person(p.master) : undefined; if (m) { m.gold += gold; m.grain += grain; } else if (hasIn(sim, s, 'confisc_estatal')) { s.fisc[R.GOLD] += gold; s.fisc[R.FOOD] += grain; } else { s.stock[R.GOLD] += gold; s.stock[R.FOOD] += grain; } }
  const pick = (n: number): Person | undefined => heirs.length ? heirs[n % heirs.length][0] : undefined;
  if (s) {
    if (sim.landed.get(p.id)) { let n = 0; for (const q of s.parcels) if (q.o === p.id) { const h = pick(n++); q.o = h ? h.id : hasIn(sim, s, 'confisc_estatal') ? -1 : 0; q.by = h ? `herencia de ${fullName(p)}` : 'sin heredero'; q.t = sim.tick; } }
    for (const b of sim.ofType(s, 'casa')) if (b.own === p.id) b.own = pick(0)?.id ?? 0;
  }
  // Lo que tenía puede estar en otra ciudad: se busca en todas. Cada persona esclava sigue la ley de donde vive; una deuda no se hereda con el cuerpo.
  { let n = 0; for (const q of sim.st.people) { if (q.dead) continue; if (q.master === p.id) { const at = sim.sett(q.set), h = !at || hasIn(sim, at, 'esclav_hered') ? pick(n++) : undefined; if (h && h !== q) q.master = h.id; else orphan(sim, q); } if (q.tutor === p.id) q.tutor = 0; } for (const o of sim.st.settlements) if (!o.dead && o !== s) for (const q of o.parcels) if (q.o === p.id) { const h = pick(n++); q.o = h ? h.id : 0; q.by = h ? `herencia de ${fullName(p)}` : 'sin heredero'; q.t = sim.tick; } }
  for (const d of sim.st.debts) { if (d.from === p.id) { const h = pick(0); if (h) d.from = h.id; else d.sum = 0; } if (d.to === p.id) { const h = pick(0); if (h && cash(h) + 1 > d.sum * 0.3) d.to = h.id; else d.sum = 0; } }
  // Huérfanos menores: con tutela conservan lo suyo; sin ella, lo absorbe la familia o el pueblo.
  if (s) for (const [q] of heirs) if (!sim.adult(q) && !alive(sim, [q.mother, q.father]).some((a) => a !== p)) guard(sim, s, q);
  if (s && k) contest(sim, s, k, p, heirs, gold * 20 + grain); return heirs.map((h) => h[0]);
}
/** Quien se siente despojado de su parte va a juicio contra quien se la quedó. Con una ley de sucesiones clara, el reclamo vale menos. */
function contest(sim: Sim, s: Settlement, k: Kingdom, p: Person, heirs: [Person, number][], goods: number): void {
  if (goods < 12 || !heirs.length || !s.judges.length) return; const main = heirs.reduce((a, b) => (b[1] > a[1] ? b : a))[0], kids = alive(sim, p.children).filter((q) => q !== p && !q.master && q.set === s.id && sim.adult(q)), fair = 1 / Math.max(1, kids.length);
  const out = kids.filter((q) => q !== main && (heirs.find((h) => h[0] === q)?.[1] ?? 0) < fair * 0.6 && (q.pers[0] > 52 || (q.rel.find((r) => r.id === main.id)?.v ?? 0) < -15)).sort((a, b) => b.pers[0] - a.pers[0] || a.id - b.id)[0]; if (!out || out.exp || out.army || !sim.adult(main) || main.set !== s.id || !sim.rng.chance(0.6)) return;
  const loss = goods * fair, firm = hasIn(sim, s, 'primogenito') || hasIn(sim, s, 'her_conyugal'); openCase(sim, s, k, { crime: 'herencia', author: main.id, suspect: main.id, victim: out.id, accuser: out.id, ev: (firm ? 22 : 40) + sim.rng.int(38), x: main.x, y: main.y, loss, note: `por la herencia de ${fullName(p)}` }); relate(out, main.id, -25); relate(main, out.id, -18); sim.bio(out, `Reclamó ante la justicia su parte de la herencia de ${fullName(p)}.`);
}
function guard(sim: Sim, s: Settlement, kid: Person): void {
  const kin = alive(sim, [kid.mother, kid.father, ...kid.children]), rel = sim.mem(s.id).filter((q) => !q.dead && !q.master && sim.adult(q) && !q.exp && (q.fam === kid.fam || kin.includes(q)));
  const t = rel[0]; if (hasIn(sim, s, 'tutela')) { const q = t ?? sim.mem(s.id).find((o) => !o.dead && !o.master && sim.adult(o) && o.fame > 5); if (q) { kid.tutor = q.id; sim.bio(kid, `Quedó bajo la tutela de ${fullName(q)}.`); } return; }
  if (t) transfer(kid, t, cash(kid)); else { s.stock[R.FOOD] += kid.grain; s.stock[R.GOLD] += kid.gold; kid.grain = 0; kid.gold = 0; }
}

/** Matrimonio: 1 si la ley y las familias lo admiten sin más; menos de 0 si lo impiden. */
export function matchScore(sim: Sim, s: Settlement, p: Person, q: Person, affinity: number): number {
  if (isSlave(p) !== isSlave(q)) return -9; affinity += courtly(sim, p, q) - (hasIn(sim, s, 'mat_libre') || p.cls < 0 || q.cls < 0 ? 0 : Math.max(0, Math.abs(tierOf(p.cls) - tierOf(q.cls)) - 1) * 0.07); if (hasIn(sim, s, 'mat_aristo') && (p.civ === 2) !== (q.civ === 2)) return -9;
  if (hasIn(sim, s, 'mat_libre')) return affinity * 1.15 + 0.03;
  if (hasIn(sim, s, 'mat_concert')) { const a = cash(p) + p.fame, b = cash(q) + q.fame; return 0.3 - Math.min(0.5, Math.abs(a - b) / 80) + Math.min(0.2, (a + b) / 200) + affinity * 0.1; }
  return affinity;
}
/** Dote y afecto inicial de los matrimonios arreglados. */
export function dowry(sim: Sim, s: Settlement, p: Person, q: Person): void {
  if (!hasIn(sim, s, 'mat_concert')) return; const f = sim.person(q.father) ?? sim.person(q.mother); if (f) { const n = transfer(f, p, cash(f) * 0.15); if (n > 1) sim.bio(p, `Recibió una dote de la familia de ${fullName(q)}.`); } relate(p, q.id, -35); relate(q, p.id, -35);
  const g = sim.person(p.father); if (f && g) { relate(f, g.id, 25); relate(g, f.id, 25); }
}
export const mayTakeWife = (sim: Sim, s: Settlement, p: Person): boolean => p.sex === 1 && !!p.spouse && p.wives.length < 2 && !isSlave(p) && cash(p) > 14 * (p.wives.length + 1) && hasIn(sim, s, 'mat_poli') && sim.person(p.spouse)?.sex === 0;

/** Deshace un matrimonio de los dos lados. En una casa con varias esposas, las demás siguen casadas. */
export function unwed(p: Person, q: Person): void { for (const [x, y] of [[p, q], [q, p]]) if (x.wives.includes(y.id)) x.wives = x.wives.filter((w) => w !== y.id); else if (x.spouse === y.id) x.spouse = x.wives.shift() ?? 0; }
/** Quien cae en cautiverio pierde a su familia entera. */
export function bereft(sim: Sim, p: Person): void { for (const id of [p.spouse, ...p.wives]) { const q = id ? sim.person(id) : undefined; if (q) unwed(p, q); } p.spouse = 0; p.wives = []; }

export function divorce(sim: Sim, p: Person, q: Person): void {
  const half = (cash(p) - cash(q)) / 2; if (half > 0) transfer(p, q, half); else transfer(q, p, -half);
  unwed(p, q); q.home = 0;
  sim.bio(p, `Se separó de ${fullName(q)}.`); sim.bio(q, `Se separó de ${fullName(p)}.`);
}
/** Revisión mensual de la vida familiar que depende de la ley. */
export function familyMonth(sim: Sim, p: Person, s: Settlement): void {
  const { rng } = sim;
  if (p.spouse) {
    const q = sim.person(p.spouse); if (!q || q.dead) { p.spouse = 0; return; }
    if (p.id < q.id && hasIn(sim, s, 'divorcio') && (p.rel.find((r) => r.id === q.id)?.v ?? 0) < -25 && rng.chance(0.15)) { divorce(sim, p, q); return; }
    if (!p.sex && !p.children.length && sim.age(p) > 28 && hasIn(sim, s, 'adopcion') && rng.chance(0.04)) {
      const kid = sim.mem(s.id).find((c) => !c.dead && !sim.adult(c) && !c.master && !sim.person(c.mother) && !sim.person(c.father) && !c.traits.includes('adoptado'));
      if (kid) { kid.traits.push('adoptado'); p.children.push(kid.id); q.children.push(kid.id); kid.home = p.home; kid.tutor = 0; if (p.civ === 2) kid.civ = 2; kid.house = q.house || p.house || kid.house; sim.bio(kid, `Fue adoptado por ${fullName(p)} y ${fullName(q)}.`.replace('adoptado', kid.sex ? 'adoptado' : 'adoptada')); sim.bio(p, `Adoptó a ${fullName(kid)}.`); remember(sim, kid, 'favor', { a: p, s: 'una casa y un apellido', f: 1.6 }); remember(sim, p, 'hijo', { b: kid }); }
    }
  }
  // La despensa de casa alimenta a la familia.
  if (p.grain > 2.5) for (const id of [p.spouse, ...p.wives, ...p.children]) { const q = sim.person(id); if (q && q.set === p.set && q.grain < 0.8 && !q.master && (id === p.spouse || !sim.adult(q) || p.wives.includes(id)) && p.grain > 1.6) { p.grain -= 0.6; q.grain += 0.6; } }
  if (p.tutor && sim.adult(p)) { p.tutor = 0; sim.bio(p, 'Alcanzó la mayoría de edad y recibió sus bienes.'); }
  if (isSlave(p) && hasIn(sim, s, 'manumision')) {
    const m = p.master > 0 ? sim.person(p.master) : undefined;
    if (cash(p) >= 12) { if (m) transfer(p, m, 12); else transferToState(s, p, 12); loosen(sim, p, 'Compró su libertad.'); }
    else if (m && rng.chance((m.pers[3] + (m.rel.find((r) => r.id === p.id)?.v ?? 0) * 0.5) / 22000)) loosen(sim, p, `${fullName(m)} le dio la libertad.`);
  }
}
function loosen(sim: Sim, p: Person, how: string): void { const m = sim.person(p.master); p.master = 0; if (m) relate(p, m.id, 40); remember(sim, p, 'libertad', { a: m }); p.civ = 3; p.loyal = Math.min(100, p.loyal + 20); sim.bio(p, how); }
/** Condición de quien nace. */
export function bornStatus(sim: Sim, c: Person, ma: Person, pa: Person, k: Kingdom): void {
  if (ma.master && has(k, 'esclav_hered')) { c.master = ma.master; c.civ = 0; return; }
  if ((ma.civ === 2 || pa.civ === 2) && has(k, 'estamental')) { c.civ = 2; return; }
  c.civ = has(k, 'ciud_universal') || has(k, 'ciud_nac') ? 1 : has(k, 'ciud_restr') ? (ma.civ === 1 && pa.civ === 1 ? 1 : 0) : ma.civ || pa.civ ? 1 : 0;
}
