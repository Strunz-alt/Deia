import { describe, expect, it, vi } from 'vitest';
import { TPY } from '../src/core/calendar';
import { count, polish, prose, the, agree } from '../src/history/prose';
import { legalCase } from '../src/sim/cases';
import { genesis } from '../src/sim/genesis';
import type { Sim } from '../src/sim/sim';
import { inspect } from '../src/ui/inspector';
import { newLawUi } from '../src/ui/law';
import { newPanelState, panel, PANELS } from '../src/ui/panels';
import { defects, seen, written } from './lint';

/** Un lienzo de mentira: las fichas dibujan retratos y acá sólo importan las palabras. */
const pen = (): unknown => new Proxy(() => undefined, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(65536) : pen()), apply: () => pen(), set: () => true });
vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen(), toDataURL: () => '' }) });
const few = (l: Iterable<string>): string[] => { const out = new Set<string>(); for (const t of l) for (const d of defects(t)) if (out.size < 25) out.add(d.replace(/\d+/g, '#')); return [...out]; };
function* screens(sim: Sim): Generator<string> {
  const ps = newPanelState(), show = function* (h: string): Generator<string> { yield* seen(polish(h)); };
  for (const [id] of PANELS) yield* show(panel(sim, id, ps));
  for (const s of sim.st.settlements.slice(0, 8)) for (const tab of ['resumen', 'trabajo', 'economia', 'gobierno', 'defensa'] as const) yield* show(inspect(sim, { kind: 'asentamiento', id: s.id }, tab));
  for (const k of sim.st.kingdoms.slice(0, 6)) for (const tab of ['resumen', 'gobierno', 'leyes', 'sociedad', 'economia', 'ejercito'] as const) yield* show(inspect(sim, { kind: 'reino', id: k.id }, undefined, { ...newLawUi(), tab }));
  for (const p of [...sim.st.people.filter((_q, i) => i % 9 === 0).slice(0, 60), ...sim.st.graves.slice(-25)]) for (const tab of ['resumen', 'persona', 'vinculos', 'historia', 'bienes'] as const) yield* show(inspect(sim, { kind: 'persona', id: p.id }, undefined, undefined, tab));
}
describe('las palabras concuerdan', () => {
  it('artículo, género, número y enlaces', () => {
    expect([the('Peste gris'), the('Sudor negro'), the('Mal del sueño', true), the('Hijos del Alba')]).toEqual(['la Peste gris', 'el Sudor negro', 'El Mal del sueño', 'los Hijos del Alba']);
    expect([agree('Sudor', 'negra'), agree('Fiebre', 'negra'), agree('Mal', 'amarilla'), agree('Mal', 'escarlata'), agree('Pueblo', 'fundado'), agree('Aldea desarrollada', 'fundado')]).toEqual(['negro', 'negra', 'amarillo', 'escarlata', 'fundado', 'fundada']);
    expect([count(1, 'veces'), count(2, 'veces'), count(1, 'ciudades'), count(0, 'años')]).toEqual(['1 vez', '2 veces', '1 ciudad', '0 años']);
    expect(polish('de 2 años a 1 años; <b>1</b> personas; 21 años; 0,1 años; 1 de cada 1 días; Valina y Iseín; Ana y <b>Isban</b>; plata y hierro; uno o otro; contra de el Sudor')).toBe('de 2 años a 1 año; <b>1</b> persona; 21 años; 0,1 años; 1 de cada 1 días; Valina e Iseín; Ana e <b>Isban</b>; plata y hierro; uno u otro; contra del Sudor');
    expect(prose('Muere Rey Juan a los 1 años en Reino de Sal.')).toBe('Muere el rey Juan al año de vida en el Reino de Sal.'); const t = prose('Sobrevivió a el Sudor negro y Iris.'); expect(prose(t)).toBe(t);
  });
  it('cien años de un mundo se leen bien, en la crónica y en las pantallas', () => {
    const sim = genesis({ name: 'Palabras', seed: 41, w: 112, h: 84, shape: 'continentes', land: 0.5, warmth: 0, popCap: 260 } as never, [0, 2, 5]); for (let i = 0; i < TPY * 100; i++) sim.step();
    expect(sim.st.events.length).toBeGreaterThan(400); expect(few(written(sim.st))).toEqual([]); expect(few(screens(sim))).toEqual([]);
  }, 300_000);
  it.each(['imperio', 'militar', 'politica', 'antiguo'] as const)('un mundo armado también (%s)', (id) => {
    const sim = legalCase(id, 3); for (let i = 0; i < TPY * (id === 'imperio' ? 0.3 : 4); i++) sim.step(); expect(few(written(sim.st))).toEqual([]); expect(few(screens(sim))).toEqual([]);
  }, 200_000);
});
