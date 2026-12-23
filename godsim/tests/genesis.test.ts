import { expect, test } from 'vitest';
import { chapters } from '../src/history/chronicle';
import { cradles, genesis } from '../src/sim/genesis';
import { fingerprint } from '../src/persistence/serialize';
import { run } from './helpers';

const opts = { name: 'Prueba', seed: 77, w: 128, h: 96, shape: 'continentes' as const, land: 0.5, warmth: 0, popCap: 800 };
test('el mundo inicial ubica a los tres pueblos separados y es reproducible', () => {
  const a = genesis(opts, [0, 1, 3]), b = genesis(opts, [0, 1, 3]);
  expect(a.spCount[0]).toBeGreaterThan(8); expect(a.spCount[1]).toBeGreaterThan(8); expect(a.spCount[3]).toBeGreaterThan(8); expect(fingerprint(a)).toBe(fingerprint(b));
  const c = cradles(genesis(opts, []), [0, 1, 3]); for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) expect(Math.hypot(c[i].x - c[j].x, c[i].y - c[j].y)).toBeGreaterThan(20);
});
test('cada grupo fundador abre un solo pueblo y la crónica lo cuenta', () => {
  const s = genesis(opts, [0, 1, 3]); run(s, 120 * 3);
  expect(s.livingKings().length).toBe(3); expect(s.st.kingdoms.length).toBe(3);
  const ch = chapters(s, { minImp: 1, type: '', text: '', kingdom: 0 }); expect(ch).toHaveLength(1); expect(ch[0].intro).toContain('habitantes');
  expect(chapters(s, { minImp: 1, type: 'fundacion', text: '', kingdom: 0 })[0].events.length).toBeGreaterThanOrEqual(3);
});
