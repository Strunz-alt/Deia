import { B } from '../world/biomes';

export interface SpeciesDef {
  name: string; plural: string; adj: string;
  life: number; adult: number; fertility: number; fertEnd: number;
  speed: number; hp: number; str: number;
  /** Temperatura cómoda. */ tmin: number; tmax: number;
  likes: number[]; /** Costo de montaña/colina multiplicado por. */ climb: number;
  /** Sesgos sumados a la personalidad heredada. */ pers: number[];
  skill: number[]; values: string[];
  desc: string;
}

/** Especies inteligentes jugables. Añadir una nueva sólo exige una entrada aquí, sílabas en names.ts y colores en render/sprites.ts. */
export const SPECIES: SpeciesDef[] = [
  { name: 'Humano', plural: 'Humanos', adj: 'humana', life: 68, adult: 15, fertility: 1, fertEnd: 44, speed: 0.95, hp: 100, str: 10, tmin: -4, tmax: 32, likes: [B.PLAINS, B.FOREST, B.SAVANNA], climb: 1, pers: [8, 0, 5, 0, 6, 0, 0], skill: [2, 0, 0, 2, 6, 4], values: ['mercantil', 'agraria', 'marinera', 'erudita'], desc: 'Versátiles, fértiles y buenos comerciantes. Viven poco y ambicionan mucho.' },
  { name: 'Elfo', plural: 'Elfos', adj: 'élfica', life: 170, adult: 24, fertility: 0.9, fertEnd: 110, speed: 1.1, hp: 85, str: 9, tmin: -8, tmax: 30, likes: [B.FOREST, B.TAIGA, B.JUNGLE], climb: 1, pers: [-10, -12, 0, 8, 14, 6, 0], skill: [0, 4, 6, 12, 0, 0], values: ['silvana', 'erudita', 'contemplativa'], desc: 'Longevos, ágiles y eruditos. Excelentes arqueros; nacen pocos.' },
  { name: 'Enano', plural: 'Enanos', adj: 'enana', life: 120, adult: 20, fertility: 0.95, fertEnd: 72, speed: 0.8, hp: 125, str: 12, tmin: -16, tmax: 26, likes: [B.HILLS, B.MOUNTAIN, B.TUNDRA], climb: 0.55, pers: [0, 0, -4, 4, 2, 12, 8], skill: [-2, 14, 4, 2, 2, 0], values: ['artesana', 'mercantil', 'guerrera'], desc: 'Robustos mineros y herreros. Cómodos en la altura y el frío.' },
  { name: 'Orco', plural: 'Orcos', adj: 'orca', life: 50, adult: 12, fertility: 1.1, fertEnd: 36, speed: 1, hp: 135, str: 15, tmin: -6, tmax: 40, likes: [B.SAVANNA, B.HILLS, B.DESERT, B.SWAMP], climb: 0.85, pers: [8, 20, 0, 0, -10, -8, 14], skill: [0, 0, 12, -4, -4, 4], values: ['guerrera', 'nómada', 'belicosa'], desc: 'Fuertes, prolíficos y agresivos. Mueren jóvenes, casi siempre peleando.' },
];

export type Diet = 'h' | 'c' | 'o';
export interface AnimalDef {
  name: string; plural: string; diet: Diet; speed: number; hp: number; dmg: number; meat: number; life: number; adult: number;
  /** Probabilidad de cría por año y hembra. */ breed: number;
  biomes: number[]; tmin: number; tmax: number; tame: '' | 'ganado' | 'montura' | 'guardian'; /** Tamaño: qué puede cazarlo. */ size: number; herd: number;
  /** Lo que rinde vivo cada 40 días: alimento y lana. */ milk?: number; wool?: number;
}
export const ANIMALS: AnimalDef[] = [
  { name: 'Conejo', plural: 'Conejos', diet: 'h', speed: 1.1, hp: 12, dmg: 0, meat: 2, life: 7, adult: 0.6, breed: 2.6, biomes: [B.PLAINS, B.FOREST, B.SAVANNA, B.HILLS, B.TUNDRA], tmin: -12, tmax: 32, tame: '', size: 1, herd: 7 },
  { name: 'Ciervo', plural: 'Ciervos', diet: 'h', speed: 1.3, hp: 45, dmg: 2, meat: 7, life: 16, adult: 2, breed: 1.0, biomes: [B.FOREST, B.TAIGA, B.PLAINS, B.JUNGLE], tmin: -18, tmax: 30, tame: '', size: 3, herd: 7 },
  { name: 'Oveja', plural: 'Ovejas', diet: 'h', speed: 0.8, hp: 35, dmg: 1, meat: 6, life: 13, adult: 1.5, breed: 1.0, biomes: [B.HILLS, B.PLAINS, B.TUNDRA], tmin: -14, tmax: 28, tame: 'ganado', size: 2, herd: 8, milk: 0.8, wool: 1.6 },
  { name: 'Uro', plural: 'Uros', diet: 'h', speed: 0.75, hp: 90, dmg: 9, meat: 12, life: 20, adult: 3, breed: 0.75, biomes: [B.PLAINS, B.SAVANNA], tmin: -8, tmax: 36, tame: 'ganado', size: 4, herd: 7, milk: 2.2 },
  { name: 'Caballo', plural: 'Caballos', diet: 'h', speed: 1.6, hp: 80, dmg: 6, meat: 9, life: 25, adult: 3, breed: 0.65, biomes: [B.PLAINS, B.SAVANNA], tmin: -14, tmax: 36, tame: 'montura', size: 4, herd: 6 },
  { name: 'Jabalí', plural: 'Jabalíes', diet: 'o', speed: 0.95, hp: 60, dmg: 8, meat: 7, life: 14, adult: 1.5, breed: 1.0, biomes: [B.FOREST, B.SWAMP, B.JUNGLE, B.TAIGA], tmin: -12, tmax: 36, tame: 'ganado', size: 3, herd: 5 },
  { name: 'Lobo', plural: 'Lobos', diet: 'c', speed: 1.35, hp: 60, dmg: 14, meat: 4, life: 14, adult: 2, breed: 0.85, biomes: [B.FOREST, B.TAIGA, B.TUNDRA, B.HILLS, B.PLAINS], tmin: -26, tmax: 28, tame: 'guardian', size: 3, herd: 4 },
  { name: 'Oso', plural: 'Osos', diet: 'o', speed: 0.95, hp: 150, dmg: 24, meat: 14, life: 28, adult: 4, breed: 0.6, biomes: [B.FOREST, B.TAIGA, B.MOUNTAIN, B.HILLS], tmin: -28, tmax: 26, tame: '', size: 5, herd: 3 },
  { name: 'Jaguar', plural: 'Jaguares', diet: 'c', speed: 1.4, hp: 75, dmg: 19, meat: 5, life: 16, adult: 2.5, breed: 0.85, biomes: [B.JUNGLE, B.SAVANNA, B.SWAMP], tmin: 8, tmax: 44, tame: '', size: 4, herd: 3 },
  { name: 'Camello', plural: 'Camellos', diet: 'h', speed: 1.1, hp: 85, dmg: 5, meat: 9, life: 28, adult: 3, breed: 0.6, biomes: [B.DESERT, B.SAVANNA], tmin: 0, tmax: 46, tame: 'montura', size: 4, herd: 5 },
  { name: 'Gallina', plural: 'Gallinas', diet: 'h', speed: 0.7, hp: 10, dmg: 0, meat: 2, life: 7, adult: 0.6, breed: 2.2, biomes: [B.JUNGLE, B.SAVANNA, B.FOREST, B.PLAINS], tmin: -4, tmax: 40, tame: 'ganado', size: 1, herd: 6, milk: 0.9 },
];
