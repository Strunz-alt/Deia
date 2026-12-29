import { describe, expect, it } from 'vitest';
import { habitat, marine, roams, wildCap } from '../src/ai/animals';
import { herdsMonth } from '../src/ai/migrate';
import { TPY } from '../src/core/calendar';
import { ANIMALS } from '../src/entities/species';
import { hardship } from '../src/military/ground';
import { skyAt } from '../src/military/sky';
import { runCommand } from '../src/sim/commands';
import type { Sim } from '../src/sim/sim';
import { fromText, toText } from '../src/persistence/serialize';
import { B, BIOMES } from '../src/world/biomes';
import { ECO, landOf, strainTile, wear } from '../src/world/ecology';
import { survey } from '../src/world/survey';
import { erupt } from '../src/world/volcano';
import { legalCase } from '../src/sim/cases';
import { make, run, settle } from './helpers';

const patch = (sim: Sim, b: number, x: number, y: number, r: number) => runCommand(sim, { k: 'terreno', op: 'bioma', b, x, y, r });
const plain = (sim: Sim): number[] => { const o: number[] = []; for (let i = 0; i < sim.w.biome.length; i++) if (sim.w.base[i] === B.PLAINS && !sim.w.bld[i] && !sim.w.crop[i]) o.push(i); return o; };

describe('biomas y ecosistemas', () => {
  it('cada bioma tiene su ficha, y todos los de tierra viva tienen herbívoro y cazador propios', () => {
    for (let b = 0; b < BIOMES.length; b++) expect(ECO[b], BIOMES[b].name).toBeTruthy();
    for (const b of [B.FOREST, B.TAIGA, B.JUNGLE, B.SAVANNA, B.STEPPE, B.TUNDRA, B.MOUNTAIN, B.SWAMP, B.REEF, B.DEEP]) { const own = ANIMALS.filter((d) => d.biomes.includes(b)); expect(own.length, BIOMES[b].name).toBeGreaterThan(b === B.DEEP ? 2 : 3); expect(own.some((d) => d.diet === 'c'), BIOMES[b].name).toBe(true); }
  });
  it.each(['uno', 'dos', 'tres', 'cuatro'])('cada bioma extenso genera especies suyas y nadie nace en un hábitat ajeno (%s)', (seed) => {
    const sim = make(seed, 192, 144), N = sim.w.w * sim.w.h, area = BIOMES.map(() => 0); for (const b of sim.w.biome) area[b]++;
    for (const a of sim.st.animals) { const b = sim.w.biome[sim.idx(a.x, a.y)]; expect(ANIMALS[a.sp].biomes.includes(b), `${ANIMALS[a.sp].name} en ${BIOMES[b].name}`).toBe(true); expect(roams(a.sp, b)).toBe(true); }
    const wild = new Set(sim.st.animals.map((a) => a.sp)); for (let b = 0; b < area.length; b++) if (area[b] > N * 0.02 && ANIMALS.some((d) => d.sign?.includes(b))) expect([...wild].some((k) => ANIMALS[k].biomes.includes(b)), BIOMES[b].name).toBe(true);
    expect([...wild].filter((k) => ANIMALS[k].tame === 'ganado').length).toBeGreaterThan(0); expect(sim.st.animals.filter((a) => !marine(a.sp)).length).toBeLessThan(wildCap(sim) * 1.3);
  });
  it('con los años nadie se instala en un medio donde no puede vivir', () => {
    const sim = make('uno', 160, 120); run(sim, TPY * 12); expect(sim.st.animals.length).toBeGreaterThan(20); for (const a of sim.st.animals) if (!a.owner && !a.rider) expect(roams(a.sp, sim.w.biome[sim.idx(a.x, a.y)]), ANIMALS[a.sp].name).toBe(true);
  });
  it('la cadena funciona: los cazadores matan presas y sin presas pasan hambre; las poblaciones suben y bajan', () => {
    const sim = make('uno', 160, 120), seen: number[][] = ANIMALS.map(() => []); for (let y = 0; y < 16; y++) { run(sim, TPY); sim.st.animals.forEach(() => 0); const n = ANIMALS.map(() => 0); for (const a of sim.st.animals) n[a.sp]++; n.forEach((v, k) => seen[k].push(v)); }
    const lively = seen.filter((s) => Math.max(...s) > 0), up = lively.filter((s) => s.some((v, i) => i && v > s[i - 1])).length, down = lively.filter((s) => s.some((v, i) => i && v < s[i - 1])).length; expect(up).toBeGreaterThan(4); expect(down).toBeGreaterThan(4);
    const s2 = make('uno', 160, 120), kept = s2.st.animals.filter((a) => ANIMALS[a.sp].diet === 'c' && !marine(a.sp)); s2.st.animals.length = 0; s2.st.animals.push(...kept); run(s2, 240); const lone = s2.st.animals.filter((a) => ANIMALS[a.sp].diet === 'c' && !marine(a.sp)); expect(lone.length === 0 || lone.reduce((x, a) => x + a.hunger, 0) / lone.length > 40).toBe(true);
  });
  it('el mar se alimenta de los mismos peces que buscan los pescadores', () => {
    const sim = make('dos', 160, 120), sea = sim.st.animals.filter((a) => ANIMALS[a.sp].env === 'mar'); expect(sea.length).toBeGreaterThan(1); const a = sea[0]; a.hunger = 70; const i = sim.idx(a.x, a.y); sim.w.fish[i] = 200; sim.st.animals = sim.st.animals.filter((o) => o === a); for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) { const j = i + v * sim.w.w + u; if (sim.w.fish[j]) sim.w.fish[j] = 200; } run(sim, 5); expect(a.hunger).toBeLessThan(70); let bit = 0; for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) { const f = sim.w.fish[i + v * sim.w.w + u]; if (f && f < 200) bit++; } expect(bit).toBeGreaterThan(0);
  });
  it('sin presas en el monte, los cazadores migran hacia el ganado y la crónica lo cuenta', () => {
    const sim = legalCase('aldea', 7), s = sim.livingSetts()[0], T = ANIMALS.findIndex((d) => d.name === 'Lobo'), G = ANIMALS.findIndex((d) => d.name === 'Oveja'), base = sim.st.animals[0]; sim.st.animals.length = 0;
    const put = (sp: number, x: number, y: number, owner: number) => { const a = { ...base, id: sim.id(), sp, x, y, owner, rider: 0, hp: ANIMALS[sp].hp, hunger: owner ? 0 : 80, way: undefined }; sim.st.animals.push(a); return a; };
    for (let k = 0; k < 9; k++) put(G, s.x + (k % 3), s.y + 1 + ((k / 3) | 0), s.id); const reg = sim.regions(); const wolf = put(T, s.x, s.y, 0); for (let r = 26; r < 40; r++) for (const [u, v] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const x = s.x + u, y = s.y + v; if (x > 1 && y > 1 && x < sim.w.w - 1 && y < sim.w.h - 1 && reg[sim.idx(x, y)] === reg[sim.idx(s.x, s.y)]) { wolf.x = x; wolf.y = y; } }
    sim.agrid.rebuild(sim.st.animals); for (let k = 0; k < 40 && wolf.way === undefined; k++) { sim.st.tick += 10; herdsMonth(sim); } expect(wolf.way).toBeDefined(); expect(sim.st.events.some((e) => /hacia el ganado/.test(e.s))).toBe(true);
  });
  it('la sequía y el hacha degradan la tierra de forma visible, y con lluvia y árboles cerca se recupera', () => {
    const sim = make('tres', 160, 120), i = plain(sim)[40], w = sim.w; for (let k = 0; k < 12; k++) strainTile(sim, i, true, false, true); expect(w.biome[i]).not.toBe(B.PLAINS); expect(w.base[i]).toBe(B.PLAINS); expect(survey(sim, i).state).toMatch(/degradado/);
    for (let k = 0; k < 12; k++) strainTile(sim, i, true, false, true); expect([B.DESERT, B.COLD]).toContain(w.biome[i]); w.grass[i] = 200; for (let k = 0; k < 60; k++) strainTile(sim, i, false, true, true); expect(w.biome[i]).toBe(B.PLAINS);
    const f = w.base.indexOf(B.FOREST); if (f >= 0) { w.trees[f] = 0; for (let k = 0; k < 4; k++) wear(sim, f, 34); strainTile(sim, f, false, false, false); expect(w.biome[f]).toBe(B.PLAINS); }
  });
  it('un cambio ecológico perdura al guardar y cargar, y el mundo sigue igual', () => {
    const sim = make('tres', 160, 120), i = plain(sim)[40]; for (let k = 0; k < 12; k++) strainTile(sim, i, true, false, true); const b = sim.w.biome[i], c = fromText(toText(sim)); expect(c.w.biome[i]).toBe(b); expect(c.w.wear[i]).toBe(sim.w.wear[i]); run(sim, 200); run(c, 200); expect(toText(c)).toBe(toText(sim));
  });
  it('un volcán arrasa y después deja tierra negra y fértil', () => {
    const sim = make('uno', 160, 120), i = plain(sim)[60], x = i % sim.w.w, y = (i / sim.w.w) | 0; sim.setBiome(i, B.VOLCANO); erupt(sim, { i, press: 100, rate: 0.2, last: 0, n: 0, r: 4 }); expect(sim.w.biome.includes(B.LAVA)).toBe(true); expect(sim.st.events.some((e) => /volcán/.test(e.s))).toBe(true);
    sim.st.off = ['desastres']; run(sim, 260); let ash = 0; for (let v = -6; v <= 6; v++) for (let u = -6; u <= 6; u++) { const j = sim.idx(Math.max(0, Math.min(sim.w.w - 1, x + u)), Math.max(0, Math.min(sim.w.h - 1, y + v))); if (sim.w.biome[j] === B.ASH) { ash++; expect(sim.w.fert[j]).toBeGreaterThan(50); } } expect(ash).toBeGreaterThan(4); expect(sim.w.biome.filter((b) => b === B.LAVA).length).toBeLessThan(6);
  });
  it('el entorno pesa en los pueblos: el pantano enferma y encarece, el monte da hierbas', () => {
    const sim = legalCase('aldea', 7), s = sim.livingSetts()[0], was = landOf(sim, s).sick; patch(sim, B.SWAMP, s.x, s.y, 12); sim.st.tick++; const l = landOf(sim, s); expect(l.sick).toBeGreaterThan(was + 0.2); expect(l.build).toBeGreaterThan(0.05); expect(l.main).toBe(B.SWAMP);
  });
  it('un ejército gasta más raciones y toma fiebres en la selva, ve menos en el bosque y más en la llanura', () => {
    const sim = legalCase('aldea', 7), s = sim.livingSetts()[0], men = sim.mem(s.id).filter((p) => p.army === 0).slice(0, 20), at = (b: number) => { patch(sim, b, 12, 12, 4); return hardship(sim, men, 12, 12); }; expect(at(B.PLAINS)).toBe(1); expect(at(B.DESERT)).toBeGreaterThan(1.2); const see = (b: number) => { patch(sim, b, 12, 12, 4); return skyAt(sim, 12, 12).see; }; expect(see(B.FOREST)).toBeLessThan(see(B.PLAINS));
    const hp = () => men.reduce((a, p) => a + p.hp, 0), h0 = hp(); for (let k = 0; k < 60; k++) at(B.JUNGLE); expect(hp()).toBeLessThan(h0);
  });
  it('los pueblos viven de lo que hay: el relevamiento nombra recursos que de verdad están', () => {
    const sim = make('dos', 160, 120); settle(sim, [0]); const s = sim.livingSetts()[0], v = survey(sim, sim.idx(s.x, s.y)); expect(v.res.length).toBeGreaterThan(0); if (v.res.includes('madera')) { let n = 0; for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) if (sim.w.trees[sim.idx(s.x + a, s.y + b)] >= 66) n++; expect(n).toBeGreaterThan(0); } expect(habitat(sim).length).toBe(ANIMALS.length);
  });
});
