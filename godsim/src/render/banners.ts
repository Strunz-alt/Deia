import { berthSeen, inColumn } from '../military/ranks';
import { spot } from '../military/battle';
import { FORMS } from '../military/forms';
import type { Sim } from '../sim/sim';
import type { Army, Person, Unit } from '../sim/state';

/** Lugar exacto de un soldado en su formación o en la columna, si está a un paso de él: se lo dibuja ahí para que la fila se vea derecha. */
export function aligned(sim: Sim, p: Person): { x: number; y: number; face: number } | undefined {
  const u = sim.squad.get(p.id), a = armyOf(sim, p.army); if (!a || p.id === a.general) return; if (!a.bat && !inColumn(a)) return; if (a.bat && u?.cmd?.k === 'huir') return;
  const q = a.bat ? spot(sim, p, a) : berthSeen(a, p.id); return q && Math.hypot(p.x - q.x, p.y - q.y) <= 1.7 ? { ...q, face: a.bat && u ? Math.sign(Math.round(u.fx * 3)) : 0 } : undefined;
}
const armyOf = (sim: Sim, id: number): Army | undefined => sim.st.armies.find((a) => a.id === id);

export interface Sign { text: string; x: number; y: number; col: number; /** De 1, recién adoptada, a 0. */ fresh: number; /** Clases de tropa que la forman. */ roles?: string[] }
const HOLD = 4500, FADE = 1500;
/** Nombres de las formaciones sobre la tropa. En batalla quedan mientras dure; en marcha, sólo un momento. */
export class Signs {
  private seen = new Map<number, { form: number; t: number; at: number }>();
  private note(id: number, form: number, now: number): number { let s = this.seen.get(id); if (!s || s.form !== form || now - s.at > 3000) this.seen.set(id, (s = { form, t: now, at: now })); s.at = now; return Math.max(0, Math.min(1, (HOLD + FADE - (now - s.t)) / FADE)); }
  /** `at`: dónde se ve a cada uno. */ list(sim: Sim, now: number, at: (p: Person) => { x: number; y: number }): Sign[] {
    const out: Sign[] = [], by = new Map<number, Unit[]>(); if (this.seen.size > 400) this.seen.clear();
    for (const u of sim.st.units) if (u.army && !u.kind && !u.dead && u.cmd && u.cmd.k !== 'huir') { const l = by.get(u.army); if (l) l.push(u); else by.set(u.army, [u]); }
    for (const a of sim.st.armies) {
      const col = sim.king(a.kingdom)?.color ?? 7; if (!a.bat) { if (inColumn(a) && a.men.length > 5) { const g = sim.person(a.general), f = this.note(-a.id, -1, now); if (g && f > 0) out.push({ text: 'Columna de marcha', x: at(g).x, y: at(g).y - 5, col, fresh: f }); } continue; }
      // Unidades vecinas en la misma formación comparten cartel.
      const groups: { form: number; us: Unit[]; fresh: number }[] = []; for (const u of by.get(a.id) ?? []) { const fresh = this.note(u.id, u.form, now), g = groups.find((q) => q.form === u.form && q.us.some((o) => Math.hypot(o.x - u.x, o.y - u.y) < 10)); if (g) { g.us.push(u); g.fresh = Math.max(g.fresh, fresh); } else groups.push({ form: u.form, us: [u], fresh }); }
      for (const g of groups) { let sx = 0, n0 = 0, top = 1e9; for (const u of g.us) for (const id of u.men) { const p = sim.person(id); if (!p || p.army !== a.id || Math.abs(p.x - u.x) >= 7 || Math.abs(p.y - u.y) >= 7) continue; const q = at(p); sx += q.x; n0++; top = Math.min(top, q.y); } if (!n0) continue;
        const n = g.us.length, ord = g.us.reduce((s, u) => s + u.ord, 0) / n; out.push({ text: FORMS[g.form].name + (ord < 25 ? ', deshecha' : ''), x: sx / n0, y: top - 2, col, fresh: g.fresh, roles: g.us.flatMap((u) => (u.subs.length ? [u.role, u.sub] : [u.role])) }); }
    } return out;
  }
}
