import { prose } from '../history/prose';
import { fullName, relate } from '../entities/life';
import { FORMS, cavalry } from '../entities/gear';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import type { Army, Kingdom, Person, Unit } from '../sim/state';
import { muster } from '../politics/war';
import { bandOf, crew, leave, refuse, sign } from './bands';
import { captivesOf, release } from './captives';
import { setWay, weigh } from './policy';
import { bodily, forcePlan, known, order } from './battle';
import { SPECIES } from '../entities/species';
import { setGoal, tell } from './campaign';
import { TAL, friction, talents } from './leaders';
import { adopt, startReform } from './reform';
import { BENTS, DOC, GOALS, ORDERS, PLANS, ROLE, SIZE, WAYS, type Bent, type Goal, type OrderKind, type Plan, type Way } from './tables';
import { strength, trainOf } from '../siege/engines';
import { fieldBuild } from '../siege/machines';
import { turret } from '../siege/walls';
import { LEVEL } from './muster';
import { clamp, docOf, headName, note, present, shiftCost, soldiersOf, startShift } from './units';
import { purse } from './chest';
import { RIDERS, spareMounts } from './classes';

/** Órdenes de quien juega sobre el ejército. `id` es un reino, una unidad, una hueste o, para montar una balista, una ciudad. */
export type ArmsOp = 'reformar' | 'imponer' | 'postura' | 'mandar' | 'nombre' | 'clase' | 'mision' | 'plan' | 'formar' | 'partir' | 'unir' | 'maquina' | 'blanco' | 'balista' | 'estrategia' | 'general' | 'puesto' | 'movilizar' | 'contratar' | 'despedir' | 'guarnicion' | 'soltar' | 'cuanta';
export type ArmsCommand = { k: 'tropa'; op: ArmsOp; id: number; /** Persona, formación o la otra hueste. */ n?: number; v?: string };

const hostOf = (sim: Sim, id: number): Army | undefined => sim.st.armies.find((a) => a.id === id);
const line = (sim: Sim, a: Army): Unit[] => sim.st.units.filter((u) => u.army === a.id && !u.kind && !u.dead);
const near = (p: Person, q: Person) => Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y));

/** Quiénes pueden mandar una unidad: gente de esa misma unidad, los mejores primero. */
export const heirs = (sim: Sim, u: Unit): Person[] => { const v = new Map(soldiersOf(sim, u).map((p) => [p, p.rank * 25 + talents(sim, p)[TAL.LID]])); return [...v].sort((a, b) => b[1] - a[1] || a[0].id - b[0].id).slice(0, 12).map(([p]) => p); };
/** Clases que no se eligen: se ganan, se pagan aparte o son de vecinos. */
export const OWNED = ['milicia', 'mercenarios', 'auxiliares', 'mesnaderos', 'orden', 'real', 'campeones'];
export const NOT_OURS = 'es de otra gente';
/** Por qué una unidad no puede formar así; '' si puede. */
export function formLock(sim: Sim, u: Unit, f: number): string { const k = sim.king(u.kingdom), d = FORMS[f]; if (!k || !d) return 'no se puede'; const l = soldiersOf(sim, u); if (bodily(l).includes(f)) return ''; if (d.kin === 'monta' && l.filter((p) => cavalry(p)).length < l.length * 0.6) return 'hacen falta jinetes'; if (d.kin && d.kin !== 'monta') return 'su cuerpo no da para eso'; return known(k).includes(f) ? '' : 'su gente no la conoce'; }
/** Por qué una unidad no puede cambiar de clase; '' si puede. */
export function roleLock(sim: Sim, u: Unit, role: string): string {
  const r = ROLE[role], k = sim.king(u.kingdom); if (!r || !k || u.dead || u.kind) return 'no se puede'; if (u.levy) return 'la milicia se arma con lo que tiene'; if (u.army) return 'está en campaña'; if (OWNED.includes(role) || u.corps) return 'no es tropa de carrera'; if (r.kin && !r.kin.includes(SPECIES[sim.person(k.ruler)?.sp ?? k.sp].key) && !k.mil.arts.includes(`r:${r.id}`)) return NOT_OURS; if (r.tech && !hasTech(k, r.tech)) return 'el reino no sabe cómo'; if (u.role === role) return ''; if (u.shift) return 'ya está aprendiendo otro oficio'; if (r.unit === 2 && !r.folk && spareMounts(sim, k) + (ROLE[u.role]?.unit === 2 ? u.men.length : 0) < Math.max(RIDERS, u.men.length * 0.6)) return 'faltan caballos'; return purse(sim, k) < shiftCost(u).gold ? 'no alcanza el oro' : '';
}
/** Por qué una hueste no puede dividirse; '' si puede. */
export function splitLock(sim: Sim, a: Army): string { const l = line(sim, a); return a.state !== 'marcha' && a.state !== 'asedio' ? 'ahora no' : a.bat ? 'está peleando' : a.men.length < 24 || l.length < 2 ? 'hacen falta 24 combatientes en dos unidades' : ''; }
/** Huestes propias con las que se puede juntar. */
export const joinable = (sim: Sim, a: Army): Army[] => { const g = sim.person(a.general); return !g || a.bat || (a.state !== 'marcha' && a.state !== 'asedio') ? [] : sim.st.armies.filter((o) => o !== a && o.kingdom === a.kingdom && !o.bat && (o.state === 'marcha' || o.state === 'asedio') && !!sim.person(o.general) && near(sim.person(o.general)!, g) <= 14); };

/** Separa la mitad de las unidades con el mejor jefe que quede. */
export function split(sim: Sim, a: Army): Army | null {
  if (splitLock(sim, a)) return null; const l = line(sim, a).sort((x, y) => x.id - y.id), out: Unit[] = []; let n = 0; for (const u of l) if (!u.men.includes(a.general) && n < a.men.length * 0.4) { out.push(u); n += present(sim, u).length; } const ids = new Set(out.flatMap((u) => present(sim, u).map((p) => p.id))); if (ids.size < 8 || a.men.length - ids.size < 8) return null;
  const men = a.men.filter((id) => ids.has(id)), head = men.map((id) => sim.person(id)!).sort((x, y) => y.rank - x.rank || talents(sim, y)[TAL.LID] - talents(sim, x)[TAL.LID] || x.id - y.id)[0], part = men.length / a.men.length;
  const b: Army = { ...a, id: sim.id(), general: head.id, men, size0: men.length, food: a.food * part, ammo: Math.round(a.ammo * part), med: Math.floor(a.med * part), engine: 0, camp: 0, bat: null, eyes: a.eyes && { ...a.eyes }, orderly: false, log: [], since: sim.tick }; if (a.post) b.post = { ...a.post };
  a.men = a.men.filter((id) => !ids.has(id)); a.food -= b.food; a.ammo -= b.ammo; a.med -= b.med; for (const id of men) sim.person(id)!.army = b.id; for (const u of out) { u.army = b.id; u.cmd = u.next = null; } sim.st.armies.push(b);
  tell(sim, a, `${fullName(head)} se separa con ${men.length}.`); tell(sim, b, `${fullName(head)} toma el mando de ${men.length} que se separan de la hueste principal.`); return b;
}
/** `b` se suma a `a`. Si quien mandaba `b` no traga al otro general, lo hace a regañadientes. */
export function merge(sim: Sim, a: Army, b: Army): void {
  const g = sim.person(a.general)!, h = sim.person(b.general)!, bad = friction(h, g) >= 28; a.men.push(...b.men); for (const id of b.men) { const p = sim.person(id); if (p) p.army = a.id; } for (const u of sim.st.units) if (u.army === b.id) u.army = a.id;
  a.morale = (a.morale * (a.men.length - b.men.length) + b.morale * b.men.length) / Math.max(1, a.men.length) - (bad ? 5 : 0); a.food += b.food; a.ammo += b.ammo; a.med += b.med; a.size0 += b.size0; for (const m of trainOf(sim, b)) m.army = a.id; a.engine = strength(trainOf(sim, a)); b.men = []; sim.st.armies = sim.st.armies.filter((q) => q !== b); if (bad) relate(h, g.id, -8);
  tell(sim, a, `Se suma la hueste de ${fullName(h)}${bad ? ', que acepta de mala gana ponerse a las órdenes de otro' : ''}. Ahora son ${a.men.length}.`);
}
/** Dos huestes del mismo reino que se cruzan se juntan, salvo que sus generales no se soporten. */
export function meet(sim: Sim, a: Army): void {
  if (sim.tick % 10 !== a.id % 10 || a.goal === 'socorro' || (a.state !== 'marcha' && a.state !== 'asedio')) return; const g = sim.person(a.general)!; const b = joinable(sim, a).find((o) => o.id > a.id && o.target === a.target && o.goal !== 'socorro' && sim.st.player?.id !== o.general && near(sim.person(o.general)!, g) <= 7); if (!b) return; const h = sim.person(b.general)!, first = talents(sim, h)[TAL.EST] + h.rank * 15 > talents(sim, g)[TAL.EST] + g.rank * 15, [x, y] = first ? [b, a] : [a, b], G = first ? h : g, H = first ? g : h;
  if (sim.st.player?.id === a.general) return; if (friction(H, G) >= 45) { if (!a.log.some((l) => l.s.includes('no se hablan'))) { tell(sim, a, `${fullName(H)} y ${fullName(G)} no se hablan: cada hueste sigue por su lado.`); tell(sim, b, `${fullName(H)} y ${fullName(G)} no se hablan: cada hueste sigue por su lado.`); } return; } merge(sim, x, y);
}

/** La guerra en curso de un reino. */
export const warOf = (sim: Sim, k: Kingdom) => sim.st.wars.find((w) => !w.end && (w.a.includes(k.id) || w.d.includes(k.id)));
/** Por qué el reino no puede sacar otra hueste ahora; '' si puede intentarlo. */
export function callLock(sim: Sim, k: Kingdom): string { return !warOf(sim, k) ? 'no está en guerra' : sim.livingSetts(k.id).every((s) => sim.tick - s.alarm <= 20) ? 'todas sus ciudades están bajo ataque' : k.exhaustion > 110 ? 'el reino no da más' : ''; }
/** Por qué una unidad no puede cambiar de plaza; '' si puede. */
export function postLock(sim: Sim, u: Unit, id: number): string { const s = sim.sett(id); return !s || s.kingdom !== u.kingdom ? 'no es del reino' : u.dead || u.kind || u.levy ? 'no es una unidad de carrera' : u.army ? 'está en campaña' : u.corps ? 'responde a otro' : s.id === u.set ? 'ya está ahí' : sim.st.units.some((q) => q.set === s.id && !q.dead && !q.kind && !q.levy && q.men.length + u.men.length > SIZE.cent * 2) ? 'no hay lugar' : ''; }
/** Puestos que se le pueden mandar a una unidad en plena batalla. */
export const POSTS: OrderKind[] = ['mantener', 'avanzar', 'cargar', 'flanquear', 'hostigar', 'reserva', 'retirarse'];

export function armsCommand(sim: Sim, c: ArmsCommand): void {
  const k: Kingdom | undefined = sim.king(c.id), u = sim.units.get(c.id), a = hostOf(sim, c.id), v = c.v ?? '';
  switch (c.op) {
    case 'reformar': if (k && !k.dead) startReform(sim, k, v, 'así lo ordena el gobierno'); break;
    case 'imponer': if (k && !k.dead && DOC[v] && docOf(k).id !== v) { adopt(sim, k, v); } break;
    case 'postura': if (k && !k.dead && v in BENTS && k.mil.bent !== v) { k.mil.bent = v as Bent; k.mil.hist.push({ t: sim.tick, s: prose(`El gobierno fija la prioridad militar: ${BENTS[v as Bent][0].toLowerCase()}.`) }); } break;
    case 'mandar': {
      const p = sim.person(c.n ?? 0); if (!u || u.dead || !p || p.dead || u.lead === p.id || !soldiersOf(sim, u).includes(p)) break; const old = sim.person(u.lead); u.lead = p.id; u.leadFix = true; if (u.aide === p.id) u.aide = 0; if (u.sign === p.id) u.sign = 0; note(sim, u, `${fullName(p)} toma el mando como ${headName(sim, u)}${old ? ` en lugar de ${fullName(old)}` : ''}.`); sim.bio(p, `Quedó al mando de ${u.name}.`); if (old) { old.loyal = clamp(old.loyal - 12); relate(old, p.id, -15); } p.loyal = clamp(p.loyal + 6); break;
    }
    case 'nombre': { const s = v.trim().slice(0, 40); if (u && !u.dead && s && s !== u.name) { note(sim, u, `Antes se llamaba ${u.name}.`); u.name = s; } break; }
    case 'clase': { const o = u && sim.king(u.kingdom); if (u && o && u.role !== v && !roleLock(sim, u, v)) startShift(sim, o, u, v, 'así lo ordena el gobierno'); break; }
    case 'mision': if (a && a.state !== 'golpe' && a.state !== 'retirada' && v in GOALS && v !== 'socorro' && a.goal !== v) { a.aid = undefined; setGoal(sim, a, v as Goal, `${GOALS[v as Goal][0].toLowerCase()}, por orden del gobierno`); } break;
    case 'plan': if (a?.bat && v in PLANS) forcePlan(sim, a, v as Plan); break;
    case 'formar': if (u && u.army && !u.dead) { u.formFix = c.n !== undefined && FORMS[c.n] && !formLock(sim, u, c.n) ? c.n : -1; if (u.formFix >= 0) u.form = u.formFix; } break;
    case 'partir': if (a) split(sim, a); break;
    case 'maquina': if (a && a.state !== 'golpe') fieldBuild(sim, a, c.n ?? 1); break;
    case 'blanco': if (a && (v === 'puerta' || v === 'muralla')) { a.focus = v; a.mark = -1; for (const m of trainOf(sim, a)) m.aim = -1; tell(sim, a, `Toda la hueste va a golpear ${v === 'puerta' ? 'la puerta' : 'el muro'}.`); } break;
    case 'balista': { const s = sim.sett(c.id); if (s) turret(sim, s); break; }
    // La estrategia la fija el gobierno; con '' vuelve a decidirla el alto mando.
    case 'estrategia': if (k && !k.dead && warOf(sim, k)) { if (v in WAYS) setWay(sim, k, v as Way, 'así lo ordena el gobierno', true); else { const [way, , why] = weigh(sim, k, warOf(sim, k)!)[0]; setWay(sim, k, way, why); } } break;
    case 'general': {
      const p = sim.person(c.n ?? 0), old = a && sim.person(a.general); if (!a || !p || p.dead || p.army !== a.id || p === old || a.state === 'golpe') break; a.general = p.id; tell(sim, a, `${fullName(p)} toma el mando de la hueste por orden del gobierno${old ? `, en lugar de ${fullName(old)}` : ''}.`); a.morale = clamp(a.morale - 6 + (talents(sim, p)[TAL.LID] - (old ? talents(sim, old)[TAL.LID] : 40)) * 0.15);
      if (old) { old.loyal = clamp(old.loyal - 15); relate(old, p.id, -18); } p.loyal = clamp(p.loyal + 6); for (const q of line(sim, a)) { q.next = null; if (a.bat) q.hold = Math.max(q.hold, 5); } sim.bio(p, 'Recibió el mando de una hueste.'); break;
    }
    case 'puesto': { const h = u && hostOf(sim, u.army), g = h && sim.person(h.general); if (!u || !h?.bat || !g || !POSTS.includes(v as OrderKind) || u.cmd?.k === 'huir') break; const b = h.bat, s = Math.sign((u.x - b.x) * -b.fy + (u.y - b.y) * b.fx) || 1, o = v as OrderKind, [x, y] = o === 'flanquear' ? [b.x - b.fy * s * 8 + b.fx * 3, b.y + b.fx * s * 8 + b.fy * 3] : o === 'reserva' ? [g.x - b.fx * 4, g.y - b.fy * 4] : o === 'mantener' ? [u.x, u.y] : [b.x, b.y]; u.next = null; order(sim, h, g, u, o, Math.round(x), Math.round(y)); tell(sim, h, `Sale una orden para ${u.name}: ${ORDERS[o]}.`); break; }
    case 'movilizar': if (k && !k.dead && !callLock(sim, k)) { const w = warOf(sim, k)!; muster(sim, k, w, w.a.includes(k.id) ? w.d : w.a); } break;
    case 'contratar': { const b = bandOf(sim, c.n); if (k && !k.dead && b && !refuse(sim, b, k)) sign(sim, b, k); break; }
    case 'despedir': { const b = bandOf(sim, c.n); if (k && b && b.boss === k.id && !crew(sim, b).some((p) => p.army)) leave(sim, b, k, b.owed > 0); break; }
    case 'guarnicion': { const s = sim.sett(c.n ?? 0); if (!u || !s || postLock(sim, u, s.id)) break; for (const p of soldiersOf(sim, u)) { p.set = s.id; p.home = 0; p.path = null; p.task = { k: 'migrar', x: s.x, y: s.y, ph: 0, t: 0, id: s.id, a: 0, b: 0 }; } u.set = s.id; note(sim, u, `Pasa de guarnición a ${s.name}.`); break; }
    case 'cuanta': { const s = sim.sett(c.id); if (s && !s.dead && c.n !== undefined && c.n in LEVEL && s.troop !== c.n) { s.troop = c.n; delete s.quota.soldado; } break; }
    case 'soltar': if (k) { const l = captivesOf(sim, k); for (const p of l) release(sim, p); if (l.length) { for (const id of new Set(l.map((p) => sim.kingOf(p)?.id ?? 0))) { const r = k.rel[id]; if (r) r.op = Math.min(100, r.op + 6); } sim.log('tratado', `${k.name} suelta a ${l.length} ${l.length === 1 ? 'prisionero' : 'prisioneros'} sin pedir nada.`, 2, { k: [k.id] }); } } break;
    case 'unir': { const b = hostOf(sim, c.n ?? 0); if (a && b && joinable(sim, a).includes(b)) merge(sim, a, b); break; }
  }
}
