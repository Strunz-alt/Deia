import { TPY } from '../core/calendar';
import { fact } from '../law/legal';
import type { Sim } from '../sim/sim';
import type { Press } from '../sim/state';
import { MEDIA } from './press';

/** Todo lo que quien juega puede hacer con la crónica. Leer, guardar y ajustar no tocan el mundo; callar a un medio, sí. */
export type PressCommand = { k: 'prensa'; op: 'leer' | 'guardar' | 'visto' | 'ojos' | 'callar'; id: number } | { k: 'aviso'; f: 'on' | 'min' | 'gap' | 'stop' | 'todo'; v: number } | { k: 'aviso'; f: 'off'; v: string };
export function pressOrder(sim: Sim, c: PressCommand): void {
  const st = sim.st.press; if (c.k === 'aviso') { const n: Press['note'] = st.note; if (c.f === 'todo') { st.hush = !c.v; if (c.v) st.read = sim.tick; } else if (c.f === 'off') n.off = n.off.includes(c.v) ? n.off.filter((q) => q !== c.v) : [...n.off, c.v].sort(); else if (c.f === 'on') n.on = !!c.v; else if (c.f === 'stop') n.stop = !!c.v; else if (c.f === 'min') n.min = Math.max(1, Math.min(4, Math.round(c.v))); else n.gap = Math.max(1, Math.min(30, Math.round(c.v))); return; }
  if (c.op === 'visto') { st.read = sim.tick; return; } if (c.op === 'ojos') { st.eye = c.id > 0 && !sim.king(c.id) ? 0 : Math.max(-1, c.id); return; }
  if (c.op === 'callar') { const m = st.media.find((q) => q.id === c.id), k = m && sim.king(m.k); if (!m || !k || m.dead) return; const on = m.gag <= sim.tick; m.gag = on ? sim.tick + TPY : 0; if (on) k.legal.trust = Math.max(0, k.legal.trust - 1); const e = sim.log('ley', on ? `${k.name} hace callar a «${m.name}» por un año.` : `«${m.name}» vuelve a salir en ${k.name}.`, 2, { set: m.set, k: [k.id], th: `m${m.id}` }); fact(sim, k, 'gobierno', e.s); return; }
  const e = sim.st.events.find((q) => q.id === c.id); if (!e) return; if (c.op === 'leer') e.rd = 1; else e.fav = e.fav ? 0 : 1;
}
/** Lo que ocurrió desde la última vez que se leyó todo. */
export const unread = (sim: Sim, e: { t: number; rd?: number }): boolean => !e.rd && e.t > sim.st.press.read;
export const tradeOf = (k: keyof typeof MEDIA) => MEDIA[k];
