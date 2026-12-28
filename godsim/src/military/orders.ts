import { prose } from '../history/prose';
import { fullName, relate } from '../entities/life';
import { FORMS } from '../entities/gear';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import type { Army, Kingdom, Person, Unit } from '../sim/state';
import { forcePlan } from './battle';
import { setGoal, tell } from './campaign';
import { TAL, friction, talents } from './leaders';
import { adopt, startReform } from './reform';
import { BENTS, DOC, GOALS, PLANS, ROLE, type Bent, type Goal, type Plan } from './tables';
import { strength, trainOf } from '../siege/engines';
import { fieldBuild } from '../siege/machines';
import { turret } from '../siege/walls';
import { clamp, docOf, headName, note, present, soldiersOf } from './units';

/** Órdenes de quien juega sobre el ejército. `id` es un reino, una unidad, una hueste o, para montar una balista, una ciudad. */
export type ArmsOp = 'reformar' | 'imponer' | 'postura' | 'mandar' | 'nombre' | 'clase' | 'mision' | 'plan' | 'formar' | 'partir' | 'unir' | 'maquina' | 'blanco' | 'balista';
export type ArmsCommand = { k: 'tropa'; op: ArmsOp; id: number; /** Persona, formación o la otra hueste. */ n?: number; v?: string };

const hostOf = (sim: Sim, id: number): Army | undefined => sim.st.armies.find((a) => a.id === id);
const line = (sim: Sim, a: Army): Unit[] => sim.st.units.filter((u) => u.army === a.id && !u.kind && !u.dead);
const near = (p: Person, q: Person) => Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y));

/** Quiénes pueden mandar una unidad: gente de esa misma unidad, los mejores primero. */
export const heirs = (sim: Sim, u: Unit): Person[] => { const v = new Map(soldiersOf(sim, u).map((p) => [p, p.rank * 25 + talents(sim, p)[TAL.LID]])); return [...v].sort((a, b) => b[1] - a[1] || a[0].id - b[0].id).slice(0, 12).map(([p]) => p); };
/** Por qué una unidad no puede cambiar de clase; '' si puede. */
export function roleLock(sim: Sim, u: Unit, role: string): string {
  const r = ROLE[role], k = sim.king(u.kingdom); if (!r || !k || u.dead || u.kind) return 'no se puede'; if (u.levy) return 'la milicia se arma con lo que tiene'; if (u.army) return 'está en campaña'; if (['milicia', 'mercenarios', 'auxiliares'].includes(role)) return 'no es tropa de carrera'; return r.tech && !hasTech(k, r.tech) ? 'el reino no sabe cómo' : '';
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
    case 'clase': if (u && u.role !== v && !roleLock(sim, u, v)) { u.role = v; u.disc = clamp(u.disc - 12); u.coh = clamp(u.coh - 6); note(sim, u, `Cambia de armas: ${ROLE[v].name.toLowerCase()}.`); } break;
    case 'mision': if (a && a.state !== 'golpe' && a.state !== 'retirada' && v in GOALS && v !== 'socorro' && a.goal !== v) { a.aid = undefined; setGoal(sim, a, v as Goal, `${GOALS[v as Goal][0].toLowerCase()}, por orden del gobierno`); } break;
    case 'plan': if (a?.bat && v in PLANS) forcePlan(sim, a, v as Plan); break;
    case 'formar': if (u && u.army && !u.dead) { u.formFix = c.n !== undefined && FORMS[c.n] ? c.n : -1; if (u.formFix >= 0) u.form = u.formFix; } break;
    case 'partir': if (a) split(sim, a); break;
    case 'maquina': if (a && a.state !== 'golpe') fieldBuild(sim, a, c.n ?? 1); break;
    case 'blanco': if (a && (v === 'puerta' || v === 'muralla')) { a.focus = v; a.mark = -1; for (const m of trainOf(sim, a)) m.aim = -1; tell(sim, a, `Toda la hueste va a golpear ${v === 'puerta' ? 'la puerta' : 'el muro'}.`); } break;
    case 'balista': { const s = sim.sett(c.id); if (s) turret(sim, s); break; }
    case 'unir': { const b = hostOf(sim, c.n ?? 0); if (a && b && joinable(sim, a).includes(b)) merge(sim, a, b); break; }
  }
}
