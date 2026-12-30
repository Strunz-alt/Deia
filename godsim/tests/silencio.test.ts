import { describe, expect, it } from 'vitest';
import { TPY } from '../src/core/calendar';
import { fromText, toText } from '../src/persistence/serialize';
import { seaNear } from '../src/divine/locks';
import { runCommand, type Command } from '../src/sim/commands';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { aimAt, GROUPS, type Tool } from '../src/ui/tools';

/** Lo que se puede ver o leer del mundo: todo, menos el azar y los contadores internos. */
const face = (sim: Sim): number => {
  let h = 7; const mix = (v: number) => { h = (Math.imul(h ^ (v * 16) | 0, 0x01000193) + (h >>> 13)) | 0; }, w = sim.w as never as Record<string, unknown>;
  for (const k of Object.keys(w).sort()) { const a = w[k]; if (ArrayBuffer.isView(a)) { const l = a as Uint8Array; for (let i = 0; i < l.length; i++) mix(l[i]); } }
  const s = JSON.stringify({ ...sim.st, w: 0, rng: 0, nextId: 0 }); for (let i = 0; i < s.length; i++) mix(s.charCodeAt(i)); return h;
};
const base = (() => { const sim = legalCase('liga', 4); for (let i = 0; i < TPY / 4; i++) sim.step(); return toText(sim); })();
/** Lugares bien distintos: cada bioma, el centro de una ciudad, una casa, gente suelta y el mar abierto. */
const places = (sim: Sim): [number, number][] => { const w = sim.w, seen = new Set<number>(), l: [number, number][] = []; for (let i = 0; i < w.biome.length; i += 7) { const b = w.biome[i], x = i % w.w, y = (i / w.w) | 0; if (!seen.has(b) && x > 2 && y > 2 && x < w.w - 3 && y < w.h - 3) { seen.add(b); l.push([x, y]); } } for (const s of sim.livingSetts().slice(0, 2)) l.push([s.x, s.y], [s.x + s.radius + 9, s.y]); const p = sim.st.people.find((q) => !q.army && Math.hypot(q.x - sim.livingSetts()[0].x, q.y - sim.livingSetts()[0].y) > 5); if (p) l.push([p.x, p.y]); return l.filter(([x, y]) => x >= 0 && y >= 0 && x < w.w && y < w.h); };
/** Prueba una herramienta: o dice por qué no, o el mundo cambia. */
function tries(t: Tool): string[] {
  const mute: string[] = []; let sim = fromText(base), was = face(sim);
  const go = (c: Command | string, at: string) => { if (typeof c === 'string') { if (!c) mute.push(`${t.name} ${at}: aviso vacío`); return; } if (c.k === 'jugar') return; runCommand(sim, c); const now = face(sim); if (now === was) mute.push(`${t.name} ${at}: no pasó nada`); else was = now; };
  if (t.cast) for (const [x, y] of places(sim)) { if (t.begin) { const no = t.begin(sim, x, y); if (no) continue; } go(t.cast(sim, x, y, t.radius, { kind: 'tile', id: sim.idx(x, y) }), `en ${x},${y}`); }
  else if (t.run && t.steps) for (const [x, y] of places(sim)) for (const [u, v] of t.steps.length > 1 ? places(sim).slice(-4) : [[x, y]]) { const ids = t.steps.map((st, n) => aimAt(sim, st.aim, { kind: 'tile', id: sim.idx(n ? u : x, n ? v : y) }, n ? u : x, n ? v : y)); if (ids.every(Boolean)) go(t.run(sim, ids), ids.join('→')); }
  return mute;
}
describe('ninguna herramienta falla en silencio', () => {
  it('un tsunami tierra adentro avisa por qué no puede, antes de gastarlo', () => {
    const sim = legalCase('antiguo', 4), w = sim.w, t = GROUPS.flatMap((g) => g.sets.flat()).find((q) => q.id === 'tsunami')!; let at = [0, 0]; for (let i = 0; i < w.biome.length && !at[0]; i++) { const x = i % w.w, y = (i / w.w) | 0; if (x > 20 && y > 20 && x < w.w - 20 && y < w.h - 20 && !seaNear(sim, x, y)) at = [x, y]; }
    expect(at[0]).toBeGreaterThan(0); expect(t.cast!(sim, at[0], at[1], 16, { kind: 'tile', id: 0 })).toMatch(/nace del mar/);
  });
  for (const g of GROUPS) it(g.name, () => { const out: string[] = []; for (const t of g.sets.flat()) if (!t.grab && !t.edits) out.push(...tries(t).slice(0, 2)); expect(out).toEqual([]); }, 240_000);
});
