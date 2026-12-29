import { buildingName, burnBuilding, hasBuilding, nearestBuilding } from '../economy/buildings';
import { foodYears } from '../economy/labor';
import { relocate } from '../economy/expansion';
import { TPY } from '../core/calendar';
import { force } from '../entities/gear';
import { hurt, relate } from '../entities/life';
import { squeeze } from '../law/reserves';
import { payrollOf } from '../law/taxes';
import type { Riot } from '../law/types';
import { remember } from '../mind/memory';
import { move, swear } from '../military/corps';
import type { Sim } from '../sim/sim';
import { P, R, type Building, type Kingdom, type Person, type Settlement } from '../sim/state';

/**
 * El orden de la calle: cuánta guardia pide una ciudad con malestar, qué tropa le manda el reino, cómo es la pelea cuando hay quien
 * defienda y qué deja una revuelta detrás, gane quien gane. Las muertes y las heridas salen sólo de los golpes de esa pelea.
 */
/** Desde qué malestar una ciudad suma guardias y pide ayuda. */
export const UNEASY = 30;
const RULES = 'rebeliones';
/** Guardias de más por el malestar, si hay con qué pagarles. */
export function extraGuard(sim: Sim, s: Settlement, k: Kingdom, adults: number): number {
  if (s.unrest <= UNEASY || sim.st.off.includes(RULES)) return 0; if (squeeze(sim, k) === 2 && s.fisc[R.FOOD] < payrollOf(sim, s) * 2) return 0;
  return Math.max(1, Math.round((adults * 0.05 * (s.unrest - UNEASY)) / 40));
}
/** Cuánta falta hace tropa de afuera, 0 a 1. */
export const trouble = (sim: Sim, s: Settlement): number => (sim.st.off.includes(RULES) ? 0 : s.riot ? 0.5 + s.riot.heat / 200 : s.unrest > UNEASY ? (s.unrest - UNEASY) / 60 : 0);
/** ¿Está en la ciudad, o todavía viene en camino? */
export const inTown = (s: Settlement, p: Person): boolean => Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) <= s.radius + 6;
export const armed = (p: Person): boolean => p.job === 'guardia' || p.job === 'soldado';
const idleArms = (sim: Sim, s: Settlement): Person[] => sim.mem(s.id).filter((p) => !p.dead && armed(p) && !p.army && !p.exp && !p.party && !p.master && p.hp > 50 && p.jail <= sim.tick);

/** Mensual: la ciudad propia más cercana que esté tranquila manda soldados a la que se levanta. Van a pie: pueden llegar tarde. */
export function relief(sim: Sim, k: Kingdom, setts: Settlement[]): void {
  if (setts.length < 2) return;
  for (const s of setts) {
    const v = trouble(sim, s); if (v < 0.24) continue; const here = idleArms(sim, s), want = Math.max(3, Math.min(12, Math.round((s.riot ? s.riot.in.length * 0.5 : s.adults * 0.1 * v * 2)))); if (here.length >= want) continue;
    let src: Settlement | undefined, best: Person[] = [], bd = 1e9;
    for (const o of setts) { const d = Math.hypot(o.x - s.x, o.y - s.y); if (o === s || d >= bd || d > 90 || o.riot || o.unrest > UNEASY + 4 || sim.tick - o.alarm < 40) continue; const l = idleArms(sim, o).filter((p) => p.job === 'soldado' && !p.oath && p.rank < 3 && p.loyal > 35 && p.id !== k.ruler && p.id !== (sim.st.player?.id ?? -1)), n = Math.min(l.length, idleArms(sim, o).length - Math.max(1, Math.round(o.adults * 0.025)), want - here.length); if (n < 2) continue; src = o; bd = d; best = l.sort((a, b) => +!!a.spouse - +!!b.spouse || b.loyal - a.loyal || a.id - b.id).slice(0, n); }
    if (!src) continue; for (const p of best) { swear(sim, p, 'plaza', s.id, src.id); move(p, s); } sim.log('guerra', `${k.name} manda ${best.length} soldados de ${src.name} a ${s.name}, ${s.riot ? 'donde la gente está en la calle' : 'donde crece el malestar'}. Van a pie.`, 2, { set: s.id, k: [k.id] });
  }
}
/** ¿Sobra comida para sostener gente destacada? */
export const canHost = (s: Settlement): boolean => foodYears(s) >= 0.3 || !!s.riot;

export interface Fight { met: number; hurt: number; dead: number; win: boolean }
/** La pelea cuerpo a cuerpo. Cada defensor frena hasta a tres; termina cuando un bando ve caer a demasiados de los suyos. */
export function fight(sim: Sim, k: Kingdom, l: Person[], g: Person[], lead: Person | undefined, what: string): Fight {
  if (!g.length) return { met: 0, hurt: 0, dead: 0, win: !!lead && !lead.dead }; const { rng } = sim, up = (p: Person) => !p.dead && p.hp > 30, R0 = l.filter(up).slice(0, 160), G0 = g.filter(up), was = new Map([...R0, ...G0].map((p) => [p, p.hp])), avg = (q: Person[], f: (p: Person) => number) => q.reduce((a, p) => a + f(p), 0) / Math.max(1, q.length);
  const nerve = Math.max(0.12, 0.26 + (lead ? (lead.pers[P.COU] - 40) / 300 : 0) - k.legit / 600), hold = 0.35 + avg(G0, (p) => p.loyal) / 200; let win = false;
  for (let n = 0; n < 12; n++) {
    const a = R0.filter(up), b = G0.filter(up); if (!b.length || 1 - b.length / G0.length >= hold) { win = true; break; } if (!a.length || 1 - a.length / R0.length >= nerve || (lead && !up(lead))) break; const m = Math.max(1, Math.min(3, Math.ceil(a.length / b.length)));
    b.forEach((q, i) => { for (let j = 0; j < m; j++) { const p = a[(i * m + j + n) % a.length]; if (!up(p) || !up(q) || !rng.chance(0.5)) continue; const f = force(q) * 1.4, [x, y] = rng.chance(f / (f + force(p))) ? [q, p] : [p, q]; hurt(sim, y, 22 + rng.int(34), what, x.id); sim.fx.push({ k: 'golpe', x: y.x, y: y.y }); } });
  }
  const all = [...was]; return { met: G0.length || g.length, hurt: all.filter(([p, hp]) => !p.dead && p.hp < hp).length, dead: all.filter(([p]) => p.dead).length, win: win && !!lead && !lead.dead };
}
const s1 = (n: number, a: string, b: string) => `${n} ${n === 1 ? a : b}`;
/** Lo que costó, dicho como fue. */
export const toll = (dead: number, hurtN: number): string => (dead ? s1(dead, 'muerte', 'muertes') + (hurtN ? ` y ${s1(hurtN, 'persona herida', 'personas heridas')}` : '') : hurtN ? `${s1(hurtN, 'persona herida', 'personas heridas')} y ninguna muerte` : 'ni muertes ni heridas');

/** Dónde se junta la gente: la casa de quien culpan. */
export function target(sim: Sim, s: Settlement, r: Riot): Building | undefined {
  return r.foe === 'clero' ? hasBuilding(sim, s, 'templo') : r.foe === 'patrones' ? hasBuilding(sim, s, 'mercado') ?? hasBuilding(sim, s, 'taller') : r.foe === 'nobleza' ? nearestBuilding(sim, s, 'casa', sim.person(r.who)?.x ?? s.x, sim.person(r.who)?.y ?? s.y) : hasBuilding(sim, s, 'palacio') ?? hasBuilding(sim, s, 'ayuntamiento') ?? hasBuilding(sim, s, 'concejo');
}
/** Lo que queda después del asalto: días sin trabajar, saqueo, destrozos, familias que se van y rencores. Devuelve el relato. */
export function scars(sim: Sim, s: Settlement, k: Kingdom, r: Riot, l: Person[], g: Person[], f: Fight, lead: Person | undefined, boss: Person | undefined): string {
  const { rng } = sim, out: string[] = [], days = Math.max(1, sim.tick - r.t), alive = l.filter((p) => !p.dead), rough = Math.min(1, 0.25 + r.heat / 250 + f.dead * 0.08 + f.hurt * 0.02); out.push(`${s1(r.in.length, 'persona', 'personas')} sin trabajar durante ${s1(days, 'día', 'días')}`);
  // El grano cambia de manos; una parte se pisa y se pierde.
  const grab = Math.min(s.stock[R.FOOD] * 0.08, alive.length * 0.6) * rough; if (grab >= 1 && (f.win || f.met)) { s.stock[R.FOOD] -= grab; for (const p of alive) p.grain += (grab * 0.75) / alive.length; out.push(`saqueo de ${s1(Math.round(grab), 'medida', 'medidas')} de grano`); }
  const b = target(sim, s, r); if (b && f.met + (f.win ? 1 : 0) > 0) { const name = buildingName(b).toLowerCase(); burnBuilding(sim, b.id, 12 + rough * 38, 'disturbios'); out.push(sim.buildings.has(b.id) ? `daños en un edificio (${name})` : `un edificio en ruinas (${name})`); }
  // Quien quedó del lado que perdió no lo olvida, y algunos prefieren irse.
  const losers = (f.win ? g : alive).filter((p) => !p.dead), name = `revuelta de ${s.name}`; for (const p of alive) { remember(sim, p, f.win ? 'victoria' : 'derrota', f.win && boss ? { a: boss, s: name, set: s } : { k, s: name, set: s, f: f.win ? 0.8 : 1.1 }); if (!f.win && boss) relate(p, boss.id, -16); } if (lead) for (const p of g) if (!p.dead) { remember(sim, p, f.win ? 'derrota' : 'victoria', { a: lead, s: name, set: s, f: 0.8 }); relate(p, lead.id, -14); }
  const friends = f.win ? sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && !p.army && p.set === s.id && !losers.includes(p) && !l.includes(p) && p.loyal > 72) : [], pool = [...losers, ...friends].filter((p) => p !== lead && p.id !== s.mayor && p.id !== k.ruler && !p.master && !p.oath && !p.office && p.id !== (sim.st.player?.id ?? -1)); let fam = 0; const max = 1 + Math.floor(s.pop / 70);
  const to = sim.livingSetts().filter((q) => q !== s && q.hungry < 20 && !q.riot && !sim.atWar(q.kingdom, k.id) && Math.hypot(q.x - s.x, q.y - s.y) < 80).sort((a, c) => (a.kingdom === k.id) === (c.kingdom === k.id) ? Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(c.x - s.x, c.y - s.y) || a.id - c.id : (a.kingdom === k.id) === f.win ? -1 : 1)[0];
  if (to) for (const p of pool) { if (fam >= max) break; if (p.dead || p.set !== s.id || !rng.chance(rough * 0.5)) continue; if (relocate(sim, p, s, to, `Dejó ${s.name} después de la revuelta y se fue a ${to.name}.`)) fam++; } if (fam) out.push(`${s1(fam, 'familia que se va', 'familias que se van')} a ${to!.name}`);
  return `Lo que dejó: ${out.length > 1 ? `${out.slice(0, -1).join(', ')} y ${out.at(-1)}` : out[0]}.`;
}

/** Lo que una revuelta pasada le quita de ganas a la siguiente: la gente se acuerda de lo que costó. Se va en unos años. */
export const weary = (sim: Sim, s: Settlement): number => Math.min(34, s.riots.reduce((a, r) => a + (r.win === undefined ? 8 : 15) * Math.exp(-(sim.tick - r.end) / (TPY * 9)), 0));
