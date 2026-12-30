import { manual } from '../player/me';
import { force } from '../entities/gear';
import { TPY } from '../core/calendar';
import { fullName, hurt, kill } from '../entities/life';
import { charisma, civilWar, coup, crown, setGov } from '../politics/kingdom';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { P, S, type Government, type Kingdom, type Person } from '../sim/state';
import { LAW, type Ctx } from './catalog';
import { openCase, watch } from './crime';
import { factionOf } from './factions';
import { ballot, electors, membersOf } from './institutions';
import { banish } from './justice';
import { allowed, cash, eligible, enact, fact, has, repeal } from './legal';
import { propose } from './reform';
import type { Faction } from './types';

/** Regla que decide quién gobierna. */
export const ruleOf = (k: Kingdom): 'hered' | 'elect' | 'imperial' => (has(k, 'suc_hered') ? 'hered' : has(k, 'suc_imperial') ? 'imperial' : has(k, 'suc_elect') ? 'elect' : k.gov === 'monarquia' || k.gov === 'imperio' || k.gov === 'tribu' ? 'hered' : 'elect');
/** Elección con votos contados. `out`: quien no puede presentarse. */
export function elect(sim: Sim, k: Kingdom, out = 0): Person | undefined {
  const all = sim.livingSetts(k.id).flatMap((s) => sim.mem(s.id)).filter((p) => eligible(sim, p) && p.id !== out && !p.army), rich = k.gov === 'oligarquia', priest = k.gov === 'teocracia', sc = (p: Person) => (rich ? cash(p) * 2 + (sim.landed.get(p.id) ?? 0) * 12 + p.skills[S.TRADE] * 0.5 : charisma(p)) + - p.record * 25 + (priest ? (p.job === 'sacerdote' ? 200 : 0) + p.pers[P.PIE] : 0);
  if (!all.length) return; const c = all.sort((a, b) => sc(b) - sc(a) || a.id - b.id).slice(0, 3); let who = 'la ciudadanía', v: Person[] = [];
  if (priest) { v = membersOf(sim, k, 'sacerdotes'); who = 'el sacerdocio'; } if (v.length < 3 && has(k, 'asamblea')) { v = electors(sim, k); who = 'la asamblea'; } if (v.length < 3 && has(k, 'senado')) { v = membersOf(sim, k, 'senado'); who = 'el Senado'; } if (v.length < 3 && has(k, 'consejo_ancianos')) { v = membersOf(sim, k, 'ancianos'); who = 'el consejo de ancianos'; } if (v.length < 3) { v = electors(sim, k); who = 'la ciudadanía'; }
  if (!v.length) return c[0]; const n = ballot(sim, k, c, v), top = Math.max(...n), w = c[n.indexOf(top)]; fact(sim, k, 'gobierno', `${who[0].toUpperCase() + who.slice(1)} elige a ${fullName(w)}: ${c.map((p, i) => `${fullName(p)}, ${n[i]} ${n[i] === 1 ? 'voto' : 'votos'}`).join('; ')}.`); return w;
}
/** Sucesor designado en vida por quien gobierna. */
export function designate(sim: Sim, k: Kingdom): Person | undefined { const r = sim.person(k.ruler); if (!r) return; let b: Person | undefined, bs = -1e9; for (const s of sim.livingSetts(k.id)) for (const p of sim.mem(s.id)) { if (p === r || !eligible(sim, p)) continue; const v = charisma(p) + p.skills[S.LEAD] * 0.6 + p.loyal * 0.5 + (r.rel.find((q) => q.id === p.id)?.v ?? 0) * 0.6 + (r.children.includes(p.id) ? 35 : 0); if (v > bs) { bs = v; b = p; } } return b; }
export function termsMonth(sim: Sim, k: Kingdom, c: Ctx): void {
  const lg = k.legal, r = sim.person(k.ruler);
  if (has(k, 'poderes_emerg') && lg.emergency < sim.tick - 240 && (c.war || c.hungry > 20 || c.stab < 28)) { lg.emergency = sim.tick + 60; const e = sim.log('ley', `${k.name} entra en estado de emergencia: durante medio año se gobierna por decreto. Motivo: ${c.war ? 'la guerra' : c.hungry > 20 ? 'el hambre' : 'la agitación interna'}.`, 2, { k: [k.id], set: k.capital }); fact(sim, k, 'gobierno', e.s); }
  if (!has(k, 'mandato')) { lg.term = 0; return; } const years = lg.laws.find((l) => l.id === 'mandato')!.p; if (!lg.term) { lg.term = sim.tick + Math.round(years * TPY); return; }
  if (sim.tick < lg.term || lg.emergency > sim.tick || !r) return; lg.term = sim.tick + Math.round(years * TPY); const again = has(k, 'reeleccion'), w = ruleOf(k) === 'elect' ? elect(sim, k, again ? 0 : r.id) : again ? r : (lg.heirFix ? sim.person(lg.heir) : undefined) ?? designate(sim, k); if (!w) return;
  if (w === r) { sim.log('coronacion', `${fullName(r)} renueva su mandato al frente de ${k.name}.`, 1, { k: [k.id], who: [r.id], set: k.capital }); return; }
  r.title = ''; r.job = 'ninguno'; r.task = null; sim.bio(r, `Terminó su mandato en ${k.name}.`); crown(sim, k, w, 'es elegido al terminar el mandato anterior'); lg.term = sim.tick + Math.round(years * TPY);
}

// ------------------------------------------------------------------ conjuras y levantamientos
/** Un bando descontento conspira. Puede obtener lo que pide, tomar el poder, ser descubierto o ser aplastado. */
export function plotsMonth(sim: Sim, k: Kingdom, c: Ctx): void {
  const lg = k.legal, ruler = sim.person(k.ruler), { rng } = sim; if (!ruler) return; const cap = sim.sett(k.capital), eyes = cap ? watch(sim, cap) : 0;
  for (const f of lg.fac) {
    const L = sim.person(f.leader); if (f.k === 'militares' && k.mil.gen) continue; /* La tropa conspira por su cadena de mando: politics/command.ts. */ if (!L || L === ruler || f.n < 3 || manual(sim, L.id)) { f.plot = Math.max(0, f.plot - 3); continue; }
    const angry = 40 - f.support; f.plot = Math.max(0, Math.min(100, f.plot + (angry > 0 ? angry * 0.14 * (0.4 + L.pers[P.AMB] / 90) * Math.max(0.35, Math.min(1.6, f.infl * 5)) * (has(k, 'limite_const') ? 0.6 : 1) * (k.legit < 40 ? 1.4 : k.legit > 65 ? 0.6 : 1) : -2.5)));
    if (f.plot > 35 && rng.chance(0.025 * eyes * (has(k, 'del_estado') ? 1.5 : 1))) { f.plot -= 45; const s = sim.sett(L.set); if (s) openCase(sim, s, k, { crime: 'rebelion', author: L.id, suspect: L.id, ev: 52, x: L.x, y: L.y, note: 'una conjura descubierta' }); fact(sim, k, 'revuelta', `Se descubre una conjura encabezada por ${fullName(L)}.`); continue; }
    if (f.plot < 100 || sim.tick - lg.lastPlot < TPY * 3) continue; lg.lastPlot = sim.tick;
    // Primero se negocia: quien gobierna puede ceder lo que piden.
    const want = f.want && LAW[f.want]; if (want && allowed(sim, k, want) && rng.chance(0.25 + (60 - ruler.pers[P.AGR]) / 160 + (45 - k.legit) / 200)) {
      f.plot = 25; f.support = Math.min(100, f.support + 16); const e = sim.log('ley', `Ante la amenaza de un levantamiento, ${ruler.title || 'quien gobierna'} ${fullName(ruler)} negocia con ${fullName(L)}.`, 3, { k: [k.id], who: [ruler.id, L.id], set: k.capital }); fact(sim, k, 'gobierno', e.s);
      if (has(k, 'limite_const')) propose(sim, k, { law: f.want, op: 'sancion', by: L.id, fac: f.k, why: 'se prometió para evitar un levantamiento' }); else { enact(sim, k, f.want, { by: L.id, auth: 'concesión', why: 'evitar un levantamiento' }); if (f.hate && has(k, f.hate) && rng.chance(0.5)) repeal(sim, k, f.hate, 'como parte del acuerdo'); } continue;
    }
    f.plot = 20; if (f.k === 'esclavos' || f.k === 'campesinos' || f.k === 'comunes' || f.k === 'artesanos') { uprising(sim, k, f, L, ruler, c); return; }
    const setts = sim.livingSetts(k.id); if (L.set !== k.capital && setts.length >= 3 && rng.chance(0.6)) { fact(sim, k, 'revuelta', `${fullName(L)} se levanta en armas contra ${k.name}.`); civilWar(sim, k, L, setts); return; }
    coup(sim, k, ruler, L, f.k); return;
  }
}
/** Nueva forma de gobierno que instala un bando al tomar el poder. */
export function regimeOf(k: Kingdom, f: Faction['k'], p: Person): Government {
  if (k.pop < 40) return k.gov; if (f === 'militares') return 'dictadura'; if (f === 'sacerdotes') return 'teocracia'; if (f === 'comerciantes') return 'oligarquia'; if (f === 'aristocratas') return k.gov === 'monarquia' || k.gov === 'imperio' ? (p.pers[P.AMB] > 60 ? k.gov : 'oligarquia') : 'oligarquia'; if (f === 'campesinos' || f === 'comunes') return hasTech(k, 'escritura') || k.pop > 150 ? 'democracia' : 'tribu'; if (f === 'artesanos') return 'republica'; return k.gov;
}
/** Levantamiento popular: la gente que se suma y la que defiende al gobierno se enfrentan de verdad en la capital. */
export function uprising(sim: Sim, k: Kingdom, f: Faction, L: Person, ruler: Person, c: Ctx): void {
  const { rng } = sim, cap = sim.sett(k.capital); if (!cap) return; const slave = f.k === 'esclavos', reb: Person[] = [], def: Person[] = [];
  for (const p of sim.mem(cap.id)) { if (p.dead || !sim.adult(p) || p.army || p.exp || p.jail > sim.tick || p.hp < 40 || p === ruler) continue; const arm = p.job === 'soldado' || p.job === 'guardia'; if (arm) { if (!slave && p.loyal < 36) reb.push(p); else def.push(p); } else if (slave ? p.master !== 0 : factionOf(sim, k, p) === f.k ? p.loyal < 52 && p.pers[P.COU] > 32 : !p.master && p.loyal < 34 && p.pers[P.COU] > 45) reb.push(p); else if (!slave && p.civ === 2 && p.pers[P.COU] > 55) def.push(p); }
  if (!reb.includes(L) && L.set === cap.id && !L.army) reb.push(L); if (reb.length < 4) { f.plot = 40; return; }
  const pow = force, sum = (l: Person[]) => l.reduce((a, p) => a + pow(p), 0), A = sum(reb), D = sum(def) + 20 + k.legit * 0.4, n = Math.min(reb.length, 200), e0 = slave ? `La gente esclavizada de ${cap.name} se alza en armas, con ${fullName(L)} al frente` : `Estalla una revuelta en ${cap.name}: ${reb.length === 1 ? 'una persona sigue' : `${reb.length} personas siguen`} a ${fullName(L)}`; let fell = 0;
  for (let i = 0; i < n; i++) { const p = reb[i], q = def.length ? def[i % def.length] : undefined; if (p.dead || !q || q.dead) continue; const [w, l] = rng.chance(pow(p) / (pow(p) + pow(q))) ? [p, q] : [q, p]; if (rng.chance(0.35)) { hurt(sim, l, 25 + rng.int(35), 'una revuelta', w.id); if (l.dead) fell++; } }
  const win = rng.chance(Math.max(0.05, Math.min(0.95, A / (A + D) + (c.stab < 25 ? 0.1 : 0) - 0.05))) && !L.dead; k.legit = Math.max(0, k.legit - 8);
  if (!win) { const e = sim.log('rebelion', `${e0}. El gobierno de ${k.name} la aplasta: ${fell} muertos.`, 4, { who: [L.id, ruler.id], k: [k.id], set: cap.id }); fact(sim, k, 'revuelta', e.s); if (!L.dead) openCase(sim, cap, k, { crime: 'rebelion', author: L.id, suspect: L.id, ev: 85, x: L.x, y: L.y, note: 'encabezó una revuelta' }); let m = 0; for (const p of reb) if (!p.dead && p !== L && m < 3 && rng.chance(0.2)) { openCase(sim, cap, k, { crime: 'rebelion', author: p.id, suspect: p.id, ev: 60, x: p.x, y: p.y, note: 'participó en una revuelta' }); m++; } if (slave) for (const p of reb) if (!p.dead && p.master && rng.chance(0.25)) { p.master = 0; p.civ = 0; banish(sim, p, k, `Huyó de la esclavitud en ${k.name}.`); } return; }
  const e = sim.log('rebelion', `${e0}. ${slave ? 'La esclavitud termina' : `Cae el gobierno de ${fullName(ruler)}`} tras ${fell} muertes.`, 5, { who: [L.id, ruler.id], k: [k.id], set: cap.id }); fact(sim, k, 'revuelta', e.s);
  if (slave) { enact(sim, k, 'esclav_prohib', { by: L.id, auth: 'rebelión', why: 'la victoria de quienes eran esclavos' }); f.support = 70; return; }
  topple(sim, k, ruler, L, f, 0.35);
}
/** La revolución ganó: cambia quién gobierna y, según quién la hizo, el régimen y las leyes. Devuelve qué pasó con quien gobernaba. */
export function topple(sim: Sim, k: Kingdom, ruler: Person | undefined, L: Person, f: Faction, blood: number): string {
  const { rng } = sim; let fate = 'el trono estaba vacío';
  const gov = regimeOf(k, f.k, L); if (ruler) ruler.title = ''; k.ruler = 0; if (gov !== k.gov) setGov(sim, k, gov, 'una revolución derriba al régimen anterior'); crown(sim, k, L, 'es aclamado por la revolución'); if (ruler && !ruler.dead) { if (rng.chance(blood)) { kill(sim, ruler, 'ejecución', L.id); fate = 'muere'; } else { banish(sim, ruler, k, `La revolución ${ruler.sex ? 'lo' : 'la'} expulsó de ${k.name}.`); fate = 'marcha al exilio'; } }
  if (f.want && allowed(sim, k, LAW[f.want])) enact(sim, k, f.want, { by: L.id, auth: 'revolución' }); if (f.hate && has(k, f.hate)) repeal(sim, k, f.hate, 'por la revolución'); k.legit = 52; f.support = 75; f.plot = 0; for (const q of k.legal.fac) if (q !== f) q.plot *= 0.4;
  return fate;
}
