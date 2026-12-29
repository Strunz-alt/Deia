import { expect, it } from 'vitest';
import { FORMS } from '../src/military/forms';
import { berth, inColumn } from '../src/military/ranks';
import { fromText, toText } from '../src/persistence/serialize';
import { Signs } from '../src/render/banners';
import { arena, type Host } from './arena';

const L: Host = { doc: 'legion', roles: ['pesada', 'pesada', 'pesada', 'arqueros'], n: 14, disc: 80 }, far = () => arena(7, L, { ...L, doc: 'falange', roles: ['piqueros', 'piqueros', 'arqueros'] }, { gap: 38 });
it('en camino marchan en columna, cada uno en su puesto, y el cartel lo dice un rato', () => {
  const q = far(); let held = 0, all = 0, days = 0; for (let i = 0; i < 16 && !q.a.bat; i++) { q.sim.step(); if (i < 8 || !inColumn(q.a)) continue; days++; for (const id of q.a.men) { const p = q.sim.person(id), s = berth(q.sim, q.a, id); if (!p || !s) continue; all++; if (Math.hypot(p.x - s.x, p.y - s.y) <= 2.5) held++; } }
  expect(days).toBeGreaterThan(2); expect(held / all).toBeGreaterThan(0.65);
  const g = far(), sg = new Signs(); g.sim.step(); const first = sg.list(g.sim, 0, (p) => p); expect(first.map((s) => s.text)).toContain('Columna de marcha'); expect(first[0].fresh).toBe(1); for (let t = 1000; t <= 7000; t += 1000) sg.list(g.sim, t, (p) => p); expect(sg.list(g.sim, 7500, (p) => p)).toHaveLength(0);
}, 60000);
it('en batalla cada formación lleva su nombre, y mirarlas no cambia la historia', () => {
  const q = far(), z = far(), sg = new Signs(), names = new Set<string>(); for (let i = 0; i < 45; i++) { q.sim.step(); z.sim.step(); if (q.a.bat) for (const s of sg.list(q.sim, i * 500, (p) => p)) names.add(s.text.replace(', deshecha', '')); }
  expect(names.size).toBeGreaterThan(0); for (const n of names) if (n !== 'Columna de marcha') expect(FORMS.map((f) => f.name)).toContain(n); expect([...names].some((n) => n !== 'Columna de marcha')).toBe(true); expect(toText(q.sim)).toBe(toText(z.sim));
}, 60000);
it('una partida guardada en plena marcha sigue igual al abrirla', () => { const q = far(); for (let i = 0; i < 10; i++) q.sim.step(); expect(q.a.trail?.length).toBeGreaterThan(1); const b = fromText(toText(q.sim)); for (let i = 0; i < 12; i++) { q.sim.step(); b.step(); } expect(toText(b)).toBe(toText(q.sim)); }, 60000);
