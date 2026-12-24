import { TPY } from '../core/calendar';
import { startFight } from '../combat/duel';
import { JOB_SKILL } from '../economy/jobs';
import { relocate } from '../economy/expansion';
import { psy } from '../entities/body';
import { fullName } from '../entities/life';
import { SPECIES } from '../entities/species';
import { openCase } from '../law/crime';
import { free } from '../law/change';
import { cash, has, isSlave, transfer } from '../law/legal';
import { transferToState } from '../law/property';
import { manual } from '../player/me';
import type { Sim } from '../sim/sim';
import { P, S, type EventType, type Drive, type Job, type Kingdom, type Memory, type Person, type Settlement } from '../sim/state';
import { landOf } from '../law/property';
import { charge, remember } from './memory';

/**
 * Metas personales. Cada adulto persigue una a la vez: nace de su carácter y de lo que recuerda, orienta decisiones que ya existen
 * (oficio, noviazgo, elecciones, mudanzas, peleas, denuncias, predicación) y termina cumplida, perdida o abandonada.
 */
export type GoalKind = 'venganza' | 'libertad' | 'volver' | 'familia' | 'proteger' | 'fortuna' | 'tierra' | 'oficio' | 'cargo' | 'trono' | 'fe' | 'saber' | 'gloria';
interface Def { icon: string; /** Con infinitivo: «vengarse de Lía». */ name: (g: Drive) => string; how: string }
export const GOALS: Record<GoalKind, Def> = {
  venganza: { icon: 'espada', name: (g) => `vengarse de ${g.an}`, how: 'Lo denuncia si puede probarlo, lo busca si se fue y, según su carácter, lo enfrenta.' }, libertad: { icon: 'candado', name: () => 'recuperar la libertad', how: 'Junta para comprarla o espera el momento de escapar.' },
  volver: { icon: 'casa', name: (g) => `volver a ${g.an}`, how: 'Se muda en cuanto allá haya paz y comida.' }, familia: { icon: 'familia', name: () => 'formar una familia', how: 'Busca pareja con más empeño.' },
  proteger: { icon: 'escudo', name: () => 'proteger a los suyos', how: 'Defiende la ciudad aunque tenga miedo y se va antes si falta comida.' }, fortuna: { icon: 'oro', name: () => 'hacer fortuna', how: 'Prefiere el comercio y los oficios que pagan.' },
  tierra: { icon: 'fertilidad', name: () => 'tener tierra propia', how: 'Ahorra y compra una parcela cuando puede.' }, oficio: { icon: 'martillo', name: (g) => `dominar el oficio de ${g.an}`, how: 'Se aferra a ese oficio hasta ser maestro.' },
  cargo: { icon: 'normas', name: () => 'llegar a un cargo', how: 'Se presenta a elecciones y hace campaña.' }, trono: { icon: 'reinos', name: (g) => `gobernar ${g.an}`, how: 'Pierde lealtad y refuerza su reclamo, si tiene uno.' },
  fe: { icon: 'credos', name: () => 'extender su fe', how: 'Predica en cada charla.' }, saber: { icon: 'libro', name: () => 'alcanzar la sabiduría', how: 'Busca los oficios de estudio.' }, gloria: { icon: 'general', name: () => 'ganar gloria en las armas', how: 'Busca las armas y aguanta más en el combate.' },
};
const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const HURT = new Set(['sangre', 'traicion', 'cautiverio', 'agravio', 'golpe', 'injusticia', 'despojo', 'enemigo', 'humillacion']), STUDY: Job[] = ['investigador', 'filósofo', 'jurista', 'médico', 'sacerdote'], RICH: Job[] = ['comerciante', 'artesano', 'herrero'];
export const goalName = (g: Drive): string => GOALS[g.k].name(g);
export const makeGoal = (k: GoalKind, t: number, a = 0, an = '', n = 0, why = ''): Drive => ({ k, t, a, an, n, why });
const posted = (sim: Sim, p: Person): boolean => { const s = sim.sett(p.set); return !!p.office || s?.mayor === p.id || !!s?.city.council.includes(p.id) || p.rank >= 3 || sim.kingOf(p)?.ruler === p.id; };
const kidsHere = (sim: Sim, p: Person): Person[] => p.children.map((c) => sim.person(c)).filter((c): c is Person => !!c && !c.dead && !sim.adult(c));
const free4 = (s: Settlement) => s.parcels.some((q) => q.o === -1);

/** El agravio que más le quema a alguien, si quien lo hizo sigue vivo. */
export function grievance(sim: Sim, p: Person): Memory | undefined { let b: Memory | undefined; for (const m of p.mem) if (HURT.has(m.k) && m.a && m.a !== p.id && sim.person(m.a) && charge(m) < -24 && (!b || charge(m) < charge(b))) b = m; return b; }
/** Lo que alguien querría hoy, con su peso y su motivo. */
export function wishes(sim: Sim, p: Person): [Drive, number][] {
  const s = sim.sett(p.set), k = sim.kingOf(p), t = sim.tick, age = sim.age(p), d = SPECIES[p.sp], out: [Drive, number][] = [], v = (id: string) => psy(p, id) - 50, put = (g: Drive, w: number) => { out.push([g, w]); }, know = (f: (m: Memory) => boolean) => p.mem.filter(f).sort((a, b) => b.w - a.w)[0]; if (!s || !k) return out;
  const bad = grievance(sim, p); if (bad) put(makeGoal('venganza', t, bad.a, bad.an, 0, bad.k === 'sangre' ? `por la muerte de ${bad.bn}` : bad.g ? 'por lo que le contaron' : 'por lo que le hizo'), -charge(bad) * 0.95 + v('orgullo') * 0.3 + (p.pers[P.AGR] - 50) * 0.4 - v('compasion') * 0.5);
  if (isSlave(p)) { put(makeGoal('libertad', t, 0, '', 0, 'nadie quiere vivir para otro'), 82); return out; }
  const home = know((m) => m.k === 'partida' && m.g === 0 && m.set !== p.set), old = home && sim.sett(home.set); if (home && old) put(makeGoal('volver', t, old.id, old.name, 0, 'extraña el lugar que dejó'), home.w * 0.7 + v('lealtad') * 0.3 - (p.happy - 50) * 0.5 - (p.spouse ? 8 : 0));
  const alone = !p.spouse || !p.children.length, lost = know((m) => (m.k === 'duelo' || m.k === 'sangre') && m.g === 0 && m.s !== 'su amigo' && m.s !== 'su amiga'); if (alone && age < d.life * 0.45) put(makeGoal('familia', t, 0, '', 0, lost ? 'no quiere quedarse sin nadie' : 'quiere una casa con gente'), 46 + v('sociabilidad') * 0.35 + (lost ? 8 : 0));
  const kids = kidsHere(sim, p), fear = know((m) => (m.k === 'hambre' || m.k === 'conquista' || m.k === 'peste' || m.k === 'desastre' || m.k === 'sangre') && m.w > 32); if (kids.length && fear) put(makeGoal('proteger', t, 0, '', kids.length, `no quiere que sus hijos pasen por ${{ hambre: 'el hambre', conquista: 'una conquista', peste: 'una peste', desastre: 'otro desastre' }[fear.k as string] ?? 'otra muerte'}`), 26 + fear.w * 0.34 + v('compasion') * 0.3);
  const poor = know((m) => (m.k === 'hambre' || m.k === 'despojo') && m.w > 25); put(makeGoal('fortuna', t, 0, '', Math.round(Math.max(30, cash(p) * 2.5)), poor ? 'juró no volver a pasar necesidad' : 'quiere vivir sin deberle a nadie'), 28 + v('codicia') * 0.75 + (poor ? 12 : 0));
  if (has(k, 'prop_privada') && s.parcels.length && !landOf(sim, p) && !(p.spouse && landOf(sim, sim.person(p.spouse) ?? p))) put(makeGoal('tierra', t, 0, '', 0, 'trabaja un campo ajeno'), 32 + v('prudencia') * 0.35 + (p.job === 'agricultor' ? 10 : 0));
  if (JOB_SKILL[p.job] !== undefined && p.job !== 'soldado' && (p.xp[p.job] ?? 0) < 1500) put(makeGoal('oficio', t, 0, p.job, 0, know((m) => m.k === 'maestro') ? 'quiere estar a la altura de quien le enseñó' : 'le gusta hacer bien lo que hace'), 32 + v('disciplina') * 0.5 + v('paciencia') * 0.2);
  if (!posted(sim, p) && p.civ) put(makeGoal('cargo', t, 0, '', 0, know((m) => m.k === 'humillacion' || m.k === 'injusticia') ? 'quiere que no lo vuelvan a pisar'.replace('lo', p.sex ? 'lo' : 'la') : 'cree que lo haría mejor'), 24 + v('ambicion') * 0.8 + (p.skills[S.LEAD] - 30) * 0.3);
  const claim = k.claims.some((c) => c.p === p.id); if (k.ruler !== p.id && (claim || (p.pers[P.AMB] > 78 && p.fame > 20))) put(makeGoal('trono', t, k.id, k.name, 0, claim ? 'cree que le corresponde' : 'no conoce un techo'), 26 + v('ambicion') * 0.7 + (claim ? 26 : 0));
  if (p.religion) put(makeGoal('fe', t, 0, '', 0, know((m) => m.k === 'milagro') ? 'vio algo que no puede callar' : 'cree que a otros les haría bien'), 18 + (p.pers[P.PIE] - 50) * 0.9 + (know((m) => m.k === 'milagro') ? 22 : 0)); if (p.skills[S.LORE] < 78) put(makeGoal('saber', t, 0, '', 0, 'le quedan demasiadas preguntas'), 22 + v('curiosidad') * 0.85 + (p.skills[S.LORE] - 25) * 0.35);
  if (age < d.life * 0.45 && !p.sick) put(makeGoal('gloria', t, 0, '', Math.round(p.fame), know((m) => m.k === 'victoria' || m.k === 'triunfo') ? 'ya probó lo que es ganar' : 'quiere que se hable de su valor'), 18 + v('valentia') * 0.6 + (p.pers[P.AGR] - 50) * 0.3 + (p.job === 'soldado' ? 14 : 0) + (know((m) => m.k === 'victoria') ? 10 : 0)); return out;
}
/** Elige meta. Queda sin ninguna quien no desea nada con fuerza suficiente. */
export function choose(sim: Sim, p: Person): void {
  const past = p.aims.at(-1); let b: Drive | null = null, bw = 40; for (const [g, w] of wishes(sim, p)) { const q = w * sim.rng.float(0.82, 1.18) - (past && past.k === g.k && !past.ok ? 14 : 0); if (q > bw) { bw = q; b = g; } } p.goal = b;
}
/** Algo grave le cambia los planes: deja lo que perseguía. */
export function provoke(sim: Sim, p: Person, m: Memory): void { if (!m.a || m.a === p.id || !HURT.has(m.k) || !sim.adult(p) || p.goal?.k === 'venganza' || isSlave(p) || manual(sim, p.id)) return; const rage = -charge(m) + (p.pers[P.AGR] - 50) * 0.5 - (psy(p, 'compasion') - 50) * 0.6; if (rage < 40 || !sim.rng.chance(rage / 130)) return; if (p.goal) archive(sim, p, false, 'lo dejó por algo más urgente'); p.goal = makeGoal('venganza', sim.tick, m.a, m.an, 0, m.k === 'sangre' ? `por la muerte de ${m.bn}` : m.g ? 'por lo que le contaron' : 'por lo que le hizo'); }

/** Cuánto le falta, de 0 a 1. Sale del estado: no se guarda. */
export function progress(sim: Sim, p: Person): number {
  const g = p.goal; if (!g) return 0;
  switch (g.k as GoalKind) {
    case 'venganza': { const q = sim.person(g.a); return !q ? 1 : q.set === p.set ? 0.5 : 0.15; } case 'libertad': return isSlave(p) ? Math.min(0.95, cash(p) / 12) : 1; case 'volver': return p.set === g.a ? 1 : p.task?.k === 'migrar' && p.task.id === g.a ? 0.6 : 0;
    case 'familia': return (p.spouse ? 0.5 : 0) + (p.children.length ? 0.5 : 0); case 'proteger': { const l = kidsHere(sim, p); return l.length ? Math.min(0.98, 1 - l.length / Math.max(1, Math.max(g.n, l.length)) + sim.age(l[l.length - 1]) / SPECIES[p.sp].adult / Math.max(1, g.n)) : 1; }
    case 'fortuna': return Math.min(1, cash(p) / Math.max(1, g.n)); case 'tierra': return landOf(sim, p) ? 1 : Math.min(0.95, cash(p) / 14); case 'oficio': return Math.min(1, (p.xp[g.an as Job] ?? 0) / 1500); case 'cargo': return posted(sim, p) ? 1 : Math.min(0.9, (p.skills[S.LEAD] + p.fame) / 140);
    case 'trono': return sim.king(g.a)?.ruler === p.id ? 1 : Math.min(0.9, (sim.king(g.a)?.claims.find((c) => c.p === p.id)?.v ?? p.fame * 0.5) / 100); case 'fe': return Math.min(1, g.n / 4); case 'saber': return Math.min(1, p.skills[S.LORE] / 80); case 'gloria': return Math.min(1, Math.max(0, (p.fame - g.n) / 18));
  }
}
function archive(sim: Sim, p: Person, ok: boolean, how: string): void { const g = p.goal!; p.aims.push({ k: g.k, t: g.t, e: sim.tick, ok, s: goalName(g), how }); if (p.aims.length > 5) p.aims.shift(); p.goal = null; }
/** Cierra la meta: queda en la memoria y en el ánimo. */
export function settleGoal(sim: Sim, p: Person, ok: boolean, how: string, quiet = false): void {
  const g = p.goal; if (!g) return; const s = goalName(g); archive(sim, p, ok, how); if (quiet) return; p.happy = clamp(p.happy + (ok ? 14 : -9)); if (g.k !== 'venganza' && g.k !== 'familia') remember(sim, p, ok ? 'logro' : 'fracaso', { s }); if (ok && p.bio.length < 56) sim.bio(p, `Logró lo que se había propuesto: ${s}.`); if (ok) p.fame += 1;
}

/** Un mes con una meta: comprobar si se cumplió, dar un paso o darse por vencido. */
export function goalMonth(sim: Sim, p: Person, s: Settlement, k: Kingdom): void {
  const { rng } = sim, g = p.goal; if (!g) { if (!manual(sim, p.id) && rng.chance(0.07)) choose(sim, p); return; }
  const o = g.a && g.k === 'venganza' ? sim.person(g.a) : undefined;
  if (g.k === 'venganza') { if (!o) { settleGoal(sim, p, false, `la muerte llegó antes a ${g.an}`); return; } if (o.jail > sim.tick || o.exiled || o.forced > sim.tick) { appeaseBy(p, o.id); p.happy = clamp(p.happy + 8); settleGoal(sim, p, true, 'la justicia se encargó'); return; } }
  else if (g.k === 'volver' && !sim.sett(g.a)) { settleGoal(sim, p, false, `${g.an} ya no existe`); return; } else if (g.k === 'trono' && !sim.king(g.a)) { settleGoal(sim, p, false, `${g.an} ya no existe`); return; }
  if (g.k !== 'venganza' && progress(sim, p) >= 1) { settleGoal(sim, p, true, 'lo consiguió'); return; }
  const life = SPECIES[p.sp].life; if (sim.tick - g.t > life * TPY * (g.k === 'venganza' ? 0.45 : 0.24) || (sim.age(p) > life * 0.8 && g.k !== 'proteger' && g.k !== 'fe' && g.k !== 'venganza' && g.k !== 'saber')) { settleGoal(sim, p, false, 'pasaron los años'); return; }
  if (manual(sim, p.id) || p.army || p.exp || p.party || p.fight || p.task?.k === 'migrar') return;
  switch (g.k as GoalKind) {
    case 'venganza': hunt(sim, p, o!, s, k); break;
    case 'libertad': { const m = sim.person(p.master); if (m && cash(p) >= 12 && rng.chance(0.2)) { transfer(p, m, 12); free(sim, p, `Compró su libertad a ${fullName(m)}.`); } else if (p.pers[P.COU] > 55 && rng.chance(0.004 + (p.pers[P.COU] - 55) / 6000)) { const to = sim.livingSetts().filter((q) => q.kingdom !== s.kingdom && !has(sim.king(q.kingdom), 'esclav_hered') && Math.hypot(q.x - s.x, q.y - s.y) < 70)[0]; if (to && relocate(sim, p, s, to, `Escapó de ${s.name} de noche, sin mirar atrás.`)) free(sim, p, `Es libre en ${to.name}.`, 0); } break; }
    case 'volver': { const to = sim.sett(g.a)!; if (to.kingdom === p.exiled || to.hungry > 25 || sim.atWar(to.kingdom, s.kingdom) || !rng.chance(0.16)) break; relocate(sim, p, s, to, `Volvió a ${to.name}, el lugar que había dejado.`); break; }
    case 'tierra': if (cash(p) >= 14 && free4(s) && rng.chance(0.2)) { const q = s.parcels.find((e) => e.o === -1); if (q) { transferToState(s, p, 12); q.o = p.id; q.t = sim.tick; q.by = 'compra al Estado'; sim.landed.set(p.id, landOf(sim, p) + 1); } } break;
    case 'trono': p.loyal = clamp(p.loyal - 1.2); { const c = k.claims.find((q) => q.p === p.id); if (c && c.v < 85) c.v += 0.6; } break;
    case 'cargo': if (rng.chance(0.1)) { p.fame += 0.6; if (p.skills[S.LEAD] < 80) p.skills[S.LEAD]++; } break;
    case 'saber': if (rng.chance(0.08) && p.skills[S.LORE] < 85) p.skills[S.LORE]++; break;
    case 'gloria': if (rng.chance(0.08) && p.skills[S.COMBAT] < 80) p.skills[S.COMBAT]++; break;
    default: break;
  }
}
function appeaseBy(p: Person, id: number): void { for (const m of p.mem) if (m.a === id && m.e < 0) m.e = Math.round(m.e * 6) / 10; }
/** Quien busca venganza elige el camino que le permite su carácter: la ley, el camino o los puños. */
function hunt(sim: Sim, p: Person, o: Person, s: Settlement, k: Kingdom): void {
  const { rng } = sim, bold = p.pers[P.COU] + p.pers[P.AGR] * 0.6 - psy(p, 'prudencia') * 0.4 + (p.skills[S.COMBAT] - o.skills[S.COMBAT]) * 0.25;
  if (o.set !== p.set) { const to = sim.sett(o.set); if (to && to.kingdom !== p.exiled && !kidsHere(sim, p).length && bold > 50 && !sim.atWar(to.kingdom, s.kingdom) && Math.hypot(to.x - s.x, to.y - s.y) < 70 && rng.chance(0.03)) relocate(sim, p, s, to, `Dejó ${s.name} para buscar a ${fullName(o)}.`, true); return; }
  const c = sim.docket(s.id).find((q) => q.author === o.id && q.stage === 'oculto' && (q.victim === p.id || p.mem.some((m) => m.a === o.id && m.b === q.victim)));
  if (c && rng.chance(0.25 + psy(p, 'honestidad') / 200)) { c.stage = 'denunciado'; c.accuser = p.id; c.at = sim.tick; c.suspect = o.id; c.ev += 30; if (p.bio.length < 58) sim.bio(p, `Denunció a ${fullName(o)} ante la justicia de ${s.name}.`); return; }
  if (manual(sim, o.id) && rng.chance(0.7)) return; if (o.army || o.exp || o.fight || !sim.adult(o) || o.jail > sim.tick || bold < 42 || !rng.chance((bold - 30) / 900)) return;
  startFight(sim, p, o, p.mem.some((m) => m.a === o.id && (m.k === 'sangre' || m.k === 'cautiverio')) ? 'muerte' : 'sangre', 'una vieja cuenta pendiente'); openCase(sim, s, k, { crime: 'lesiones', author: p.id, victim: o.id, x: o.x, y: o.y }); g1(p);
}
const g1 = (p: Person) => { if (p.goal) p.goal.n++; };
/** Muere alguien a quien otro buscaba. Si fue por su mano, la cuenta queda saldada y la crónica sabe por qué. */
export function avenged(sim: Sim, p: Person, killer: Person, cause: string): void {
  const g = killer.goal; if (g?.k !== 'venganza' || g.a !== p.id || killer.dead) return; const m = killer.mem.filter((q) => q.a === p.id && q.e < 0).sort((a, b) => charge(a) - charge(b))[0], why = m?.k === 'sangre' ? `la muerte de ${m.bn}` : g.why.replace(/^por /, '');
  appeaseBy(killer, p.id); settleGoal(sim, killer, true, 'por su propia mano'); remember(sim, killer, 'venganza', { a: p, s: why }); if (killer.bio.length < 60) sim.bio(killer, `Se vengó de ${fullName(p)} por ${why}.`);
  const type: EventType = 'asesinato', src = m && sim.st.events.find((e) => (e.type === 'asesinato' || e.type === 'muerte') && e.who.includes(m.b) && Math.abs(e.t - m.t) < 3); if (cause !== 'asesinato' && !killer.army) sim.log(type, `${fullName(killer)} mata a ${fullName(p)}: venga ${why}${m && sim.tick - m.t > TPY * 2 ? `, ${Math.round((sim.tick - m.t) / TPY)} años después` : ''}.`, p.fame >= 40 ? 4 : 2, { who: [killer.id, p.id], set: p.set, th: `a${p.id}`, why: [src?.id ?? 0] });
}
/** Cuánto empuja la meta hacia un oficio: se suma al reparto de trabajo. */
export function calling(p: Person, job: Job): number { const g = p.goal; if (!g) return 0; switch (g.k as GoalKind) { case 'oficio': return g.an === job ? 45 : 0; case 'fortuna': return RICH.includes(job) ? 26 : 0; case 'saber': return STUDY.includes(job) ? 34 : 0; case 'fe': return job === 'sacerdote' ? 45 : 0; case 'gloria': return job === 'soldado' || job === 'aventurero' ? 40 : job === 'guardia' ? 14 : 0; case 'cargo': return job === 'funcionario' ? 26 : 0; default: return 0; } }
/** Votos extra de quien hace campaña. */
export const campaign = (p: Person): number => (p.goal?.k === 'cargo' ? 16 : 0);
