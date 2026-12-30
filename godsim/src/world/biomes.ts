/** Biomas: propiedades de simulación. El arte asociado vive en render/. */
export const B = {
  DEEP: 0, SEA: 1, LAKE: 2, RIVER: 3, BEACH: 4, PLAINS: 5, SAVANNA: 6, FOREST: 7, JUNGLE: 8,
  DESERT: 9, TUNDRA: 10, TAIGA: 11, SNOW: 12, SWAMP: 13, HILLS: 14, MOUNTAIN: 15, PEAK: 16,
  VOLCANO: 17, LAVA: 18, WASTE: 19,
  STEPPE: 20, COLD: 21, REEF: 22, ASH: 23, MAGIC: 24, OASIS: 25, CLIFF: 26,
} as const;

export interface BiomeDef {
  name: string;
  /** Costo de caminar; >= 99 es intransitable a pie. */
  cost: number;
  /** Techo de pasto/forraje y de árboles (0-255). */
  grass: number;
  trees: number;
  fert: number;
  /** Habitabilidad base 0-100. */
  hab: number;
}
const d = (name: string, cost: number, grass: number, trees: number, fert: number, hab: number): BiomeDef => ({ name, cost, grass, trees, fert, hab });

export const BIOMES: BiomeDef[] = [
  d('Océano profundo', 99, 0, 0, 0, 0),
  d('Mar costero', 99, 0, 0, 0, 0),
  d('Lago', 99, 0, 0, 0, 0),
  d('Río', 2.6, 0, 0, 0, 0),
  d('Playa', 1.3, 12, 0, 25, 40),
  d('Llanura', 1, 220, 40, 85, 100),
  d('Sabana', 1.05, 160, 45, 55, 70),
  d('Bosque', 1.35, 130, 230, 75, 85),
  d('Selva', 1.8, 150, 255, 60, 50),
  d('Desierto', 1.5, 14, 4, 8, 15),
  d('Tundra', 1.3, 80, 10, 22, 30),
  d('Taiga', 1.4, 95, 200, 40, 50),
  d('Nieve', 2, 6, 0, 3, 5),
  d('Pantano', 2.2, 140, 120, 50, 30),
  d('Colinas', 1.7, 130, 70, 50, 60),
  d('Montaña', 4, 25, 20, 10, 10),
  d('Cumbre', 99, 0, 0, 0, 0),
  d('Volcán', 99, 0, 0, 0, 0),
  d('Lava', 99, 0, 0, 0, 0),
  d('Yermo', 1.4, 10, 0, 6, 10),
  d('Estepa', 1, 185, 12, 48, 68),
  d('Desierto frío', 1.45, 26, 6, 12, 18),
  d('Arrecife', 99, 0, 0, 0, 0),
  d('Tierra volcánica', 1.9, 45, 24, 62, 38),
  d('Bosque encantado', 1.5, 150, 245, 70, 62),
  d('Oasis', 1.1, 170, 130, 72, 74),
  d('Costa rocosa', 2, 60, 30, 28, 44),
];
/** Terrenos parecidos: a quien le gusta uno de la derecha, le va el de la izquierda. Así razas y criaturas ya definidas entienden los biomas nuevos. */
const LIKE: [number, number[]][] = [[B.STEPPE, [B.PLAINS]], [B.COLD, [B.TUNDRA, B.SNOW]], [B.REEF, [B.SEA]], [B.ASH, [B.VOLCANO]], [B.OASIS, [B.DESERT]], [B.CLIFF, [B.BEACH, B.MOUNTAIN]]];
export const kin = (l: number[]): number[] => [...l, ...LIKE.filter(([b, of]) => !l.includes(b) && of.some((q) => l.includes(q))).map(([b]) => b)];

export const isSalt = (b: number) => b <= 1 || b === B.REEF;
export const isWater = (b: number) => b <= 3 || b === B.REEF;
/** Donde se puede beber: lagos, ríos y la vertiente de un oasis. */
export const isFresh = (b: number) => b === B.LAKE || b === B.RIVER || b === B.OASIS;
/** Agua que sólo se cruza navegando. */
export const isDeepWater = (b: number) => b <= 2 || b === B.REEF;
export const walkable = (b: number) => BIOMES[b].cost < 99;
export const buildable = (b: number) => b >= B.BEACH && b <= B.HILLS && b !== B.SNOW || (b >= B.WASTE && b !== B.REEF);
export const farmable = (b: number) => b === B.PLAINS || b === B.SAVANNA || b === B.FOREST || b === B.TAIGA || b === B.JUNGLE || b === B.HILLS || b === B.SWAMP || b === B.TUNDRA || b === B.STEPPE || b === B.ASH || b === B.MAGIC || b === B.OASIS;
/** Biomas que el clima puede transformar entre sí. */
export const climatic = (b: number) => (b >= B.PLAINS && b <= B.SWAMP) || b === B.WASTE || b === B.STEPPE || b === B.COLD;

export const SEA_LEVEL = 100;

/** Bioma que corresponde a un suelo llano según temperatura (°C) y humedad (0-255). */
export function climateBiome(temp: number, moist: number): number {
  if (temp < -9) return B.SNOW;
  if (temp < -2) return moist > 120 ? B.TAIGA : moist < 70 ? B.COLD : B.TUNDRA;
  if (temp < 5) return moist > 115 ? B.TAIGA : moist > 88 ? B.PLAINS : moist > 60 ? B.STEPPE : B.COLD;
  if (temp > 21) {
    if (moist < 85) return B.DESERT;
    if (moist < 140) return B.SAVANNA;
    return moist > 215 ? B.SWAMP : B.JUNGLE;
  }
  if (moist < 48) return temp < 13 ? B.COLD : B.DESERT;
  if (moist < 84) return B.STEPPE;
  if (moist < 128) return B.PLAINS;
  return moist > 222 ? B.SWAMP : B.FOREST;
}
