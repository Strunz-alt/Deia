import { expect, test } from 'vitest';
import { findPath, stepCost } from '../src/ai/path';
import { B, isWater } from '../src/world/biomes';
import { computeRegions } from '../src/world/world';
import { prose } from '../src/history/prose';
import { make } from './helpers';

test('el mundo tiene mar, ríos, relieve y varios biomas', () => {
  for (const seed of ['uno', 'dos', 'tres']) {
    const w = make(seed, 192, 144).w, seen = new Set(w.biome); const land = [...w.biome].filter((b) => !isWater(b)).length / w.biome.length;
    expect(land).toBeGreaterThan(0.38); expect(land).toBeLessThan(0.52);
    for (const b of [B.SEA, B.RIVER, B.PLAINS, B.FOREST, B.HILLS, B.MOUNTAIN]) expect(seen.has(b), `${seed}: falta el bioma ${b}`).toBe(true);
    expect(seen.size).toBeGreaterThan(9);
  }
});

test('todo río llega a otra agua', () => {
  const w = make('rios', 160, 120).w; let bad = 0, total = 0; const seen = new Uint8Array(w.biome.length);
  for (let s = 0; s < w.biome.length; s++) {
    if (w.biome[s] !== B.RIVER || seen[s]) continue; const st = [s]; seen[s] = 1; let ok = false; total++;
    while (st.length) { const i = st.pop()!, x = i % w.w; for (const j of [x ? i - 1 : -1, x < w.w - 1 ? i + 1 : -1, i - w.w, i + w.w]) { if (j < 0 || j >= w.biome.length) continue; if (isWater(w.biome[j]) && w.biome[j] !== B.RIVER) ok = true; else if (w.biome[j] === B.RIVER && !seen[j]) { seen[j] = 1; st.push(j); } } }
    if (!ok) bad++;
  }
  expect(total).toBeGreaterThan(0); expect(bad).toBe(0);
});

test('las rutas son contiguas, transitables y respetan las regiones', () => {
  const w = make('ruta', 128, 96).w, reg = computeRegions(w); let found = 0;
  for (let k = 0; k < 400; k++) {
    const a = (k * 7919) % reg.length, b = (k * 104729 + 13) % reg.length; if (!reg[a] || !reg[b] || a === b) continue;
    const p = findPath(w, a % 128, (a / 128) | 0, b % 128, (b / 128) | 0, false, 1, 99999);
    if (reg[a] !== reg[b]) { expect(p).toBeNull(); continue; }
    expect(p).not.toBeNull(); found++; let c = a;
    for (const i of p!) { expect(Math.max(Math.abs((i % 128) - (c % 128)), Math.abs(((i / 128) | 0) - ((c / 128) | 0)))).toBe(1); expect(stepCost(w, i, false, 1)).toBeLessThan(99); c = i; }
    expect(c).toBe(b);
  }
  expect(found).toBeGreaterThan(20);
});

test('la prosa histórica usa artículos correctos', () => {
  expect(prose('Reino de Kar conquista Bor, que era de Tribu de Bor. 1 muertos.')).toBe('El Reino de Kar conquista Bor, que era de la Tribu de Bor. 1 muerto.');
  expect(prose('Muere Rey Alo Arce.')).toBe('Muere el rey Alo Arce.');
  expect(prose('Un golpe derroca a Emperatriz Ila de Reino de Kar.')).toBe('Un golpe derroca a la emperatriz Ila del Reino de Kar.');
  expect(prose('Cisma en Fe de Ashara.')).toBe('Cisma en la Fe de Ashara.');
});
