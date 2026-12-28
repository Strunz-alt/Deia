import { expect, test } from 'vitest';
import { TPY } from '../src/core/calendar';
import { COSMOS, COSMO } from '../src/culture/cosmos';
import { boon, heritageMonth } from '../src/culture/works';
import { NOMAN, raiseLock, townFor, type WorkCommand } from '../src/divine/works';
import { BUILDINGS, planBuilding, working } from '../src/economy/buildings';
import { HERITAGE, HERITAGES, heritageOf } from '../src/economy/heritage';
import { planWorks } from '../src/economy/planning';
import { refreshStores } from '../src/economy/storage';
import { STYLES } from '../src/render/art/styles';
import { cityComfort } from '../src/entities/life';
import { claimLand } from '../src/economy/expansion';
import { migrate } from '../src/persistence/migrate';
import { fromText, toText } from '../src/persistence/serialize';
import { valley } from '../src/sim/scenario';
import { VERSION, type Sim } from '../src/sim/sim';
import { R, S, type BuildingType, type Settlement } from '../src/sim/state';
import { inMap } from '../src/world/world';
import { hasIcon } from '../src/ui/icons';
import { make, run, settle, sound } from './helpers';

const base = make('obras-1'); settle(base); run(base, TPY * 2); const saved = toText(base);
const open = (): [Sim, Settlement] => { const s = fromText(saved); return [s, s.livingSetts().sort((a, b) => b.pop - a.pop)[0]]; };
const send = (sim: Sim, ...l: WorkCommand[]) => { for (const c of l) sim.send(c); sim.flush(); };
/** Un solar donde ese edificio cabe. */
const spot = (sim: Sim, s: Settlement, t: BuildingType): [number, number] | null => { for (let r = 2; r < 22; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = s.x + dx, y = s.y + dy; if (Math.max(Math.abs(dx), Math.abs(dy)) === r && inMap(sim.w, x, y) && townFor(sim, x, y) === s && !raiseLock(sim, t, x, y)) return [x, y]; } return null; };
const put = (t: BuildingType, x: number, y: number, o: Partial<Extract<WorkCommand, { k: 'alzar' }>> = {}): WorkCommand => ({ k: 'alzar', t, x, y, done: true, lvl: 1, arq: '', ...o });

test('se coloca cualquier edificio del juego en un pueblo y queda en servicio', () => {
  const [sim, s] = open(); let n = 0; for (const t of Object.keys(BUILDINGS) as BuildingType[]) { if (t === 'muralla') { send(sim, put(t, s.x + 1, s.y + 1)); expect(s.wallsMax).toBeGreaterThan(0); expect(s.ring.k.every((k) => k > 0)).toBe(true); continue; } const p = spot(sim, s, t); if (!p) { expect(['puerto', 'astillero', 'campamento']).toContain(t); continue; } send(sim, put(t, ...p)); const b = sim.buildings.get(sim.w.bld[sim.idx(...p)])!; expect(b?.type, t).toBe(t); expect(b.set).toBe(s.id); expect(b.lvl).toBeGreaterThan(0); expect(working(b)).toBe(false); n++; }
  expect(n).toBeGreaterThan(60); run(sim, 90); sound(sim); expect(toText(fromText(toText(sim)))).toBe(toText(sim));
});

test('como obra, el pueblo lleva los materiales y la levanta', () => {
  const [sim, s] = open(); s.stock[R.WOOD] = 200; s.stock[R.STONE] = 100; const p = spot(sim, s, 'casa')!; send(sim, put('casa', ...p, { done: false })); const b = sim.buildings.get(sim.w.bld[sim.idx(...p)])!;
  expect(working(b)).toBe(true); expect(b.mat.length).toBeGreaterThan(0); for (let d = 0; d < 400 && !b.lvl; d++) sim.step(); expect(b.lvl).toBe(1);
});

test('hay motivo claro cuando no se puede construir', () => {
  const [sim, s] = open(); expect(raiseLock(sim, 'casa', s.x, s.y)).toContain('plaza'); const b = sim.buildings.get(s.bld[0])!; expect(raiseLock(sim, 'casa', b.x, b.y)).toContain('ya hay');
  const sea = [...sim.w.biome].findIndex((q) => q === 1); if (sea >= 0) expect(raiseLock(sim, 'casa', sea % sim.w.w, (sea / sim.w.w) | 0)).not.toBe('');
});

test('cada cultura tiene arquitectura propia, un edificio de todos los días y una obra mayor', () => {
  for (const c of COSMOS) { expect(STYLES[c.id], c.id).toBeTruthy(); const l = heritageOf(c.id); expect(l.length).toBe(2); expect(l.filter((h) => HERITAGE[h].great).length).toBe(1); }
  expect(new Set(COSMOS.map((c) => JSON.stringify(STYLES[c.id]))).size).toBe(COSMOS.length); for (const h of HERITAGES) expect(Object.keys(HERITAGE[h].fx).length, h).toBeGreaterThan(0);
});

test('un pueblo construye según su cultura, y si cambia de cultura lo nuevo cambia', () => {
  const [sim, s] = open(), c = sim.culture(s.culture)!; for (const id of ['egipto', 'japon']) { c.cosmos = id; s.stock[R.WOOD] = 300; s.stock[R.STONE] = 300; const b = planBuilding(sim, s, 'casa')!; expect(b.arq).toBe(id); }
  const p = spot(sim, s, 'casa')!; send(sim, put('casa', ...p, { arq: 'roma' })); expect(sim.buildings.get(sim.w.bld[sim.idx(...p)])!.arq).toBe('roma');
  send(sim, { k: 'reformar', op: 'estilo', x: p[0], y: p[1], r: 0, arq: '' }); expect(sim.buildings.get(sim.w.bld[sim.idx(...p)])!.arq).toBe('japon');
});

test('el consejo levanta por su cuenta las obras de su cultura, y ninguna de otra', () => {
  for (const id of ['mexica', 'otomana']) {
    const sim = valley(320), s = sim.livingSetts()[0], c = sim.culture(s.culture)!, k = sim.king(s.kingdom)!; c.cosmos = id; c.ripe = 90; for (const t of ['construccion', 'comercio', 'escritura']) k.techs[t] = 0; s.alarm = -999;
    for (let m = 0; m < 40 && !heritageOf(id).every((h) => sim.ofType(s, h).length); m++) { refreshStores(sim, s); s.stock.forEach((_, r) => { s.stock[r] = Math.max(s.stock[r], s.cap[r]); }); for (const q of [...s.bld]) { const b = sim.buildings.get(q)!; if (working(b)) { b.prog = b.need; b.lvl = Math.max(1, b.lvl); b.mat = []; } } s.water = 1; planWorks(sim, s); }
    for (const h of heritageOf(id)) expect(sim.ofType(s, h).length, h).toBeGreaterThan(0); for (const h of HERITAGES) if (HERITAGE[h].cult !== id) expect(sim.ofType(s, h).length, h).toBe(0);
  }
});

test('las obras culturales aportan lo que dicen', () => {
  const [sim, s] = open(), k = sim.king(s.kingdom)!, raise = (t: BuildingType) => send(sim, put(t, ...spot(sim, s, t)!)); const room = cityComfort(sim, s), grain = s.cap[R.FOOD]; raise('acueducto'); expect(cityComfort(sim, s)).toBeGreaterThan(room); raise('qollqa'); expect(s.cap[R.FOOD]).toBeGreaterThan(grain + 300);
  raise('gran_salon'); raise('pagoda'); const m = sim.mem(s.id).filter((p) => !p.dead); for (const p of m) { p.happy = 40; p.loyal = 40; } const know = k.knowTotal; heritageMonth(sim, s, k, m); expect(m[0].happy).toBeCloseTo(40 + boon(sim, s, 'animo')); expect(m[0].loyal).toBeCloseTo(40 + boon(sim, s, 'lealtad')); expect(k.knowTotal).toBeCloseTo(know + 8);
  const salon = sim.ofType(s, 'gran_salon')[0]; salon.lvl = 0; expect(boon(sim, s, 'lealtad')).toBe(0);
});

test('se amplían fronteras, se crea tierra de nadie y al morir el pueblo no queda suelo tomado', () => {
  const [sim, s] = open(), w = sim.w; let x = s.x; while (x < w.w - 3 && w.owner[sim.idx(x, s.y)] === s.id) x++; const far = Math.min(w.w - 3, x + 5); for (let a = x - 2; a <= far; a++) send(sim, { k: 'lindes', s: s.id, x: a, y: s.y, r: 2 });
  expect(w.owner[sim.idx(far, s.y)]).toBe(s.id); expect(s.reach).toBeGreaterThanOrEqual(far - s.x); const n = s.y > 20 ? s.y - s.radius + 1 : s.y + s.radius - 1; send(sim, { k: 'lindes', s: 0, x: s.x, y: n, r: 1 }); expect(w.owner[sim.idx(s.x, n)]).toBe(NOMAN); claimLand(sim, s); expect(w.owner[sim.idx(s.x, n)]).toBe(NOMAN);
  run(sim, 60); expect(toText(fromText(toText(sim)))).toBe(toText(sim)); for (const p of sim.mem(s.id).slice()) p.hp = -999, p.dead = sim.tick; run(sim, 11); /* Quien nació ese mismo día. */ for (const p of sim.mem(s.id).slice()) p.dead ||= sim.tick; run(sim, 40); expect(s.dead).toBeGreaterThan(0); expect(w.owner.includes(s.id)).toBe(false);
});

test('se funda una colonia, se lleva cultura, se surte y se cambia a la gente', () => {
  const [sim, s] = open(); let at: [number, number] | null = null; for (let y = 6; y < sim.w.h - 6 && !at; y++) for (let x = 6; x < sim.w.w - 6 && !at; x++) if (sim.w.biome[sim.idx(x, y)] === 5 || !sim.livingSetts().some((q) => Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) < 12)) { const n = sim.livingSetts().length; send(sim, { k: 'colonia', s: s.id, x, y }); if (sim.livingSetts().length > n) at = [x, y]; }
  expect(at).toBeTruthy(); const t = sim.livingSetts().at(-1)!; expect([t.kingdom, t.culture, t.origin]).toEqual([s.kingdom, s.culture, s.id]); run(sim, 30); expect(t.dead).toBe(0); expect(sim.mem(t.id).length).toBeGreaterThan(9);
  const o = sim.livingSetts().find((q) => q.culture !== s.culture)!; send(sim, { k: 'transmitir', a: s.id, b: o.id }); expect(o.culture).toBe(s.culture);
  send(sim, { k: 'surtir', s: s.id, op: 'llenar' }); expect(s.stock[R.WOOD]).toBeGreaterThanOrEqual(s.cap[R.WOOD] * 0.89); const f = s.stock[R.FOOD]; send(sim, { k: 'surtir', s: s.id, op: 'vaciar' }); expect(s.stock[R.FOOD]).toBeCloseTo(f * 0.1);
  send(sim, { k: 'surtir', s: s.id, op: 'hijos' }); expect(sim.mem(s.id).filter((p) => p.preg).length).toBeGreaterThan(0);
  const p = sim.mem(s.id).find((q) => !q.dead && sim.adult(q) && q.job !== 'soldado' && !q.office && !q.army && q.id !== sim.king(s.kingdom)!.ruler)!, war = p.skills[S.COMBAT]; for (const op of ['armar', 'entrenar', 'reclutar'] as const) send(sim, { k: 'gentes', op, x: p.x, y: p.y, r: 0 }); expect(p.weapon).toBe(2); expect(p.skills[S.COMBAT]).toBeGreaterThan(war); expect(p.job).toBe('soldado');
  const age = sim.age(p); send(sim, { k: 'gentes', op: 'viejo', x: p.x, y: p.y, r: 0 }); expect(sim.age(p)).toBeGreaterThan(age); const n = sim.mem(s.id).length; send(sim, { k: 'copiar', id: p.id }); expect(sim.mem(s.id).length).toBe(n + 1); expect(sim.st.people.at(-1)!.skills).toEqual(p.skills); run(sim, 60); sound(sim);
});

test('todas las culturas y herramientas tienen su dibujo', () => { for (const c of COSMOS) expect(hasIcon(c.icon), c.icon).toBe(true); for (const i of ['barco', 'fundar', 'ampliar', 'nadie', 'abastecer', 'vaciar', 'hijos', 'copiar', 'joven', 'viejo', 'armar', 'entrenar', 'reclutar', 'terminar', 'mejorar', 'reparar', 'estilo', 'camino', 'campo']) expect(hasIcon(i), i).toBe(true); });

test('una partida de la versión 12 toma la arquitectura de la cultura de cada pueblo', () => { const st = JSON.parse(JSON.stringify(fromText(saved).st)) as { version: number; buildings: { arq?: string }[] }; st.version = 12; for (const b of st.buildings) delete b.arq; const n = migrate(st as never); expect(n.version).toBe(VERSION); expect(n.buildings.every((b) => b.arq in COSMO)).toBe(true); });

test('una partida de la versión 13 abre con ejércitos encuadrables y sin cola suelta', () => {
  const st = JSON.parse(JSON.stringify(fromText(saved).st)) as { version: number; units?: unknown; camps?: unknown; brass?: unknown; kingdoms: { mil: Record<string, unknown> }[] }; st.version = 13; delete st.units; delete st.camps; delete st.brass; for (const k of st.kingdoms) k.mil = { ...k.mil, doc: undefined };
  const n = migrate(st as never); expect(n.version).toBe(VERSION); expect(n.units).toEqual([]); expect(n.camps).toEqual([]); for (const a of n.armies) { expect(a.log).toEqual([]); expect(a.goal).toBeTruthy(); }
});
