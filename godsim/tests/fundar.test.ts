import { describe, expect, it } from 'vitest';
import { TPY } from '../src/core/calendar';
import { SPLIT, growMonth, hopeless, motive, tryExpand } from '../src/economy/expansion';
import { fromText, toText } from '../src/persistence/serialize';
import type { Sim } from '../src/sim/sim';
import { R, type Settlement } from '../src/sim/state';
import { populate, valley } from '../src/sim/scenario';
import { sound } from './helpers';

const live = (sim: Sim, s: Settlement) => sim.st.people.filter((p) => !p.dead && p.set === s.id);
const ready = (sim: Sim, s: Settlement) => { s.lastExp = -TPY * 20; s.hungry = 0; s.alarm = -9999; s.unrest = 0; s.eco.un = 0; s.stock[R.FOOD] = 900; s.pop = live(sim, s).length; s.peak = s.pop; };
const push = (sim: Sim, s: Settlement, f: () => void) => { for (let i = 0; i < 500 && !sim.st.expeditions.length; i++) { ready(sim, s); f(); tryExpand(sim, s); } return sim.st.expeditions.length; };

describe('fundar un pueblo', () => {
  it('pide gente de sobra: un pueblo que todavía es chico no se parte', () => { const sim = valley(SPLIT.pop - 25, { seed: 4, room: 4, popCap: 1500 }), s = sim.livingSetts()[0]; expect(push(sim, s, () => { s.eco.un = 0.3; })).toBe(0); });
  it('con gente de sobra sale una expedición, y se dice por qué', () => {
    const sim = valley(150, { seed: 4, room: 4, popCap: 1500 }), s = sim.livingSetts()[0], food = () => s.stock[R.FOOD]; expect(push(sim, s, () => { s.eco.un = 0.3; })).toBe(1); const e = sim.st.expeditions[0]; expect(sim.st.events.some((q) => /salen a fundar un pueblo: (sobran brazos|ya no entran)/.test(q.s))).toBe(true); expect(e.food).toBeLessThanOrEqual(900); expect(food() + e.food).toBeCloseTo(900, 3); sound(sim);
  });
  it('sin comida no sale nadie, aunque sobre gente', () => { const sim = valley(150, { seed: 4, room: 4, popCap: 1500 }), s = sim.livingSetts()[0]; expect(push(sim, s, () => { s.eco.un = 0.3; s.stock[R.FOOD] = 5; })).toBe(0); });
  it('los motivos salen de algo medido', () => { const sim = valley(150, { seed: 4, room: 4 }), s = sim.livingSetts()[0]; ready(sim, s); s.housing = 400; s.fields = Array.from({ length: 200 }, (_, i) => i); const none = motive(sim, s); expect(none).toBe(''); s.unrest = 80; expect(motive(sim, s)).toContain('peleados'); s.eco.un = 0.3; expect(motive(sim, s)).toContain('sobran brazos'); });
});

describe('juntarse con el vecino', () => {
  const two = (): { sim: Sim; a: Settlement; b: Settlement } => { const sim = valley(90, { seed: 8, room: 3 }), a = sim.livingSetts()[0], b = populate(sim, Math.min(sim.w.w - 10, a.x + 26), a.y, 14, a.kingdom); b.founded = -TPY * 20; b.pop = 14; b.peak = 30; a.pop = live(sim, a).length; a.stock[R.FOOD] = 900; b.stock[R.FOOD] = 40; a.alarm = b.alarm = -999; a.plague = b.plague = 0; a.hungry = b.hungry = 0; a.eco.un = 0; b.ores = []; for (const p of live(sim, b)) p.preg = 0; return { sim, a, b }; };
  it('una aldea que no crece se muda entera, con su comida y su memoria', () => {
    const { sim, a, b } = two(); expect(hopeless(sim, b, 20)).toBe(true); b.lore = [{ k: 'hambre', t: 0, w: 90, e: 0, a: 0, an: '', b: 0, bn: '', kg: b.kingdom, set: b.id, pl: b.name, n: 0, s: 'el invierno largo', o: 0, on: '', by: 0, via: '', g: 0 } as unknown as Settlement['lore'][0]]; const was = live(sim, a).length + live(sim, b).length, grain = b.stock[R.FOOD] + live(sim, b).reduce((n, p) => n + p.grain, 0), l = live(sim, b);
    for (let i = 0; i < 400 && live(sim, b).length > 2; i++) growMonth(sim, b, live(sim, b)); expect(live(sim, a).length + live(sim, b).length).toBe(was); expect(live(sim, b).length).toBeLessThan(3); expect(b.stock[R.FOOD] + l.reduce((n, p) => n + p.grain, 0)).toBeCloseTo(grain, 3); expect(a.lore.some((m) => m.set === b.id)).toBe(true); expect(l.some((p) => p.bio.some((q) => q.s.includes('que no crecía')))).toBe(true);
    const x = fromText(toText(sim)); expect(x.sett(a.id)!.lore.length).toBe(a.lore.length); sound(x);
  });
  it('se queda la que crece, la que guarda un fuerte y la capital', () => { const { sim, b } = two(); b.peak = 14; expect(hopeless(sim, b, 20)).toBe(false); b.peak = 30; expect(hopeless(sim, b, 5)).toBe(false); b.fort = 1 as unknown as Settlement['fort']; expect(hopeless(sim, b, 20)).toBe(false); });
});
