
import { cosmosOf } from '../culture/culture';
import { HERITAGE, HERITAGES, boonText } from './heritage';
import { PORTS } from '../sea/tiers';
import { launch, shipReady } from '../sea/ships';
import { walledTile } from '../politics/ring';
import { ruled } from '../law/types';
import { has } from '../law/legal';
import { B, farmable, buildable } from '../world/biomes';
import { eco } from '../world/ecology';
import { SPECIES } from '../entities/species';
import { ORE, coastal, inMap, type WorldData } from '../world/world';
import type { Sim } from '../sim/sim';
import { NRES, R, type Heritage, type Building, type BuildingType, type Settlement } from '../sim/state';
import { drop, free, loseStore, refreshStores } from './storage';

export type Cost = [number, number][];
export interface BuildingDef {
  name: string; /** Género del nombre, para la crónica. */ fem?: boolean; cost: Cost; need: number; hp: number; tech?: string;
  /** Si no hay piedra al alcance se levanta sólo con madera. */ rustic?: boolean; desc: string;
}
/** Costos y tiempos: son datos de balance y se ajustan sólo acá. */
export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  ...(Object.fromEntries(HERITAGES.map((h) => { const d = HERITAGE[h]; return [h, { name: d.name, fem: d.fem, cost: ([[R.WOOD, d.wood], [R.STONE, d.stone], [R.MATS, d.mats], [R.PLANKS, d.planks]] as Cost).filter((c) => c[1]), need: d.need, hp: d.hp, tech: d.tech, desc: `${d.about} ${boonText(h)}` }]; })) as Record<Heritage, BuildingDef>),
  casa: { name: 'Vivienda', fem: true, cost: [[R.WOOD, 24], [R.STONE, 6]], need: 48, hp: 90, rustic: true, desc: 'Aloja 14, 22 o 32 personas según su nivel: varias familias bajo un mismo techo. Sin vivienda libre nacen menos niños.' },
  pozo: { name: 'Pozo', cost: [[R.WOOD, 10], [R.STONE, 20]], need: 45, hp: 120, tech: 'construccion', desc: 'Agua dulce cerca de casa. En una sequía puede secarse.' },
  granja: { name: 'Granja', fem: true, cost: [[R.WOOD, 15], [R.STONE, 5]], need: 35, hp: 70, tech: 'agricultura', rustic: true, desc: 'Guarda aperos y semillas: los campos a 6 pasos rinden un 20 % más.' },
  granero: { name: 'Granero', cost: [[R.WOOD, 25], [R.STONE, 10]], need: 45, hp: 90, tech: 'agricultura', rustic: true, desc: 'Guarda alimento y pan. Si se pierde, se pierde lo que tenía.' },
  corral: { name: 'Corral', cost: [[R.WOOD, 20]], need: 35, hp: 60, tech: 'domesticacion', desc: 'Permite criar ovejas, uros, cerdos y gallinas.' },
  establo: { name: 'Establo', cost: [[R.WOOD, 30], [R.STONE, 5]], need: 50, hp: 80, tech: 'domesticacion', rustic: true, desc: 'Aloja 10 monturas. Sin caballos no hay carros ni caballería.' },
  almacen: { name: 'Almacén', cost: [[R.WOOD, 30], [R.STONE, 8]], need: 50, hp: 90, rustic: true, desc: 'Guarda de todo un poco: herramientas, tablas, telas, lingotes.' },
  deposito: { name: 'Depósito de materiales', cost: [[R.WOOD, 24], [R.STONE, 4]], need: 40, hp: 80, rustic: true, desc: 'Acopio de madera, piedra, arcilla y minerales.' },
  armeria: { name: 'Armería', fem: true, cost: [[R.WOOD, 20], [R.STONE, 15]], need: 50, hp: 120, tech: 'metalurgia', desc: 'Guarda armas y armaduras para la guardia y el ejército.' },
  aserradero: { name: 'Aserradero', cost: [[R.WOOD, 30], [R.STONE, 10]], need: 50, hp: 80, tech: 'construccion', rustic: true, desc: 'Los carpinteros convierten madera en tablas.' },
  horno: { name: 'Horno', cost: [[R.STONE, 20], [R.CLAY, 10]], need: 55, hp: 120, tech: 'construccion', desc: 'Cuece arcilla en ladrillos y funde mineral en lingotes. Necesita combustible.' },
  herreria: { name: 'Herrería', fem: true, cost: [[R.WOOD, 25], [R.STONE, 20], [R.IRON, 5]], need: 60, hp: 110, tech: 'metalurgia', desc: 'Forja lingotes en herramientas, armas y armaduras.' },
  taller: { name: 'Taller de artesanos', cost: [[R.WOOD, 22], [R.STONE, 5]], need: 45, hp: 70, rustic: true, desc: 'Convierte lana y cuero en ropa.' },
  molino: { name: 'Molino y panadería', cost: [[R.WOOD, 25], [R.STONE, 20]], need: 60, hp: 90, tech: 'almacenaje', desc: 'Los cocineros convierten grano en pan, que rinde un 40 % más.' },
  mercado: { name: 'Mercado', cost: [[R.WOOD, 35], [R.STONE, 25]], need: 60, hp: 80, tech: 'comercio', desc: 'Base de los comerciantes y sus caravanas.' },
  puerto: { name: 'Puerto', cost: PORTS[1].cost, need: PORTS[1].need, hp: 100, tech: 'navegacion', desc: 'Pesca embarcada, comercio por mar y, desde el nivel 2, galeras y transporte de tropa.' },
  astillero: { name: 'Astillero', cost: [[R.WOOD, 36], [R.STONE, 8], [R.PLANKS, 10]], need: 80, hp: 100, tech: 'navegacion', desc: 'Arma barcas, mercantes y galeras. Los materiales se llevan a pie hasta la grada.' },
  casa_avent: { name: 'Casa de aventureros', fem: true, cost: [[R.WOOD, 26], [R.STONE, 14], [R.PLANKS, 6]], need: 70, hp: 100, tech: 'comercio', rustic: true, desc: 'Sede del gremio de aventureros: tablón de encargos, cura para los heridos y práctica para los novatos.' },
  taberna: { name: 'Taberna', fem: true, cost: [[R.WOOD, 20], [R.STONE, 10], [R.PLANKS, 5]], need: 45, hp: 70, tech: 'comercio', rustic: true, desc: 'Mejora el ánimo del pueblo y sirve pan.' },
  templo: { name: 'Templo', cost: [[R.WOOD, 20], [R.STONE, 30]], need: 90, hp: 150, desc: 'Centro del culto y trabajo de sacerdotes.' },
  esc_derecho: { name: 'Escuela de derecho', fem: true, cost: [[R.STONE, 26], [R.PLANKS, 18], [R.MATS, 12]], need: 110, hp: 120, tech: 'escritura', desc: 'Forma juristas. Permite a la ciudad y al reino sostener más leyes medias y sancionar leyes complejas.' },
  academia: { name: 'Academia de filosofía', fem: true, cost: [[R.STONE, 28], [R.PLANKS, 14], [R.MATS, 14]], need: 110, hp: 120, tech: 'filosofia', desc: 'Los filósofos piensan, enseñan y dan a la ciudad una corriente que cambia el humor de su gente.' },
  torre_arcana: { name: 'Torre arcana', fem: true, cost: [[R.STONE, 34], [R.PLANKS, 12], [R.MATS, 8], [R.GOLD, 2]], need: 130, hp: 150, tech: 'escritura', desc: 'Casa de los hechiceros formados: recuperan el maná mucho más rápido y siguen creciendo.' },
  escuela: { name: 'Escuela', fem: true, cost: [[R.WOOD, 24], [R.PLANKS, 10]], need: 60, hp: 90, tech: 'escritura', rustic: true, desc: 'Un maestro enseña a leer a los chicos que van a clase. De grandes, aprenden también de los libros.' },
  universidad: { name: 'Universidad', fem: true, cost: [[R.STONE, 46], [R.PLANKS, 26], [R.MATS, 24]], need: 190, hp: 170, tech: 'matematicas', desc: 'Maestros de muchos saberes bajo un mismo techo: quien ya lee aprende su oficio un 30 % más rápido y hay más ideas nuevas. También guarda libros.' },
  biblioteca: { name: 'Biblioteca', fem: true, cost: [[R.STONE, 20], [R.PLANKS, 16], [R.MATS, 10]], need: 90, hp: 100, tech: 'escritura', desc: 'Guarda los libros de la ciudad: si se quema, se pierden las copias. Multiplica el trabajo de investigadores.' },
  hospital: { name: 'Hospital', cost: [[R.WOOD, 20], [R.STONE, 20], [R.MATS, 12]], need: 80, hp: 110, tech: 'medicina', desc: 'Los médicos curan el doble y se propagan menos las pestes.' },
  ayuntamiento: { name: 'Ayuntamiento', cost: [[R.WOOD, 50], [R.STONE, 60], [R.IRON, 10]], need: 120, hp: 180, tech: 'escritura', desc: 'Sede del alcalde: más lealtad y mejor reparto del trabajo.' },
  cuartel: { name: 'Cuartel', cost: [[R.WOOD, 40], [R.STONE, 30], [R.IRON, 5]], need: 75, hp: 160, tech: 'metalurgia', desc: 'Entrena soldados profesionales el doble de rápido.' },
  torre: { name: 'Torre de vigilancia', fem: true, cost: [[R.WOOD, 15], [R.STONE, 20]], need: 50, hp: 150, tech: 'arqueria', desc: 'Avista enemigos a 20 pasos y da la alarma antes.' },
  muralla: { name: 'Muralla', fem: true, cost: [[R.WOOD, 34], [R.STONE, 4]], need: 80, hp: 400, desc: 'Rodea toda la ciudad, tramo por tramo. Terminada, aparece entera en el nivel elegido. Como obra, quien gobierna abre los trabajos: cada tramo pide sus materiales y hacen falta más de 50 habitantes.' },
  tribunal: { name: 'Tribunal superior', cost: [[R.WOOD, 24], [R.STONE, 45], [R.PLANKS, 12]], need: 85, hp: 140, tech: 'construccion', desc: 'Alta corte, para ciudades grandes: los juicios se resuelven un 30 % más rápido, y se suma a lo que adelanta el juzgado.' },
  concejo: { name: 'Casa del concejo', fem: true, cost: [[R.WOOD, 26], [R.STONE, 18], [R.PLANKS, 6]], need: 75, hp: 110, tech: 'construccion', desc: 'Sede del concejo de la ciudad. Con sala propia sostiene tres ordenanzas simples y dos medias más, y el apoyo de los vecinos sube cada mes.' },
  juzgado: { name: 'Juzgado', cost: [[R.WOOD, 16], [R.STONE, 24], [R.PLANKS, 6]], need: 70, hp: 120, tech: 'construccion', desc: 'Primera instancia de la ciudad: los juicios se resuelven un 25 % más rápido y crece la confianza en la justicia.' },
  senado: { name: 'Senado', cost: [[R.STONE, 60], [R.PLANKS, 24], [R.MATS, 24]], need: 180, hp: 200, tech: 'escritura', desc: 'Donde se reúnen senadores, magistrados y tribunos. El reino sostiene seis leyes medias y dos complejas más, y su gobierno gana legitimidad.' },
  esc_magia: { name: 'Escuela de magia', fem: true, cost: [[R.STONE, 28], [R.PLANKS, 16], [R.MATS, 10]], need: 110, hp: 120, tech: 'escritura', desc: 'Busca el don entre los jóvenes, lo despierta antes y lo hace crecer. Las torres arcanas quedan para quienes ya son hechiceros.' },
  esc_militar: { name: 'Escuela de oficiales', fem: true, cost: [[R.WOOD, 30], [R.STONE, 26], [R.PLANKS, 10]], need: 95, hp: 140, tech: 'metalurgia', desc: 'Los mandos de la plaza aprenden a conducir y a obedecer: suben su liderazgo, su destreza y su lealtad.' },
  gremio: { name: 'Casa de gremios', fem: true, cost: [[R.WOOD, 24], [R.PLANKS, 16], [R.STONE, 14]], need: 80, hp: 100, tech: 'comercio', desc: 'Herreros, carpinteros y artesanos comparten su saber: aprenden el oficio un 40 % más rápido.' },
  banos: { name: 'Baños públicos', cost: [[R.STONE, 26], [R.MATS, 16], [R.WOOD, 10]], need: 75, hp: 110, tech: 'construccion', desc: 'Agua limpia para todos: las pestes aparecen la mitad de veces y hay lugar para vivir con menos hacinamiento.' },
  teatro: { name: 'Teatro', cost: [[R.STONE, 34], [R.PLANKS, 14], [R.CLOTH, 4]], need: 100, hp: 120, tech: 'escritura', desc: 'Una función por mes levanta el ánimo de los vecinos y su apego al reino.' },
  aduana: { name: 'Aduana', fem: true, cost: [[R.WOOD, 20], [R.STONE, 20]], need: 65, hp: 110, tech: 'comercio', desc: 'Pesa y sella lo que entra: las arcas de la ciudad reciben un 5 % de lo que venden las caravanas, sin tasa de puestos.' },
  carcel: { name: 'Cárcel', fem: true, cost: [[R.STONE, 40], [R.WOOD, 14]], need: 75, hp: 180, tech: 'construccion', desc: 'Encierra hasta 12 condenados. Cada guardia vigila a seis; si faltan, hay fugas.' },
  tesoreria: { name: 'Tesorería', fem: true, cost: [[R.WOOD, 24], [R.STONE, 26]], need: 65, hp: 140, tech: 'construccion', desc: 'Depósito público: recibe los impuestos y conserva mejor el grano del Estado.' },
  palacio: { name: 'Palacio', cost: [[R.PLANKS, 40], [R.STONE, 80], [R.MATS, 40], [R.GOLD, 15]], need: 260, hp: 300, tech: 'arquitectura', desc: 'Refuerza la legitimidad del gobierno.' },
  campamento: { name: 'Campamento', cost: [[R.WOOD, 14]], need: 25, hp: 45, desc: 'Puesto de extracción: acopia lo que se obtiene lejos del pueblo hasta que una carretilla lo lleva.' },
};
/** Un campamento recibe el nombre de lo que explota. */
export const buildingName = (b: { type: BuildingType; res?: number }): string => (b.type !== 'campamento' ? BUILDINGS[b.type].name : b.res === R.WOOD ? 'Campamento de leñadores' : b.res === R.STONE ? 'Cantera' : b.res === R.CLAY ? 'Barrera de arcilla' : b.res === R.FOOD ? 'Puesto de pesca' : 'Mina');
export const HOUSE_CAP = [0, 14, 22, 32];
/** Lo que un campamento puede acopiar. */
export const CAMP_CAP = 90;

export const working = (b: Building) => b.prog < b.need;
/** Fracción de la obra que los materiales ya entregados permiten levantar. */
export const supplied = (b: Building): number => { if (!b.mat.length) return 1; let miss = 0; for (const m of b.mat) miss += m[1]; const all = b.lvl ? 24 : BUILDINGS[b.type].cost.reduce((a, c) => a + c[1], 0); return Math.max(0, 1 - miss / Math.max(1, all)); };
export const maxHp = (b: Building) => BUILDINGS[b.type].hp * Math.max(1, b.lvl);
export const buildingsOf = (sim: Sim, s: Settlement, type?: BuildingType): Building[] => {
  const out: Building[] = [];
  if (type) return sim.ofType(s, type).slice();
  for (const id of s.bld) { const b = sim.buildings.get(id); if (b) out.push(b); }
  return out;
};
export const hasBuilding = (sim: Sim, s: Settlement, type: BuildingType): Building | undefined => {
  for (const b of sim.ofType(s, type)) if (b.lvl > 0) return b;
  return undefined;
};
/** El edificio terminado de ese tipo más cercano a alguien. */
export function nearestBuilding(sim: Sim, s: Settlement, type: BuildingType, x: number, y: number): Building | undefined {
  let best: Building | undefined, bd = 1e9;
  for (const b of sim.ofType(s, type)) { if (!b.lvl) continue; const d = Math.max(Math.abs(b.x - x), Math.abs(b.y - y)); if (d < bd) { bd = d; best = b; } }
  return best;
}

/** Costo real en este pueblo: sin piedra conocida, lo rústico se hace todo de madera; y las primeras casas de un pueblo sin techo no esperan a que alguien pique piedra. */
/** Con licitación pública las obras cuestan un quinto menos. */
export function costOf(sim: Sim, s: Settlement, type: BuildingType): Cost { const c = rawCost(sim, s, type); return has(sim.king(s.kingdom), 'contrat_pub') ? c.map(([r, n]) => [r, Math.max(1, Math.round(n * 0.8))] as [number, number]) : c; }
function rawCost(sim: Sim, s: Settlement, type: BuildingType): Cost {
  const d = BUILDINGS[type]; if (!d.rustic || s.stock[R.STONE] >= 12 || (type === 'casa' && s.housing < s.pop * 0.5 ? false : s.ores.some((i) => sim.w.ore[i] === ORE.STONE))) return d.cost;
  const st = d.cost.find((c) => c[0] === R.STONE)?.[1] ?? 0; return d.cost.filter((c) => c[0] !== R.STONE).map((c) => (c[0] === R.WOOD ? [c[0], c[1] + st] : c) as [number, number]);
}
export const lacking = (sim: Sim, s: Settlement, cost: Cost): Cost => cost.map(([r, n]) => [r, n - free(sim, s, r)] as [number, number]).filter((c) => c[1] > 0.01);

const mod = (v: number, m: number) => ((v % m) + m) % m;
/** Manzanas desde la plaza: un solar cada cuatro pasos de ancho y tres de fondo, con calles a los cuatro costados. */
export const isLot = (dx: number, dy: number): boolean => mod(dx, 4) === 2 && mod(dy, 3) === 1;
/** Uno de cada tres solares se guarda para edificios que no son viviendas. */
const civic = (dx: number, dy: number): boolean => mod(Math.floor(dx / 4) + 2 * Math.floor(dy / 3), 3) === 0;
/** Trazas de la más abierta a la más apretada: se pasa a la siguiente cuando la anterior se llenó. */
const GRIDS: ((dx: number, dy: number, home: boolean) => boolean)[] = [(a, b, h) => isLot(a, b) && !(h && civic(a, b)), (a, b) => isLot(a, b), (a, b) => mod(a, 4) === 0 && mod(b, 3) === 1 && Math.abs(a) > 4, () => true];
/** Medio lado, en pasos, de la parte edificada que le corresponde a un pueblo de este tamaño. */
export const townCore = (s: Settlement): number => Math.max(4, Math.min(s.radius * 0.55, Math.sqrt(s.pop) * 0.6));
/** Busca un solar libre en espiral, dejando aire para calles. Los barrios nuevos crecen alrededor de lo ya construido. */
const shoal = (w: WorldData, x: number, y: number): boolean => { for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) if (inMap(w, x + u, y + v) && buildable(w.biome[(y + v) * w.w + x + u])) return true; return false; };
export function findSite(sim: Sim, s: Settlement, type: BuildingType): number {
  const w = sim.w, max = Math.min(s.radius, Math.max(13, Math.round(s.radius * 0.8))), inner = townCore(s) * 1.3;
  let ox = s.x, oy = s.y;
  if (type === 'granja' && s.fields.length) { const f = sim.rng.pick(s.fields); ox = f % w.w; oy = (f / w.w) | 0; }
  else if ((type === 'granero' || type === 'pozo' || (type === 'casa' && s.pop > 1500 && sim.rng.chance(0.5))) && s.pop > (type === 'granero' ? 110 : 400) && s.fields.length) {
    // Ciudad grande: graneros, pozos y caseríos se acercan a los campos peor servidos, para no cruzar todo el ejido cargando.
    const near = buildingsOf(sim, s, type); let bd = -1;
    for (let n = 0; n < 10; n++) { const f = sim.rng.pick(s.fields), x = f % w.w, y = (f / w.w) | 0; let d = Math.max(Math.abs(x - s.x), Math.abs(y - s.y)); for (const b of near) d = Math.min(d, Math.max(Math.abs(b.x - x), Math.abs(b.y - y))); if (d > bd) { bd = d; ox = x; oy = y; } }
  }
  else if (type !== 'casa' && s.pop > 200 && buildingsOf(sim, s, type).length) { const h = buildingsOf(sim, s, 'casa'); if (h.length) { const b = sim.rng.pick(h); ox = b.x; oy = b.y; } }
  // Primero se respeta la traza abierta, con calles y aire entre las casas. Si ya no queda lugar así, se edifica entre medio.
  // Un pueblo de puros nadadores también edifica viviendas en el agua, cerca de la costa.
  const kinds = Object.keys(s.fit), wade = type === 'casa' && kinds.length > 0 && kinds.every((k) => SPECIES[+k].swim);
  const from = type === 'torre' ? Math.min(max, 7) : 1; for (const grid of GRIDS) for (let r = from; r <= max; r++) {
    const opts: number[] = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx += Math.abs(dy) === r ? 1 : 2 * r) {
      const x = ox + dx, y = oy + dy; if (!inMap(w, x, y) || x === s.x || y === s.y || !grid(x - s.x, y - s.y, type === 'casa')) continue;
      const i = sim.idx(x, y);
      if (w.owner[i] !== s.id || w.bld[i] || !(buildable(w.biome[i]) || (wade && (w.biome[i] === B.SEA || w.biome[i] === B.LAKE) && shoal(w, x, y))) || (w.oreN[i] && w.ore[i] > ORE.STONE) || w.flood[i] || walledTile(sim, i)) continue;
      if (w.crop[i] && (w.crop[i] > 1 || r > inner)) continue;
      if ((type === 'puerto' || type === 'astillero') && !coastal(w, x, y, 1)) continue;
      let adj = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (inMap(w, x + a, y + b) && w.bld[sim.idx(x + a, y + b)]) adj++;
      if (adj <= 2) opts.push(i);
    }
    if (opts.length) return sim.rng.pick(opts);
  }
  return -1;
}

const zeros = () => new Array<number>(NRES).fill(0);
export function place(sim: Sim, s: Settlement, type: BuildingType, i: number, cost: Cost, res = -1): Building {
  const def = BUILDINGS[type], w = sim.w;
  const b: Building = { id: sim.id(), type, x: i % w.w, y: (i / w.w) | 0, set: s.id, prog: 0, need: Math.round(def.need * (1 + (eco(w.biome[i]).build ?? 0))), hp: def.hp, lvl: 0, born: sim.tick, mat: cost.map(([r, n]) => [r, n]), res, inv: res >= 0 ? zeros() : [], arq: cosmosOf(sim, s)?.id ?? '' };
  sim.st.buildings.push(b); sim.buildings.set(b.id, b); s.bld.push(b.id); sim.rebuilt(s.id); for (const [r, n] of cost) sim.owe(s.id, r, n);
  s.deco = s.deco.filter((q) => q.i !== i); w.bld[i] = b.id; w.trees[i] = 0; w.road[i] = 0; w.berry[i] = 0; w.crop[i] = 0; sim.touch(i);
  return b;
}
/** Abre una obra si el pueblo ya tiene todo lo necesario. Los materiales se llevan a pie: acá no se descuenta nada. */
export function planBuilding(sim: Sim, s: Settlement, type: BuildingType): Building | null {
  const cost = costOf(sim, s, type); if (lacking(sim, s, cost).length) return null;
  const i = findSite(sim, s, type); return i < 0 ? null : place(sim, s, type, i, cost);
}
export function planCamp(sim: Sim, s: Settlement, i: number, res: number): Building | null {
  // Sin madera ni para el campamento de leñadores, el puesto se levanta con piedra: si no, el pueblo nunca saldría de la escasez.
  const cost: Cost = res === R.WOOD && lacking(sim, s, BUILDINGS.campamento.cost).length ? [[R.STONE, 10]] : BUILDINGS.campamento.cost; if (lacking(sim, s, cost).length || sim.w.bld[i]) return null;
  const b = place(sim, s, 'campamento', i, cost, res), w = sim.w;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (inMap(w, b.x + dx, b.y + dy)) { const j = sim.idx(b.x + dx, b.y + dy); if (!w.owner[j]) { w.owner[j] = s.id; sim.touch(j); } }
  return b;
}
/** Sube de nivel un edificio existente: también exige llevar materiales. */
export function upgrade(sim: Sim, b: Building, cost: Cost, need: number): void { b.need += need; for (const [r, n] of cost) sim.owe(b.set, r, n); b.mat.push(...cost.map(([r, n]) => [r, n] as [number, number])); }
/** Levanta un edificio ya terminado: sólo para escenarios de prueba. */
export function prebuilt(sim: Sim, s: Settlement, type: BuildingType, lvl = 1): Building | null {
  const i = findSite(sim, s, type); if (i < 0) return null; const b = place(sim, s, type, i, []); b.prog = b.need; b.lvl = lvl; b.hp = maxHp(b); return b;
}

export function finishBuilding(sim: Sim, b: Building): void {
  if (b.type === 'astillero' && b.lvl > 0) { b.mat = []; b.hp = maxHp(b); const t = sim.sett(b.set); if (t) shipReady(sim, t); return; }
  b.lvl++; b.hp = maxHp(b); b.mat = []; sim.touch(sim.idx(b.x, b.y));
  const s = sim.sett(b.set); if (!s) return; if (b.lvl > 1) b.arq = cosmosOf(sim, s)?.id ?? b.arq; refreshStores(sim, s); const d = BUILDINGS[b.type];
  if (b.type === 'puerto' && b.lvl === 1) { launch(sim, s, 'barca', true); sim.log('economia', `${s.name} termina su puerto y echa al agua su primera barca.`, 2, { set: s.id, x: b.x, y: b.y }); }
  else if (b.type === 'puerto') { b.born = sim.tick; sim.log('economia', `${s.name} amplía su muelle: ya es un ${PORTS[Math.min(3, b.lvl)].name.toLowerCase()}${b.lvl === 2 ? ' y puede embarcar tropa' : ''}.`, 2, { set: s.id, x: b.x, y: b.y }); }
  else if (b.type === 'palacio') sim.log('economia', `Se inaugura el palacio de ${s.name}.`, 3, { set: s.id });
  else if (b.type in HERITAGE) sim.log('cultura', `${s.name} ${HERITAGE[b.type as Heritage].great ? 'inaugura su gran obra' : 'termina'}: ${d.fem ? 'una' : 'un'} ${d.name.toLowerCase()}, como manda la tradición ${cosmosOf(sim, s)?.id === HERITAGE[b.type as Heritage].cult ? 'de su gente' : 'de otra tierra'}.`, HERITAGE[b.type as Heritage].great ? 3 : 2, { set: s.id, x: b.x, y: b.y });
  else if (b.type === 'campamento') sim.log('economia', `${s.name} abre un puesto lejano: ${buildingName(b).toLowerCase()}.`, 1, { x: b.x, y: b.y, set: s.id });
  else if (b.lvl === 1 && b.type !== 'casa' && buildingsOf(sim, s, b.type).length === 1) { const one = `${s.name} levanta su ${d.fem ? 'primera' : 'primer'} ${d.name.toLowerCase()}.`; sim.log('economia', sim.st.events.some((e) => e.set === s.id && e.s === one) ? `${s.name} vuelve a levantar ${d.fem ? 'una' : 'un'} ${d.name.toLowerCase()}.` : one, 1, { set: s.id }); }
}

/** Derriba un edificio. Si guardaba bienes, se pierden con él (salvo lo que queda desparramado). Devuelve lo perdido. */
export function destroyBuilding(sim: Sim, b: Building): number {
  const st = sim.st, i = sim.idx(b.x, b.y), s = sim.setts.get(b.set); let lost = 0;
  if (s && !s.dead) lost = loseStore(sim, s, b);
  // Con la tesorería se pierde lo que el Estado guardaba en ella.
  if (s && !s.dead && b.type === 'tesoreria' && b.lvl) { const f = 0.6 / sim.ofType(s, 'tesoreria').length; for (let r = 0; r < NRES; r++) { const n = s.fisc[r] * f; s.fisc[r] -= n; lost += n; if (n > 1) drop(sim, b.x, b.y, r, n * 0.3); } }
  b.inv.forEach((n, r) => { if (n > 0) { lost += n; drop(sim, b.x, b.y, r, n * 0.5); } });
  sim.buildings.delete(b.id); st.buildings = st.buildings.filter((q) => q !== b);
  if (st.w.bld[i] === b.id) st.w.bld[i] = 0;
  sim.touch(i);
  if (s) { s.bld = s.bld.filter((q) => q !== b.id); sim.rebuilt(s.id); if (!s.dead) refreshStores(sim, s); }
  return lost;
}
export function burnBuilding(sim: Sim, id: number, dmg: number, cause = 'fuego'): void {
  const b = sim.buildings.get(id); if (!b) { return; }
  const o = sim.sett(b.set); if (cause === 'fuego' && o && ruled(o, 'bomberos')) dmg *= 0.5; if (o && ruled(o, 'edificacion')) dmg *= 0.75;
  b.hp -= b.lvl > 1 ? dmg * 0.4 : dmg;
  if (b.hp > 0) return;
  const name = buildingName(b), s = sim.sett(b.set), lost = destroyBuilding(sim, b);
  if (cause !== 'fuego') sim.fx.push({ k: 'humo', x: b.x, y: b.y });
  if (s && lost > 25) sim.log('economia', `${s.name} pierde un depósito por ${cause}: ${name.toLowerCase()}, con ${Math.round(lost)} unidades adentro.`, 2, { set: s.id, x: b.x, y: b.y });
}

/** Los `n` mejores tiles para campos nuevos: fértiles, llanos, cercanos y pegados a otros campos. */
export function findFields(sim: Sim, s: Settlement, n: number, /** Con brazos de sobra se acepta tierra peor o más lejana. */ far0 = false): number[] {
  const w = sim.w, core = townCore(s), far = Math.min(3.2, 48 / s.radius), at: number[] = [], sc: number[] = [], where = new Map<number, number>(), out: number[] = [], art = new Set(s.deco.map((q) => q.i));
  for (let dy = -s.radius; dy <= s.radius; dy++) for (let dx = -s.radius; dx <= s.radius; dx++) {
    const x = s.x + dx, y = s.y + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (d < core || (d < core * 1.6 && isLot(dx, dy)) || !inMap(w, x, y)) continue;
    const i = sim.idx(x, y);
    if (w.owner[i] !== s.id || w.bld[i] || w.crop[i] || w.road[i] || !farmable(w.biome[i]) || w.oreN[i] || art.has(i) || walledTile(sim, i)) continue;
    let nb = 0; if (x > 0 && w.crop[i - 1]) nb++; if (x < w.w - 1 && w.crop[i + 1]) nb++; if (y > 0 && w.crop[i - w.w]) nb++; if (y < w.h - 1 && w.crop[i + w.w]) nb++;
    where.set(i, at.length); at.push(i); sc.push(w.fert[i] - d * far + nb * 7 - w.trees[i] / 12);
  }
  // Cada campo elegido mejora a sus vecinos: así crecen en parcelas y no salpicados.
  while (out.length < n) {
    let k = -1, bs = far0 ? 4 : 20; for (let j = 0; j < sc.length; j++) if (sc[j] > bs) { bs = sc[j]; k = j; } if (k < 0) break;
    const i = at[k], x = i % w.w; sc[k] = -1e9; out.push(i);
    for (const q of [x > 0 ? i - 1 : -1, x < w.w - 1 ? i + 1 : -1, i - w.w, i + w.w]) { const j = where.get(q); if (j !== undefined) sc[j] += 7; }
  }
  return out;
}
