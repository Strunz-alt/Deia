import { TPY } from '../core/calendar';
import { fullName, relate, sameSex } from '../entities/life';
import { cash, fact } from '../law/legal';
import { ruleOf } from '../law/constitution';
import type { FactionKind } from '../law/types';
import { meetKingdoms, relOf } from '../politics/diplomacy';
import { contested, atWarAny, charisma, civilWar, coup, crown } from '../politics/kingdom';
import { startWar } from '../politics/war';
import { manual } from '../player/me';
import type { Sim } from '../sim/sim';
import { P, S, type House, type Kingdom, type Person } from '../sim/state';
import { bond, bloodOf, chron, found, houseOf, living, setHead, suits, unite } from './houses';
import { bloodLine, kidsOf } from './kin';

/** Dinastías: qué casa reina, quién puede reclamar el trono y qué pasa cuando nadie lo hereda sin discusión. */
const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v)), g = (p: Person, m: string, f: string) => (p.sex ? m : f);
const court = (k: Kingdom): boolean => k.gov === 'monarquia' || k.gov === 'imperio' || k.gov === 'tribu' || ruleOf(k) === 'hered';

export function claim(sim: Sim, k: Kingdom, p: Person, v: number, why: string): void {
  if (p.id === k.ruler) return; const c = k.claims.find((q) => q.p === p.id); if (c) { c.v = Math.max(c.v, v); return; }
  k.claims.push({ p: p.id, h: p.house, v, why, t: sim.tick }); if (k.claims.length > 8) k.claims.splice(k.claims.reduce((m, q, i, l) => (q.v < l[m].v ? i : m), 0), 1);
}
/** Alguien toma el mando: su casa pasa a reinar y la que perdió el trono no lo olvida. */
export function enthrone(sim: Sim, k: Kingdom, p: Person): void {
  k.claims = k.claims.filter((c) => c.p !== p.id); const old = houseOf(sim, k.house), last = k.rulers.at(-1);
  if (!court(k)) { if (old && !old.dead) { const o = sim.person(old.head); if (o && o !== p) claim(sim, k, o, 38, `la ${old.name} reinó antes del régimen actual`); } k.house = 0; return; }
  let h = houseOf(sim, p.house); if (!h || h.dead) h = found(sim, p, `al asumir el gobierno de ${k.name}`); else if (h !== old && sim.livingKings().some((q) => q !== k && q.house === h!.id)) h = found(sim, p, `al asumir el gobierno de ${k.name}`);
  if (last) last.h = h.id; if (h.head !== p.id) setHead(sim, h, p, ` al asumir el gobierno de ${k.name}`); h.prest = clamp(h.prest + 12); h.peak = Math.max(h.peak, h.prest); if (h === old) return;
  h.reigns++; k.house = h.id; chron(sim, h, `Empieza a reinar en ${k.name} con ${fullName(p)}.`); if (!old) return;
  const o = old.dead ? undefined : sim.person(old.head); chron(sim, old, `Pierde el gobierno de ${k.name} ante la ${h.name}.`); if (o && o !== p && ruleOf(k) !== 'elect') { claim(sim, k, o, 55, `la ${old.name} reinó antes que la ${h.name}`); bond(sim, old, h, -30, `el trono de ${k.name}`); }
  sim.log('linaje', `Cambia la dinastía de ${k.name}: la ${h.name} reina en lugar de la ${old.name}.`, 3, { k: [k.id], set: k.capital, who: [p.id] });
}

export interface Pretender { p: Person; v: number; why: string }
/** Quiénes pueden pedir un trono vacante y con cuánto derecho: la sangre primero, después el peso de cada casa y la persona. */
export function pretenders(sim: Sim, k: Kingdom, prev: Person | undefined, all: Person[]): Pretender[] {
  const m = new Map<Person, Pretender>(), add = (p: Person | undefined, v: number, why: string) => { if (!p || p.dead || p === prev || p.master || p.jail > sim.tick || sim.kingOf(p) !== k) return; if (!sim.adult(p)) v -= 16; const c = m.get(p); if (!c) m.set(p, { p, v: v + charisma(p) * 0.09, why }); else if (v > c.v) { c.v = v + charisma(p) * 0.09; c.why = why; } };
  const old = houseOf(sim, k.house);
  if (prev) { for (const [p, w, v] of bloodLine(sim, prev)) add(p, v, `${w} de ${fullName(prev)}`); const sp = sim.person(prev.spouse); if (sp) add(sp, 40, `${g(sp, 'viudo', 'viuda')} de ${fullName(prev)}`); }
  if (old && !old.dead) for (const p of bloodOf(sim, old).slice(0, 40)) add(p, 34, `lleva la sangre de la ${old.name}`);
  for (const c of k.claims) add(sim.person(c.p), 26 + c.v * 0.4, c.why); for (const h of living(sim)) if (h !== old) add(sim.person(h.head), 16 + h.prest * 0.5 + (old ? (h.rel[old.id] ?? 0) * 0.1 : 0), `encabeza la ${h.name}`);
  const top = all.reduce<Person | undefined>((b, p) => (!b || charisma(p) > charisma(b) ? p : b), undefined); add(top, 20, 'es quien más respeto tiene'); return [...m.values()].sort((a, b) => b.v - a.v || a.p.id - b.p.id);
}
const LIKES: Record<FactionKind, (p: Person, h?: House) => number> = { gobernantes: (_p, h) => (h?.prest ?? 0) * 0.3, aristocratas: (p, h) => (h?.prest ?? 0) * 0.5 + (p.civ === 2 ? 12 : 0), militares: (p) => p.skills[S.COMBAT] * 0.3 + p.skills[S.LEAD] * 0.3 + p.rank * 5, sacerdotes: (p) => p.pers[P.PIE] * 0.4, comerciantes: (p) => Math.min(30, cash(p) * 0.4) + p.skills[S.TRADE] * 0.2, artesanos: (p) => p.fame * 0.2 + p.pers[P.SOC] * 0.2, campesinos: (p) => p.fame * 0.2 + (100 - p.pers[P.AMB]) * 0.15, comunes: (p) => p.fame * 0.25 + p.pers[P.SOC] * 0.2, esclavos: (p) => (100 - p.pers[P.AGR]) * 0.2 };
/** A quién apoya alguien: sus lazos, los de su casa y lo que a su bando le conviene. */
export function backs(sim: Sim, q: Person | undefined, kind: FactionKind, a: Pretender, b: Pretender): Pretender {
  const ho = houseOf(sim, q?.house), val = (c: Pretender) => { const h = houseOf(sim, c.p.house); return c.v * 0.4 + LIKES[kind](c.p, h) + (q ? (q === c.p ? 200 : 0) + (q.rel.find((r) => r.id === c.p.id)?.v ?? 0) * 0.4 + (q.religion && q.religion === c.p.religion ? 5 : 0) : 0) + (ho && h ? (ho === h ? 45 : (ho.rel[h.id] ?? 0) * 0.35) : 0); }; return val(a) >= val(b) ? a : b;
}
const NAME = (k: FactionKind): string => FACTION_WORD[k] ?? k;
const FACTION_WORD: Partial<Record<FactionKind, string>> = { gobernantes: 'la corte', aristocratas: 'la aristocracia', militares: 'el ejército', sacerdotes: 'el clero', comerciantes: 'el comercio', artesanos: 'los oficios', campesinos: 'el campo', comunes: 'la gente común', esclavos: 'los esclavos' };

/** Trono sin heredero directo: si dos personas lo reclaman con fuerza parecida, el reino entero toma partido. */
export function crisis(sim: Sim, k: Kingdom, prev: Person | undefined, all: Person[]): void {
  const l = pretenders(sim, k, prev, all), a = l[0]; if (!a) return; const name = prev ? fullName(prev) : 'quien gobernaba', b = l.find((c) => c !== a && c.v > a.v * 0.55 && sim.adult(c.p) && (c.p.house !== a.p.house || c.p.pers[P.AMB] > 60)), old = houseOf(sim, k.house);
  k.legit = clamp(k.legit - (a.p.house && a.p.house === k.house ? 4 : 10));
  if (!b || k.pop < 40) { crown(sim, k, a.p, a.why === 'es quien más respeto tiene' ? 'es elegido por los jefes' : `ocupa el trono vacante: ${a.why}`); if (b) claim(sim, k, b.p, 25, b.why); return; }
  const side = new Map<Pretender, FactionKind[]>([[a, []], [b, []]]); let A = 0, Z = 0; for (const f of k.legal.fac) { if (!f.n) continue; const w = backs(sim, sim.person(f.leader), f.k, a, b); side.get(w)!.push(f.k); if (w === a) A += f.infl; else Z += f.infl; }
  const chiefs = all.filter((p) => p.rank >= 1 && p.job === 'soldado'), forB = chiefs.filter((p) => backs(sim, p, 'militares', a, b) === b), army = chiefs.length ? forB.length / chiefs.length : Z / Math.max(0.01, A + Z), shareB = clamp((Z / Math.max(0.01, A + Z)) * 0.5 + army * 0.3 + (b.v / (a.v + b.v)) * 0.2, 0, 1);
  const win = shareB > 0.5 ? b : a, lose = win === a ? b : a, share = win === a ? shareB : 1 - shareB, say = (c: Pretender) => side.get(c)!.map(NAME).join(', ') || 'casi nadie';
  const e = sim.log('linaje', `Crisis sucesoria en ${k.name}: ${name} no deja quien lo suceda sin discusión. ${fullName(a.p)} (${a.why}) y ${fullName(b.p)} (${b.why}) reclaman el trono. Con ${a.p.name} están ${say(a)}; con ${b.p.name}, ${say(b)}.`.replace('lo suceda', prev && !prev.sex ? 'la suceda' : 'lo suceda'), 4, { k: [k.id], set: k.capital, who: [a.p.id, b.p.id], th: `k${k.id}` }); fact(sim, k, 'crisis', e.s);
  for (const c of [a, b]) sim.bio(c.p, `Reclamó el trono de ${k.name}.`); const ha = houseOf(sim, a.p.house), hb = houseOf(sim, b.p.house); if (ha && hb) bond(sim, ha, hb, -28, `las dos reclamaron el trono de ${k.name}`);
  k.legit = clamp(k.legit - 10); if (old && old.dead) chron(sim, old, `El trono de ${k.name} queda en disputa.`); crown(sim, k, win.p, 'se impone en la disputa por el trono'); claim(sim, k, lose.p, 35 + share * 55, lose.why); relate(lose.p, win.p.id, -40);
  const setts = sim.livingSetts(k.id); if (sim.st.off.includes('rebeliones') || setts.length < 2 || share < 0.3 || lose.p.army || lose.p.pers[P.AMB] < 42 || !sim.rng.chance(0.25 + share)) return;
  revoltFor(sim, k, lose.p, win, lose, chiefs);
}
/** Guerra civil por un derecho al trono: se van con quien reclama las ciudades y los jefes que lo apoyan. */
function revoltFor(sim: Sim, k: Kingdom, p: Person, win: Pretender, lose: Pretender, chiefs: Person[]): void {
  const setts = sim.livingSetts(k.id), join = setts.filter((s) => s.id !== k.capital && s.mayor && backs(sim, sim.person(s.mayor), 'aristocratas', win, lose) === lose); k.claims = k.claims.filter((c) => c.p !== p.id); civilWar(sim, k, p, setts, join);
  const at = sim.kingOf(p); if (!at || at === k) return; const mine = chiefs.filter((q) => !q.dead && !q.army && sim.kingOf(q) === k && q.set !== p.set && backs(sim, q, 'militares', win, lose) === lose).slice(0, 12); for (const q of mine) for (const o of [q, ...sim.mem(q.set).filter((r) => r.boss === q.id && !r.army && !r.dead && r.job === 'soldado').slice(0, 12)]) { o.set = p.set; o.home = 0; o.path = null; o.task = { k: 'migrar', x: sim.sett(p.set)!.x, y: sim.sett(p.set)!.y, ph: 0, t: 0, id: p.set, a: 0, b: 0 }; }
}

/** Los derechos al trono se heredan, se gastan con los años y a veces se cobran por la fuerza. */
export function claimsYear(sim: Sim, k: Kingdom): void {
  const { rng } = sim, ruler = sim.person(k.ruler), out: Kingdom['claims'] = [];
  for (const c of k.claims) {
    let p = sim.person(c.p); if (!p || p.dead) { const was = sim.anyone(c.p), h = houseOf(sim, c.h), n = (was ? kidsOf(sim, was).filter((q) => !q.dead).sort((a, b) => a.born - b.born)[0] : undefined) ?? (h && !h.dead ? sim.person(h.head) : undefined); if (!n) continue; c.v *= 0.72; if (was && c.v > 14) { sim.bio(n, `Heredó de ${fullName(was)} el derecho a reclamar el trono de ${k.name}.`); } c.p = n.id; c.h = n.house; p = n; }
    c.v *= 0.965; if (c.v < 10 || p.id === k.ruler || out.some((q) => q.p === c.p)) continue; out.push(c);
  }
  k.claims = out; if (!ruler || sim.st.off.includes('rebeliones')) return;
  for (const c of [...k.claims]) {
    const p = sim.person(c.p)!; if (!sim.adult(p) || p.army || p.exp || p.jail > sim.tick) continue; const at = sim.kingOf(p), setts = sim.livingSetts(k.id);
    if (at === k) { if (k.legit > contested(setts.length) - 16 || p.pers[P.AMB] < 50 || c.v < 24 || !rng.chance((0.06 + c.v / 400) * (1.4 - k.legit / 60))) continue;
      if (setts.length >= 2) { sim.log('linaje', `${fullName(p)} hace valer su derecho al trono de ${k.name}: ${c.why}.`, 2, { k: [k.id], who: [p.id], set: p.set }); revoltFor(sim, k, p, { p: ruler, v: 40 + k.legit * 0.5, why: '' }, { p, v: c.v + 20, why: c.why }, sim.mem(k.capital).filter((q) => q.rank >= 1 && !q.dead)); return; }
      if (rng.chance(0.4)) { coup(sim, k, ruler, p, 'aristocratas'); return; } }
    else if (at && c.v > 28 && at.ruler && relOf(at, k.id).op < -14 && sim.tick > relOf(at, k.id).truce && !atWarAny(sim, at.id) && at.overlord !== k.id && k.overlord !== at.id && rng.chance(0.12)) { sim.log('linaje', `${at.name} respalda el derecho de ${fullName(p)} al trono de ${k.name}.`, 3, { k: [at.id, k.id], who: [p.id], set: at.capital }); startWar(sim, at, k, 'sucesion'); return; }
  }
}
/** Bodas entre casas reinantes: un tratado que se firma con hijos. */
export function royalMatch(sim: Sim, k: Kingdom): void {
  const h = houseOf(sim, k.house), ruler = sim.person(k.ruler), { rng } = sim; if (!h || !ruler || atWarAny(sim, k.id) || !rng.chance(0.3)) return;
  const ok = (p: Person, r: Kingdom) => !p.dead && sim.adult(p) && !p.spouse && !p.army && !p.exp && !p.master && !sameSex(p) && !manual(sim, p.id) && !!r, mine = bloodOf(sim, h).filter((p) => ok(p, k) && sim.kingOf(p) === k); if (!mine.length) return;
  for (const o of sim.livingKings()) { if (o === k || !o.house || o.house === k.house) continue; const r = relOf(k, o.id), q = relOf(o, k.id); if (!r.met || sim.atWar(k.id, o.id) || r.op < -12 || q.op < -12 || !rng.chance(0.5)) continue; const oh = houseOf(sim, o.house); if (!oh) continue;
    for (const p of mine) { const m = bloodOf(sim, oh).find((x) => ok(x, o) && sim.kingOf(x) === o && suits(sim, p, x)); if (!m || !unite(sim, p, m)) continue; meetKingdoms(sim, k, o, 24); r.grudge *= 0.5; q.grudge *= 0.5; bond(sim, h, oh, 20, 'emparentan dos casas reinantes');
      const pact = !r.ally && r.op > 12 && q.op > 12 && !k.overlord && !o.overlord && rng.chance(0.6); if (pact) r.ally = q.ally = true; const e = sim.log('tratado', `Boda real: ${fullName(p)}, de la ${h.name}, y ${fullName(m)}, de la ${oh.name}, se casan. ${k.name} y ${o.name} ${pact ? 'sellan con ella una alianza' : 'quedan más cerca'}.`, 3, { k: [k.id, o.id], set: p.set, who: [p.id, m.id] }); fact(sim, k, 'gobierno', e.s); return; } }
}
export const dynastyYears = (sim: Sim, k: Kingdom): number => { let t = sim.tick; for (let i = k.rulers.length - 1; i >= 0; i--) { if (k.rulers[i].h !== k.house) break; t = k.rulers[i].from; } return Math.round((sim.tick - t) / TPY); };
