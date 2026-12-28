import { ban } from '../juris/works';
import { TECH_BY_ID, available } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { CRAFT, nameOf } from './arts';
import { hurdle, invent, inventor } from './finds';
import { missing, note } from './realm';

/** Órdenes sobre los saberes: qué se enseña primero en una ciudad, qué estudia un reino, qué guarda en secreto, qué libro manda quemar o vuelve a permitir, y la inspiración divina de una mejora que la ciudad ya podría idear. */
export type LoreCommand = { k: 'saber'; op: 'foco' | 'inspirar'; s: number; id: string } | { k: 'saber'; op: 'rumbo' | 'secreto'; r: number; id: string; on: boolean } | { k: 'saber'; op: 'quemar' | 'permitir'; r: number; w: number };
export function loreCommand(sim: Sim, c: LoreCommand): void {
  if (c.op === 'foco' || c.op === 'inspirar') {
    const s = sim.sett(c.s), k = s && sim.king(s.kingdom); if (!s || !k || (c.id && !TECH_BY_ID[c.id] && !CRAFT[c.id])) return;
    if (c.op === 'foco') { s.edu.focus = s.edu.focus === c.id ? '' : c.id; return; }
    const d = CRAFT[c.id]; if (!d || s.edu.n[d.id] || hurdle(sim, s, k, d)) return; invent(sim, s, k, d, inventor(sim, s, d)!, 'divina'); return;
  }
  const o = c as Extract<LoreCommand, { r: number }>, k = sim.king(o.r); if (!k || k.dead) return;
  if (o.op === 'rumbo') { const t = TECH_BY_ID[o.id]; if (t && available(k).includes(t) && !missing(sim, k, t)) k.research = t.id; return; }
  if (o.op === 'secreto') { if (!TECH_BY_ID[o.id] && !CRAFT[o.id]) return; const has = k.wis.secret.includes(o.id); if (o.on === has) return; if (o.on) k.wis.secret.push(o.id); else k.wis.secret = k.wis.secret.filter((q) => q !== o.id); note(sim, k, o.on ? `Prohíbe enseñar ${nameOf(o.id).toLowerCase()} a gente de afuera.` : `Vuelve a enseñar ${nameOf(o.id).toLowerCase()} a gente de afuera.`); return; }
  if (o.op === 'quemar' || o.op === 'permitir') { const w = sim.st.texts.find((q) => q.id === o.w && q.art); if (!w) return; if (o.op === 'permitir') { w.ban = w.ban.filter((q) => q !== k.id); note(sim, k, `Vuelve a permitir «${w.t}».`); } else { const n = ban(sim, k, w); note(sim, k, `Prohíbe «${w.t}» y quema ${n} ${n === 1 ? 'copia' : 'copias'}.`); } }
}
