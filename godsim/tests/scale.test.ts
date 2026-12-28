import { expect, test } from 'vitest';
import { valley } from '../src/sim/scenario';
import { run } from './helpers';

for (const [n, days] of [[500, 240], [2000, 120], [10000, 24]]) test(`${n} habitantes: nadie se pierde y el pueblo se sostiene`, () => {
  const sim = valley(n); sim.st.off.push('pestes'); run(sim, days); const s = sim.livingSetts()[0]; expect(s.pop).toBeGreaterThan(n * 0.96); expect(sim.st.people.length).toBeGreaterThan(n * 0.96);
  const busy = sim.st.people.filter((p) => p.task).length; expect(busy).toBeGreaterThan(n * 0.5); expect(s.stock.every((v) => v > -0.001 && Number.isFinite(v))).toBe(true);
});
