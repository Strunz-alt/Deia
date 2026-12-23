/** Biomas: propiedades de simulación. El arte asociado vive en render/. */
export const B = {
  DEEP: 0, SEA: 1, LAKE: 2, RIVER: 3, BEACH: 4, PLAINS: 5, SAVANNA: 6, FOREST: 7, JUNGLE: 8,
  DESERT: 9, TUNDRA: 10, TAIGA: 11, SNOW: 12, SWAMP: 13, HILLS: 14, MOUNTAIN: 15, PEAK: 16,
  VOLCANO: 17, LAVA: 18, WASTE: 19,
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
];

export const isSalt = (b: number) => b <= 1;
export const isWater = (b: number) => b <= 3;
export const isFresh = (b: number) => b === B.LAKE || b === B.RIVER;
/** Agua que sólo se cruza navegando. */
export const isDeepWater = (b: number) => b <= 2;
export const walkable = (b: number) => BIOMES[b].cost < 99;
export const buildable = (b: number) => b >= B.BEACH && b <= B.HILLS && b !== B.SNOW || b === B.WASTE;
export const farmable = (b: number) => b === B.PLAINS || b === B.SAVANNA || b === B.FOREST || b === B.TAIGA || b === B.JUNGLE || b === B.HILLS || b === B.SWAMP || b === B.TUNDRA;
/** Biomas que el clima puede transformar entre sí. */
export const climatic = (b: number) => (b >= B.PLAINS && b <= B.SWAMP) || b === B.WASTE;

export const SEA_LEVEL = 100;

/** Bioma que corresponde a un suelo llano según temperatura (°C) y humedad (0-255). */
export function climateBiome(temp: number, moist: number): number {
  if (temp < -9) return B.SNOW;
  if (temp < -2) return moist > 120 ? B.TAIGA : B.TUNDRA;
  if (temp < 5) return moist > 115 ? B.TAIGA : moist > 60 ? B.PLAINS : B.TUNDRA;
  if (temp > 21) {
    if (moist < 85) return B.DESERT;
    if (moist < 140) return B.SAVANNA;
    return moist > 215 ? B.SWAMP : B.JUNGLE;
  }
  if (moist < 48) return B.DESERT;
  if (moist < 128) return B.PLAINS;
  return moist > 222 ? B.SWAMP : B.FOREST;
}
