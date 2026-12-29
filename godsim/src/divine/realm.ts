import { mark } from '../politics/secession';
import { TPY } from '../core/calendar';
import { mkTask } from '../ai/people';
import { dropAll } from '../economy/storage';
import { setJob } from '../economy/labor';
import { convert, marry } from '../entities/life';
import { fact } from '../law/legal';
import { refreshInstitutions } from '../law/institutions';
import { makePeace, meetKingdoms, relOf } from '../politics/diplomacy';
import { charisma, createKingdom, kingdomFall, rebel } from '../politics/kingdom';
import { startWar } from '../politics/war';
import { edit } from '../sim/edit';
import type { Sim } from '../sim/sim';
import type { Kingdom, Person, Settlement } from '../sim/state';
import { hasTech } from '../politics/tech';
import { isDeepWater, walkable } from '../world/biomes';
import { inMap } from '../world/world';

/** Poderes sobre reinos, ciudades y personas: lo que el jugador hace con la política sin pedir permiso a nadie. */
export type Treaty = 'guerra' | 'paz' | 'alianza' | 'romper' | 'vasallo' | 'liberar' | 'tributo' | 'comercio' | 'amistad' | 'rencor' | 'unir';
export type TownDeed = 'ceder' | 'independencia' | 'revuelta' | 'capital';
/** Reglas del mundo que se pueden apagar. */
export const NORMS: Record<string, [string, string]> = {
  guerras: ['Guerras', 'Los reinos se declaran la guerra por su cuenta.'], rebeliones: ['Rebeliones', 'Hay golpes, secesiones y guerras civiles.'], colonias: ['Fundar nuevas aldeas', 'Los reinos mandan colonos a fundar otros pueblos. Apagada, cada reino se queda con los que tiene.'],
  hambre: ['Hambre y sed', 'La gente necesita comer y beber.'], vejez: ['Vejez', 'La edad mata.'], magia: ['Magia', 'Nacen personas con don y los hechiceros lanzan conjuros.'], criaturas: ['Criaturas fantásticas', 'Aparecen seres míticos, buenos y malos.'],
  pestes: ['Epidemias', 'Las ciudades sucias enferman.'], desastres: ['Clima cambiante', 'Sequías, tormentas y cambios de era espontáneos.'],
};
/** Regla que se activa al revés: con ella, sólo quien juega abre y cierra guerras. Se guarda junto a las demás en `off`. */
export const HANDS = 'pactos';
const HANDS_TEXT: [string, string] = ['Guerra y paz sólo por tu mano', 'Ningún reino declara la guerra ni firma la paz por su cuenta. Una guerra que abras sigue hasta que vos la cierres.'];
export const handsRule = (): [string, string] => HANDS_TEXT;
export const ERAS: [string, number, string][] = [['Edad glacial', -9, 'Los hielos avanzan.'], ['Edad fría', -4, 'Inviernos largos.'], ['Edad templada', 0, 'El clima con el que nació el mundo.'], ['Edad cálida', 4, 'Retroceden los hielos.'], ['Edad del sol', 9, 'El calor seca la tierra.']];
export type RealmCommand =
  | { k: 'trato'; op: Treaty; a: number; b: number }
  | { k: 'villa'; op: TownDeed; s: number; r?: number }
  /** Lleva en la mano a personas y animales hasta un punto. */ | { k: 'mover'; ids: number[]; beasts: number[]; x: number; y: number }
  /** Muda a una persona y su familia a otra ciudad. */ | { k: 'mudar'; id: number; s: number }
  | { k: 'casar'; a: number; b: number }
  /** Predica el credo `rel` en una ciudad. */ | { k: 'predicar'; rel: number; s: number }
  | { k: 'norma'; id: string; on: boolean } | { k: 'era'; v: number };

const warOf = (sim: Sim, a: number, b: number) => sim.st.wars.find((q) => !q.end && ((q.a.includes(a) && q.d.includes(b)) || (q.a.includes(b) && q.d.includes(a))));
const vassal = (a: Kingdom, b: Kingdom) => (b.overlord === a.id ? b : a.overlord === b.id ? a : undefined);

/** Por qué no se puede; '' si se puede. */
export function treatyLock(sim: Sim, op: Treaty, a?: Kingdom, b?: Kingdom): string {
  if (!a || a.dead) return 'Elegí un reino.'; if (op === 'liberar') return a.overlord ? '' : `${a.name} no es vasallo de nadie.`;
  if (!b || b.dead) return 'Elegí otro reino.'; if (a === b) return 'Hacen falta dos reinos distintos.'; const war = sim.atWar(a.id, b.id), r = a.rel[b.id];
  if (op === 'guerra') return war ? 'Ya están en guerra.' : ''; if (op === 'paz') return war ? '' : 'No están en guerra.';
  if (op === 'alianza') return r?.ally ? 'Ya son aliados.' : vassal(a, b) ? 'Entre señor y vasallo ya hay un vínculo.' : ''; if (op === 'romper') return r?.ally || r?.trade ? '' : 'No tienen alianza ni pacto comercial.';
  if (op === 'vasallo') return b.overlord === a.id ? `${b.name} ya es su vasallo.` : a.overlord && a.overlord !== b.id ? `${a.name} es vasallo de ${sim.king(a.overlord)?.name}: no puede tener los suyos.` : '';
  if (op === 'tributo') return b.tributeTo === a.id ? `${b.name} ya le paga tributo.` : ''; if (op === 'comercio') return r?.trade ? 'Ya comercian.' : war ? 'Están en guerra.' : '';
  return '';
}
export function treaty(sim: Sim, op: Treaty, ai: number, bi: number): void {
  const a = sim.king(ai), b = sim.king(bi); if (treatyLock(sim, op, a, b) || !a) return; const say = (s: string, imp: number) => { const l = b ? [a, b] : [a], e = sim.log('tratado', s, imp, { k: l.map((k) => k.id), set: a.capital }); for (const k of l) fact(sim, k, 'gobierno', e.s); };
  const free = (k: Kingdom) => { const lord = sim.king(k.overlord); k.overlord = 0; if (lord) say(`${k.name} deja de ser vasallo de ${lord.name} por una voluntad superior.`, 3); };
  if (op === 'liberar') { free(a); return; } if (!b) return; meetKingdoms(sim, a, b); const r = relOf(a, b.id), q = relOf(b, a.id), hush = () => { const w = warOf(sim, a.id, b.id); if (w) makePeace(sim, w); }, warm = (v: number) => { r.op = Math.max(r.op, v); q.op = Math.max(q.op, v); r.grudge = q.grudge = 0; };
  switch (op) {
    case 'guerra': { const v = vassal(a, b); if (v) free(v); r.ally = q.ally = false; r.truce = q.truce = 0; startWar(sim, a, b, 'divina'); break; }
    case 'paz': { hush(); break; }
    case 'alianza': hush(); warm(75); r.ally = q.ally = true; say(`${a.name} y ${b.name} sellan una alianza que nadie esperaba.`, 4); break;
    case 'romper': { const was = r.ally; r.ally = q.ally = r.trade = q.trade = false; r.op = Math.min(r.op, -5); q.op = Math.min(q.op, -5); say(was ? `La alianza entre ${a.name} y ${b.name} se rompe sin que nadie sepa explicar por qué.` : `Se rompe el pacto comercial entre ${a.name} y ${b.name}.`, 3); break; }
    case 'vasallo': {
      hush(); if (a.overlord === b.id) free(a); for (const o of sim.livingKings()) if (o.overlord === b.id && o !== a) o.overlord = a.id;
      b.overlord = a.id; b.tributeTo = 0; r.ally = q.ally = false; warm(20); a.legit = Math.min(100, a.legit + 6); b.legit = Math.max(0, b.legit - 8); say(`${b.name} jura vasallaje a ${a.name}: le pagará tributo y lo seguirá a la guerra.`, 4); break;
    }
    case 'tributo': b.tributeTo = a.id; b.tributeUntil = sim.tick + TPY * 10; say(`${b.name} pagará tributo a ${a.name} durante diez años.`, 3); break;
    case 'comercio': warm(20); r.trade = q.trade = true; say(`${a.name} y ${b.name} firman un pacto comercial.`, 3); break;
    case 'amistad': r.op = Math.min(100, r.op + 60); q.op = Math.min(100, q.op + 60); r.grudge = q.grudge = 0; say(`Un aprecio repentino acerca a ${a.name} y ${b.name}.`, 2); break;
    case 'rencor': r.op = Math.max(-100, r.op - 60); q.op = Math.max(-100, q.op - 60); r.grudge += 25; q.grudge += 25; say(`Un viejo agravio que nadie recordaba enfrenta a ${a.name} y ${b.name}.`, 2); break;
    case 'unir': { hush(); const old = sim.person(b.ruler), n = b.name; for (const s of sim.livingSetts(b.id)) cede(sim, s, a, 60); a.treasury += b.treasury; b.treasury = 0; if (old?.job === 'gobernante') setJob(sim, old, 'ninguno'); sim.log('reino', `${n} se une a ${a.name}: desde hoy son un solo reino.`, 5, { k: [a.id, b.id], set: a.capital }); kingdomFall(sim, b, a); refreshInstitutions(sim, a); break; }
  }
}

/** Pasa una ciudad a otro reino sin saqueo ni combate. */
function cede(sim: Sim, s: Settlement, to: Kingdom, loyalty: number): void {
  const old = sim.king(s.kingdom); for (const a of sim.st.armies) if (a.kingdom === old?.id) a.men = a.men.filter((id) => { const p = sim.person(id); if (!p || p.set !== s.id) return true; p.army = 0; p.path = null; p.task = null; return false; });
  for (const e of sim.st.expeditions) if (e.from === s.id) e.kingdom = to.id; s.kingdom = to.id; s.loyalty = loyalty; s.conquered = to.culture === s.culture ? 0 : sim.tick; s.status = 'propia'; s.statute = null; s.capProg = 0; s.city.held = 0; s.mayor = s.mayor === old?.ruler ? 0 : s.mayor;
  for (let y = -s.radius; y <= s.radius; y++) for (let x = -s.radius; x <= s.radius; x++) if (inMap(sim.w, s.x + x, s.y + y)) sim.touch(sim.idx(s.x + x, s.y + y));
}
export function townLock(sim: Sim, op: TownDeed, s?: Settlement, r?: Kingdom): string {
  const k = s && sim.king(s.kingdom); if (!s || s.dead || !k) return 'Elegí una ciudad.'; const seat = k.capital === s.id;
  if (op === 'capital') return seat ? `${s.name} ya es la capital.` : ''; if (op === 'ceder') return !r || r.dead ? 'Elegí el reino que la recibe.' : r === k ? `${s.name} ya es de ${k.name}.` : '';
  if (seat) return `${s.name} es la capital de ${k.name}: elegí otra ciudad.`; return sim.mem(s.id).some((p) => !p.dead && sim.adult(p) && !p.army && !p.exp && p.id !== k.ruler) ? '' : 'No hay quien la encabece.';
}
export function townDeed(sim: Sim, op: TownDeed, si: number, ri = 0): void {
  const s = sim.sett(si), r = sim.king(ri); if (townLock(sim, op, s, r) || !s) return; const k = sim.king(s.kingdom)!;
  if (op === 'capital') { edit(sim, { k: 'editar', what: 'reino', id: k.id, f: 'capital', v: s.id }); return; }
  if (op === 'revuelta') { rebel(sim, s, k, undefined, true); return; }
  if (op === 'independencia') {
    const lead = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && !p.army && !p.exp && !p.master && p.id !== k.ruler).sort((a, b) => charisma(b) - charisma(a) || a.id - b.id)[0]; if (!lead) return;
    const n = createKingdom(sim, lead, s, s.pop < 40 ? 'tribu' : s.pop > 60 && hasTech(k, 'comercio') ? 'ciudad-estado' : 'monarquia', k); s.loyalty = 85; s.conquered = 0; mark(sim, s, k, 'reconocida'); relOf(k, n.id).truce = relOf(n, k.id).truce = sim.tick + TPY * 15; relOf(k, n.id).met = relOf(n, k.id).met = sim.tick; const e = sim.log('reino', `${s.name} se siente capaz de gobernarse y ${k.name} la deja ir en paz.`, 3, { k: [n.id, k.id], set: s.id }); fact(sim, k, 'gobierno', e.s); return;
  }
  const ruler = sim.person(k.ruler), rest = sim.livingSetts(k.id).filter((q) => q !== s).sort((a, b) => b.pop - a.pop); if (!rest.length) { treaty(sim, 'unir', r!.id, k.id); return; }
  if (k.capital === s.id) { edit(sim, { k: 'editar', what: 'reino', id: k.id, f: 'capital', v: rest[0].id }); } if (ruler && ruler.set === s.id && !ruler.army) resettle(sim, ruler, sim.sett(k.capital)!);
  cede(sim, s, r!, 60); const e = sim.log('tratado', `${k.name} cede ${s.name} a ${r!.name}.`, 4, { k: [k.id, r!.id], set: s.id }); fact(sim, k, 'gobierno', e.s); fact(sim, r!, 'gobierno', e.s);
}

// ------------------------------------------------------------------ personas
/** Casilla pisable más cercana, o agua honda si la soltaron en el mar. */
export function footing(sim: Sim, x: number, y: number, k: number): [number, number] {
  const { w } = sim; for (let r = 0; r < 9; r++) for (let n = 0; n < Math.max(1, r * 8); n++) { const a = ((n + k) / Math.max(1, r * 8)) * Math.PI * 2, u = Math.round(x + Math.cos(a) * r), v = Math.round(y + Math.sin(a) * r); if (inMap(w, u, v) && (walkable(w.biome[sim.idx(u, v)]) || (!r && isDeepWater(w.biome[sim.idx(u, v)])))) return [u, v]; } return [x, y];
}
export function carry(sim: Sim, ids: number[], beasts: number[], x: number, y: number): void {
  if (!inMap(sim.w, x, y)) return; let n = 0;
  for (const id of ids) { const p = sim.person(id); if (!p || p.dead) continue; const [u, v] = footing(sim, x, y, n); dropAll(sim, p); p.x = u; p.y = v; p.path = null; if (p.task?.k !== 'preso' && p.task?.k !== 'retenido') p.task = null; n++; }
  for (const id of beasts) { const a = sim.animals.get(id); if (!a || a.hp <= 0) continue; const [u, v] = footing(sim, x, y, n++); a.x = u; a.y = v; }
}
/** Deja su ciudad por otra y se pone en camino. */
export function resettle(sim: Sim, p: Person, s: Settlement): void { dropAll(sim, p); p.set = s.id; p.home = 0; p.path = null; if (p.job !== 'gobernante') setJob(sim, p, 'ninguno'); p.task = mkTask('migrar', s.x, s.y, 0, s.id); }
export function moveLock(sim: Sim, p?: Person, s?: Settlement): string {
  if (!p || p.dead) return 'Elegí a una persona.'; if (!s || s.dead) return 'Elegí la ciudad adonde se muda.'; const k = sim.kingOf(p); if (p.set === s.id) return `${p.name} ya vive en ${s.name}.`; if (p.army || p.exp) return `${p.name} está en campaña: esperá a que vuelva.`; if (p.jail > sim.tick) return `${p.name} está en la cárcel.`; return k?.ruler === p.id && s.kingdom !== k.id ? 'Quien gobierna sólo puede mudarse dentro de su reino.' : '';
}
export function relocate(sim: Sim, id: number, si: number): void {
  const p = sim.person(id), s = sim.sett(si); if (moveLock(sim, p, s) || !p || !s) return; const from = sim.sett(p.set), ruler = sim.kingOf(p)?.ruler, abroad = from?.kingdom !== s.kingdom;
  const kin = [p, sim.person(p.spouse), ...p.children.map((c) => sim.person(c)).filter((c) => c && !sim.adult(c))].filter((q): q is Person => !!q && !q.dead && (q === p || (q.set === p.set && !q.army && !q.exp && q.jail <= sim.tick && q.id !== ruler)));
  for (const q of kin) { if (from) { const y = from.city; if (from.mayor === q.id) from.mayor = 0; y.council = y.council.filter((i) => i !== q.id); if (y.clerk === q.id) y.clerk = 0; if (y.chief === q.id) y.chief = 0; from.judges = from.judges.filter((i) => i !== q.id); } if (abroad) { q.office = ''; q.rank = q.boss = 0; q.due = 0; q.owe = []; if (!q.master) q.civ = Math.max(1, q.civ); } q.exiled = 0; resettle(sim, q, s); sim.bio(q, `Una voluntad ajena le hizo dejar ${from?.name ?? 'el camino'} para vivir en ${s.name}.`); }
}
export function wedLock(sim: Sim, a?: Person, b?: Person): string {
  if (!a || !b || a.dead || b.dead) return 'Elegí a dos personas.'; if (a === b) return 'Hacen falta dos personas.'; for (const p of [a, b]) { if (!sim.adult(p)) return `${p.name} todavía no es adulto.`.replace('adulto', p.sex ? 'adulto' : 'adulta'); if (p.spouse) return `${p.name} ya tiene pareja.`; }
  if (a.sp !== b.sp) return 'Son de especies distintas.'; const near = (p: Person, q: Person) => q.id === p.mother || q.id === p.father; return near(a, b) || near(b, a) || (!!a.mother && a.mother === b.mother) || (!!a.father && a.father === b.father) ? 'Son familia.' : '';
}
export function wed(sim: Sim, ai: number, bi: number): void { const a = sim.person(ai), b = sim.person(bi); if (wedLock(sim, a, b) || !a || !b) return; if (a.set !== b.set) { const s = sim.sett(a.set) ?? sim.sett(b.set), m = sim.sett(a.set) ? b : a; if (s && !moveLock(sim, m, s)) relocate(sim, m.id, s.id); } marry(sim, a, b); sim.fx.push({ k: 'milagro', x: a.x, y: a.y, r: 1 }, { k: 'milagro', x: b.x, y: b.y, r: 1 }); }

export function preach(sim: Sim, rel: number, si: number): void {
  const r = sim.religion(rel), s = sim.sett(si); if (!r || !s) return; let n = 0; for (const p of sim.mem(s.id)) if (!p.dead && p.religion !== rel && sim.rng.chance(0.75)) { convert(sim, p, rel); n++; } if (!n) return; r.dead = 0;
  sim.fx.push({ k: 'milagro', x: s.x, y: s.y, r: 6 }); sim.log('religion', `Una revelación recorre ${s.name}: ${n} ${n === 1 ? 'persona abraza' : 'personas abrazan'} ${r.name}.`, 4, { set: s.id });
}
export function norm(sim: Sim, id: string, on: boolean): void { if (!NORMS[id] && id !== HANDS) return; sim.st.off = sim.st.off.filter((q) => q !== id); if (!on) sim.st.off.push(id); }
export function era(sim: Sim, v: number): void {
  const e = ERAS.find((q) => q[1] === v); if (!e) return; const st = sim.st; st.climateGoal = v; st.climate += (v - st.climate) * 0.5; sim.log('catastrofe', `Comienza la ${e[0].toLowerCase()}. ${e[2]}`, 4);
}
