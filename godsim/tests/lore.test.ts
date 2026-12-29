import { describe, expect, it } from 'vitest';
import { buildingsOf, destroyBuilding } from '../src/economy/buildings';
import { prebuilt } from '../src/economy/buildings';
import { pace, W } from '../src/economy/jobs';
import { kill } from '../src/entities/life';
import { CRAFT, CRAFTS, CRAFT_OF, KNOWS, artsOf, jobsOf, mastered } from '../src/lore/arts';
import { findOf, hurdle, invent, inventor } from '../src/lore/finds';
import { eduMonth, know, lore } from '../src/lore/index';
import { FADE, carriers, erase, gossip, recoverable } from '../src/lore/realm';
import { PAGES, scribe, shelfOf, scriptorium } from '../src/lore/tomes';
import { TECHS, hasTech } from '../src/politics/tech';
import { fromText, toText } from '../src/persistence/serialize';
import { legalCase } from '../src/sim/cases';
import type { Sim } from '../src/sim/sim';
import { R, S, type Kingdom, type Person, type Settlement } from '../src/sim/state';
import { lorePanel, personLore, townLore } from '../src/ui/lore';
import { run, sound } from './helpers';

function town(id = 'antiguo', seed = 5): { sim: Sim; k: Kingdom; s: Settlement; adults: Person[] } {
  const sim = legalCase(id, seed); sim.st.off = ['rebeliones', 'plagas', 'guerras']; run(sim, 25); const k = sim.livingKings()[0], s = sim.sett(k.capital)!; return { sim, k, s, adults: sim.mem(s.id).filter((p) => !p.dead && sim.adult(p)) };
}
const month = (sim: Sim, s: Settlement, k: Kingdom) => { const m = sim.mem(s.id).filter((p) => !p.dead); eduMonth(sim, s, k, m, m.filter((p) => sim.adult(p))); };
const need = (sim: Sim, id: number, art: string) => sim.mem(id).filter((p) => !p.dead && lore(p, art) >= KNOWS);

describe('saberes', () => {
  it('cada técnica y cada mejora tiene quien la ejerza y de dónde salir', () => {
    for (const t of TECHS) expect(CRAFT_OF[t.id]?.length, t.id).toBeGreaterThan(0);
    for (const d of CRAFTS) { expect(jobsOf(d.id).length, d.id).toBeGreaterThan(0); for (const r of [d.f, ...d.req]) expect(TECHS.some((t) => t.id === r), `${d.id} ${r}`).toBe(true); if (d.after) expect(CRAFT[d.after]).toBeTruthy(); expect(d.mat.every(([r, n]) => r >= 0 && n > 0)).toBe(true); }
    expect(artsOf('herrero')).toEqual(expect.arrayContaining(['metalurgia', 'fuelle', 'temple']));
  });
  it('lo que el reino ya sabía lo recibe gente concreta', () => { const { sim, k } = town(); for (const id of Object.keys(k.techs)) expect(carriers(sim, k, id), id).toBeGreaterThan(0); });

  it('una mejora metalúrgica nace de un artesano, sube lo que rinde, se enseña y llega a otra ciudad', () => {
    const { sim, k, s, adults } = town(); for (const r of [R.LEATHER, R.CLAY, R.COAL]) s.stock[r] = 20; const smiths = adults.filter((p) => !p.army && p.id !== k.ruler).slice(0, 4); for (const p of smiths) { p.job = 'herrero'; know(p, 'metalurgia', 40); } know(smiths[0], 'metalurgia', 80); k.techs.metalurgia ??= sim.tick;
    for (const x of CRAFTS) delete s.edu.n[x.id]; expect(hurdle(sim, s, k, CRAFT.fuelle)).toBe(''); const p = inventor(sim, s, CRAFT.fuelle)!; p.job = 'herrero'; const was = pace(sim, p, S.CRAFT, false), clay = s.stock[R.CLAY]; const f = invent(sim, s, k, CRAFT.fuelle, p, 'experimento');
    expect(f.by).toBe(p.id); expect(f.set).toBe(s.id); expect(f.y).toBe(sim.tick); expect(s.stock[R.CLAY]).toBe(clay - 3); const now = pace(sim, p, S.CRAFT, false); expect(now).toBeGreaterThan(was * 1.05); expect(now).toBeLessThan(was * 1.13);
    // Se enseña: el resto de la herrería la aprende de quien la ideó.
    const other = smiths.find((q) => q !== p)!; for (let i = 0; i < 72; i++) month(sim, s, k); expect(lore(other, 'fuelle')).toBeGreaterThanOrEqual(KNOWS); expect(other.guide).toBeGreaterThan(0); expect(mastered(other)).toBeGreaterThan(1);
    // Viaja: quien comercia la ve hacer varias veces y la lleva a su casa.
    const o = sim.livingSetts().find((q) => q !== s)!, q = sim.mem(o.id).find((x) => sim.adult(x))!; expect(o.edu.n.fuelle ?? 0).toBe(0); q.job = 'herrero'; for (const id in s.edu.n) if (id !== 'fuelle') o.edu.n[id] = 1; sim.king(o.kingdom)!.techs.metalurgia ??= 0;
    let trips = 0; while (lore(q, 'fuelle') < KNOWS && trips++ < 200) gossip(sim, q, o, s); expect(trips).toBeGreaterThan(3); month(sim, o, sim.king(o.kingdom)!); expect(o.edu.n.fuelle).toBeGreaterThan(0); expect(findOf(sim, 'fuelle')!.at.some((a) => a.s === o.id && a.via.includes('lo vio hacer'))).toBe(true);
  });
  it('sin materiales o sin maestros no se inventa nada', () => {
    const { sim, k, s } = town(); k.techs.metalurgia ??= 0; delete s.edu.n.fuelle; s.stock[R.CLAY] = 0; expect(hurdle(sim, s, k, CRAFT.fuelle)).toContain('materiales'); s.stock[R.CLAY] = s.stock[R.LEATHER] = s.stock[R.COAL] = 9; for (const p of sim.mem(s.id)) if (p.know) delete p.know.metalurgia; expect(hurdle(sim, s, k, CRAFT.fuelle)).toContain('nadie domina');
    delete s.edu.n.temple; delete s.edu.n.fuelle; expect(hurdle(sim, s, k, CRAFT.temple)).toContain('horno de fuelle'); const n = sim.st.finds.length; sim.send({ k: 'saber', op: 'inspirar', s: s.id, id: 'temple' }); sim.flush(); expect(sim.st.finds.length).toBe(n);
  });
  it('un secreto no se lo lleva nadie de afuera', () => {
    const { sim, k, s } = town(), o = sim.livingSetts().find((q) => q.kingdom !== s.kingdom)!, q = sim.mem(o.id).find((x) => sim.adult(x))!; q.know = undefined; s.edu.n = { palangre: 3 }; o.edu.n = {}; sim.send({ k: 'saber', op: 'secreto', r: k.id, id: 'palangre', on: true }); sim.flush(); expect(k.wis.secret).toContain('palangre');
    for (let i = 0; i < 60; i++) gossip(sim, q, o, s); expect(lore(q, 'palangre')).toBe(0); sim.send({ k: 'saber', op: 'secreto', r: k.id, id: 'palangre', on: false }); sim.flush(); s.edu.n = { palangre: 3 }; o.edu.n = {}; for (let i = 0; i < 60; i++) gossip(sim, q, o, s); expect(lore(q, 'palangre')).toBeGreaterThan(0);
  });

  it('arde la universidad y mueren los especialistas: la técnica se olvida, y un libro salvado permite recuperarla', () => {
    const { sim, k } = town('antiguo', 9), S0 = sim.livingSetts(k.id), s = S0[0]; for (const id of ['escritura', 'matematicas', 'medicina', 'construccion']) k.techs[id] ??= sim.tick; run(sim, 12);
    prebuilt(sim, s, 'universidad', 1); for (const t of ['biblioteca', 'esc_derecho', 'escuela'] as const) for (const b of buildingsOf(sim, s, t)) destroyBuilding(sim, b); const m = need(sim, s.id, 'medicina')[0] ?? sim.mem(s.id).find((p) => sim.adult(p))!; know(m, 'medicina', 80); const w = scribe(sim, s, m, 'medicina'); expect(shelfOf(sim, s).has('medicina')).toBe(true); expect(recoverable(sim, k, 'medicina')).toBe(true);
    for (const b of buildingsOf(sim, s, 'universidad')) destroyBuilding(sim, b); for (const q of S0) for (const p of need(sim, q.id, 'medicina')) { if (p.id === m.id) kill(sim, p, 'el saqueo'); else p.know!.medicina = 0; } for (const q of S0) for (const p of sim.mem(q.id)) if (p.know && !p.dead) delete p.know.medicina;
    run(sim, FADE + 40); expect(w.lost).toBeGreaterThan(0); expect(hasTech(k, 'medicina')).toBe(false); expect(k.wis.gone.medicina.why).toContain('murió'); expect(sim.st.events.some((e) => e.type === 'tecnologia' && e.s.includes('olvida medicina'))).toBe(true); expect(hasTech(k, 'construccion')).toBe(true);
    // Reaparece una copia: alguien que lee aprende y el reino recupera la técnica.
    const home = sim.livingSetts(k.id)[0]; prebuilt(sim, home, 'biblioteca', 1); w.lost = 0; w.at = [home.id]; const read = sim.mem(home.id).filter((p) => !p.dead && sim.adult(p) && !p.army && p.id !== k.ruler).slice(0, 3); for (const p of read) { p.fix = 'investigador'; p.job = 'investigador'; know(p, 'escritura', 70); }
    k.know = 0; let y = 0; while (!hasTech(k, 'medicina') && y++ < 60) { k.know = 0; run(sim, 20); } expect(hasTech(k, 'medicina')).toBe(true); expect(k.wis.gone.medicina).toBeUndefined(); sound(sim);
  });
  it('un libro cuesta trabajo y material; copiarlo, también', () => {
    const { sim, k, s, adults } = town(); k.techs.escritura ??= 0; if (!shelfOf(sim, s)) return; prebuilt(sim, s, 'biblioteca', 1); know(adults[0], 'construccion', 90); s.edu.focus = 'construccion'; s.stock[R.LEATHER] = 1; s.stock[R.CLAY] = 0; const n = shelfOf(sim, s).size;
    s.edu.pages = PAGES - 1; scriptorium(sim, s, k); expect(shelfOf(sim, s).size).toBe(n); s.edu.pages = PAGES; scriptorium(sim, s, k); expect(shelfOf(sim, s).size).toBe(n + 1); expect(shelfOf(sim, s).has('construccion')).toBe(true); expect(s.stock[R.LEATHER]).toBe(0); expect(s.edu.pages).toBeLessThan(PAGES); s.edu.pages = PAGES; scriptorium(sim, s, k); expect(shelfOf(sim, s).size).toBe(n + 1);
    const w = sim.st.texts.find((q) => q.art === 'construccion')!; sim.send({ k: 'saber', op: 'quemar', r: k.id, w: w.id }); sim.flush(); expect(w.ban).toContain(k.id); sim.send({ k: 'saber', op: 'permitir', r: k.id, w: w.id }); sim.flush(); expect(w.ban).not.toContain(k.id);
  });
  it('en la escuela los chicos aprenden a leer sólo si hay quien enseñe', () => {
    const go = (teach: boolean) => { const { sim, k, s, adults } = town('antiguo', 4); k.techs.escritura ??= 0; prebuilt(sim, s, 'escuela', 1); s.quota.maestro = teach ? 2 : 0; for (const p of adults) if (p.job === 'maestro') p.job = 'ninguno'; for (const p of sim.mem(s.id)) if (!sim.adult(p) && p.know) delete p.know.escritura; if (teach) for (const p of adults.filter((q) => !q.army && q.id !== k.ruler).slice(0, 2)) { p.fix = 'maestro'; know(p, 'escritura', 80); } s.edu.kids = 0; let most = 0; for (let i = 0; i < 24; i++) { run(sim, 10); most = Math.max(most, s.edu.kids); } return [most, sim.st.people.filter((p) => p.set === s.id && !sim.adult(p) && lore(p, 'escritura') > 5).length]; };
    const yes = go(true), no = go(false); expect(no[0]).toBe(0); expect(yes[0]).toBeGreaterThan(5); expect(yes[1]).toBeGreaterThan(no[1]);
  });
  it('quien juega puede borrar una técnica y nadie la recuerda; guardar y abrir no cambia nada', () => {
    const { sim, k, s } = town(); erase(sim, k, 'comercio'); expect(carriers(sim, k, 'comercio')).toBe(0); expect(hasTech(k, 'comercio')).toBe(false); sim.send({ k: 'saber', op: 'foco', s: s.id, id: 'construccion' }); sim.flush(); expect(s.edu.focus).toBe('construccion');
    const b = fromText(toText(sim)); run(sim, 60); run(b, 60); expect(toText(b)).toBe(toText(sim)); expect(W.TEACH).toBe(30);
  });
  it('los paneles muestran lo que hay', () => {
    const { sim, k, s, adults } = town(); for (const t of ['tecnicas', 'mejoras', 'libros', 'historia'] as const) { const h = lorePanel(sim, k, t); expect(h).not.toMatch(/undefined|NaN/); expect(h.length).toBeGreaterThan(200); } expect(townLore(sim, s)).not.toMatch(/undefined|NaN/); const p = adults.find((q) => Object.values(q.know ?? {}).some((v) => v > 40))!; expect(personLore(sim, p)).toContain('Saberes');
  });
});
