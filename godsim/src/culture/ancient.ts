import { resettle } from '../divine/realm';
import { note } from '../law/city';
import { landOf } from '../law/property';
import { manual } from '../player/me';
import { RITES } from './cosmos';
import { TPY, monthOf } from '../core/calendar';
import { fullName, hurt, relate } from '../entities/life';
import { sentence, banish } from '../law/justice';
import { cash, eligible, fact, has, hasIn, transfer } from '../law/legal';
import { transferToState } from '../law/property';
import { CRIMES } from '../law/crime';
import { succession } from '../politics/kingdom';
import type { Sim } from '../sim/sim';
import { P, S, type Kingdom, type Person, type Settlement } from '../sim/state';

/** Leyes de la antigüedad que obran por su cuenta. Las demás se consultan donde actúan: juicios, penas, oficios e impuestos. */
const clamp = (v: number) => Math.max(0, Math.min(100, v));

export function ancientMonth(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  const { rng } = sim;
  if (has(k, 'agoge')) for (const p of sim.mem(s.id)) { const a = sim.age(p); if (p.dead || a < 7 || a > 22 || p.master) continue; if (p.skills[S.COMBAT] < 60 && rng.chance(0.3)) p.skills[S.COMBAT]++; if (p.skills[S.LORE] > 0 && rng.chance(0.03)) p.skills[S.LORE]--; }
  if (has(k, 'mita')) for (const p of adults) if (p.civ !== 2 && !p.army) p.tire = Math.min(100, p.tire + 0.6);
  rite(sim, s, adults);
  if (has(k, 'timar')) for (const p of adults) if (p.job === 'soldado') { p.loyal = Math.min(100, p.loyal + 0.25); if (!landOf(sim, p)) { const q = s.parcels.find((o) => o.k === 'campo' && (o.o === -1 || o.o === 0)); if (q) { q.o = p.id; q.t = sim.tick; q.by = 'tierra por servicio de armas'; } } }
  const cli = has(k, 'clientela'), ayni = has(k, 'ayni'); if (!cli && !ayni) return;
  const poor = adults.filter((p) => cash(p) < 1 && !p.master && !p.army), rich = adults.filter((p) => cash(p) > (cli ? 14 : 7) && !p.master).sort((a, b) => cash(b) - cash(a) || a.id - b.id).slice(0, Math.ceil(poor.length / 2));
  for (const a of rich) for (let n = 0; n < 2 && poor.length; n++) {
    const b = poor.shift()!; if (transfer(a, b, 0.5) < 0.1) break; relate(b, a.id, 4);
    if (cli) { a.fame = Math.min(200, a.fame + 0.15); b.loyal = Math.min(100, b.loyal + 0.6); } if (ayni) { a.tire = Math.max(0, a.tire - 3); b.happy = Math.min(100, b.happy + 1.5); }
  }
}

export function ancientYear(sim: Sim, k: Kingdom): void {
  const setts = sim.livingSetts(k.id), cap = sim.sett(k.capital), lg = k.legal, { rng } = sim; if (!cap || !setts.length) return; const at = { set: cap.id, k: [k.id] };
  if (has(k, 'edicto_deudas')) {
    const own = new Set(setts.map((s) => s.id)), mine = sim.st.debts.filter((d) => d.sum > 0 && !d.suit && own.has(sim.person(d.to)?.set ?? 0)), owing = setts.reduce((a, s) => a + s.work.owe * s.pop, 0) / Math.max(1, k.pop);
    if (owing > 0.22 || mine.length > k.pop * 0.05) { for (const d of mine) d.sum = 0; let n = 0; for (const s of setts) for (const p of sim.mem(s.id)) if (p.tab > 0) { p.tab = 0; n++; } k.legit = clamp(k.legit + 6); const f = lg.fac.find((q) => q.k === 'comerciantes'); if (f) f.support = clamp(f.support - 10); fact(sim, k, 'gobierno', sim.log('ley', `${k.name} proclama un edicto de equidad: se borran ${mine.length} deudas y lo fiado a ${n} personas.`, 3, at).s); }
  }
  if (has(k, 'ostracismo') && Math.floor(sim.tick / TPY) % 2 === k.id % 2) {
    const plot = lg.fac.filter((f) => f.plot > 25 && f.leader).sort((a, b) => b.plot - a.plot)[0], people = sim.mem(cap.id).filter((p) => eligible(sim, p) && p.id !== k.ruler), t = sim.person(plot?.leader ?? 0) ?? people.filter((p) => p.fame > 45 && p.loyal < 45).sort((a, b) => b.fame - a.fame || a.id - b.id)[0];
    if (t && t.set === cap.id && t.id !== k.ruler && !t.army) { let yes = 0, no = 0; for (const p of people) if (p !== t) { if (p.loyal + (t.pers[1] - 50) * 0.4 + rng.bell() * 22 - (p.rel.find((r) => r.id === t.id)?.v ?? 0) * 0.6 > 52) yes++; else no++; }
      if (yes > no) { if (plot) plot.plot = 0; banish(sim, t, k, `Sus vecinos escribieron su nombre y salió de ${cap.name} por ostracismo.`); fact(sim, k, 'juicio', sim.log('ley', `${cap.name} vota el ostracismo de ${fullName(t)}, ${yes} a ${no}. Deja la ciudad sin perder sus bienes ni su honra.`, 3, { ...at, who: [t.id] }).s); } }
  }
  const r = sim.person(k.ruler);
  if (has(k, 'eforos') && r) {
    if (k.legit < 20) { fact(sim, k, 'gobierno', sim.log('ley', `Los éforos leen malos presagios y deponen a ${fullName(r)}.`, 4, { ...at, who: [r.id] }).s); k.ruler = 0; r.title = ''; r.job = 'ninguno'; k.legit = 45; succession(sim, k, r); }
    else if (lg.corr > 30 || k.exhaustion > 55 || k.legit < 38) { const n = transferToState(cap, r, 8); lg.corr = clamp(lg.corr - 8); k.legit = clamp(k.legit + 4); fact(sim, k, 'gobierno', `Los éforos multan a ${fullName(r)}${n > 0.5 ? ` con ${Math.round(n)} de grano` : ''}: ${lg.corr > 22 ? 'hay corrupción' : k.exhaustion > 55 ? 'la guerra se alarga' : 'gobierna sin respeto'}.`); }
  }
  if (has(k, 'thing')) {
    k.legit = clamp(k.legit + 3); const j = sim.person(k.ruler); let n = 0;
    if (j) for (const s of setts) for (const c of [...sim.docket(s.id)]) if (n < 12 && c.stage === 'juicio' && CRIMES[c.crime].sev < 8 && c.suspect !== j.id && sim.tick - c.at > 40) { sentence(sim, c, j, k); n++; }
    if (n) fact(sim, k, 'juicio', `La asamblea de personas libres se reúne al aire libre y resuelve ${n} ${n === 1 ? 'causa' : 'causas'}.`);
  }
  if (has(k, 'handen') && Math.floor(sim.tick / TPY) % 6 === k.id % 6) for (const s of setts) {
    const own = new Map<number, number>(); for (const q of s.parcels) if (q.o > 0) own.set(q.o, (own.get(q.o) ?? 0) + 1); const need = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && !p.master && !p.army && !own.has(p.id) && !(p.spouse && own.has(p.spouse))).sort((a, b) => Number(b.job === 'agricultor') - Number(a.job === 'agricultor') || cash(a) - cash(b) || a.id - b.id); let n = 0;
    for (const q of s.parcels) { if (!need.length) break; if (q.k !== 'campo') continue; if (q.o > 0) { const h = own.get(q.o)!; if (h <= 2) continue; own.set(q.o, h - 1); const o = sim.person(q.o); if (o) o.loyal = clamp(o.loyal - 3); } const p = need.shift()!; q.o = p.id; q.t = sim.tick; q.by = 'reparto de arrozales'; p.loyal = clamp(p.loyal + 8); n++; }
    if (n) fact(sim, k, 'gobierno', `Se cuenta a la gente de ${s.name} y se reparten ${n} parcelas de siembra.`);
  }
  if (has(k, 'devshirme') && Math.floor(sim.tick / TPY) % 4 === k.id % 4) for (const s of setts) {
    if (s === cap || (s.culture === k.culture && s.religion === k.religion)) continue; const l = sim.mem(s.id).filter((p) => { const a = sim.age(p); return !p.dead && a >= 12 && a < 19 && !p.master && !p.army && !p.exp && !manual(sim, p.id); }).sort((a, b) => b.skills[S.LORE] + b.skills[S.COMBAT] - a.skills[S.LORE] - a.skills[S.COMBAT] || a.id - b.id).slice(0, Math.min(6, Math.ceil(s.pop / 60)));
    for (const p of l) { const fam = [sim.person(p.father), sim.person(p.mother)]; resettle(sim, p, cap); p.fix = p.skills[S.LORE] > 25 ? 'funcionario' : 'soldado'; p.skills[S.COMBAT] = Math.min(100, p.skills[S.COMBAT] + 15); p.skills[S.LORE] = Math.min(100, p.skills[S.LORE] + 8); p.loyal = 95; sim.bio(p, `Lo llevaron de ${s.name} para servir al trono de ${k.name}.`.replace('Lo', p.sex ? 'Lo' : 'La')); for (const q of fam) if (q && !q.dead) { q.loyal = clamp(q.loyal - 20); q.happy = clamp(q.happy - 15); if (r) relate(q, r.id, -20); } }
    if (l.length) { s.loyalty = clamp(s.loyalty - 5); fact(sim, k, 'gobierno', sim.log('ley', `${k.name} se lleva ${l.length} jóvenes de ${s.name} para criarlos al servicio del trono.`, 2, { set: s.id, k: [k.id] }).s); }
  }
  if (has(k, 'guerra_florida')) {
    const near = sim.livingKings().filter((o) => o !== k && k.rel[o.id]?.met && !sim.st.wars.some((w) => !w.end && (w.a.includes(o.id) || w.d.includes(o.id) || w.a.includes(k.id) || w.d.includes(k.id))))[0], men = (q: Kingdom) => sim.livingSetts(q.id).flatMap((s) => sim.mem(s.id)).filter((p) => !p.dead && p.job === 'soldado' && !p.army);
    if (near) { const a = men(k), b = men(near); if (a.length > 2 && b.length > 2) { for (const p of [...a, ...b]) if (p.skills[S.COMBAT] < 85) p.skills[S.COMBAT] = Math.min(85, p.skills[S.COMBAT] + 3); for (const l of [a, b]) hurt(sim, rng.pick(l), 14, 'una guerra florida'); k.legit = clamp(k.legit + 2); const f = k.rel[near.id], g = near.rel[k.id]; f.op = Math.max(-100, f.op - 3); if (g) g.op = Math.max(-100, g.op - 3); fact(sim, k, 'gobierno', `Guerra florida con ${near.name}: ${a.length} contra ${b.length}, pactada para medir valor y no para ganar tierra.`); } }
  }
}

/** La fiesta de cada pueblo: una vez por año, y sólo entre quienes viven esa cultura. */
function rite(sim: Sim, s: Settlement, adults: Person[]): void {
  const month = monthOf(sim.tick), on = new Map<number, string>(); for (const c of sim.st.cultures) if (c.ripe >= 15 && RITES[c.cosmos]?.[0] === month) on.set(c.id, RITES[c.cosmos][3]); if (!on.size) return;
  let n = 0; for (const p of adults) { const fx = on.get(p.culture); if (!fx || p.master) continue; n++; if (fx === 'animo') p.happy = clamp(p.happy + 7); else if (fx === 'lealtad') p.loyal = clamp(p.loyal + 5); else if (fx === 'descanso') p.tire = clamp(p.tire - 14); else if (fx === 'fe') p.pers[P.PIE] = clamp(p.pers[P.PIE] + 1); else if (fx === 'armas') { if (p.skills[S.COMBAT] < 70 && sim.age(p) < 35) p.skills[S.COMBAT]++; } else if (fx === 'saber') { if (p.skills[S.LORE] < 60 && sim.rng.chance(0.3)) p.skills[S.LORE]++; } else for (const r of p.rel) if (r.v < 0) r.v = Math.min(0, r.v + 6); }
  if (n > 4) { const c = sim.culture(s.culture); if (c && on.has(c.id)) note(sim, s, `Se celebra «${RITES[c.cosmos][1]}».`); }
}
/** Oficio de la madre o del padre, mientras vivan. */
export const cradle = (sim: Sim, p: Person): string => { const f = sim.person(p.father), m = sim.person(p.mother), a = f && !f.dead ? f.job : '', b = m && !m.dead ? m.job : ''; return a && a !== 'ninguno' ? a : b && b !== 'ninguno' ? b : ''; };
/** Rincón del campo: la vigésima parte de cada cosecha es para quien menos tiene de los que andan cerca. */
export function glean(sim: Sim, p: Person, s: Settlement, n: number): number {
  if (!hasIn(sim, s, 'espigueo')) return 0; let b: Person | undefined; const m = sim.mem(s.id); for (let i = 0; i < 6; i++) { const q = sim.rng.pick(m); if (q !== p && !q.dead && sim.adult(q) && (!b || cash(q) < cash(b))) b = q; } if (!b || cash(b) > 4) return 0; b.grain += n * 0.05; b.happy = Math.min(100, b.happy + 1); return n * 0.05;
}
