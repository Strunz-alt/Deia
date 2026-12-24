import { describe, expect, it } from 'vitest';
import { COSMOS } from '../src/culture/cosmos';
import { ORN, ORNAMENTS, ornamentMonth } from '../src/culture/ornaments';
import { isLot, place } from '../src/economy/buildings';
import { DRAWN } from '../src/render/art/ornaments';
import { legalCase } from '../src/sim/cases';
import { R } from '../src/sim/state';
import { GROUPS } from '../src/ui/tools';
import { run } from './helpers';

const town = (id: Parameters<typeof legalCase>[0], seed = 3) => { const sim = legalCase(id, seed); return { sim, s: sim.livingSetts()[0] }; };

describe('ciudades abiertas', () => {
  it('las casas dejan calle a los cuatro costados', () => {
    const { sim, s } = town('aldea'), homes = sim.st.buildings.filter((b) => b.set === s.id && b.type === 'casa'); expect(homes.length).toBeGreaterThan(8);
    for (const a of homes) for (const b of homes) if (a !== b) expect(Math.abs(a.x - b.x) >= 4 || Math.abs(a.y - b.y) >= 3).toBe(true);
    expect(homes.every((b) => isLot(b.x - s.x, b.y - s.y))).toBe(true);
  });
  it('el pueblo sigue creciendo sin quedarse sin techo', () => { const { sim, s } = town('aldea', 1); run(sim, 120 * 15); expect(s.dead).toBeFalsy(); expect(s.housing).toBeGreaterThan(s.pop * 0.75); });
});

describe('adornos urbanos', () => {
  it('cada cultura tiene portal, monumento y detalle, todos dibujados y con su herramienta', () => {
    for (const c of COSMOS) expect(ORNAMENTS.filter((o) => o.cult === c.id).map((o) => o.size).sort()).toEqual(['detalle', 'monumento', 'portal']);
    expect([...DRAWN].sort()).toEqual(ORNAMENTS.map((o) => o.id).sort()); const ids = new Set(GROUPS.flatMap((g) => g.sets.flat()).map((t) => t.id)); for (const o of ORNAMENTS) expect(ids.has('o-' + o.id)).toBe(true);
  });
  it('el pueblo los paga y los pone según su cultura, fuera de casas y campos', () => {
    const { sim, s } = town('ciudad'); run(sim, 40); s.deco = []; sim.culture(s.culture)!.cosmos = 'japon'; let paid = 0;
    for (let i = 0; i < 60; i++) { s.stock[R.WOOD] = s.stock[R.STONE] = 400; s.hungry = 0; s.alarm = -999; ornamentMonth(sim, s); paid += 800 - s.stock[R.WOOD] - s.stock[R.STONE]; }
    expect(s.deco.length).toBeGreaterThan(10); expect(paid).toBeGreaterThan(s.deco.length * 2); expect(s.deco.some((q) => q.o === 'gran_torii')).toBe(true);
    for (const q of s.deco) { expect(ORN[q.o].cult).toBe('japon'); expect(sim.w.bld[q.i]).toBe(0); expect(sim.w.crop[q.i]).toBe(0); } expect(new Set(s.deco.map((q) => q.i)).size).toBe(s.deco.length);
  });
  it('sin materiales o en alarma no se adorna nada', () => { const { sim, s } = town('ciudad'); run(sim, 40); s.deco = []; for (let i = 0; i < 20; i++) { s.stock[R.WOOD] = s.stock[R.STONE] = 0; ornamentMonth(sim, s); } expect(s.deco.length).toBe(0); s.stock[R.WOOD] = s.stock[R.STONE] = 400; s.alarm = sim.tick; for (let i = 0; i < 20; i++) ornamentMonth(sim, s); expect(s.deco.length).toBe(0); });
  it('quedan los de antes cuando la ciudad cambia de cultura, y ceden el lugar a un edificio', () => {
    const { sim, s } = town('ciudad'); run(sim, 40); s.deco = []; sim.culture(s.culture)!.cosmos = 'egipto'; const fill = () => { for (let i = 0; i < 12; i++) { s.stock[R.WOOD] = s.stock[R.STONE] = 400; s.alarm = -999; s.hungry = 0; ornamentMonth(sim, s); } };
    fill(); const old = s.deco.length; expect(old).toBeGreaterThan(2); sim.culture(s.culture)!.cosmos = 'roma'; fill(); expect(s.deco.slice(0, old).every((q) => ORN[q.o].cult === 'egipto')).toBe(true); expect(s.deco.some((q) => ORN[q.o].cult === 'roma')).toBe(true);
    const i = s.deco[0].i; place(sim, s, 'casa', i, []); expect(s.deco.some((q) => q.i === i)).toBe(false);
  });
  it('se ponen y se quitan a mano, y un meteorito los destruye', () => {
    const { sim, s } = town('aldea'); s.deco = []; const x = s.x, y = s.y + 2, put = (o: string) => { sim.send({ k: 'adornar', o, x, y, r: 1 }); run(sim, 1); }; sim.w.crop[sim.idx(x, y)] = 0;
    put('gran_torii'); expect(s.deco.map((q) => q.o)).toEqual(['gran_torii']); put('obelisco'); expect(s.deco.length).toBe(1); put(''); expect(s.deco.length).toBe(0);
    put('obelisco'); expect(s.deco.length).toBe(1); sim.send({ k: 'poder', p: 'meteorito', x, y, r: 3 }); run(sim, 1); expect(s.deco.some((q) => q.o === 'obelisco')).toBe(false);
  });
});
