import { B } from '../world/biomes';

/** Las razas viven en `races.ts`; acá quedan los animales. */
export { SPECIES, RACE, CLANS, FOODS, BREEDS, childAge, kindred, type SpeciesDef, type Clan } from './races';

export type Diet = 'h' | 'c' | 'o';
export interface AnimalDef {
  name: string; plural: string; diet: Diet; speed: number; hp: number; dmg: number; meat: number; life: number; adult: number;
  /** Probabilidad de cría por año y hembra. */ breed: number;
  biomes: number[]; tmin: number; tmax: number; tame: '' | 'ganado' | 'montura' | 'guardian'; /** Tamaño: qué puede cazarlo. */ size: number; herd: number;
  /** Lo que rinde vivo cada 40 días: alimento y lana. */ milk?: number; wool?: number;
  fem?: boolean;
  /** Por dónde anda. Sin dato, por tierra; `costa` va y viene entre el agua y la orilla. */ env?: 'mar' | 'costa' | 'aire';
  /** Biomas que lo distinguen: al poblar un mundo, cada bioma busca primero a los suyos. */ sign?: number[];
}
/** «un lobo», «una serpiente». */
export const oneOf = (sp: number): string => `${ANIMALS[sp].fem ? 'una' : 'un'} ${ANIMALS[sp].name.toLowerCase()}`;
export const ANIMALS: AnimalDef[] = [
  { name: 'Conejo', plural: 'Conejos', diet: 'h', speed: 1.1, hp: 12, dmg: 0, meat: 6, life: 7, adult: 0.6, breed: 2.6, biomes: [B.PLAINS, B.FOREST, B.SAVANNA, B.HILLS, B.TUNDRA, B.STEPPE, B.COLD, B.OASIS, B.CLIFF], tmin: -12, tmax: 32, tame: '', size: 1, herd: 7, sign: [B.PLAINS, B.STEPPE] },
  { name: 'Ciervo', plural: 'Ciervos', diet: 'h', speed: 1.3, hp: 45, dmg: 2, meat: 21, life: 16, adult: 2, breed: 1.0, biomes: [B.FOREST, B.TAIGA, B.PLAINS, B.JUNGLE, B.MAGIC], tmin: -18, tmax: 30, tame: '', size: 3, herd: 7, sign: [B.FOREST] },
  { fem: true, name: 'Oveja', plural: 'Ovejas', diet: 'h', speed: 0.8, hp: 35, dmg: 1, meat: 18, life: 13, adult: 1.5, breed: 1.0, biomes: [B.HILLS, B.PLAINS, B.TUNDRA, B.STEPPE, B.CLIFF], tmin: -14, tmax: 28, tame: 'ganado', size: 2, herd: 8, milk: 2.4, wool: 4.8, sign: [B.HILLS] },
  { name: 'Uro', plural: 'Uros', diet: 'h', speed: 0.75, hp: 90, dmg: 9, meat: 36, life: 20, adult: 3, breed: 0.75, biomes: [B.PLAINS, B.SAVANNA, B.STEPPE], tmin: -8, tmax: 36, tame: 'ganado', size: 4, herd: 7, milk: 6.6, sign: [B.PLAINS] },
  { name: 'Caballo', plural: 'Caballos', diet: 'h', speed: 1.6, hp: 80, dmg: 6, meat: 27, life: 25, adult: 3, breed: 0.65, biomes: [B.PLAINS, B.SAVANNA, B.STEPPE], tmin: -14, tmax: 36, tame: 'montura', size: 4, herd: 6, sign: [B.STEPPE] },
  { name: 'Jabalí', plural: 'Jabalíes', diet: 'o', speed: 0.95, hp: 60, dmg: 8, meat: 21, life: 14, adult: 1.5, breed: 1.0, biomes: [B.FOREST, B.SWAMP, B.JUNGLE, B.TAIGA, B.MAGIC], tmin: -12, tmax: 36, tame: 'ganado', size: 3, herd: 5, sign: [B.FOREST] },
  { name: 'Lobo', plural: 'Lobos', diet: 'c', speed: 1.35, hp: 60, dmg: 14, meat: 12, life: 14, adult: 2, breed: 0.85, biomes: [B.FOREST, B.TAIGA, B.TUNDRA, B.HILLS, B.PLAINS, B.STEPPE, B.COLD], tmin: -26, tmax: 28, tame: 'guardian', size: 3, herd: 4, sign: [B.TAIGA, B.FOREST] },
  { name: 'Oso', plural: 'Osos', diet: 'o', speed: 0.95, hp: 150, dmg: 24, meat: 42, life: 28, adult: 4, breed: 0.6, biomes: [B.FOREST, B.TAIGA, B.MOUNTAIN, B.HILLS], tmin: -28, tmax: 26, tame: '', size: 5, herd: 3, sign: [B.TAIGA, B.FOREST] },
  { name: 'Jaguar', plural: 'Jaguares', diet: 'c', speed: 1.4, hp: 75, dmg: 19, meat: 15, life: 16, adult: 2.5, breed: 0.85, biomes: [B.JUNGLE, B.SAVANNA, B.SWAMP], tmin: 8, tmax: 44, tame: '', size: 4, herd: 3, sign: [B.JUNGLE] },
  { name: 'Camello', plural: 'Camellos', diet: 'h', speed: 1.1, hp: 85, dmg: 5, meat: 27, life: 28, adult: 3, breed: 0.6, biomes: [B.DESERT, B.SAVANNA, B.OASIS, B.STEPPE], tmin: 0, tmax: 46, tame: 'montura', size: 4, herd: 5, sign: [B.DESERT] },
  { fem: true, name: 'Gallina', plural: 'Gallinas', diet: 'h', speed: 0.7, hp: 10, dmg: 0, meat: 6, life: 7, adult: 0.6, breed: 2.2, biomes: [B.JUNGLE, B.SAVANNA, B.FOREST, B.PLAINS, B.OASIS], tmin: -4, tmax: 40, tame: 'ganado', size: 1, herd: 6, milk: 2.7, sign: [B.JUNGLE] },
  // El orden es el índice `Animal.sp`: agregar siempre al final.
  { name: 'Zorro', plural: 'Zorros', diet: 'o', speed: 1.3, hp: 22, dmg: 4, meat: 6, life: 9, adult: 1, breed: 1.3, biomes: [B.FOREST, B.PLAINS, B.STEPPE, B.HILLS, B.TAIGA], sign: [B.FOREST, B.PLAINS], tmin: -20, tmax: 32, tame: '', size: 2, herd: 3 },
  { name: 'Alce', plural: 'Alces', diet: 'h', speed: 1.15, hp: 110, dmg: 12, meat: 42, life: 18, adult: 3, breed: 0.7, biomes: [B.TAIGA, B.TUNDRA, B.SWAMP], sign: [B.TAIGA], tmin: -36, tmax: 20, tame: '', size: 5, herd: 4 },
  { name: 'Reno', plural: 'Renos', diet: 'h', speed: 1.3, hp: 65, dmg: 5, meat: 27, life: 15, adult: 2, breed: 0.85, biomes: [B.TUNDRA, B.TAIGA, B.COLD, B.SNOW], sign: [B.TUNDRA], tmin: -40, tmax: 16, tame: 'ganado', size: 4, herd: 8, milk: 2.4 },
  { name: 'Lince', plural: 'Linces', diet: 'c', speed: 1.45, hp: 40, dmg: 12, meat: 9, life: 14, adult: 2, breed: 0.8, biomes: [B.TAIGA, B.FOREST, B.MOUNTAIN, B.HILLS], sign: [B.TAIGA], tmin: -30, tmax: 24, tame: '', size: 3, herd: 2 },
  { name: 'Mono', plural: 'Monos', diet: 'o', speed: 1.2, hp: 24, dmg: 3, meat: 6, life: 20, adult: 3, breed: 0.8, biomes: [B.JUNGLE, B.SAVANNA], sign: [B.JUNGLE], tmin: 10, tmax: 46, tame: '', size: 2, herd: 7 },
  { fem: true, name: 'Serpiente', plural: 'Serpientes', diet: 'c', speed: 0.8, hp: 16, dmg: 11, meat: 3, life: 12, adult: 1.5, breed: 1.1, biomes: [B.JUNGLE, B.SWAMP, B.DESERT, B.SAVANNA, B.OASIS], sign: [B.SWAMP], tmin: 10, tmax: 48, tame: '', size: 1, herd: 3 },
  { name: 'Cocodrilo', plural: 'Cocodrilos', diet: 'c', speed: 0.75, hp: 130, dmg: 26, meat: 30, life: 45, adult: 6, breed: 0.6, biomes: [B.SWAMP, B.RIVER, B.JUNGLE], sign: [B.SWAMP], tmin: 14, tmax: 46, tame: '', size: 5, herd: 3 },
  { name: 'León', plural: 'Leones', diet: 'c', speed: 1.4, hp: 110, dmg: 24, meat: 21, life: 15, adult: 3, breed: 0.75, biomes: [B.SAVANNA, B.STEPPE], sign: [B.SAVANNA], tmin: 6, tmax: 46, tame: '', size: 4, herd: 4 },
  { name: 'Elefante', plural: 'Elefantes', diet: 'h', speed: 0.85, hp: 320, dmg: 28, meat: 110, life: 60, adult: 10, breed: 0.3, biomes: [B.SAVANNA, B.JUNGLE], sign: [B.SAVANNA], tmin: 10, tmax: 46, tame: '', size: 6, herd: 4 },
  { fem: true, name: 'Jirafa', plural: 'Jirafas', diet: 'h', speed: 1.25, hp: 130, dmg: 12, meat: 48, life: 25, adult: 4, breed: 0.5, biomes: [B.SAVANNA], sign: [B.SAVANNA], tmin: 10, tmax: 46, tame: '', size: 5, herd: 4 },
  { fem: true, name: 'Cebra', plural: 'Cebras', diet: 'h', speed: 1.45, hp: 70, dmg: 6, meat: 24, life: 22, adult: 3, breed: 0.75, biomes: [B.SAVANNA, B.STEPPE], sign: [B.SAVANNA], tmin: 8, tmax: 46, tame: '', size: 4, herd: 8 },
  { fem: true, name: 'Hiena', plural: 'Hienas', diet: 'o', speed: 1.3, hp: 55, dmg: 13, meat: 12, life: 16, adult: 2, breed: 0.85, biomes: [B.SAVANNA, B.STEPPE, B.DESERT], sign: [B.SAVANNA], tmin: 6, tmax: 46, tame: '', size: 3, herd: 4 },
  { name: 'Antílope', plural: 'Antílopes', diet: 'h', speed: 1.6, hp: 45, dmg: 3, meat: 18, life: 13, adult: 2, breed: 1.0, biomes: [B.SAVANNA, B.STEPPE, B.DESERT], sign: [B.SAVANNA, B.STEPPE], tmin: 2, tmax: 46, tame: '', size: 3, herd: 8 },
  { name: 'Bisonte', plural: 'Bisontes', diet: 'h', speed: 1.0, hp: 150, dmg: 16, meat: 57, life: 22, adult: 3, breed: 0.7, biomes: [B.STEPPE, B.PLAINS], sign: [B.STEPPE, B.PLAINS], tmin: -28, tmax: 32, tame: '', size: 5, herd: 8 },
  { name: 'Escorpión', plural: 'Escorpiones', diet: 'c', speed: 0.6, hp: 8, dmg: 10, meat: 0, life: 6, adult: 0.8, breed: 1.4, biomes: [B.DESERT, B.WASTE, B.COLD], sign: [B.DESERT], tmin: 4, tmax: 50, tame: '', size: 1, herd: 3 },
  { name: 'Zorro del desierto', plural: 'Zorros del desierto', diet: 'o', speed: 1.35, hp: 15, dmg: 3, meat: 3, life: 9, adult: 1, breed: 1.2, biomes: [B.DESERT, B.OASIS], sign: [B.DESERT], tmin: 4, tmax: 48, tame: '', size: 2, herd: 3 },
  { name: 'Zorro ártico', plural: 'Zorros árticos', diet: 'o', speed: 1.3, hp: 18, dmg: 4, meat: 6, life: 9, adult: 1, breed: 1.3, biomes: [B.TUNDRA, B.SNOW, B.COLD, B.TAIGA], sign: [B.COLD, B.TUNDRA], tmin: -46, tmax: 14, tame: '', size: 2, herd: 3 },
  { name: 'Oso polar', plural: 'Osos polares', diet: 'c', speed: 1.0, hp: 190, dmg: 30, meat: 51, life: 26, adult: 4, breed: 0.5, biomes: [B.SNOW, B.TUNDRA], sign: [B.SNOW], tmin: -46, tmax: 10, tame: '', size: 5, herd: 2 },
  { fem: true, name: 'Cabra montés', plural: 'Cabras monteses', diet: 'h', speed: 1.1, hp: 38, dmg: 4, meat: 15, life: 15, adult: 2, breed: 0.95, biomes: [B.MOUNTAIN, B.HILLS, B.CLIFF], sign: [B.MOUNTAIN], tmin: -24, tmax: 30, tame: 'ganado', size: 2, herd: 7, milk: 2.2 },
  { name: 'Puma', plural: 'Pumas', diet: 'c', speed: 1.45, hp: 65, dmg: 17, meat: 15, life: 14, adult: 2.5, breed: 0.75, biomes: [B.MOUNTAIN, B.HILLS, B.FOREST, B.DESERT], sign: [B.MOUNTAIN], tmin: -16, tmax: 38, tame: '', size: 4, herd: 2 },
  { name: 'Águila', plural: 'Águilas', diet: 'c', speed: 2.0, hp: 14, dmg: 6, meat: 3, life: 24, adult: 3, breed: 0.7, biomes: [B.MOUNTAIN, B.HILLS, B.CLIFF, B.PEAK], sign: [B.MOUNTAIN], tmin: -26, tmax: 36, tame: '', size: 2, herd: 2, env: 'aire' },
  { fem: true, name: 'Foca', plural: 'Focas', diet: 'c', speed: 0.9, hp: 70, dmg: 8, meat: 30, life: 28, adult: 4, breed: 0.8, biomes: [B.BEACH, B.CLIFF, B.SEA], sign: [B.CLIFF, B.BEACH], tmin: -40, tmax: 20, tame: '', size: 4, herd: 6, env: 'costa' },
  { name: 'Cangrejo', plural: 'Cangrejos', diet: 'o', speed: 0.5, hp: 8, dmg: 2, meat: 3, life: 5, adult: 0.8, breed: 1.8, biomes: [B.BEACH, B.CLIFF, B.REEF], sign: [B.BEACH], tmin: 4, tmax: 44, tame: '', size: 1, herd: 5, env: 'costa' },
  { fem: true, name: 'Tortuga marina', plural: 'Tortugas marinas', diet: 'h', speed: 0.6, hp: 60, dmg: 1, meat: 18, life: 80, adult: 12, breed: 0.5, biomes: [B.REEF, B.SEA, B.BEACH], sign: [B.REEF], tmin: 14, tmax: 46, tame: '', size: 3, herd: 4, env: 'costa' },
  { name: 'Tiburón', plural: 'Tiburones', diet: 'c', speed: 1.5, hp: 130, dmg: 26, meat: 30, life: 30, adult: 6, breed: 0.45, biomes: [B.SEA, B.DEEP, B.REEF], sign: [B.REEF, B.SEA], tmin: 4, tmax: 46, tame: '', size: 5, herd: 2, env: 'mar' },
  { fem: true, name: 'Raya', plural: 'Rayas', diet: 'c', speed: 1.0, hp: 35, dmg: 6, meat: 12, life: 20, adult: 3, breed: 0.8, biomes: [B.REEF, B.SEA], sign: [B.REEF], tmin: 10, tmax: 46, tame: '', size: 3, herd: 3, env: 'mar' },
  { name: 'Delfín', plural: 'Delfines', diet: 'c', speed: 1.8, hp: 70, dmg: 6, meat: 24, life: 30, adult: 5, breed: 0.6, biomes: [B.SEA, B.DEEP, B.REEF], sign: [B.SEA], tmin: 2, tmax: 46, tame: '', size: 4, herd: 5, env: 'mar' },
  { name: 'Calamar gigante', plural: 'Calamares gigantes', diet: 'c', speed: 1.0, hp: 150, dmg: 20, meat: 36, life: 6, adult: 1.5, breed: 0.9, biomes: [B.DEEP], sign: [B.DEEP], tmin: -20, tmax: 46, tame: '', size: 5, herd: 2, env: 'mar' },
  { name: 'Lagarto de fuego', plural: 'Lagartos de fuego', diet: 'c', speed: 1.0, hp: 28, dmg: 9, meat: 6, life: 14, adult: 1.5, breed: 1.0, biomes: [B.ASH, B.VOLCANO, B.WASTE], sign: [B.ASH], tmin: -6, tmax: 60, tame: '', size: 2, herd: 4 },
  { name: 'Ciervo blanco', plural: 'Ciervos blancos', diet: 'h', speed: 1.5, hp: 60, dmg: 4, meat: 21, life: 40, adult: 4, breed: 0.55, biomes: [B.MAGIC], sign: [B.MAGIC], tmin: -24, tmax: 36, tame: '', size: 3, herd: 4 },
  { fem: true, name: 'Garza', plural: 'Garzas', diet: 'o', speed: 1.4, hp: 10, dmg: 1, meat: 3, life: 14, adult: 1.5, breed: 1.0, biomes: [B.SWAMP, B.RIVER, B.BEACH, B.OASIS], sign: [B.SWAMP], tmin: 0, tmax: 42, tame: '', size: 1, herd: 4, env: 'aire' },
];
