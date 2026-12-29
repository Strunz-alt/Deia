import { COSMOS, PEOPLES_OF, type Cosmos } from '../culture/cosmos';
import { PEOPLE, WAYS_OF_LIFE } from '../culture/peoples';
import { fitWord } from '../entities/adapt';
import { ARMS, SUITS } from '../entities/arsenal';
import { BREEDS, FOODS, SPECIES } from '../entities/races';
import type { Sim } from '../sim/sim';
import type { Settlement } from '../sim/state';
import { SCHOOL } from '../magic/spells';
import { BIOMES } from '../world/biomes';
import { esc, row, sec } from './html';

const many = (l: string[]): string => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0] ?? '');
/** Lo que el cuerpo de una raza cambia en la vida de todos los días, en una línea. */
export function raceText(sp: number): string { const d = SPECIES[sp], t = [`Viven unos ${d.life} años`, FOODS[d.food]]; if (d.eat > 0 && d.food !== 'piedra' && Math.abs(d.eat - 1) > 0.15) t.push(`come ${d.eat > 1 ? 'más' : 'menos'} que un humano (${Math.round(d.eat * 100)} %)`); if (d.fly) t.push('vuela'); if (d.swim) t.push('nada'); if (d.breed !== 'par') t.push(BREEDS[d.breed]); return t.join('; ') + '.'; }
/** Culturas que puede tener una raza: las suyas y, si le quedan, las históricas. */
export const fits = (sp: number): readonly Cosmos[] => [...PEOPLES_OF(sp), ...COSMOS];
export const raceBox = (sim: Sim, sp: number, s?: Settlement): string => sec(SPECIES[sp].plural, raceBody(sim, sp, s));
export function raceBody(sim: Sim, sp: number, s?: Settlement): string {
  const d = SPECIES[sp], fit = s?.fit[sp], here = s ? sim.w.temp[sim.idx(s.x, s.y)] + sim.st.climate : 0;
  return `<p>${esc(d.desc)}</p><dl>${row('Alimento', FOODS[d.food] + (d.eat > 0 ? `, ${Math.round(d.eat * 100)} % de una ración` : ''))}${row('Descendencia', BREEDS[d.breed])}${row('Vida', `${d.life} años, adultez a los ${d.adult}`)}${row('Fuerza', `${d.str} (un humano, 10)`)}${row('Se mueve', [d.fly ? 'vuela sobre el agua y los cerros' : d.swim ? 'nada en agua profunda' : 'a pie', d.speed > 1.12 ? 'rápido' : d.speed < 0.9 ? 'lento' : ''].filter(Boolean).join(', '))}${row('Enfermedad', d.ill === 0 ? 'no se enferma' : d.ill < 0.8 ? 'resiste bien' : 'como cualquiera')}${row('Clima', `entre ${d.tmin} y ${d.tmax} °C${s ? `; acá hace ${Math.round(here)}` : ''}`)}${row('Tierras que prefiere', many(d.likes.map((b) => BIOMES[b].name.toLowerCase())))}${fit === undefined ? '' : row(`En ${esc(s!.name)}`, `${fitWord(fit)} (${Math.round(fit * 100)} %)${fit < 0.6 ? ': trabaja menos, enferma más y le nacen menos hijos' : ''}`)}${d.school ? row('Magia', `nace un don cada ${Math.round(1 / Math.max(0.001, d.gift))}; suele ser de ${SCHOOL[d.school].name.toLowerCase()}`) : ''}</dl>`;
}
/** Ficha de cada raza para el panel de culturas: sus culturas, sus armas y sus armaduras. */
export function raceCard(sp: number): string {
  const d = SPECIES[sp], l = PEOPLES_OF(sp); return `<p>${esc(d.desc)} ${raceText(sp)}</p><dl>${l.map((q) => row(esc(q.name), `${esc(q.view)} <span class="mute">${WAYS_OF_LIFE[PEOPLE[q.id].way]}.</span>`)).join('')}${row('Armas', many(ARMS.filter((a) => a.race === d.key).map((a) => a.name.toLowerCase())))}${row('Armaduras', many(SUITS.filter((a) => a.race === d.key).map((a) => a.name.toLowerCase())))}</dl>`;
}
