import { LAYERS } from '../render/overlay';
import { esc } from './html';
import { ico, iconUrl } from './icons';
import { PANELS } from './panels';
import { GROUPS, type Tool } from './tools';

/** La barra de poderes: todo el juego se maneja desde acá. Pestañas arriba, casilleros abajo. */
export const TABS: [string, string, string][] = [['mundo', 'Mundo', 'mundo'], ['terreno', 'Terreno', 'terreno'], ['vida', 'Vida', 'vida'], ['mitos', 'Mitos', 'mitos'], ['reinos', 'Reinos', 'reinos'], ['personas', 'Personas', 'personas'], ['don', 'Dones', 'dones'], ['desastre', 'Desastres', 'desastres'], ['vista', 'Vista', 'vista']];
const LAYER_ICON: Record<string, string> = { ninguna: 'natural' };
export const TOGGLES: [string, string, string, string][] = [['labels', 'Nombres', 'nombres', 'Nombres de reinos y ciudades.'], ['bonds', 'Vínculos', 'vinculos', 'Líneas entre capitales: rojo guerra, verde alianza, dorado vasallaje.'], ['night', 'Noche', 'noche', 'Oscurece el mapa de noche.'], ['weather', 'Clima', 'clima', 'Nubes, lluvia y nieve.']];

const slot = (attr: string, name: string, desc: string, img: string) => `<button class="slot" ${attr} data-tip="${esc(desc)}">${img}<span>${esc(name)}</span></button>`;
const tool = (t: Tool) => slot(`data-tool="${t.id}" data-name="${esc(t.name)}"`, t.tag ?? t.name, t.desc, t.swatch ? `<i class="ground" style="--c:${t.swatch}"></i>` : `<img src="${t.icon()}" alt="">`);
const set = (l: string[]) => `<div class="set">${l.join('')}</div>`;

export const tabsHtml = () => TABS.map(([id, n, i]) => `<button data-group="${id}">${ico(i)}<span>${n}</span></button>`).join('');
export function trayHtml(id: string): string {
  if (id === 'mundo') return set(PANELS.map(([p, n, d]) => slot(`data-panel="${p}"`, n, d, `<img src="${iconUrl(p === 'personas' ? 'poblacion' : p)}" alt="">`))) + set([slot('data-act="new" data-name="Mundo nuevo"', 'Nuevo', 'Crear otro mundo o abrir una situación preparada.', `<img src="${iconUrl('nuevo')}" alt="">`), slot('data-act="saves"', 'Partidas', 'Guardar, abrir, exportar e importar.', `<img src="${iconUrl('partidas')}" alt="">`), slot('data-act="help"', 'Ayuda', 'Cómo se juega y atajos de teclado.', `<img src="${iconUrl('ayuda')}" alt="">`)]);
  if (id === 'vista') return set(LAYERS.map((l) => slot(`data-layer="${l.id}" data-name="${l.name}"`, l.id === 'habitabilidad' ? 'Habitable' : l.name, l.desc, `<img src="${iconUrl(LAYER_ICON[l.id] ?? l.id)}" alt="">`))) + set(TOGGLES.map(([k, n, i, d]) => slot(`data-toggle="${k}"`, n, d, `<img src="${iconUrl(i)}" alt="">`)));
  return (GROUPS.find((g) => g.id === id)?.sets ?? []).map((s) => set(s.map(tool))).join('');
}
