import type { Sim } from '../sim/sim';
import type { Command } from '../sim/commands';
import { POWERS, pickPerson } from '../divine/powers';
import { ANIMALS, SPECIES } from '../entities/species';
import { GROUND } from '../render/palette';
import { animalSprite, personSprite } from '../render/sprites';
import type { Pick } from '../render/renderer';
import { B, BIOMES } from '../world/biomes';

export interface Tool {
  id: string; name: string; desc: string; radius: number;
  /** Se puede pintar arrastrando. */ drag: boolean;
  color: string; icon?: string; swatch?: string;
  /** Orden que produce, o un aviso si ahí no se puede. */
  cast(sim: Sim, x: number, y: number, r: number, hit: Pick): Command | string;
}
export interface ToolGroup { id: string; name: string; tools: Tool[] }

const land = (id: 'subir' | 'bajar' | 'bosque' | 'fertil' | 'talar', name: string, desc: string, radius: number, color: string): Tool => ({ id, name, desc, radius, drag: true, color, cast: (_s, x, y, r) => ({ k: 'terreno', x, y, r, op: id }) });
const biome = (b: number): Tool => ({ id: 'b' + b, name: BIOMES[b].name, desc: `Transforma el suelo en ${BIOMES[b].name.toLowerCase()}.`, radius: 3, drag: true, color: '#fff6d8', swatch: GROUND[b][0], cast: (_s, x, y, r) => ({ k: 'terreno', x, y, r, op: 'bioma', b }) });
const img = (c: HTMLCanvasElement) => c.toDataURL();
const SHORT = [B.PLAINS, B.FOREST, B.HILLS, B.MOUNTAIN, B.PEAK, B.DESERT, B.SAVANNA, B.JUNGLE, B.SWAMP, B.TAIGA, B.TUNDRA, B.SNOW, B.BEACH, B.RIVER, B.LAKE, B.SEA, B.DEEP];

export const GROUPS: ToolGroup[] = [
  { id: 'terreno', name: 'Terreno', tools: [
    land('subir', 'Elevar', 'Levanta el suelo: del mar a la playa, de la llanura a la montaña.', 4, '#fff6d8'), land('bajar', 'Hundir', 'Rebaja el suelo hasta volverlo mar.', 4, '#7fd0f0'),
    land('bosque', 'Forestar', 'Hace crecer árboles donde el bioma los admite.', 3, '#8fdc6a'), land('talar', 'Talar', 'Quita los árboles.', 3, '#e0b070'), land('fertil', 'Fertilizar', 'Mejora el suelo y lo limpia de males.', 4, '#d8f06a'),
    ...SHORT.map(biome)] },
  { id: 'vida', name: 'Vida', tools: [
    ...SPECIES.map((d, sp): Tool => ({ id: 's' + sp, name: d.plural, desc: d.desc, radius: 0, drag: false, color: '#ffe26b', icon: img(personSprite(sp, 'agricultor', 0, 3, 0, false, ['#3b6fd8', '#17a398', '#ee7b30', '#d8433b'][sp], false)), cast: (s, x, y) => (BIOMES[s.w.biome[s.idx(x, y)]].cost >= 99 ? 'Necesitan tierra firme.' : { k: 'gente', x, y, sp, n: 14 }) })),
    ...ANIMALS.map((d, sp): Tool => ({ id: 'a' + sp, name: d.plural, desc: `Suelta una manada. Viven en ${d.biomes.map((b) => BIOMES[b].name.toLowerCase()).join(', ')}.`, radius: 2, drag: false, color: '#ffe26b', icon: img(animalSprite(sp, 0)), cast: (s, x, y) => (BIOMES[s.w.biome[s.idx(x, y)]].cost >= 99 ? 'Los animales necesitan tierra firme.' : { k: 'animal', x, y, sp, n: d.herd }) }))] },
  ...(['don', 'desastre'] as const).map((kind): ToolGroup => ({ id: kind, name: kind === 'don' ? 'Dones' : 'Desastres', tools: POWERS.filter((p) => p.kind === kind).map((p): Tool => ({
    id: p.id, name: p.name, desc: p.desc, radius: p.radius, drag: false, color: kind === 'don' ? '#8ff0c8' : '#ff7a5c',
    cast: (s, x, y, r, hit) => { if (p.radius) return { k: 'poder', p: p.id, x, y, r }; const id = hit.kind === 'persona' ? hit.id : pickPerson(s, x, y)?.id; return id ? { k: 'poder', p: p.id, x, y, r: 0, id } : 'Señalá a una persona.'; },
  })) })),
];
export const toolById = (id: string) => GROUPS.flatMap((g) => g.tools).find((t) => t.id === id) ?? null;
