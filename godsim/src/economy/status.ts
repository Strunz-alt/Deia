import { ordeal } from '../mind/memory';
import { lastOf } from '../news/events';
import { HERITAGES } from './heritage';
import { hasTech } from '../politics/tech';
import { atWarAny } from '../politics/kingdom';
import type { Sim } from '../sim/sim';
import { R, type BuildingType, type Person, type Settlement } from '../sim/state';
import { PH, W, mineable, shortage } from './jobs';
import { hasBuilding } from './buildings';
import { knows } from './sources';
import { TPY } from '../core/calendar';

export const STAGES = ['Campamento', 'Aldea', 'Aldea desarrollada', 'Pueblo', 'Ciudad', 'Capital'];
const SHOPS: BuildingType[] = ['aserradero', 'horno', 'herreria', 'taller', 'molino'], CIVIC: BuildingType[] = ['templo', 'ayuntamiento', 'taberna', 'biblioteca', 'escuela', 'universidad', 'hospital', 'esc_derecho', 'academia', 'torre_arcana', 'concejo', 'juzgado', 'esc_magia', 'gremio', 'banos', 'teatro', ...HERITAGES];
/** Etapa que el pueblo sostiene hoy. Exige gente e instituciones; si las pierde, retrocede. */
export function stageOf(sim: Sim, s: Settlement): number {
  const n = (l: BuildingType[]) => l.filter((t) => hasBuilding(sim, s, t)).length, slack = (pop: number, st: number) => s.pop >= pop * (s.stage >= st ? 0.75 : 1);
  if (!slack(20, 1) || s.housing < s.pop * 0.4 || !(s.fields.length || hasBuilding(sim, s, 'corral'))) return 0;
  if (!slack(45, 2) || !(hasBuilding(sim, s, 'granero') || hasBuilding(sim, s, 'almacen')) || n(SHOPS) < 2) return 1;
  if (!slack(90, 3) || !hasBuilding(sim, s, 'mercado') || n(SHOPS) < 3 || n(CIVIC) < 1) return 2;
  if (!slack(180, 4) || !hasBuilding(sim, s, 'ayuntamiento') || n(CIVIC) < 3 || !(s.wallsMax || hasBuilding(sim, s, 'cuartel'))) return 3;
  return sim.king(s.kingdom)?.capital === s.id && hasBuilding(sim, s, 'palacio') ? 5 : 4;
}
export function updateStage(sim: Sim, s: Settlement): void {
  const n = stageOf(sim, s), o = s.stage; if (n === o) return; s.stage = n; if (n + o < 2 && o) return;
  const was = STAGES[o].toLowerCase(), now = STAGES[n].toLowerCase();
  if (n > o) { if (n > 1) sim.log('economia', `${s.name} deja de ser ${was} y se convierte en ${now}.`.replace('una ', ''), n > 3 ? 3 : 2, { set: s.id }); } else sim.log('economia', `${s.name} decae: de ${was} vuelve a ser ${now}.`, 2, { set: s.id });
}

export const CRISES: Record<string, { name: string; log: (s: string) => string; imp: number }> = {
  hambre: { name: 'Hambruna', log: (s) => `El hambre se instala en ${s}: los graneros no alcanzan.`, imp: 3 }, sed: { name: 'Falta de agua', log: (s) => `Falta el agua en ${s}.`, imp: 3 },
  minas: { name: 'Minas agotadas', log: (s) => `Se agotan los yacimientos que ${s} conocía.`, imp: 2 }, bosque: { name: 'Deforestación', log: (s) => `No quedan bosques que talar alrededor de ${s}.`, imp: 2 },
  hacinamiento: { name: 'Hacinamiento', log: (s) => `${s} no tiene techo para todos sus habitantes.`, imp: 2 }, peste: { name: 'Epidemia', log: () => '', imp: 0 }, bloqueo: { name: 'Bloqueo', log: (s) => `La guerra corta los caminos de ${s}.`, imp: 2 },
  herramientas: { name: 'Sin herramientas', log: (s) => `En ${s} se trabaja a mano: no quedan herramientas.`, imp: 1 },
};
export function updateCrises(sim: Sim, s: Settlement, thirsty: number): void {
  const k = sim.king(s.kingdom), on: string[] = [];
  if (s.hungry > 28) on.push('hambre'); if (thirsty > 0.25) on.push('sed'); if (s.plague) on.push('peste'); if (s.pop > 30 && s.pop > s.housing * 1.35 + 6) on.push('hacinamiento');
  if (hasTech(k, 'metalurgia') && s.pop > 30 && !mineable(sim, s).some((r) => r !== R.CLAY && knows(sim, s, r))) on.push('minas');
  if (s.pop > 25 && s.near.trees.length < 4 && shortage(s, R.WOOD) > 0.4) on.push('bosque'); if (sim.tick - s.alarm < 60 && atWarAny(sim, s.kingdom)) on.push('bloqueo'); if (hasTech(k, 'metalurgia') && s.pop > 30 && s.stock[R.TOOLS] < 1 && hasBuilding(sim, s, 'herreria')) on.push('herramientas');
  for (const c of on) if (!s.crises.some((q) => q.k === c)) { s.crises.push({ k: c, t: sim.tick }); if (c === 'hambre') ordeal(sim, sim.mem(s.id).filter((p) => p.hunger > 45), 'hambre', { set: s }); const d = CRISES[c]; if (d.imp && sim.tick - (s.lastCrisis[c] ?? -9999) > TPY * 6) sim.log('economia', d.log(s.name), d.imp, { set: s.id, th: `e${s.id}`, why: c === 'hambre' ? [lastOf(sim, TPY * 2, (e) => e.type === 'catastrofe' && /sequía/.test(e.s) && sim.st.droughts.some((q) => q.x === e.x && q.y === e.y && Math.hypot(q.x - s.x, q.y - s.y) <= q.r))] : c === 'bloqueo' ? [lastOf(sim, 1e9, (e) => e.th?.[0] === 'g' && e.imp === 5 && e.k.includes(s.kingdom) && sim.st.wars.some((w) => !w.end && `g${w.id}` === e.th))] : [] }); s.lastCrisis[c] = sim.tick; }
  s.crises = s.crises.filter((q) => on.includes(q.k));
}

/** Estado visible de una persona dentro de su máquina de comportamiento. */
export function stateOf(sim: Sim, p: Person): string {
  const t = p.task; if (p.army) return p.path ? 'En marcha' : 'En campaña'; if (p.exp) return sim.st.fleets.some((f) => f.id === p.exp) ? 'En la flota' : 'En expedición'; if (!t) return p.job === 'ninguno' ? 'Desocupado' : 'Buscar trabajo';
  switch (t.k) {
    case 'comer': return 'Comer'; case 'beber': return 'Beber'; case 'descansar': return p.path ? 'Volver a casa' : 'Descansar'; case 'huir': return 'Huir'; case 'defender': return 'Defenderse'; case 'cazar': return 'Perseguir una presa'; case 'comerciar': return t.ph === 1 ? 'Descargar y negociar' : 'Transportar';
    case 'construir': return t.ph === PH.FETCH ? 'Buscar materiales' : t.ph === PH.SITE ? (p.path ? 'Transportar' : 'Depositar') : p.path ? 'Desplazarse al trabajo' : 'Construir';
    case 'trabajar': { const raw = [W.GATHER, W.CHOP, W.MINE, W.FISH, W.HARVEST, W.WATER].includes(t.a as never); return t.ph === PH.FETCH ? 'Buscar insumos' : t.ph === PH.GO ? (raw ? 'Desplazarse al recurso' : 'Desplazarse al trabajo') : t.ph === PH.WORK ? (raw ? 'Recolectar' : 'Trabajar') : t.ph === PH.PICK ? 'Recoger objeto' : t.ph === PH.UNLOAD ? 'Depositar' : 'Transportar'; }
    case 'forrajear': return 'Buscar alimento'; case 'explorar': return 'Explorar'; case 'migrar': return 'Migrar'; default: return 'Tiempo libre';
  }
  void sim;
}
