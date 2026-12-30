import { prose } from '../history/prose';
import { TPY } from '../core/calendar';
import { startFight } from '../combat/duel';
import { dowry } from '../law/family';
import { cash, hasIn, isSlave } from '../law/legal';
import { landOf, wealth } from '../law/property';
import { SPECIES } from '../entities/species';
import { fullName, kin, marry, moveIn, relate, sameSex } from '../entities/life';
import { manual } from '../player/me';
import type { Sim } from '../sim/sim';
import { P, R, S, type House, type Kingdom, type Person } from '../sim/state';
import { kidsOf, siblingsOf } from './kin';

/**
 * Casas: familias con nombre, jefatura, arcas, prestigio e historia propia. La sangre está en las personas
 * (`mother`, `father`, `children`); la casa guarda sólo lo que no se deduce de ella: quién la fundó, quién la
 * encabeza, qué tiene en común y a quién quiere o le guarda rencor.
 */
const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));
export const houseOf = (sim: Sim, id: number | undefined): House | undefined => (id ? sim.st.houses.find((h) => h.id === id) : undefined);
export const living = (sim: Sim): House[] => sim.st.houses.filter((h) => !h.dead);
export const bloodOf = (sim: Sim, h: House): Person[] => sim.st.people.filter((p) => p.house === h.id && !p.dead);
export const chron = (sim: Sim, h: House, s: string): void => { h.log.push({ t: sim.tick, s: prose(s) }); if (h.log.length > 50) h.log.splice(3, 1); };
export const standing = (h: House): string => (h.prest >= 65 ? 'casa ilustre' : h.prest >= 42 ? 'gran casa' : h.prest >= 20 ? 'casa conocida' : 'casa menor');
export const tieWord = (v: number): string => (v >= 45 ? 'alianza' : v >= 15 ? 'amistad' : v > -15 ? 'trato distante' : v > -45 ? 'rivalidad' : 'enemistad');
export const realmOf = (sim: Sim, h: House): Kingdom | undefined => { const s = sim.sett(h.seat); return s && sim.king(s.kingdom); };

/** De cuál de sus padres toma nombre y casa quien nace: del padre, salvo que la madre encabece una casa de más peso. */
export function lineage(sim: Sim, ma?: Person, pa?: Person): Person | undefined {
  if (!ma || !pa) return pa ?? ma; if (!ma.house || ma.house === pa.house) return pa;
  const h = houseOf(sim, ma.house); return h && !h.dead && h.head === ma.id && (houseOf(sim, pa.house)?.prest ?? -1) < h.prest ? ma : pa;
}

/** Funda una casa con alguien y toda su descendencia del mismo nombre. Si ya tenía casa, nace una rama. */
export function found(sim: Sim, p: Person, why: string): House {
  const from = houseOf(sim, p.house), town = sim.setts.get(p.set), base = `casa ${p.fam}`, taken = (n: string) => sim.st.houses.some((h) => h.name === n); let name = base; if (taken(name)) name = `${base} de ${town?.name ?? 'los caminos'}`; for (let n = 2; taken(name); n++) name = `${base}, ${n}.ª rama`;
  const h: House = { id: sim.id(), name, fam: p.fam, sp: p.sp, born: sim.tick, dead: 0, founder: p.id, head: p.id, seat: p.set, parent: from?.id ?? 0, prest: Math.max(8, (from?.prest ?? 0) * 0.5), peak: 8, n: 0, wealth: 0, land: 0, gold: 0, reigns: 0, low: false, rel: {}, log: [] };
  sim.st.houses.push(h); const old = p.house, own = (q: Person): void => { if (q.house !== old || q.fam !== p.fam) return; q.house = h.id; for (const c of kidsOf(sim, q)) own(c); };
  own(p); if (!old) for (const q of siblingsOf(sim, p)) if (!q.dead) own(q);
  chron(sim, h, `${fullName(p)} funda la ${name}${from ? `, rama de la ${from.name}` : ''}, ${why}.`); sim.bio(p, `Fundó la ${name}.`); if (from) { h.rel[from.id] = from.rel[h.id] = 20; chron(sim, from, `Se separa una rama: la ${name}.`); }
  return h;
}

/** Cambia el trato entre dos casas. Al volverse alianza o enemistad, lo sienten sus miembros. */
export function bond(sim: Sim, a: House, b: House, d: number, why: string): void {
  if (a === b || a.dead || b.dead) return; const was = a.rel[b.id] ?? 0, v = clamp(was + d, -100, 100); a.rel[b.id] = b.rel[a.id] = v;
  if (Math.abs(d) >= 10) { chron(sim, a, `${d > 0 ? 'Se acerca a' : 'Se enfrenta con'} la ${b.name}: ${why}.`); chron(sim, b, `${d > 0 ? 'Se acerca a' : 'Se enfrenta con'} la ${a.name}: ${why}.`); }
  const feud = was > -45 && v <= -45, pact = was < 45 && v >= 45; if (!feud && !pact) return;
  const A = bloodOf(sim, a).filter((p) => sim.adult(p)), Z = bloodOf(sim, b).filter((p) => sim.adult(p)); for (const [l, id] of [[A, b.head], [Z, a.head]] as const) for (const p of l.slice(0, 12)) relate(p, id, feud ? -30 : 20);
  sim.log('linaje', feud ? `La ${a.name} y la ${b.name} se declaran enemigas: ${why}.` : `La ${a.name} y la ${b.name} sellan una alianza: ${why}.`, a.prest + b.prest > 80 ? 3 : a.prest + b.prest > 35 ? 2 : 1, { set: a.seat, who: [a.head, b.head], th: `h${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}` });
}

/** Quién sigue al frente: el mayor de los hijos, después los hermanos y por último quien más respeto tenga. */
export function nextHead(sim: Sim, h: House, prev?: Person, all = bloodOf(sim, h)): Person | undefined {
  const l = all.filter((p) => p !== prev && !p.dead && p.house === h.id); if (!l.length) return undefined; const old = (q: Person[]) => q.filter((p) => l.includes(p)).sort((a, b) => a.born - b.born || a.id - b.id), k = prev ? old(kidsOf(sim, prev)) : [], b = prev ? old(siblingsOf(sim, prev)) : [];
  return k.find((q) => sim.adult(q)) ?? b.find((q) => sim.adult(q)) ?? k[0] ?? l.reduce((m, q) => (q.fame + q.skills[S.LEAD] + (sim.adult(q) ? 60 : 0) > m.fame + m.skills[S.LEAD] + (sim.adult(m) ? 60 : 0) ? q : m));
}
export function setHead(sim: Sim, h: House, p: Person, how: string): void { if (h.head === p.id) return; h.head = p.id; h.seat = p.set || h.seat; chron(sim, h, `${fullName(p)} queda al frente${how}.`); sim.bio(p, `Quedó al frente de la ${h.name}.`); }
function extinct(sim: Sim, h: House): void {
  h.dead = Math.max(1, sim.tick); h.n = 0; const s = sim.sett(h.seat); chron(sim, h, 'No queda nadie que lleve su nombre: la casa se extingue.');
  if (h.gold > 0) { if (s) s.fisc[R.GOLD] += h.gold; else { const k = sim.livingKings()[0]; if (k) k.treasury += h.gold; } h.gold = 0; } for (const o of sim.st.houses) delete o.rel[h.id];
  if (h.peak >= 16) sim.log('linaje', `Se extingue la ${h.name}, fundada por ${sim.anyone(h.founder) ? fullName(sim.anyone(h.founder)!) : 'alguien que nadie recuerda'} hace ${Math.max(1, Math.round((sim.tick - h.born) / TPY))} años.`, h.reigns || h.peak >= 42 ? 3 : 1, { set: s?.id ?? 0 });
}
/** Muere alguien de una casa: sigue otra persona al frente y una muerte ajena abre un rencor. */
export function mourn(sim: Sim, p: Person, killer?: Person): void {
  if (!p.house) return; const h = houseOf(sim, p.house); if (!h || h.dead) return; const war = !!(p.army && killer?.army);
  if (h.head === p.id) { const n = nextHead(sim, h, p); if (n) setHead(sim, h, n, ` tras la muerte de ${fullName(p)}`); else { extinct(sim, h); return; } }
  const o = killer && !war ? houseOf(sim, killer.house) : undefined; if (o && o !== h) bond(sim, h, o, -45, `${fullName(killer!)} mató a ${fullName(p)}`);
}
/** Una boda acerca a las dos casas. */
export function wed(sim: Sim, p: Person, q: Person): void { const a = houseOf(sim, p.house), b = houseOf(sim, q.house); if (a && b && a !== b) bond(sim, a, b, 24, `se casan ${fullName(p)} y ${fullName(q)}`); }
/** Cuánto pesan las casas y el rango en un noviazgo, de -0,5 a 0,2. */
export function courtly(sim: Sim, p: Person, q: Person): number { if (!p.house || !q.house || p.house === q.house) return 0; const v = houseOf(sim, p.house)?.rel[q.house] ?? 0; return v < -44 ? -0.5 : v / 350; }

/** Solteros de una casa que se pueden casar, y con quién. */
const free = (sim: Sim, p: Person): boolean => !p.dead && sim.adult(p) && !p.spouse && !p.army && !p.exp && !p.party && !isSlave(p) && !manual(sim, p.id) && !sameSex(p) && p.jail <= sim.tick && p.held <= sim.tick && sim.age(p) < SPECIES[p.sp].life * 0.5;
export const suits = (sim: Sim, a: Person, b: Person): boolean => a.sp === b.sp && a.sex !== b.sex && Math.abs(sim.age(a) - sim.age(b)) < SPECIES[a.sp].life * 0.22 && !kin(a, b);
const bound = (sim: Sim, p: Person): boolean => !!p.office || p.rank > 1 || sim.st.settlements.some((s) => s.mayor === p.id) || sim.livingKings().some((k) => k.ruler === p.id || k.legal.heir === p.id);
/** Casa a dos personas de casas distintas: la dote sale de las arcas de quien se muda. */
export function unite(sim: Sim, a: Person, b: Person): boolean {
  let p = a, q = b; if (p.set !== q.set && bound(sim, q)) { if (bound(sim, p)) return false; [p, q] = [q, p]; }
  if (p.set !== q.set) { const s = sim.sett(p.set), t = sim.sett(q.set), R0 = sim.regions(); if (!s || (t && R0[sim.idx(s.x, s.y)] !== R0[sim.idx(t.x, t.y)])) return false; moveIn(sim, p, q); }
  marry(sim, p, q); const s = sim.sett(p.set); if (s) dowry(sim, s, p, q); const h = houseOf(sim, q.house); if (h && h.gold > 0.5) { const n = h.gold * 0.2; h.gold -= n; q.gold += n; chron(sim, h, `Da a ${fullName(q)} una dote de ${n.toFixed(1).replace('.', ',')} de oro.`); } return true;
}
/** Matrimonio concertado: cada casa busca a quien le conviene, o la paz con quien la odia. */
function arrange(sim: Sim, h: House, by: Map<number, Person[]>): void {
  const { rng } = sim, s = sim.sett(h.seat), head = sim.person(h.head); if (!s || !head || hasIn(sim, s, 'mat_libre') || !rng.chance(hasIn(sim, s, 'mat_concert') ? 0.5 : 0.22)) return;
  const mine = (by.get(h.id) ?? []).filter((p) => free(sim, p) && p !== head); if (!mine.length) return; let best: House | undefined, bs = 6;
  for (const o of living(sim)) { if (o === h || o.sp !== h.sp || sim.sett(o.seat)?.kingdom !== s.kingdom) continue; const v = h.rel[o.id] ?? 0, w = v <= -30 ? (head.pers[P.AGR] < 50 ? 34 : -99) : v * 0.35 + o.prest * 0.6 - Math.abs(o.prest - h.prest) * 0.3; if (w > bs && (by.get(o.id) ?? []).some((q) => free(sim, q) && mine.some((p) => suits(sim, p, q)))) { bs = w; best = o; } }
  if (!best) return; for (const p of mine) { const q = by.get(best.id)!.find((o) => free(sim, o) && suits(sim, p, o)); if (!q) continue; const v = h.rel[best.id] ?? 0, before = sim.st.events.length; if (!unite(sim, p, q)) continue; if (v <= -30) bond(sim, h, best, 40, 'una boda pone fin a la enemistad');
    if (h.prest + best.prest > 40 && sim.st.events.length === before) sim.log('linaje', `La ${h.name} y la ${best.name} casan a ${fullName(p)} con ${fullName(q)}${v <= -30 ? ' para enterrar viejos rencores' : ''}.`, 1, { set: p.set, who: [p.id, q.id], th: `h${Math.min(h.id, best.id)}-${Math.max(h.id, best.id)}` });
    const k = sim.king(s.kingdom); if (k) for (const c of k.claims) if ((c.h === h.id && k.house === best.id) || (c.h === best.id && k.house === h.id)) c.v *= 0.4; return; }
}
/** Entre casas enemigas de una misma ciudad la sangre llama a la sangre. */
function feud(sim: Sim, h: House, by: Map<number, Person[]>): void {
  for (const id in h.rel) { if (+id < h.id || h.rel[id] > -45) continue; const o = houseOf(sim, +id); if (!o || o.dead || !sim.rng.chance(0.3)) continue; const ready = (p: Person) => !p.dead && sim.adult(p) && !p.army && !p.exp && !p.fight && !p.master && p.jail <= sim.tick && p.held <= sim.tick && p.hp > 50 && !manual(sim, p.id);
    const Z = (by.get(o.id) ?? []).filter(ready), hot = (by.get(h.id) ?? []).filter((p) => ready(p) && p.pers[P.AGR] > 48); let done = false; for (const p of hot) { const q = Z.find((z) => z.set === p.set && Math.max(Math.abs(z.x - p.x), Math.abs(z.y - p.y)) < 14); if (!q) continue; relate(p, q.id, -30); relate(q, p.id, -30); startFight(sim, p, q, 'sangre', `el rencor entre la ${h.name} y la ${o.name}`); chron(sim, h, `${fullName(p)} ataca a ${fullName(q)}, de la ${o.name}.`); chron(sim, o, `${fullName(p)}, de la ${h.name}, ataca a ${fullName(q)}.`); done = true; break; }
    if (done) return; }
}

/** Arcas comunes: quien prospera aporta; con eso se socorre a quien cayó y se pagan sus deudas. Nada se crea ni desaparece. */
function purse(sim: Sim, h: House, l: Person[]): void {
  for (const p of l) if (sim.adult(p) && !p.master && p.gold > 1.5) { const n = p.gold * 0.04; p.gold -= n; h.gold += n; }
  for (const p of l) if (h.gold > 0.4 && !p.master && sim.adult(p) && cash(p) < 1.5) { const n = Math.min(0.2, h.gold * 0.1); h.gold -= n; p.gold += n; p.loyal = clamp(p.loyal + 1); if (h.head !== p.id) relate(p, h.head, 5); }
  for (const d of sim.st.debts) if (d.sum > 0 && d.missed > 0 && !d.suit && h.gold > 1) { const p = sim.person(d.to), a = sim.person(d.from); if (!p || !a || p.house !== h.id || a.house === h.id) continue; const n = Math.min(h.gold * 0.5, d.sum / 20); h.gold -= n; a.gold += n; d.sum = Math.max(0, d.sum - n * 20); if (d.sum < 0.1) { d.sum = 0; chron(sim, h, `Las arcas de la casa pagan la deuda de ${fullName(p)}.`); } }
}
export const cap = (k: Kingdom): number => Math.min(14, 2 + Math.floor(k.pop / 45));
/** Peso de una familia: lo que decide si merece ser recordada como casa. */
const weight = (sim: Sim, p: Person): number => wealth(sim, p) * 0.5 + p.fame * 0.8 + (p.civ === 2 ? 14 : 0) + (p.office ? 10 : 0) + p.rank * 6 + Math.min(12, p.children.length * 3);

/** Balance anual: miembros, bienes, cargos y prestigio; nacen casas nuevas y se olvidan las que nadie recuerda. */
export function housesYear(sim: Sim): void {
  const st = sim.st, by = new Map<number, Person[]>(); for (const p of st.people) if (p.house && !p.dead) { const l = by.get(p.house); if (l) l.push(p); else by.set(p.house, [p]); }
  const mayors = new Set(st.settlements.filter((s) => !s.dead).map((s) => s.mayor)), council = new Set(st.settlements.filter((s) => !s.dead).flatMap((s) => s.city.council)), crowned = new Set(sim.livingKings().map((k) => k.ruler));
  for (const h of st.houses) {
    if (h.dead) continue; const l = by.get(h.id) ?? []; if (!l.length) { extinct(sim, h); continue; }
    const hd = sim.person(h.head); if (!hd || hd.dead || hd.house !== h.id) { const n = nextHead(sim, h, sim.anyone(h.head), l); if (n) setHead(sim, h, n, ''); } const head = sim.person(h.head); if (head?.set) h.seat = head.set;
    purse(sim, h, l); h.n = l.length; h.wealth = l.reduce((a, p) => a + cash(p), 0) + h.gold * 20; h.land = l.reduce((a, p) => a + landOf(sim, p), 0);
    let posts = 0, fame = 0, rule = 0, noble = 0; for (const p of l) { if (crowned.has(p.id)) rule++; if (mayors.has(p.id)) posts += 5; if (council.has(p.id)) posts += 2; if (p.office) posts += 3; if (p.rank > 2) posts += p.rank; if (p.civ === 2) noble = 6; fame = Math.max(fame, p.fame); }
    const goal = Math.min(26, Math.sqrt(h.wealth) * 1.3) + Math.min(14, h.land * 0.5) + (rule ? 30 : 0) + Math.min(16, posts) + noble + Math.min(16, fame * 0.18) + Math.min(10, (sim.tick - h.born) / TPY / 12) + Math.min(6, h.reigns * 1.5) + Math.min(5, l.length * 0.25);
    h.prest = clamp(h.prest + (goal - h.prest) * (goal > h.prest ? 0.22 : 0.1)); h.peak = Math.max(h.peak, h.prest); for (const id in h.rel) { h.rel[id] *= 0.985; if (Math.abs(h.rel[id]) < 1.5) delete h.rel[id]; }
    if (!h.low && h.peak >= 36 && h.prest < h.peak * 0.5) { h.low = true; chron(sim, h, 'La casa cae en decadencia: perdió cargos, bienes o el favor de los suyos.'); sim.log('linaje', `La ${h.name} cae en decadencia: ya no tiene los cargos ni los bienes que tuvo.`, 2, { set: h.seat, who: [h.head] }); } else if (h.low && h.prest > h.peak * 0.75) { h.low = false; chron(sim, h, 'La casa recupera su antiguo peso.'); }
  }
  for (const h of living(sim)) { arrange(sim, h, by); feud(sim, h, by); }
  for (const k of sim.livingKings()) {
    const here = living(sim).filter((h) => sim.sett(h.seat)?.kingdom === k.id); if (here.length >= cap(k)) continue; let b: Person | undefined, bs = 26;
    for (const s of sim.livingSetts(k.id)) for (const p of sim.mem(s.id)) { if (p.dead || p.house || p.master || !p.children.length || !sim.adult(p) || p.civ === 0) continue; const w = weight(sim, p); if (w > bs) { bs = w; b = p; } }
    if (b) { const h = found(sim, b, b.civ === 2 ? 'de sangre noble' : b.fame > 40 ? 'por la fama de sus hechos' : b.rank > 1 || b.office ? 'por los cargos que alcanzó' : 'por la fortuna que reunió'); h.prest = clamp(8 + bs * 0.2, 0, 30); h.peak = h.prest; sim.log('linaje', `${fullName(b)} funda la ${h.name} en ${sim.sett(b.set)?.name}.`, 1, { set: b.set, who: [b.id] }); }
  }
  if (st.houses.length > 260) { let drop = st.houses.length - 240; st.houses = st.houses.filter((h) => !(drop > 0 && h.dead && !h.reigns && h.peak < 42 && drop--)); }
}
