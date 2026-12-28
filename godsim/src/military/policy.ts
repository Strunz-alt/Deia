import { TPY } from '../core/calendar';
import { foodYears } from '../economy/labor';
import { hasBuilding } from '../economy/buildings';
import { fullName } from '../entities/life';
import { prose } from '../history/prose';
import { has } from '../law/legal';
import { led } from '../player/me';
import { power } from '../politics/diplomacy';
import { general } from '../politics/command';
import { guards } from '../politics/line';
import { sealed } from '../politics/ring';
import { hasTech } from '../politics/tech';
import { retreat } from '../politics/war';
import { yieldGates } from '../siege/walls';
import type { Sim } from '../sim/sim';
import { R, type Army, type Kingdom, type Settlement, type War } from '../sim/state';
import { TAL, skillOf, talents, temper } from './leaders';
import { NEEDS, WAYS, type Way } from './tables';
import { clamp, docOf } from './units';

/**
 * Cómo piensa ganar la guerra cada reino. Se decide con lo que se cree saber (la fuerza ajena se estima, y mal si nadie la fue a mirar),
 * se revisa cada medio año y se abandona si no da resultado.
 */
const mine = (sim: Sim, k: Kingdom): War | undefined => sim.st.wars.find((w) => !w.end && (w.a.includes(k.id) || w.d.includes(k.id)));
/** Marcador de la guerra visto desde un reino. */
export const tideOf = (w: War, k: Kingdom): number => (w.a.includes(k.id) ? w.score : -w.score);
export function weigh(sim: Sim, k: Kingdom, w: War): [Way, number, string][] {
  const g = general(sim, k) ?? sim.person(k.ruler), T = g ? talents(sim, g) : [], t = g ? temper(g) : [], q = (l: number[], i: number) => l[i] ?? 40, wit = g ? skillOf(sim, g) / 100 : 0.3, foes = w.a.includes(k.id) ? w.d : w.a, off = 1 + sim.rng.bell() * (1 - q(T, TAL.REC) / 110) * 0.6, them = foes.reduce((n, id) => { const o = sim.king(id); return n + (o && !o.dead ? power(sim, o) : 0); }, 0) * off, r = power(sim, k) / Math.max(1, them), setts = sim.livingSetts(k.id), fy = setts.reduce((n, s) => n + foodYears(s), 0) / Math.max(1, setts.length), d = docOf(k).id, tide = tideOf(w, k), walls = setts.filter((s) => s.walls > 0).length / Math.max(1, setts.length), foeWalls = sim.st.settlements.filter((s) => !s.dead && foes.includes(s.kingdom)), fw = foeWalls.filter((s) => s.walls > 0).length / Math.max(1, foeWalls.length), wood = setts.filter((s) => sim.w.trees[sim.idx(Math.min(sim.w.w - 1, s.x + 8), s.y)] > 60 || sim.w.trees[sim.idx(Math.max(0, s.x - 8), s.y)] > 60).length / Math.max(1, setts.length), inv = sim.st.armies.some((a) => foes.includes(a.kingdom) && a.state !== 'retirada' && setts.some((s) => { const p = sim.person(a.general); return !!p && Math.hypot(p.x - s.x, p.y - s.y) < 30; })), att = w.a[0] === k.id ? 0.12 : 0;
  const l: [Way, number, string][] = [
    ['ofensiva', 0.35 + Math.min(0.4, (r - 1) * 0.4) + att + (q(t, 4) - 50) / 260 + (fy > 1 ? 0.08 : -0.12) - fw * 0.1 + (k.mil.bent === 'ataque' ? 0.2 : 0), r > 1.2 ? 'se creen bastante más fuertes' : 'prefieren pelear en tierra ajena'], ['defensiva', 0.3 + Math.min(0.35, (1 - r) * 0.4) + walls * 0.15 - att + (q(t, 1) - 50) / 260 + (k.mil.bent === 'defensa' ? 0.25 : 0), walls ? 'confían en sus murallas' : 'no quieren arriesgar la poca gente que tienen'],
    ['desgaste', 0.22 + (fy > 2 ? 0.14 : 0) + (r > 0.7 && r < 1.2 ? 0.1 : 0) + (q(t, 5) - 50) / 220 - k.exhaustion / 250, 'tienen más comida que apuro'], ['maniobra', 0.05 + wit * 0.45 + (d === 'estepa' ? 0.2 : 0) + (q(T, TAL.REC) - 40) / 300, `${g ? fullName(g) : 'quien manda'} sabe mover gente`],
    ['guerrilla', 0.1 + Math.min(0.4, (1 - r) * 0.55) + wood * 0.12 + (d === 'guerrilla' ? 0.4 : d === 'tribal' ? 0.06 : 0) - (r > 1.3 ? 0.2 : 0), 'de frente no pueden ganar'], ['profundidad', 0.08 + Math.min(0.25, (1 - r) * 0.35) + (setts.length > 3 ? 0.14 : -0.2) + (inv ? 0.12 : 0) + (q(T, TAL.PLA) - 45) / 300, 'tienen tierra para ceder y tiempo para golpear'],
    // Quemar lo propio es de quien no ve otra salida y no se detiene a pensar en los suyos.
    ['arrasada', inv && setts.length > 1 ? -0.1 + Math.min(0.35, (1 - r) * 0.5) + (tide < -20 ? 0.15 : 0) + (q(t, 6) - 50) / 160 - (has(k, 'derecho_guerra') ? 0.2 : 0) : -1, 'no encuentran otra forma de pararlos'], ['bloqueo', 0.05 + fw * 0.28 + (fy > 1.5 ? 0.1 : -0.15) + Math.min(0.15, (r - 1) * 0.2) + (hasTech(k, 'armada') && foeWalls.some((s) => hasBuilding(sim, s, 'puerto')) ? 0.12 : 0) + (q(T, TAL.PLA) - 50) / 250, 'las murallas enemigas saldrían demasiado caras'],
  ];
  for (const e of l) if (e[1] > -1) { const m = k.mil.book[`w:${e[0]}`]; e[1] += sim.rng.bell() * 0.12 * (1.2 - wit) + (m && m[0] >= 2 ? (m[1] / m[0] - 0.5) * 0.5 : 0) - (k.mil.war?.way === e[0] ? Math.min(0.3, Math.max(0, -tide - 20) / 150) : 0); } return l.sort((a, b) => b[1] - a[1]);
}
const mark = (sim: Sim, k: Kingdom, s: string): void => { k.mil.hist.push({ t: sim.tick, s: prose(s) }); if (k.mil.hist.length > 60) k.mil.hist.shift(); };
export function setWay(sim: Sim, k: Kingdom, way: Way, why: string, fix = false): void { const w = mine(sim, k); k.mil.war = { way, t: sim.tick, why, score: w ? tideOf(w, k) : 0, ...(fix ? { fix } : {}) }; mark(sim, k, `Estrategia de guerra: ${WAYS[way].name.toLowerCase()}, porque ${why}.`); }
/** Mensual: elige estrategia al empezar la guerra, la revisa y aplica lo que cuesta. */
export function policyMonth(sim: Sim, k: Kingdom): void {
  const w = mine(sim, k), now = k.mil.war; if (!w) { if (now) { judge(k, now.way, 0); k.mil.war = null; } return; }
  if (!now) { const [way, , why] = weigh(sim, k, w)[0]; setWay(sim, k, way, why); sim.log('guerra', `${k.name} encara la guerra con una estrategia: ${WAYS[way].name.toLowerCase()}. Es porque ${why}.`, 1, { k: [k.id], set: k.capital, th: `g${w.id}` }); return; }
  if (now.way === 'arrasada') scorch(sim, k, w);
  if (now.fix || sim.tick - now.t < TPY * 0.6) return; const tide = tideOf(w, k), slid = tide < now.score - 12, l = weigh(sim, k, w), cur = l.find((q) => q[0] === now.way)![1] + (slid ? -0.22 : tide > now.score + 8 ? 0.2 : 0.08);
  if (l[0][0] !== now.way && l[0][1] > cur) { judge(k, now.way, slid ? -1 : 0); setWay(sim, k, l[0][0], slid ? `la anterior (${WAYS[now.way].name.toLowerCase()}) sólo trajo pérdidas` : l[0][2]); sim.log('guerra', `${k.name} cambia de estrategia: de ${WAYS[now.way].name.toLowerCase()} a ${WAYS[l[0][0]].name.toLowerCase()}${slid ? ', después de meses de perder terreno' : ''}.`, 2, { k: [k.id], set: k.capital, th: `g${w.id}` }); } else { if (tide > now.score + 8 || slid) judge(k, now.way, slid ? -1 : 1); now.t = sim.tick; now.score = tide; }
}
function judge(k: Kingdom, way: Way, v: -1 | 0 | 1): void { if (!v) return; const m = (k.mil.book[`w:${way}`] ??= [0, 0]); m[0]++; if (v > 0) m[1]++; }
/** Los campos que el invasor iba a comerse arden antes de que llegue. Es comida propia: la pagan los vecinos, y no la olvidan. */
export function scorch(sim: Sim, k: Kingdom, w: War): number {
  const foes = w.a.includes(k.id) ? w.d : w.a; let n = 0; for (const s of sim.livingSetts(k.id)) {
    const a = sim.st.armies.find((q) => foes.includes(q.kingdom) && (q.state === 'marcha' || q.state === 'asedio') && !!sim.person(q.general) && Math.hypot(sim.person(q.general)!.x - s.x, sim.person(q.general)!.y - s.y) < 26); if (!a) continue; let c = 0;
    for (const i of s.fields) if (sim.w.crop[i] > 20) { sim.w.crop[i] = 1; sim.touch(i); c++; } if (!c) continue; n += c; s.loyalty = clamp(s.loyalty - 7); k.legit = clamp(k.legit - 1.5); for (const p of sim.mem(s.id)) if (!p.dead && p.job === 'agricultor') { p.loyal = clamp(p.loyal - 6); p.happy = clamp(p.happy - 10); }
    sim.log('guerra', `${k.name} quema los campos de ${s.name} para que la hueste de ${sim.king(a.kingdom)?.name ?? 'los invasores'} no tenga qué comer. Los vecinos miran arder ${c} ${c === 1 ? 'parcela' : 'parcelas'} suyas.`, 3, { set: s.id, k: [k.id, a.kingdom] });
  } return n;
}
/** Cuánta gente sale, cuánta queda y cuántas huestes a la vez pide la estrategia en curso. */
export const wayOf = (k: Kingdom): { out: number; stay: number; hosts: number; raid?: number } => (k.mil.war ? WAYS[k.mil.war.way] : { out: 1, stay: 1, hosts: 2 });
/** Cuánto le falta a un reino para una maniobra, en palabras; '' si la domina. */
export function planLack(sim: Sim, a: Army, p: string): string { const q = NEEDS[p as keyof typeof NEEDS], g = sim.person(a.general); if (!q || !g) return ''; const l = sim.st.units.filter((u) => u.army === a.id && !u.kind), disc = l.reduce((n, u) => n + u.disc, 0) / Math.max(1, l.length), out: string[] = []; if (skillOf(sim, g) < q.wit) out.push('le queda grande a quien manda'); if (disc < q.disc) out.push('a la tropa le falta instrucción'); if (l.length < q.units) out.push(`pide ${q.units} unidades`); return out.join(' y '); }

/**
 * Parlamento ante una plaza sitiada, cada cinco días: rescate por irse o puertas abiertas a cambio de que no haya saqueo.
 * El miedo compara a los sitiadores con quienes subirían al muro: la guardia y más vecinos cuanto más leal es la plaza.
 * Acepta quien tiene más miedo que esperanza, y le cree a quien tiene fama de cumplir. Devuelve true si el sitio terminó.
 */
export function parley(sim: Sim, a: Army, t: Settlement): boolean {
  if (sim.tick % 5 !== a.id % 5 || led(sim, a) || a.mercy || sim.tick - a.since < 12) return false; const k = sim.king(a.kingdom), o = sim.king(t.kingdom), g = sim.person(a.general); if (!k || !o || !g) return false; const T = temper(g), fear = a.men.length / Math.max(2, guards(sim, t).length + t.adults * (0.12 + t.loyalty * 0.002)), hope = (t.loyalty - 50) / 100 + (sealed(sim, t) ? 0.35 : 0) + Math.min(0.4, foodYears(t) * 0.5) + (sim.st.armies.some((q) => q.aid === t.id) ? 0.5 : 0) + (t.id === o.capital ? 0.3 : 0);
  const p = Math.min(0.2, (fear - 1.2) * 0.05 - hope * 0.1) + (T[9] - 50) / 700 - (T[6] - 50) / 500; if (p <= 0 || !sim.rng.chance(p)) return false; const gold = t.fisc[R.GOLD] + o.treasury * 0.2, grain = Math.min(t.stock[R.FOOD] * 0.3, a.men.length * 3);
  if (sim.rng.chance(0.4 + (a.morale < 45 ? 0.3 : 0) + (a.goal === 'correria' ? 0.3 : 0)) && gold + grain * 0.1 > a.men.length * 0.15) { t.fisc[R.GOLD] = 0; o.treasury *= 0.8; k.treasury += gold; t.stock[R.FOOD] -= grain; a.food += grain; t.loyalty = clamp(t.loyalty - 5); sim.log('tratado', `${t.name} paga para que la hueste de ${k.name} levante el sitio: ${Math.round(gold)} de oro y ${Math.round(grain)} raciones.`, 3, { set: t.id, k: [k.id, o.id], who: [g.id] }); a.orderly = true; retreat(sim, a, ''); return true; }
  a.mercy = 1; yieldGates(sim, t); for (const q of guards(sim, t)) if (q.job !== 'soldado') q.task = null; sim.log('tratado', `${t.name} negocia su rendición con ${fullName(g)}: abre las puertas y a cambio no habrá saqueo.`, 3, { set: t.id, k: [k.id, o.id], who: [g.id] }); return true;
}
