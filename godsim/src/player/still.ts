import { remember as recall } from '../mind/memory';
import { mkTask } from '../ai/people';
import { goTo } from '../ai/move';
import { learn } from '../economy/jobs';
import { convert, relate } from '../entities/life';
import { openCase } from '../law/crime';
import { has } from '../law/legal';
import type { Sim } from '../sim/sim';
import { P, S, type Person, type Settlement } from '../sim/state';
import { inMap } from '../world/world';
import { walkable } from '../world/biomes';
import { folk } from './harm';
import { dist, say } from './me';
import type { Avatar, Still } from './types';

/** Tareas sostenidas: el personaje se queda en su sitio y algo crece a su alrededor. */
export const STILL: Record<string, { doing: string; crowd: number }> = { predicar: { doing: 'Predicando', crowd: 8 }, orar: { doing: 'En oración', crowd: 6 }, meditar: { doing: 'Meditando', crowd: 0 }, 'enseñar': { doing: 'Enseñando', crowd: 7 }, campaña: { doing: 'Hablándole al pueblo', crowd: 8 } };
export function begin(sim: Sim, p: Person, a: string, days: number): void { const v = sim.st.player!; v.still = { a, x: p.x, y: p.y, t: 0, days, crowd: [] }; p.path = null; p.task = null; }

/** Voz de quien habla en público, 0-1. */
export const voice = (p: Person, fervor = 0): number => Math.min(1, 0.18 + p.skills[S.LEAD] / 260 + p.skills[S.LORE] / 420 + p.pers[P.SOC] / 420 + p.fame / 420 + fervor / 260);
const idle = (sim: Sim, q: Person) => !q.army && !q.exp && !q.party && q.jail <= sim.tick && q.held <= sim.tick && (!q.task || q.task.k === 'pasear' || q.task.k === 'socializar' || (q.task.k === 'trabajar' && q.task.ph < 2 && q.carryN < 1)) && q.hunger < 70 && q.thirst < 75;
/** Llama a los vecinos: cada día se acercan algunos, según la voz de quien habla. */
function gatherAround(sim: Sim, p: Person, v: Still, r: number, pull: number, want: (q: Person) => boolean): void {
  let n = 0; for (const q of folk(sim, v.x, v.y, r)) {
    if (n > 3 || q === p || v.crowd.includes(q.id) || !idle(sim, q) || !want(q) || !sim.rng.chance(pull)) continue;
    for (let t = 0; t < 5; t++) { const x = v.x + sim.rng.range(-2, 2), y = v.y + sim.rng.range(-2, 2); if ((x === v.x && y === v.y) || !inMap(sim.w, x, y) || !walkable(sim.w.biome[sim.idx(x, y)])) continue; if (goTo(sim, q, x, y)) { q.task = mkTask('rezar', x, y, Math.max(2, v.days - v.t + 1)); v.crowd.push(q.id); n++; break; } }
  }
}
const listeners = (sim: Sim, v: Still): Person[] => v.crowd.map((id) => sim.person(id)).filter((q): q is Person => !!q && !q.dead && dist(q, v.x, v.y) <= 4);
/** Cuánta gente está escuchando ahora. */
export const audience = (sim: Sim): number => { const v = sim.st.player?.still; return v ? listeners(sim, v).length : 0; };

export function stillDay(sim: Sim, p: Person, a: Avatar, s?: Settlement): void {
  const v = a.still!, r = STILL[v.a]?.crowd ?? 0; v.t++; if (s && sim.tick - s.alarm < 2 && v.a !== 'meditar') { a.still = null; say(sim, 'La alarma dispersa a todos.', false); return; }
  if (v.a === 'meditar') p.mana = Math.min(p.gift, p.mana + 3); else gatherAround(sim, p, v, r, voice(p, a.fervor) * (v.a === 'orar' ? 0.5 : 0.75), (q) => v.a !== 'orar' || (!!p.religion && q.religion === p.religion));
  if (v.a === 'predicar' && v.t % 4 === 0) sim.fx.push({ k: 'cura', x: p.x, y: p.y }); if (v.t >= v.days) { a.still = null; finish(sim, p, a, v, s); }
}
const people = (n: number) => (n === 1 ? '1 persona' : `${n} personas`);
function finish(sim: Sim, p: Person, a: Avatar, v: Still, s?: Settlement): void {
  const l = listeners(sim, v), { rng } = sim; for (const id of v.crowd) { const q = sim.person(id); if (q?.task?.k === 'rezar') q.task.t = Math.min(q.task.t, 1); }
  if (v.a === 'meditar') { if (p.gift < 100 && rng.chance(0.3)) p.gift++; say(sim, `Tu maná vuelve: ${Math.round(p.mana)} de ${Math.round(p.gift)}.`); return; }
  if (v.a === 'orar') { a.fervor = Math.min(100, a.fervor + 14 + l.length * 2); p.happy = Math.min(100, p.happy + 5); if (rng.chance(0.4)) p.pers[P.PIE] = Math.min(100, p.pers[P.PIE] + 1); learn(sim, p, S.LORE, 6); for (const q of l) { q.happy = Math.min(100, q.happy + 4); relate(q, p.id, 3); } say(sim, `Oraste${l.length ? ` junto a ${people(l.length)}` : ' en soledad'}. Tu fervor sube a ${Math.round(a.fervor)}.`); return; }
  if (v.a === 'enseñar') { for (const q of l) { const k = p.job === 'filósofo' ? S.LORE : rng.pick([S.LORE, S.CRAFT, S.LEAD]); q.skills[k] = Math.min(100, q.skills[k] + 1 + Math.round(p.skills[S.LORE] / 35)); q.happy = Math.min(100, q.happy + 2); relate(q, p.id, 6); recall(sim, q, 'maestro', { a: p, s: 'mucho', f: 0.8 }); } learn(sim, p, S.LORE, 12); learn(sim, p, S.LEAD); p.fame += l.length * 0.4; const k = sim.kingOf(p); if (k) { k.know += l.length * 0.5; k.knowTotal += l.length * 0.5; } say(sim, l.length ? `Enseñaste a ${people(l.length)}: salen sabiendo más.` : 'Nadie se acercó a escuchar la lección.', l.length > 0); return; }
  if (v.a === 'campaña') { for (const q of l) { relate(q, p.id, 5 + Math.round(p.skills[S.LEAD] / 14)); q.happy = Math.min(100, q.happy + 1); } learn(sim, p, S.LEAD, 6); learn(sim, p, S.LEAD); p.fame += Math.min(4, 0.5 + l.length * 0.3); say(sim, l.length ? `Te escucharon ${people(l.length)}. Tu nombre suena para el próximo cargo.` : 'La plaza estaba vacía: nadie se detuvo.', l.length > 0); return; }
  // Predicar: se convence más al que no cree, al que ya quiere a quien habla y al que escucha con fervor.
  let n = 0, own = 0; for (const q of l) {
    if (q.religion === p.religion) { own++; q.happy = Math.min(100, q.happy + 5); q.pers[P.PIE] = Math.min(100, q.pers[P.PIE] + 1); q.loyal = Math.min(100, q.loyal + 1); relate(q, p.id, 4); continue; }
    const tie = q.rel.find((r) => r.id === p.id)?.v ?? 0; if (rng.chance((q.religion ? 0.06 : 0.24) + voice(p, a.fervor) * 0.42 + tie / 300 - (q.religion ? q.pers[P.PIE] / 380 : 0) + (sim.religion(p.religion)?.virtue === 'proselitismo' ? 0.12 : 0))) { convert(sim, q, p.religion); relate(q, p.id, 10); n++; } else relate(q, p.id, 1);
  }
  learn(sim, p, S.LEAD, 12); learn(sim, p, S.LORE); a.fervor = Math.max(0, a.fervor - 12); p.fame += n * 0.6 + l.length * 0.1; const name = sim.religion(p.religion)?.name ?? 'tu fe';
  say(sim, l.length ? `Te escucharon ${people(l.length)}: ${n ? `${n === 1 ? 'una abraza' : `${n} abrazan`} ${name}` : 'nadie cambia de fe esta vez'}${own ? `, y ${own === 1 ? 'un fiel sale' : `${own} fieles salen`} con más ánimo` : ''}.` : 'Nadie se acercó. Probá más cerca de la gente, o rezá antes para juntar fervor.', l.length > 0); if (n) sim.fx.push({ k: 'milagro', x: p.x, y: p.y, r: 2 });
  const k = s && sim.king(s.kingdom); if (s && k && has(k, 'cultos_prohib') && s.religion && p.religion !== s.religion && l.some((q) => q.religion !== p.religion)) { const c = openCase(sim, s, k, { crime: 'cultos', author: p.id, suspect: p.id, x: p.x, y: p.y, ev: 62 }); if (c) say(sim, `En ${k.name} tu culto está prohibido: te denunciaron por predicarlo.`, false); }
}
