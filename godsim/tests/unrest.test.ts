import { describe, expect, it } from 'vitest';
import { TPY } from '../src/core/calendar';
import { restore, snapshot } from '../src/persistence/serialize';
import { demand } from '../src/economy/labor';
import { extraGuard, inTown, relief, toll, weary } from '../src/politics/order';
import { BREAK, guards, ignite, limit, revoltMonth, storm } from '../src/politics/revolt';
import { posting } from '../src/military/corps';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { P, R, type Kingdom, type Person, type Settlement } from '../src/sim/state';
import { revoltTab } from '../src/ui/revolt';

const run = (sim: Sim, d: number) => { for (let i = 0; i < d; i++) sim.step(); };
const world = (id = 'republica', seed = 7): { sim: Sim; k: Kingdom; cap: Settlement; s: Settlement } => { const sim = legalCase(id as 'republica', seed); run(sim, 5); const k = sim.livingKings().sort((a, b) => sim.livingSetts(b.id).length - sim.livingSetts(a.id).length || b.pop - a.pop)[0], cap = sim.sett(k.capital)!; return { sim, k, cap, s: sim.livingSetts(k.id).find((q) => q !== cap) ?? cap }; };
const adults = (sim: Sim, s: Settlement): Person[] => sim.mem(s.id).filter((p) => !p.dead && sim.adult(p) && !p.army);
/** Deja en la ciudad exactamente `n` defensores leales y a todo el resto sin armas. */
const arm = (sim: Sim, s: Settlement, k: Kingdom, n: number): Person[] => { const l = adults(sim, s).filter((p) => p.id !== k.ruler && p.id !== s.mayor); for (const p of adults(sim, s)) { p.loyal = 12; p.oath = undefined; if (p.job === 'guardia' || p.job === 'soldado') p.job = 'ninguno'; } const g = l.slice(-n || l.length, n ? undefined : 0); for (const p of g) { p.job = 'guardia'; p.loyal = 85; p.hp = 100; p.x = s.x; p.y = s.y; } return g; };
const rise = (sim: Sim, s: Settlement, k: Kingdom): void => { expect(ignite(sim, s, k, 'mando')).toBe(''); };

describe('el asalto', () => {
  it('sin nadie que defienda el poder cae sin pelea, y la crónica lo dice así', () => {
    const { sim, k, cap } = world(); arm(sim, cap, k, 0); rise(sim, cap, k); expect(guards(sim, cap, k)).toHaveLength(0); const seen: { guards: number; dead: number; hurt: number; win: boolean }[] = []; sim.watch = (a) => seen.push(a); storm(sim, cap, k);
    expect(seen[0]).toMatchObject({ guards: 0, dead: 0, hurt: 0, win: true }); const e = sim.st.events.filter((q) => /Triunfa la revuelta/.test(q.s)).at(-1)!; expect(e.s).toMatch(/Nadie defendió a .+: el poder cayó sin pelea/); expect(e.s).not.toMatch(/0 muertes|Costó 0/); const o = cap.riots.at(-1)!; expect(o).toMatchObject({ met: 0, hurt: 0, win: true }); expect(o.left).toMatch(/sin trabajar durante/); expect(Object.values(revoltTab(sim, cap)!).join('')).toMatch(/Nadie la enfrentó/);
  });
  it('con guardias siempre hay choque: heridos o muertos de los dos bandos, y nadie muere fuera de la pelea', () => {
    let hurtG = 0, hurtR = 0, dead = 0, wins = 0; for (let i = 0; i < 8; i++) {
      const { sim, k, cap } = world('republica', 20 + i), g = arm(sim, cap, k, 6); rise(sim, cap, k); cap.riot!.in = [cap.riot!.lead, ...cap.riot!.in.filter((id) => id !== cap.riot!.lead)].slice(0, 16); const l = cap.riot!.in.map((id) => sim.person(id)!), hp = new Map([...l, ...g].map((p) => [p, p.hp])); let a = { guards: 0, dead: 0, hurt: 0, win: false }; sim.watch = (q) => { a = q; }; storm(sim, cap, k);
      expect(a.guards).toBe(6); expect(a.dead + a.hurt).toBeGreaterThan(0); const fell = [...hp].filter(([p]) => p.dead && p.cause === 'una revuelta').length; expect(fell).toBe(a.dead); dead += fell; hurtG += g.filter((p) => p.hp < hp.get(p)!).length; hurtR += l.filter((p) => p.hp < hp.get(p)!).length; if (a.win) wins++; expect(cap.riots.at(-1)!.met).toBe(6); expect(cap.riots.at(-1)!.dead).toBeGreaterThanOrEqual(fell);
    }
    expect(hurtG).toBeGreaterThan(0); expect(hurtR).toBeGreaterThan(0); expect(dead).toBeGreaterThan(0); expect(wins).toBeLessThan(8);
  }, 60000);
  it('el saqueo sólo mueve el grano que había, y los que pierden lo recuerdan', () => {
    const { sim, k, cap } = world(), g = arm(sim, cap, k, 14); for (const p of g) { p.skills[2] = 95; p.weapon = 3; p.arm = 1; } rise(sim, cap, k); cap.stock[R.FOOD] = 400; const sum = () => cap.stock[R.FOOD] + sim.st.people.reduce((a, p) => a + p.grain, 0), was = sum(), l = cap.riot!.in.map((id) => sim.person(id)!); storm(sim, cap, k); expect(sum()).toBeLessThanOrEqual(was + 1e-6); expect(sum()).toBeGreaterThan(was - 40);
    const o = cap.riots.at(-1)!; expect(o.left).toMatch(/daños en un edificio|en ruinas|saqueo/); if (!o.win) expect(l.some((p) => !p.dead && p.mem.some((m) => m.k === 'derrota' && m.kg === k.id && /revuelta/.test(m.s)))).toBe(true); else expect(g.some((p) => p.mem.some((m) => m.k === 'derrota'))).toBe(true);
  });
  it('lo que costó se escribe con su singular y su plural', () => { expect(toll(1, 1)).toBe('1 muerte y 1 persona herida'); expect(toll(2, 0)).toBe('2 muertes'); expect(toll(0, 3)).toBe('3 personas heridas y ninguna muerte'); expect(toll(0, 0)).toBe('ni muertes ni heridas'); });
});

describe('la respuesta', () => {
  it('una ciudad con malestar suma guardias si puede pagarlos, y ninguno con la regla apagada', () => {
    const { sim, k, cap } = world(); cap.fisc[R.FOOD] = 500; cap.unrest = 10; const base = demand(sim, cap, cap.adults).guardia; cap.unrest = 75; expect(extraGuard(sim, cap, k, cap.adults)).toBeGreaterThan(0); expect(demand(sim, cap, cap.adults).guardia).toBeGreaterThan(base!); for (const s of sim.livingSetts(k.id)) s.fisc.fill(0); k.treasury = 0; sim.st.tick++; expect(extraGuard(sim, cap, k, cap.adults)).toBe(0);
    cap.fisc[R.FOOD] = 500; sim.st.off.push('rebeliones'); expect(extraGuard(sim, cap, k, cap.adults)).toBe(0);
  });
  it('el reino manda soldados de una ciudad propia: salen de ahí, van a pie, no defienden hasta llegar y después vuelven', () => {
    const { sim, k, cap, s } = world('republica'); expect(s).not.toBe(cap); arm(sim, s, k, 0); const l = adults(sim, cap).filter((p) => p.id !== k.ruler && !p.office).slice(0, 12); for (const p of l) { p.job = 'soldado'; p.loyal = 80; p.oath = undefined; p.rank = 0; p.hp = 100; p.x = cap.x; p.y = cap.y; } cap.unrest = 0; cap.riot = null; cap.alarm = -9999; s.alarm = -9999; s.stock[R.FOOD] = cap.stock[R.FOOD] = 900; rise(sim, s, k); const n = sim.st.people.length; relief(sim, k, sim.livingSetts(k.id));
    const go = l.filter((p) => p.set === s.id); expect(go.length).toBeGreaterThan(1); expect(sim.st.people.length).toBe(n); for (const p of go) { expect(p.oath).toMatchObject({ k: 'plaza', to: s.id, from: cap.id }); expect(p.task?.k).toBe('migrar'); expect(inTown(s, p)).toBe(false); } expect(guards(sim, s, k)).toHaveLength(0); sim.step(); expect(s.riot).not.toBeNull(); expect(Object.values(revoltTab(sim, s)!).join('')).toMatch(/nadie, y \d+ en camino/);
    sim.st.off.push('rebeliones'); s.riot = null; let i = 0; sim.st.off.pop(); for (; i < 200 && !go.some((p) => inTown(s, p)); i++) { s.unrest = 60; sim.step(); } expect(i).toBeGreaterThan(3); expect(i).toBeLessThan(200); s.riot = null; s.unrest = 0; s.stock[R.FOOD] = 900; posting(sim, k, sim.livingSetts(k.id), cap); expect(go.filter((p) => !p.dead && !p.army).every((p) => !p.oath || p.set === cap.id)).toBe(true);
  }, 60000);
});

describe('después', () => {
  it('quien ganó pierde apoyo si la causa sigue ahí', () => {
    const { sim, k, cap, s } = world('republica'), t = s === cap ? cap : s, L = adults(sim, t).find((p) => p.id !== k.ruler)!; t.mayor = L.id; t.city.support = 70; t.hungry = 60; t.riots = [{ t: sim.tick - TPY, end: sim.tick - Math.round(TPY * 0.7), cause: 'hambre', foe: 'alcaldia', n: 9, dead: 0, res: 'Ganó el pueblo', win: true, lead: L.id, met: 0, hurt: 0 }]; revoltMonth(sim, t, k); expect(t.city.support).toBeLessThan(70); expect(t.riots[0].owed).toBe(true); expect(sim.st.events.at(-1)!.s + sim.st.events.at(-2)!.s).toMatch(/ya le reclaman a/);
    t.hungry = 0; t.stock[R.FOOD] = 900; const v = t.city.support; revoltMonth(sim, t, k); expect(t.city.support).toBe(v);
  });
  it('el recuerdo de lo que costó frena la siguiente, y se va con los años', () => { const { sim, cap } = world(); expect(limit(sim, cap)).toBe(BREAK); const past = { t: 0, end: sim.tick, cause: 'mando', foe: 'corona', n: 9, dead: 1, res: '', win: true }; cap.riots = [past]; const a = weary(sim, cap); expect(a).toBeGreaterThan(10); cap.riots = [past, past]; expect(weary(sim, cap)).toBeGreaterThan(a); cap.riots = [{ ...past, end: sim.tick - TPY * 30 }]; expect(limit(sim, cap)).toBeLessThan(BREAK + 2); });
  it('guardada y abierta sigue igual, con la tropa en camino', () => { const { sim, k, cap, s } = world(); arm(sim, s, k, 0); for (const p of adults(sim, cap).filter((q) => q.id !== k.ruler).slice(0, 10)) { p.job = 'soldado'; p.loyal = 80; p.oath = undefined; p.rank = 0; } cap.unrest = 0; cap.alarm = -9999; rise(sim, s, k); relief(sim, k, sim.livingSetts(k.id)); const b = restore(snapshot(sim)); run(sim, 60); run(b, 60); expect(JSON.parse(JSON.stringify(b.st))).toEqual(JSON.parse(JSON.stringify(sim.st))); void P; }, 60000);
});
