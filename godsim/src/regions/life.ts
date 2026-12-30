import { prose } from '../history/prose';
import { TPY } from '../core/calendar';
import { take } from '../economy/storage';
import { injure } from '../entities/body';
import { give, make } from '../entities/items';
import { fullName, hurt } from '../entities/life';
import { sk } from '../entities/practice';
import { M, MYTHS, can } from '../myth/bestiary';
import { mythName, near, spawnCreature } from '../myth/creatures';
import { home } from '../myth/parties';
import { contract } from '../orgs/contracts';
import { mishap, win } from '../orgs/guilds';
import type { Sim } from '../sim/sim';
import { P, R, S, type Creature, type Kingdom, type Party, type Person, type Region, type Settlement, type Tie } from '../sim/state';
import { B, isSalt, isWater, walkable } from '../world/biomes';
import { tempNow } from '../world/environment';
import { inMap } from '../world/world';
import { MOODS, RDEF, type RegionDef } from './data';
import { crownLord, oasis } from './place';

/** Vida de las regiones únicas: se gastan o crecen, su criatura duerme, trata o se enoja, y lo que pasa ahí queda escrito. */
const cheb = (a: number, b: number, c: number, d: number) => Math.max(Math.abs(a - c), Math.abs(b - d)), up = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const SETS = new WeakMap<Region, { n: number; s: Set<number> }>();
const holds = (g: Region, i: number): boolean => { let c = SETS.get(g); if (!c || c.n !== g.t.length) SETS.set(g, (c = { n: g.t.length, s: new Set(g.t) })); return c.s.has(i); };
export function regionAt(sim: Sim, i: number): Region | undefined { const l = sim.st.regions; if (!l.length) return undefined; const x = i % sim.w.w, y = (i / sim.w.w) | 0; for (const g of l) if (cheb(x, y, g.x, g.y) <= g.r * 2 + 2 && holds(g, i)) return g; return undefined; }
export const lordOf = (sim: Sim, g: Region): Creature | undefined => (g.lord ? sim.st.creatures.find((c) => c.id === g.lord && c.hp > 0) : undefined);
export const homeOf = (sim: Sim, c: Creature): Region | undefined => (c.saga ? sim.st.regions.find((g) => g.id === c.saga!.region) : undefined);
export const note = (sim: Sim, g: Region, s: string): void => { g.log.push({ t: sim.tick, s: prose(s) }); if (g.log.length > 30) g.log.splice(1, 1); };
const mark = (sim: Sim, c: Creature, s: string): void => { const l = c.saga!.log; l.push({ t: sim.tick, s: prose(s) }); if (l.length > 24) l.splice(1, 1); };
export const tie = (c: Creature, k: number): Tie => (c.saga!.ties[k] ??= { v: 0, deal: '', since: 0 });
export const dealt = (c: Creature, k: number): boolean => !!k && !!c.saga?.ties[k]?.deal;
const news = (sim: Sim, g: Region, s: string, imp: number, o: { set?: number; k?: number[]; who?: number[] } = {}) => { note(sim, g, s); sim.log('criatura', s, imp, { x: g.x, y: g.y, ...o }); };
/** Peligro de entrar hoy, 0 a 10: baja si su criatura duerme, murió o tiene trato con el reino que entra. */
export function perilOf(sim: Sim, g: Region, k = 0): number { const d = RDEF[g.kind], c = lordOf(sim, g), v = d.danger * (!c ? 0.35 : c.saga!.awake ? 1.2 : dealt(c, k) ? 0.35 : 0.8); return Math.round(Math.max(1, Math.min(10, v)) * 10) / 10; }

/** Alguien daña la región: talar, levantar, sacar. Su criatura lo sabe. */
export function trespass(sim: Sim, i: number, k: number, n: number): void { const g = regionAt(sim, i); if (g && k) g.harm[k] = Math.min(200, (g.harm[k] ?? 0) + n); }
/** ¿Atacaría a esta persona? Duerme, respeta a quien tiene trato y, si es de las buenas, sólo se defiende. */
export function spares(sim: Sim, c: Creature, p: Person): boolean { if (!c.saga) return false; const k = sim.kingOf(p)?.id ?? 0; if (dealt(c, k)) return true; return !c.saga.awake && cheb(c.x, c.y, p.x, p.y) > 2; }
/** Cuánto pesa la sombra de una región sobre un lugar donde se pensaba fundar. */
export function dread(sim: Sim, x: number, y: number): number { let n = 0; for (const g of sim.st.regions) { const D = cheb(x, y, g.x, g.y) - g.r, c = D < 12 ? lordOf(sim, g) : undefined; if (c) n += (MYTHS[c.sp].good ? 14 : 45) * (1 - Math.max(0, D) / 12); if (D < 0) n += 25; } return n; }

const KEEP: Partial<Record<Region['kind'], number[]>> = { ancestral: [B.MAGIC], hidra: [B.SWAMP, B.LAKE, B.RIVER], espejismos: [B.DESERT, B.OASIS, B.LAKE], volcan: [B.VOLCANO, B.LAVA, B.ASH, B.HILLS, B.MOUNTAIN], abismo: [B.DEEP], titanes: [B.STEPPE, B.PLAINS, B.SAVANNA] };
/** Parte de la región que sigue siendo lo que era: ni construida, ni arada, ni convertida en otra cosa. */
export function nature(sim: Sim, g: Region): number { const w = sim.w, ok = KEEP[g.kind]; let n = 0; for (const i of g.t) if (!w.bld[i] && !w.crop[i] && (!ok || ok.includes(w.biome[i])) && (ok || !isWater(w.biome[i]))) n++; return n / Math.max(1, g.t.length); }

export function discover(sim: Sim, g: Region, k: Kingdom | undefined, how: string, set = 0): boolean {
  if (!k || g.known.includes(k.id)) return false; const first = !g.known.length, d = RDEF[g.kind]; g.known.push(k.id); news(sim, g, first ? `${how} ${how.endsWith('dan') ? 'con' : 'descubre'} ${g.name}: ${low(d.name)}. ${g.legend}` : `La fama de ${g.name} llega a ${k.name}.`, first ? 3 : 1, { set, k: [k.id] }); return true;
}
const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function regionsMonth(sim: Sim): void {
  const st = sim.st, { rng, w } = sim; if (!st.regions.length) return; const m = Math.floor(sim.tick / 10);
  for (const g of st.regions) {
    const d = RDEF[g.kind], c = lordOf(sim, g), goal = nature(sim, g) * 100; g.vit += Math.max(-7, Math.min(1.2, goal - g.vit)); if (g.state !== 'perdida') g.stock = Math.min(d.cap, g.stock + (d.cap / 60) * (g.vit / 100));
    // Lo que cada reino tiene metido adentro: casas, campos y caminos.
    const own: Record<number, number> = {}; for (const i of g.t) { const s = w.owner[i] ? sim.sett(w.owner[i]) : undefined; if (!s?.kingdom) continue; own[s.kingdom] = (own[s.kingdom] ?? 0) + 1; if (w.bld[i] || w.crop[i]) g.harm[s.kingdom] = Math.min(200, (g.harm[s.kingdom] ?? 0) + 0.25); }
    for (const k in g.harm) { g.harm[k] *= 0.96; if (g.harm[k] < 0.4 || !sim.king(+k)) delete g.harm[k]; }
    for (const s of sim.livingSetts()) if (!g.known.includes(s.kingdom)) { const D = cheb(s.x, s.y, g.x, g.y) - g.r; if (D < 24 && rng.chance(D < 10 ? 0.2 : 0.05)) discover(sim, g, sim.king(s.kingdom), `Gente de ${s.name}`, s.id); }
    grow(sim, g, m); if (c) stance(sim, g, d, c, m); else if (g.lord) fallen(sim, g, d); else if (g.state !== 'perdida') heir(sim, g, d);
    turn(sim, g, d, c); if (m % 12 === g.id % 12) claimOf(sim, g, own, c);
  }
}
/** La naturaleza de cada una hace lo suyo. */
function grow(sim: Sim, g: Region, m: number): void {
  const { w, rng } = sim; if (g.state === 'perdida') return;
  if ((g.kind === 'ancestral' || g.kind === 'hidra') && g.vit > 70 && g.t.length < Math.PI * g.r * g.r * 1.9) {
    const to = g.kind === 'ancestral' ? B.MAGIC : B.SWAMP, soft: number[] = g.kind === 'ancestral' ? [B.FOREST, B.PLAINS, B.STEPPE, B.TAIGA, B.SAVANNA, B.HILLS, B.JUNGLE, B.SWAMP] : [B.PLAINS, B.FOREST, B.SAVANNA]; let n = 0;
    for (let k = 0; k < 14 && n < (g.kind === 'ancestral' ? 2 : 1); k++) { const i = rng.pick(g.t), x = (i % w.w) + rng.range(-1, 1), y = ((i / w.w) | 0) + rng.range(-1, 1); if (!inMap(w, x, y)) continue; const j = sim.idx(x, y); if (holds(g, j) || !soft.includes(w.biome[j]) || w.bld[j] || w.crop[j] || w.road[j] || rng.chance(0.5)) continue; sim.setBiome(j, to); if (g.kind === 'ancestral') { w.trees[j] = Math.max(w.trees[j], 90 + rng.int(80)); w.fert[j] = Math.min(100, w.fert[j] + 12); } g.t.push(j); n++; }
    if (n && g.t.length % 60 < n) { const s = near(sim, g.x, g.y, g.r + 26); news(sim, g, `${g.name} avanza sobre las tierras vecinas${s ? ` de ${s.name}` : ''}.`, 2, { set: s?.id }); }
  }
  if (g.kind === 'espejismos' && m % 12 === g.id % 12) { const old = g.spot; oasis(sim, g, rng); if (old && old !== g.spot) note(sim, g, 'El oasis amanece en otro lado.'); }
  if (g.kind === 'abismo') for (const i of g.t) if (w.fish[i] < 200) w.fish[i] = Math.min(255, w.fish[i] + 6); if (g.kind === 'titanes') for (const i of g.t) if (w.grass[i] < 230) w.grass[i] = Math.min(255, w.grass[i] + 8);
  if (g.kind === 'grifos' && g.vit > 60 && g.lord && rng.chance(0.02) && sim.st.creatures.filter((c) => c.sp === M.grifo && cheb(c.hx, c.hy, g.x, g.y) <= g.r + 3).length < 4) { const i = rng.pick(g.t); spawnCreature(sim, M.grifo, i % w.w, (i / w.w) | 0, { quiet: true }); note(sim, g, 'Un pichón deja el nido.'); }
}
/** Qué decide hacer su criatura: dormir, enojarse, tratar o cumplir lo tratado. */
function stance(sim: Sim, g: Region, d: RegionDef, c: Creature, m: number): void {
  const { rng } = sim, sg = c.saga!, mood = MOODS[sg.mood], good = MYTHS[c.sp].good; let worst = 0, wv = 0; for (const k in g.harm) if (g.harm[k] > wv) { wv = g.harm[k]; worst = +k; }
  for (const k of g.known) { const o = sim.king(k); if (!o || o.dead) continue; const t = tie(c, k), h = g.harm[k] ?? 0; t.v = Math.max(-100, Math.min(100, t.v + (h > 6 ? -h * 0.12 : 0.25 * mood.deal))); if (t.deal && h > 14 * mood.patience) { const was = t.deal; t.deal = ''; t.v -= 30; sg.rep -= 6; mark(sim, c, `Rompe su ${was} con ${o.name}.`); news(sim, g, `${c.name} da por roto su ${was} con ${o.name}: le dañaron ${g.name}.`, 3, { k: [k] }); } }
  const limit = 24 * mood.patience; if (!sg.awake && (wv > limit || (!good && (c.hunger ?? 0) > 82) || (g.vit < 45 && wv > 6))) {
    sg.awake = true; const why = wv > limit * 0.5 ? `por lo que ${sim.king(worst)?.name ?? 'la gente'} hizo en sus tierras` : 'con hambre'; mark(sim, c, `Despierta ${why}.`); news(sim, g, `${up(mythName(c))}, despierta ${why}.`, 4, { k: worst ? [worst] : [] }); sim.fx.push({ k: 'temblor', x: c.x, y: c.y, r: 5 });
  }
  if (sg.awake && c.goal === 'ronda') {
    if (wv < limit * 0.4 && (good || (c.hunger ?? 0) < 45)) { sg.awake = false; mark(sim, c, 'Vuelve a dormirse.'); note(sim, g, `${c.name} vuelve a dormirse.`); }
    else if (worst && !can(c.sp, 'mar') && rng.chance(0.14 + 0.2 * mood.fury)) { const t = sim.livingSetts(worst).filter((s) => cheb(s.x, s.y, g.x, g.y) < 60).sort((a, b) => cheb(a.x, a.y, g.x, g.y) - cheb(b.x, b.y, g.x, g.y))[0]; if (t) { c.goal = 'ataque'; c.aim = t.id; c.until = sim.tick + 100; g.harm[worst] *= 0.45; mark(sim, c, `Marcha contra ${t.name}.`); news(sim, g, `${c.name} sale de ${g.name} rumbo a ${t.name} a cobrarse el daño.`, 4, { set: t.id, k: [worst] }); } }
  }
  // Una vez por año, con cada reino que la conoce, quizá haya trato. Depende de su carácter y de lo que recibió.
  if (m % 12 !== c.id % 12) return;
  for (const k of g.known) {
    const o = sim.king(k), t = tie(c, k), s = o && sim.livingSetts(k).filter((q) => cheb(q.x, q.y, g.x, g.y) < g.r + 34).sort((a, b) => cheb(a.x, a.y, g.x, g.y) - cheb(b.x, b.y, g.x, g.y))[0]; if (!o || !s) { if (t.deal) { t.deal = ''; } continue; }
    if (t.deal === 'comercio') trade(sim, g, d, c, o, s); if (t.deal || sg.awake || sim.setts.get(s.id)?.dead) continue;
    if (t.v > 14 && good && rng.chance(0.3 * mood.deal)) { t.deal = 'pacto'; t.since = sim.tick; sg.rep += 10; mark(sim, c, `Pacta con ${o.name}.`); news(sim, g, `${c.name} y ${o.name} hacen un pacto: nadie toca ${g.name}, y nadie toca ${s.name} mientras ella mire.`.replace('ella', MYTHS[c.sp].fem ? 'ella' : 'él'), 4, { set: s.id, k: [k] }); }
    else if (t.v > 4 && s.stock[R.FOOD] > s.pop * 3 && g.stock >= 1 && rng.chance(0.22 * mood.deal)) { t.deal = 'comercio'; t.since = sim.tick; sg.rep += 5; mark(sim, c, `Acepta comerciar con ${s.name}.`); news(sim, g, `${c.name} acepta cambiar con ${s.name} comida por ${low(d.res.n)}.`, 3, { set: s.id, k: [k] }); trade(sim, g, d, c, o, s); }
  }
}
/** Un cambio al año, con lo que cada parte tiene de verdad: víveres del pueblo por una pieza de la región. */
function trade(sim: Sim, g: Region, d: RegionDef, c: Creature, k: Kingdom, s: Settlement): void {
  const need = Math.max(20, s.pop * 0.6), ruler = sim.person(k.ruler); if (g.stock < 1 || !ruler || ruler.dead || s.stock[R.FOOD] < need * 2) return; take(s, R.FOOD, need); c.hunger = 0; g.stock--; g.taken++; const it = make(sim, d.res, `De ${g.name}`, 0.6); it.hist.push(`Cambiada a ${c.name} por víveres de ${s.name}`); give(sim, ruler, it, 'Lo recibió en un trato'); note(sim, g, `${s.name} entrega ${Math.round(need)} de comida y recibe ${low(d.res.n)}.`); tie(c, k.id).v += 2;
}
/** Murió su criatura: el territorio queda, sin dueña. */
function fallen(sim: Sim, g: Region, d: RegionDef): void {
  g.lord = 0; g.state = 'huerfana'; const s = near(sim, g.x, g.y, 60); news(sim, g, `${g.name} queda sin ${MYTHS[M[d.lord]].fem ? 'dueña' : 'dueño'}. ${d.id === 'ancestral' ? 'El monte ya no se defiende solo.' : d.id === 'hidra' || d.id === 'dragon' ? 'Los pueblos cercanos respiran, y miran sus riquezas.' : 'Nadie sabe quién ocupará su lugar.'}`, 4, { set: s?.id });
  for (const c of sim.st.creatures) if (c.hp > 0 && d.kin.includes(MYTHS[c.sp].id) && cheb(c.hx, c.hy, g.x, g.y) <= g.r + 2 && sim.rng.chance(0.5)) { c.goal = 'huida'; c.until = sim.tick + 60; }
}
/** Años después, si la región sigue sana, alguien ocupa el lugar vacío. */
function heir(sim: Sim, g: Region, d: RegionDef): void {
  const last = [...g.log].reverse().find((l) => /queda sin|pierde/.test(l.s))?.t ?? g.born; if (sim.st.off.includes('criaturas') || g.vit < 60 || sim.tick - last < TPY * 8 || !sim.rng.chance(0.01)) return; crownLord(sim, g, { ...d, kin: [] }, sim.rng as never); const c = lordOf(sim, g); if (!c) return; c.saga!.age = 1 + sim.rng.int(30); c.saga!.past = `Llegó joven a ${g.name}, cuando el lugar llevaba años vacío.`; g.state = 'viva'; const one = `${MYTHS[c.sp].fem ? 'Una joven' : 'Un joven'} ${MYTHS[c.sp].name.toLowerCase()}`; news(sim, g, `${one}, ${c.name}, ocupa ${g.name}.`, 3);
}
/** Cambios de estado: herida, perdida o de vuelta a lo que era. */
function turn(sim: Sim, g: Region, d: RegionDef, c: Creature | undefined): void {
  let worst = 0, wv = 0; for (const k in g.harm) if (g.harm[k] > wv) { wv = g.harm[k]; worst = +k; } const who = sim.king(worst)?.name;
  if (g.state !== 'perdida' && g.vit < 32) { g.state = 'perdida'; g.stock = 0; if (c) { mark(sim, c, `Pierde ${g.name}.`); c.saga!.awake = true; c.saga!.rep -= 20; } news(sim, g, `${g.name} pierde lo que ${d.fem ? 'la' : 'lo'} hacía ${d.fem ? 'única' : 'único'}${who ? `: ${who} se quedó con su tierra` : ''}. ${c ? `${c.name} ya no tiene dónde volver.` : 'Queda el nombre.'}`, 4, { k: worst ? [worst] : [] }); }
  else if (g.state === 'viva' && g.vit < 66) { g.state = 'herida'; news(sim, g, `${g.name} se achica${who ? ` bajo las obras de ${who}` : ''}.`, 2, { k: worst ? [worst] : [] }); }
  else if (g.state === 'herida' && g.vit > 80) { g.state = c ? 'viva' : 'huerfana'; news(sim, g, `${g.name} se recupera.`, 2); } else if (g.state === 'perdida' && g.vit > 62) { g.state = c ? 'viva' : 'huerfana'; news(sim, g, `${g.name} renace donde ya nadie ${d.fem ? 'la' : 'lo'} esperaba.`, 3); }
}
function claimOf(sim: Sim, g: Region, own: Record<number, number>, c: Creature | undefined): void {
  const top = Object.entries(own).sort((a, b) => b[1] - a[1])[0], k = top && top[1] > g.t.length * 0.35 && (!c || dealt(c, +top[0])) ? +top[0] : 0; if (g.claim && !sim.king(g.claim)) g.claim = 0; if (k && k !== g.claim) { const o = sim.king(k)!; g.claim = k; o.legit = Math.min(100, o.legit + 3); news(sim, g, `${o.name} proclama suya ${g.name}.`, 3, { k: [k] }); } else if (g.claim && (own[g.claim] ?? 0) < g.t.length * 0.2) { note(sim, g, `${sim.king(g.claim)?.name ?? 'Su reino'} deja de dominarla.`); g.claim = 0; }
}

// ------------------------------------------------------------------ expediciones
/** Fuerza del grupo frente al lugar: preparación, saber y armas contra peligro y clima. */
export function chances(sim: Sim, men: Person[], g: Region, prep = 0): number {
  const n = Math.max(1, men.length), k = sim.kingOf(men[0])?.id ?? 0, T = tempNow(sim, sim.idx(g.x, g.y)), wit = Math.max(...men.map((p) => (sk(p, 'exploracion') + sk(p, 'supervivencia') + p.skills[S.LORE]) / 3)), arm = men.reduce((a, p) => a + p.skills[S.COMBAT] + p.weapon * 12 + (p.magic ? p.gift * 0.5 : 0), 0) / n;
  return Math.max(0.06, Math.min(0.92, 0.42 + wit / 160 + arm / 330 + Math.min(6, n) * 0.025 + prep * 0.5 - perilOf(sim, g, k) * 0.055 - (T > 36 || T < -8 ? 0.1 : 0)));
}
/** Volver sin nada no es noticia: el primero se anota como hecho menor y los que siguen, durante cinco años, se suman a esa línea. */
function idle(sim: Sim, g: Region, who: string, set: number, lead: Person): void {
  note(sim, g, `${who} se vuelven con las manos vacías.`); const q = g.idle, e = q && sim.tick - q.t < TPY * 5 ? sim.st.events.findLast((v) => v.id === q.ev) : undefined;
  if (q && e) { q.n++; e.s = `${q.n} partidas vuelven de ${g.name} con las manos vacías.`; if (!e.who.includes(lead.id) && e.who.length < 6) e.who.push(lead.id); return; }
  g.idle = { ev: sim.log('criatura', `${who} se vuelven de ${g.name} con las manos vacías.`, 1, { x: g.x, y: g.y, set, who: [lead.id] }).id, t: sim.tick, n: 1 };
}
/** Cuánto le interesa a una partida volver a una región: nada si se sabe agotada o si fue hace poco, y cada vez menos con cada viaje. */
export function lure(sim: Sim, g: Region, a: Party): number { if ((g.dry ?? 0) > sim.tick) return 0; const b = a.been?.[g.id]; return !b ? 1 : sim.tick - b[0] < TPY * 6 ? 0 : 1 / (1 + b[1] * 1.5); }
/** Llega una partida. Puede volver con algo único, con las manos vacías o no volver. */
export function visit(sim: Sim, a: Party, men: Person[], lead: Person): void {
  const g = sim.st.regions.find((q) => q.id === a.aim), { rng } = sim; if (!g) { home(sim, a); return; } const d = RDEF[g.kind], s = sim.sett(a.from), k = sim.kingOf(lead), c = lordOf(sim, g), kk = contract(sim, a.job), odds = chances(sim, men, g, a.plan?.prep ?? 0), roll = rng.next(), band = low(a.name), first = !g.visits; g.visits++; (a.been ??= {})[g.id] = [sim.tick, (a.been[g.id]?.[1] ?? 0) + 1]; discover(sim, g, k, `${a.name} dan`, s?.id); if (c && k) c.saga!.ties[k.id] ??= { v: 0, deal: '', since: 0 };
  if (roll < odds) {
    const got = g.stock >= 1; if (got) { g.stock--; g.taken++; const it = make(sim, d.res, `De ${g.name}`, 0.8 + odds); it.hist.push(`Traída por ${band}`); (a.stash ??= []).push(it); if (k) { g.harm[k.id] = (g.harm[k.id] ?? 0) + 2; } } if (kk?.kind === 'region' && kk.aim === g.id) win(sim, a, kk);
    const n = (d.id === 'espejismos' ? 34 : 12) + lead.skills[S.LORE] * 0.15; if (k) { k.know += n; k.knowTotal += n; } if (c && k && lead.pers[P.AGR] < 60) tie(c, k.id).v += 7 * MOODS[c.saga!.mood].deal; a.fame += d.danger; for (const p of men) { p.fame += d.danger * 0.8; sim.bio(p, `Volvió de ${g.name}.`); }
    // Es noticia ser los primeros, o traer lo que nadie veía desde hacía una generación. Lo demás queda como hecho corriente.
    const rare = got && (!g.found || sim.tick - g.found > TPY * 20); if (got) g.found = sim.tick; if (g.stock < 1) g.dry = Math.max(g.dry ?? 0, sim.tick + TPY * 8);
    if (got || first) news(sim, g, `${a.name} entran en ${g.name} y salen con ${got ? low(d.res.n) : 'mapas y relatos, pero nada que vender'}.`, first || rare ? 3 : 2, { set: s?.id, who: [lead.id], k: k ? [k.id] : [] }); else idle(sim, g, a.name, s?.id ?? 0, lead);
  } else if (roll < odds + 0.32) { mishap(sim, a, men, lead); a.food *= 0.6; for (const p of men) if (rng.chance(0.4)) hurt(sim, p, 8 + rng.int(14), `los peligros de ${g.name}`); if (first) news(sim, g, `${a.name} pisan ${g.name} por primera vez y se vuelven con las manos vacías.`, 3, { set: s?.id, who: [lead.id] }); else idle(sim, g, a.name, s?.id ?? 0, lead); }
  else {
    const hard = perilOf(sim, g, k?.id ?? 0); let dead = 0; for (const p of men) if (rng.chance(0.65)) { injure(sim, p, 20 + hard * 3, d.id === 'volcan' || d.id === 'dragon' ? 'quemadura' : 'golpe', `la expedición a ${g.name}`); hurt(sim, p, (20 + hard * 7) * rng.float(0.4, 1.2), `la expedición a ${g.name}`); if (p.dead) dead++; } g.dead += dead;
    if (c && rng.chance(0.4)) { c.saga!.awake = true; if (k) g.harm[k.id] = (g.harm[k.id] ?? 0) + 10; mark(sim, c, `${a.name} la molestan.`.replace('la', MYTHS[c.sp].fem ? 'la' : 'lo')); } news(sim, g, `${g.name} castiga a ${band}: ${dead ? `${dead === men.length ? 'no vuelve nadie' : `quedan allá ${dead} de ${men.length}`}` : 'escapan heridos'}.`, dead ? 3 : 2, { set: s?.id, who: [lead.id] });
  }
  home(sim, a);
}
/** Barcos que pasan por la fosa: con suerte y mar en calma, alguno sube una perla. */
export function abyssDay(sim: Sim): void {
  for (const g of sim.st.regions) { if (g.kind !== 'abismo' || (sim.tick + g.id) % 10) continue; const c = lordOf(sim, g); for (const o of sim.st.ships) { if (!o.out || !o.use || !holds(g, sim.idx(Math.round(o.x), Math.round(o.y)))) continue; const s = sim.sett(o.set), k = s && sim.king(s.kingdom); g.visits++; discover(sim, g, k, `La tripulación del «${o.name}»`, s?.id); if (g.stock < 1 || c?.saga?.awake || !sim.rng.chance(0.05)) continue; let p: Person | undefined; sim.pgrid.near(o.x, o.y, 1.6, (q) => { if (!p && !q.dead) p = q; }); if (!p) continue; g.stock--; g.taken++; give(sim, p, make(sim, RDEF.abismo.res, `De ${g.name}`, 0.5), 'La subió en sus redes'); news(sim, g, `${fullName(p)} sube de ${g.name} una perla que nadie sabe tasar.`, 2, { set: s?.id, who: [p.id] }); } }
}
/** Rumbo a dónde entrar caminando, o -1 si no se llega por tierra desde ahí. */
export function gate(sim: Sim, g: Region, from: number): number { const reg = sim.regions(), here = reg[from], fx = from % sim.w.w, fy = (from / sim.w.w) | 0; let b = -1, bd = 1e9; for (const i of g.t) { if (reg[i] !== here || !walkable(sim.w.biome[i]) || isSalt(sim.w.biome[i])) continue; const D = cheb(i % sim.w.w, (i / sim.w.w) | 0, fx, fy); if (D < bd) { bd = D; b = i; } } return b; }
