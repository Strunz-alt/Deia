import type { Cost } from '../economy/buildings';
import { R, type ShipKind } from '../sim/state';

/** Niveles de puerto. Módulo sin dependencias en marcha: lo leen las tablas de edificios al cargarse. */
export interface PortDef { name: string; cap: Record<ShipKind, number>; /** Lo que cuesta llegar a este nivel. */ cost: Cost; need: number; pop: number; tech: string; /** Hasta dónde salen sus pesqueros. */ reach: number; /** Lo que carga de más un mercante. */ load: number; desc: string }
export const PORTS: PortDef[] = [
  { name: 'Sin puerto', cap: { galera: 0, mercante: 0, barca: 0 }, cost: [], need: 0, pop: 0, tech: '', reach: 0, load: 1, desc: '' },
  { name: 'Puerto básico', cap: { galera: 0, mercante: 1, barca: 2 }, cost: [[R.WOOD, 30], [R.PLANKS, 10], [R.STONE, 6]], need: 70, pop: 24, tech: 'navegacion', reach: 11, load: 1, desc: 'Un muelle para pescar y comerciar. No puede embarcar tropa.' },
  { name: 'Puerto desarrollado', cap: { galera: 1, mercante: 2, barca: 5 }, cost: [[R.WOOD, 24], [R.PLANKS, 18], [R.STONE, 30], [R.IRON, 6], [R.GOLD, 3]], need: 170, pop: 50, tech: 'navegacion', reach: 15, load: 1.15, desc: 'Grada para galeras y muelles largos: de acá salen ejércitos por mar.' },
  { name: 'Puerto avanzado', cap: { galera: 3, mercante: 5, barca: 10 }, cost: [[R.WOOD, 44], [R.PLANKS, 38], [R.STONE, 70], [R.IRON, 18], [R.GOLD, 10]], need: 340, pop: 110, tech: 'armada', reach: 20, load: 1.3, desc: 'Arsenal, dársenas y faro: sostiene una escuadra y el comercio de toda una región.' },
];
