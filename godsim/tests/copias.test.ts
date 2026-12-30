import { describe, expect, it } from 'vitest';
import { GAP, before, branches, copiesOf, slotFor, spare } from '../src/persistence/copies';
import { autosave, list, load, save, type SaveMeta, type Shelf } from '../src/persistence/storage';
import type { State } from '../src/sim/state';
import { genesis } from '../src/sim/genesis';

const box = (room = Infinity): Shelf & { rows: Map<string, [SaveMeta, State]> } => { const rows = new Map<string, [SaveMeta, State]>(); return { rows, list: async () => [...rows.values()].map((r) => r[0]), put: async (m, s) => { if (rows.size >= room && !rows.has(m.id)) throw new Error('QuotaExceededError'); rows.set(m.id, [m, s]); }, get: async (id) => rows.get(id)?.[1], del: async (l) => { for (const id of l) rows.delete(id); } }; };
const small = (seed: number) => genesis({ name: 'Mundo ' + seed, seed, w: 64, h: 48, shape: 'continentes', land: 0.5, warmth: 0, popCap: 200 }, []);
const meta = (id: string, world: string, at: number, bytes = 10): SaveMeta => ({ id, name: world, year: at, pop: 1, at, auto: true, world, bytes });

describe('guardado automático', () => {
  it('empezar otro mundo no borra el anterior, y cada uno guarda tres copias', async () => {
    const s = box(), a = small(1), b = small(2); for (let i = 0; i < 6; i++) await autosave(a, 'A', undefined, s); await autosave(b, 'B', undefined, s);
    const l = await list(s); expect(copiesOf(l, 'A').length).toBe(3); expect(copiesOf(l, 'B').length).toBe(1); expect((await load(copiesOf(l, 'A')[0].id, s)).st.name).toBe('Mundo 1');
  });
  it('las tres copias no son todas del último minuto', () => {
    let l: SaveMeta[] = []; for (let t = 0; t < 40 * 60_000; t += 30_000) { const id = slotFor(l, 'A', t); l = [...l.filter((m) => m.id !== id), meta(id, 'A', t)]; }
    const c = copiesOf(l, 'A'); expect(c.length).toBe(3); expect(c[0].at - c[2].at).toBeGreaterThanOrEqual(GAP); expect(c[0].at).toBe(40 * 60_000 - 30_000);
  });
  it('si una copia no abre se ofrece la anterior, y la rota es la primera que se pisa', async () => {
    const s = box(), a = small(1); await autosave(a, 'A', undefined, s); await new Promise((ok) => setTimeout(ok, 3)); await autosave(a, 'A', undefined, s); const l = await list(s), top = copiesOf(l, 'A')[0]; s.rows.get(top.id)![1] = { roto: true } as never;
    await expect(load(top.id, s)).rejects.toThrow(); const prev = before(l, top.id)!; expect(prev.id).not.toBe(top.id); expect((await load(prev.id, s)).st.name).toBe('Mundo 1'); expect(slotFor(l, 'A', Date.now(), new Set([top.id]))).toBe(top.id);
    expect(branches(l, prev, new Set([top.id]))).toBe(false); expect(branches(l, prev)).toBe(true);
  });
  it('respeta el espacio: borra repetidas de otros, nunca lo guardado a mano ni la última de este mundo y del anterior', () => {
    const l = [meta('v', 'viejo', 1), meta('a0', 'A', 2), meta('a1', 'A', 3), meta('b0', 'B', 4), meta('b1', 'B', 5), { ...meta('mano', 'viejo', 0, 1000), auto: false }];
    expect(spare(l, 'B', 50)).toEqual([]); expect(spare(l, 'B', 40)).toEqual(['a0']); expect(spare(l, 'B', 30)).toEqual(['a0', 'b0']); expect(spare(l, 'B', 0)).toEqual(['a0', 'b0', 'v']);
  });
  it('si el equipo se queda sin lugar, hace lugar de a una copia', async () => {
    const s = box(3), a = small(1), b = small(2); for (let i = 0; i < 3; i++) await autosave(a, 'A', undefined, s); await autosave(b, 'B', undefined, s); const l = await list(s); expect(copiesOf(l, 'A').length).toBe(2); expect(copiesOf(l, 'B').length).toBe(1);
  });
  it('una partida automática de antes sigue apareciendo y rota con las nuevas', async () => {
    const s = box(), a = small(1); await save(a, 'auto', undefined, s); s.rows.get('auto')![0].auto = true; await autosave(a, 'auto', undefined, s); expect(copiesOf(await list(s), 'auto').length).toBe(2);
  });
});
