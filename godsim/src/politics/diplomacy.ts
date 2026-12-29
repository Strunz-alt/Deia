import { rift } from '../faith/awe';
import { FIELD, settled } from './secession';
import { seaReach } from '../sea/ships';
import { TPY } from '../core/calendar';
import type { Sim } from '../sim/sim';
import { P, type Kingdom, type Relation, type War } from '../sim/state';
import { hasTech } from './tech';
import { startWar } from './war';
import { has } from '../law/legal';
import { squeeze } from '../law/reserves';

export function relOf(k: Kingdom, id: number): Relation { return (k.rel[id] ??= { op: 0, war: 0, truce: 0, ally: false, trade: false, grudge: 0, met: 0 }); }

/** Contacto entre reinos: habilita la diplomacia y ajusta la opinión mutua. */
export function meetKingdoms(sim: Sim, a: Kingdom, b: Kingdom, dop = 0): void {
  const r = relOf(a, b.id), q = relOf(b, a.id);
  if (!r.met) { r.met = q.met = sim.tick; sim.log('tratado', `${a.name} y ${b.name} entran en contacto por primera vez.`, 1, { k: [a.id, b.id], set: a.capital }); }
  r.op = Math.max(-100, Math.min(100, r.op + dop)); q.op = Math.max(-100, Math.min(100, q.op + dop));
}

export const power = (sim: Sim, k: Kingdom): number => {
  let n = 0; for (const s of sim.st.settlements) if (!s.dead && s.kingdom === k.id) n += s.adults * 0.5 + s.stock[7] * 0.8 + s.walls / 60;
  return n * (1 + (hasTech(k, 'metalurgia') ? 0.2 : 0) + (hasTech(k, 'acero') ? 0.35 : 0) + (hasTech(k, 'estrategia') ? 0.15 : 0) + (hasTech(k, 'equitacion') ? 0.1 : 0));
};

/** Gente que un reino puede poner en campaña: sus soldados y uno de cada cinco adultos. */
export const host = (sim: Sim, k: Kingdom): number => { let n = 0; for (const s of sim.livingSetts(k.id)) { n += s.adults * 0.2; for (const p of sim.mem(s.id)) if (p.job === 'soldado' && !p.dead) n++; } return n; };

/** ¿Tiene cerca un reino con el que hoy podría terminar en guerra? Quien lo tiene se arma antes, si puede pagarlo. */
export function wary(sim: Sim, k: Kingdom): boolean { const { off } = sim.st; return !k.overlord && k.pop >= 34 && !off.includes('pactos') && !off.includes('guerras') && sim.livingKings().some((o) => { const r = k.rel[o.id]; return o !== k && !!r?.met && r.op <= -16 && !r.ally && o.overlord !== k.id && sim.tick >= r.truce - TPY * 2; }) && !squeeze(sim, k); }

/** Distancia entre los asentamientos más próximos de dos reinos. */
export function frontier(sim: Sim, a: number, b: number): number {
  let d = 1e9; const A = sim.livingSetts(a), Bs = sim.livingSetts(b);
  for (const s of A) for (const t of Bs) d = Math.min(d, Math.hypot(s.x - t.x, s.y - t.y));
  return d;
}

/** Revisión anual de las relaciones de `k` con cada reino conocido o cercano. */
export function diplomacyYear(sim: Sim, k: Kingdom): void {
  const ruler = sim.person(k.ruler), { rng } = sim; if (!ruler) return;
  const mine = power(sim, k), warsNow = sim.st.wars.filter((w) => !w.end && (w.a.includes(k.id) || w.d.includes(k.id))).length;
  for (const o of sim.st.kingdoms) {
    if (o === k || o.dead) continue;
    const dist = frontier(sim, k.id, o.id), r0 = k.rel[o.id];
    if (!r0?.met) { if (dist < 34 || (hasTech(k, 'navegacion') && dist < 80)) meetKingdoms(sim, k, o); else continue; }
    const r = relOf(k, o.id); if (sim.atWar(k.id, o.id)) continue;
    // La opinión tiende a un equilibrio que resulta de factores concretos.
    const near = Math.max(0, 1 - dist / 45), sameRel = k.religion && k.religion === o.religion, diffRel = k.religion && o.religion && k.religion !== o.religion;
    const tolerant = hasTech(k, 'filosofia') ? 0.5 : 1;
    const f = {
      territorio: -near * 30, religion: diffRel ? -(8 + ruler.pers[P.PIE] / 5) * tolerant * rift(sim, k.religion, o.religion) : 0, venganza: -Math.min(45, r.grudge),
      recursos: near > 0.2 ? -Math.max(0, 22 - capitalFood(sim, k) * 25) : 0, ambicion: -(ruler.pers[P.AMB] - 45) * 0.3 * near - (ruler.pers[P.AGR] - 50) * 0.35,
    };
    const goal = 14 + f.territorio + f.religion + f.venganza + f.recursos + f.ambicion + (sameRel ? 16 : 0) + (k.culture === o.culture ? 14 : 0) + (k.sp === o.sp ? 6 : -6) + (r.trade ? 14 : 0) + (has(k, 'embajadas') ? 7 : 0) + (has(o, 'embajadas') ? 4 : 0) + (has(k, 'ec_libre') ? 5 : 0) - (has(o, 'ec_mercant') ? 6 : 0) - (has(o, 'corso') ? 6 : 0) + (r.ally ? 18 : 0) + (k.overlord === o.id || o.overlord === k.id ? 10 : 0);
    r.op += (goal - r.op) * 0.18 + rng.bell() * 5; r.grudge *= 0.97;
    const back = relOf(o, k.id);
    if (!r.trade && hasTech(k, 'comercio') && hasTech(o, 'comercio') && r.op > 5 && back.op > 5 && rng.chance(has(k, 'tratados') ? 0.5 : 0.25)) { r.trade = back.trade = true; sim.log('tratado', `${k.name} y ${o.name} firman un pacto comercial.`, 2, { k: [k.id, o.id], set: k.capital }); }
    const firm = has(k, 'tratados') || has(o, 'tratados') ? -50 : -25; if (r.trade && (r.op < firm || back.op < firm)) { r.trade = back.trade = false; sim.log('tratado', `Se rompe el pacto comercial entre ${k.name} y ${o.name}.`, 2, { k: [k.id, o.id], set: k.capital }); }
    if (!r.ally && r.op > (has(k, 'alianza') ? 26 : 34) && back.op > (has(k, 'alianza') ? 20 : 28) && rng.chance(has(k, 'alianza') ? 0.32 : 0.16) && k.overlord !== o.id && o.overlord !== k.id) { r.ally = back.ally = true; sim.log('tratado', `${k.name} y ${o.name} sellan una alianza.`, 3, { k: [k.id, o.id], set: k.capital }); }
    if (r.ally && r.op < 5) { r.ally = back.ally = false; sim.log('tratado', `La alianza entre ${k.name} y ${o.name} se disuelve.`, 2, { k: [k.id, o.id], set: k.capital }); }

    // ¿Guerra? Hace falta hostilidad, fuerza suficiente y no estar ya comprometido.
    if (r.op > -16 || r.ally || warsNow || sim.tick < r.truce || k.overlord === o.id || o.overlord === k.id || k.overlord || k.pop < 34 || dist > (seaReach(sim, k) ? 85 : 55)) continue;
    const theirs = power(sim, o) + sim.livingKings().filter((q) => q !== k && relOf(o, q.id).ally).reduce((a, q) => a + power(sim, q) * 0.5, 0);
    const pacifist = sim.religion(k.religion)?.virtue === 'paz' ? 0.35 : sim.religion(k.religion)?.virtue === 'guerra' ? 1.5 : 1;
    const warlike = sim.culture(k.culture)?.values.some((v) => v === 'belicosa' || v === 'guerrera') ? 1.35 : 1;
    const urge = (-r.op - 10) / 100 * (0.4 + ruler.pers[P.AGR] / 100) * Math.min(2, mine / Math.max(1, theirs)) * pacifist * warlike * (k.legit < 25 ? 0.6 : 1);
    if (mine > theirs * 0.7 && rng.chance(Math.min(0.75, urge * 1.7)) && host(sim, k) >= FIELD) { // Sin gente para una campaña, la enemistad no pasa de palabras.
      let key: keyof typeof f = 'territorio'; for (const q of Object.keys(f) as (keyof typeof f)[]) if (f[q] < f[key]) key = q;
      startWar(sim, k, o, key); return;
    }
  }
}
const capitalFood = (sim: Sim, k: Kingdom) => { let f = 0, p = 0; for (const s of sim.livingSetts(k.id)) { f += s.stock[0]; p += s.pop; } return f / Math.max(1, p); };

export const CAUSE_TEXT: Record<string, (a: string, d: string) => string> = {
  territorio: (a, d) => `la disputa por las tierras fronterizas entre ${a} y ${d}`,
  religion: (a, d) => `el fervor religioso de ${a} contra la fe de ${d}`,
  venganza: (a, d) => `viejos agravios que ${a} nunca perdonó a ${d}`,
  recursos: (a, d) => `la escasez que empuja a ${a} hacia los graneros de ${d}`,
  ambicion: (a) => `la ambición de quien gobierna ${a}`,
  independencia: (a, d) => `la secesión de ${a} frente a ${d}`,
  sucesion: (a, d) => `la sucesión disputada entre ${a} y ${d}`,
  divina: (a, d) => `un odio inexplicable, como sembrado desde el cielo, entre ${a} y ${d}`,
};

/** Cierre de una guerra: las condiciones dependen de quién la llevaba ganada. */
export function makePeace(sim: Sim, w: War): void {
  if (w.end) return;
  w.end = sim.tick;
  const A = sim.king(w.a[0])!, D = sim.king(w.d[0])!, win = w.score > 0 ? A : D, lose = win === A ? D : A, margin = Math.abs(w.score);
  for (const a of w.a) for (const d of w.d) {
    const ka = sim.king(a)!, kd = sim.king(d)!, ra = relOf(ka, d), rd = relOf(kd, a); ra.war = rd.war = 0; ra.truce = rd.truce = sim.tick + TPY * 14;
    ra.grudge += (10 + (win === D ? 14 : 0)) * (has(kd, 'prisioneros') ? 0.5 : 1); rd.grudge += (10 + (win === A ? 14 : 0)) * (has(ka, 'prisioneros') ? 0.5 : 1); ra.trade = rd.trade = ra.ally = rd.ally = false;
  }
  settled(sim, w); const years = Math.max(1, Math.round((w.end - w.start) / TPY)), dur = `${years} ${years === 1 ? 'año' : 'años'}`;
  if (lose.dead || win.dead) w.result = `${lose.dead ? lose.name : win.name} deja de existir.`;
  else if (margin >= 45 && power(sim, win) > power(sim, lose) * 1.4 && !lose.overlord && win.overlord !== lose.id && !win.overlord) { lose.overlord = win.id; w.result = `${lose.name} jura vasallaje a ${win.name}.`; }
  else if (margin >= 18) { lose.tributeTo = win.id; lose.tributeUntil = sim.tick + TPY * 10; w.result = `${lose.name} pagará tributo a ${win.name} durante diez años.`; win.legit = Math.min(100, win.legit + 8); lose.legit = Math.max(0, lose.legit - 10); }
  else w.result = 'Paz blanca: nadie obtiene lo que buscaba.';
  for (const id of [...w.a, ...w.d]) { const k = sim.king(id); if (k) k.exhaustion *= 0.4; }
  for (const b of sim.st.battles) if (b.war === w.id) b.closed = true;
  sim.refreshWars();
  sim.log('tratado', `Termina la ${w.name} tras ${dur} y ${w.lossA + w.lossD} caídos. ${w.result}`, 4, { k: [...w.a, ...w.d], set: win.capital, th: `g${w.id}` });
}
