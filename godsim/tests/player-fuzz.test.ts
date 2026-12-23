import { expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { fromText, toText } from '../src/persistence/serialize';
import { actionsFor, lockOf } from '../src/player/actions';
import { choices, explain } from '../src/player/ballots';
import { playLock } from '../src/player/control';
import { partyOf } from '../src/myth/parties';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { furnish, run, sound } from './helpers';

/** Juega al azar con mucha gente: usa cualquier acción, vota, camina y guarda. Nada puede romperse ni quedar mudo. */
function wander(sim: Sim, seed: number, rounds: number, used: Set<string>): void {
  const r = new Rng(seed); furnish(sim); const go = (c: Parameters<Sim['send']>[0]) => { sim.send(c); sim.flush(); };
  for (let n = 0; n < rounds; n++) {
    const l = sim.st.people.filter((p) => !playLock(sim, p)), k = sim.livingKings()[0], vip = [k.ruler, k.mil.gen, ...k.legal.inst.flatMap((i) => i.members), ...sim.livingSetts().flatMap((s) => [...s.judges, ...s.city.council, s.mayor])].filter((id) => sim.person(id)); const id = r.chance(0.5) && vip.length ? r.pick(vip) : r.pick(l).id; go({ k: 'jugar', id });
    for (let m = 0; m < 6; m++) {
      const p = sim.person(id); if (!p) break; for (const b of [...sim.st.player!.ballots]) if (b.vote === null) { expect(explain(sim, b).title.length).toBeGreaterThan(3); go({ k: 'votar', b: b.id, v: r.pick(choices(sim, b)).v, habla: r.chance(0.5) }); }
      const all = actionsFor(sim, p), fresh = all.filter((q) => !used.has(q.id) && !lockOf(sim, p, q)), a = r.pick(fresh.length && r.chance(0.6) ? fresh : all); if (r.chance(0.15)) go({ k: 'andar', dx: r.range(-1, 1), dy: r.range(-1, 1) }); else if (r.chance(0.15)) { const q = r.pick(sim.st.people); go({ k: 'tocar', x: q.x, y: q.y, on: 'persona', id: q.id }); }
      else { const lock = lockOf(sim, p, a), o = lock ? undefined : a.pick?.(sim, p), v = o?.length ? r.pick(o).v : '', q = r.pick(sim.st.people), was = sim.st.player!.n; go({ k: 'actuar', a: a.id, v, x: Math.min(sim.w.w - 1, Math.max(0, p.x + r.range(-8, 8))), y: Math.min(sim.w.h - 1, Math.max(0, p.y + r.range(-8, 8))), id: q.id, on: 'persona' }); if (sim.person(id)) expect(sim.st.player!.n, a.id).toBeGreaterThan(was); if (!lock && sim.st.player!.log.at(-1)?.ok) used.add(a.id); }
      run(sim, 4 + r.int(9)); const log = sim.st.player!.log; for (const e of log) expect(e.s, e.s).not.toMatch(/undefined|NaN|null|\[object|✗/);
    }
  }
  sound(sim); const b = fromText(toText(sim)); run(sim, 15); run(b, 15); expect(toText(b)).toBe(toText(sim));
}
const used = new Set<string>();
it.each([['ciudad', 1, 24], ['republica', 2, 34], ['militar', 3, 34], ['judicial', 4, 30]] as const)('jugar al azar en %s no rompe nada', (id, seed, n) => { wander(legalCase(id, seed), seed, n, used); }, 120000);
it('casi todas las acciones sirvieron al menos una vez', () => { expect(used.size, [...used].sort().join(' ')).toBeGreaterThan(45); });
it('una partida reunida por quien juega sale y vuelve', () => {
  const sim = legalCase('ciudad', 6), go = (c: Parameters<Sim['send']>[0]) => { sim.send(c); sim.flush(); }, s = sim.livingSetts()[0], p = sim.mem(s.id).find((q) => sim.adult(q) && !q.office && !q.army && !q.master && !q.preg && s.mayor !== q.id && sim.kingOf(q)!.ruler !== q.id && Math.max(Math.abs(q.x - s.x), Math.abs(q.y - s.y)) < s.radius)!; p.skills[5] = 80; go({ k: 'jugar', id: p.id }); go({ k: 'actuar', a: 'partida' });
  const g = partyOf(sim, p); expect(g?.leader, sim.st.player!.log.at(-1)!.s).toBe(p.id); sim.st.creatures.length = 0; sim.st.ruins.push({ ...(sim.st.ruins[0] ?? { set: 0, dug: 0 }), set: 0, x: Math.min(sim.w.w - 3, p.x + 14), y: p.y, dug: 0 } as never); const o = actionsFor(sim, p).find((a) => a.id === 'aventura')!.pick!(sim, p); expect(o.length).toBeGreaterThan(0); go({ k: 'actuar', a: 'aventura', v: o[0].v }); expect(g!.goal).not.toBe('descanso'); const x = p.x; run(sim, 12); expect(p.x).not.toBe(x); go({ k: 'actuar', a: 'volver' }); expect(g!.goal).toBe('volver');
});
