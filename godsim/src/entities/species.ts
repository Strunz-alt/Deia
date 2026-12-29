import { B } from '../world/biomes';

/** Las razas viven en `races.ts`; acá quedan los animales. */
export { SPECIES, RACE, CLANS, FOODS, BREEDS, childAge, kindred, type SpeciesDef, type Clan } from './races';

export type Diet = 'h' | 'c' | 'o';
export interface AnimalDef {
  name: string; plural: string; diet: Diet; speed: number; hp: number; dmg: number; meat: number; life: number; adult: number;
  /** Probabilidad de cría por año y hembra. */ breed: number;
  biomes: number[]; tmin: number; tmax: number; tame: '' | 'ganado' | 'montura' | 'guardian'; /** Tamaño: qué puede cazarlo. */ size: number; herd: number;
  /** Lo que rinde vivo cada 40 días: alimento y lana. */ milk?: number; wool?: number;
}
export const ANIMALS: AnimalDef[] = [
  { name: 'Conejo', plural: 'Conejos', diet: 'h', speed: 1.1, hp: 12, dmg: 0, meat: 6, life: 7, adult: 0.6, breed: 2.6, biomes: [B.PLAINS, B.FOREST, B.SAVANNA, B.HILLS, B.TUNDRA], tmin: -12, tmax: 32, tame: '', size: 1, herd: 7 },
  { name: 'Ciervo', plural: 'Ciervos', diet: 'h', speed: 1.3, hp: 45, dmg: 2, meat: 21, life: 16, adult: 2, breed: 1.0, biomes: [B.FOREST, B.TAIGA, B.PLAINS, B.JUNGLE], tmin: -18, tmax: 30, tame: '', size: 3, herd: 7 },
  { name: 'Oveja', plural: 'Ovejas', diet: 'h', speed: 0.8, hp: 35, dmg: 1, meat: 18, life: 13, adult: 1.5, breed: 1.0, biomes: [B.HILLS, B.PLAINS, B.TUNDRA], tmin: -14, tmax: 28, tame: 'ganado', size: 2, herd: 8, milk: 2.4, wool: 4.8 },
  { name: 'Uro', plural: 'Uros', diet: 'h', speed: 0.75, hp: 90, dmg: 9, meat: 36, life: 20, adult: 3, breed: 0.75, biomes: [B.PLAINS, B.SAVANNA], tmin: -8, tmax: 36, tame: 'ganado', size: 4, herd: 7, milk: 6.6 },
  { name: 'Caballo', plural: 'Caballos', diet: 'h', speed: 1.6, hp: 80, dmg: 6, meat: 27, life: 25, adult: 3, breed: 0.65, biomes: [B.PLAINS, B.SAVANNA], tmin: -14, tmax: 36, tame: 'montura', size: 4, herd: 6 },
  { name: 'Jabalí', plural: 'Jabalíes', diet: 'o', speed: 0.95, hp: 60, dmg: 8, meat: 21, life: 14, adult: 1.5, breed: 1.0, biomes: [B.FOREST, B.SWAMP, B.JUNGLE, B.TAIGA], tmin: -12, tmax: 36, tame: 'ganado', size: 3, herd: 5 },
  { name: 'Lobo', plural: 'Lobos', diet: 'c', speed: 1.35, hp: 60, dmg: 14, meat: 12, life: 14, adult: 2, breed: 0.85, biomes: [B.FOREST, B.TAIGA, B.TUNDRA, B.HILLS, B.PLAINS], tmin: -26, tmax: 28, tame: 'guardian', size: 3, herd: 4 },
  { name: 'Oso', plural: 'Osos', diet: 'o', speed: 0.95, hp: 150, dmg: 24, meat: 42, life: 28, adult: 4, breed: 0.6, biomes: [B.FOREST, B.TAIGA, B.MOUNTAIN, B.HILLS], tmin: -28, tmax: 26, tame: '', size: 5, herd: 3 },
  { name: 'Jaguar', plural: 'Jaguares', diet: 'c', speed: 1.4, hp: 75, dmg: 19, meat: 15, life: 16, adult: 2.5, breed: 0.85, biomes: [B.JUNGLE, B.SAVANNA, B.SWAMP], tmin: 8, tmax: 44, tame: '', size: 4, herd: 3 },
  { name: 'Camello', plural: 'Camellos', diet: 'h', speed: 1.1, hp: 85, dmg: 5, meat: 27, life: 28, adult: 3, breed: 0.6, biomes: [B.DESERT, B.SAVANNA], tmin: 0, tmax: 46, tame: 'montura', size: 4, herd: 5 },
  { name: 'Gallina', plural: 'Gallinas', diet: 'h', speed: 0.7, hp: 10, dmg: 0, meat: 6, life: 7, adult: 0.6, breed: 2.2, biomes: [B.JUNGLE, B.SAVANNA, B.FOREST, B.PLAINS], tmin: -4, tmax: 40, tame: 'ganado', size: 1, herd: 6, milk: 2.7 },
];
