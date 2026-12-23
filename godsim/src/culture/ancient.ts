import { TPY } from '../core/calendar';
import { fullName, hurt, relate } from '../entities/life';
import { sentence, banish } from '../law/justice';
import { cash, eligible, fact, has, hasIn, transfer } from '../law/legal';
import { transferToState } from '../law/property';
import { CRIMES } from '../law/crime';
import { succession } from '../politics/kingdom';
import type { Sim } from '../sim/sim';
import { S, type Kingdom, type Person, type Settlement } from '../sim/state';

/** Leyes de la antigüedad que obran por su cuenta. Las demás se consultan donde actúan: juicios, penas, oficios e impuestos. */
const clamp = (v: number) => Math.max(0, Math.min(100, v));

export function ancientMonth(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  const { rng } = sim;
  if (has(k, 'agoge')) for (const p of sim.mem(s.id)) { const a = sim.age(p); if (p.dead || a < 7 || a > 22 || p.master) continue; if (p.skills[S.COMBAT] < 60 && rng.chance(0.3)) p.skills[S.COMBAT]++; if (p.skills[S.LORE] > 0 && rng.chance(0.03)) p.skills[S.LORE]--; }
  if (has(k, 'mita')) for (const p of adults) if (p.civ !== 2 && !p.army) p.tire = Math.min(100, p.tire + 0.6);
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
  if (has(k, 'guerra_florida')) {
    const near = sim.livingKings().filter((o) => o !== k && k.rel[o.id]?.met && !sim.st.wars.some((w) => !w.end && (w.a.includes(o.id) || w.d.includes(o.id) || w.a.includes(k.id) || w.d.includes(k.id))))[0], men = (q: Kingdom) => sim.livingSetts(q.id).flatMap((s) => sim.mem(s.id)).filter((p) => !p.dead && p.job === 'soldado' && !p.army);
    if (near) { const a = men(k), b = men(near); if (a.length > 2 && b.length > 2) { for (const p of [...a, ...b]) if (p.skills[S.COMBAT] < 85) p.skills[S.COMBAT] = Math.min(85, p.skills[S.COMBAT] + 3); for (const l of [a, b]) hurt(sim, rng.pick(l), 14, 'una guerra florida'); k.legit = clamp(k.legit + 2); const f = k.rel[near.id], g = near.rel[k.id]; f.op = Math.max(-100, f.op - 3); if (g) g.op = Math.max(-100, g.op - 3); fact(sim, k, 'gobierno', `Guerra florida con ${near.name}: ${a.length} contra ${b.length}, pactada para medir valor y no para ganar tierra.`); } }
  }
}

/** Oficio de la madre o del padre, mientras vivan. */
export const cradle = (sim: Sim, p: Person): string => { const f = sim.person(p.father), m = sim.person(p.mother), a = f && !f.dead ? f.job : '', b = m && !m.dead ? m.job : ''; return a && a !== 'ninguno' ? a : b && b !== 'ninguno' ? b : ''; };
/** Rincón del campo: la vigésima parte de cada cosecha es para quien menos tiene de los que andan cerca. */
export function glean(sim: Sim, p: Person, s: Settlement, n: number): number {
  if (!hasIn(sim, s, 'espigueo')) return 0; let b: Person | undefined; const m = sim.mem(s.id); for (let i = 0; i < 6; i++) { const q = sim.rng.pick(m); if (q !== p && !q.dead && sim.adult(q) && (!b || cash(q) < cash(b))) b = q; } if (!b || cash(b) > 4) return 0; b.grain += n * 0.05; b.happy = Math.min(100, b.happy + 1); return n * 0.05;
}
