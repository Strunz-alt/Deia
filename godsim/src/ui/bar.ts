import { ORN } from '../culture/ornaments';
import { LAYERS } from '../render/overlay';
import { esc } from './html';
import { ico, iconUrl } from './icons';
import { PANELS, panelIcon } from './panels';
import { COSMOS } from '../culture/cosmos';
import { BUILD, BUILD_CATS, GROUPS, type Tool } from './tools';

/** La barra de poderes: todo el juego se maneja desde acá. Pestañas arriba, casilleros abajo. */
export const TABS: [string, string, string][] = [['mundo', 'Mundo', 'mundo'], ['terreno', 'Terreno', 'terreno'], ['vida', 'Vida', 'vida'], ['mitos', 'Mitos', 'mitos'], ['construir', 'Construir', 'construir'], ['urbes', 'Ciudades', 'ciudades'], ['reinos', 'Reinos', 'reinos'], ['personas', 'Personas', 'personas'], ['don', 'Dones', 'dones'], ['desastre', 'Desastres', 'desastres'], ['vista', 'Vista', 'vista']];
const LAYER_ICON: Record<string, string> = { ninguna: 'natural' };
export const TOGGLES: [string, string, string, string][] = [['labels', 'Nombres', 'nombres', 'Nombres de reinos y ciudades.'], ['bonds', 'Vínculos', 'vinculos', 'Líneas entre capitales: rojo guerra, verde alianza, dorado vasallaje.'], ['night', 'Noche', 'noche', 'Oscurece el mapa de noche.'], ['weather', 'Clima', 'clima', 'Nubes, lluvia y nieve.']];

const slot = (attr: string, name: string, desc: string, img: string) => `<button class="slot" ${attr} data-tip="${esc(desc)}">${img}<span>${esc(name)}</span></button>`;
const tool = (t: Tool) => slot(`data-tool="${t.id}" data-name="${esc(t.name)}"`, t.tag ?? t.name, t.desc, t.swatch ? `<i class="ground" style="--c:${t.swatch}"></i>` : `<img src="${t.icon()}" alt="">`);
const set = (l: string[]) => `<div class="set">${l.join('')}</div>`;

export const tabsHtml = () => TABS.map(([id, n, i]) => `<button data-group="${id}">${ico(i)}<span>${n}</span></button>`).join('');
export function trayHtml(id: string): string {
  if (id === 'mundo') return set(PANELS.map(([p, n, d]) => slot(`data-panel="${p}"`, n, d, `<img src="${iconUrl(panelIcon(p))}" alt="">`))) + set([slot('data-act="new" data-name="Mundo nuevo"', 'Nuevo', 'Crear otro mundo o abrir una situación preparada.', `<img src="${iconUrl('nuevo')}" alt="">`), slot('data-act="saves"', 'Partidas', 'Guardar, abrir, exportar e importar.', `<img src="${iconUrl('partidas')}" alt="">`), slot('data-act="config"', 'Ajustes', 'Noticias, avisos y qué se ve en el mapa. Se cambia en cualquier momento.', `<img src="${iconUrl('ajustes')}" alt="">`), slot('data-act="help"', 'Ayuda', 'Cómo se juega y atajos de teclado.', `<img src="${iconUrl('ayuda')}" alt="">`)]);
  if (id === 'vista') return set(LAYERS.map((l) => slot(`data-layer="${l.id}" data-name="${l.name}"`, l.id === 'habitabilidad' ? 'Habitable' : l.name, l.desc, `<img src="${iconUrl(LAYER_ICON[l.id] ?? l.id)}" alt="">`))) + set(TOGGLES.map(([k, n, i, d]) => slot(`data-toggle="${k}"`, n, d, `<img src="${iconUrl(i)}" alt="">`)));
  if (id === 'construir') return works();
  return (GROUPS.find((g) => g.id === id)?.sets ?? []).map((s) => set(s.map(tool))).join('');
}
/** Bandeja de Construir: cómo se levanta, con qué estilo y, por rubro, qué. */
function works(): string {
  const [tools, ...sets] = GROUPS.find((g) => g.id === 'construir')!.sets, n = Math.max(0, BUILD_CATS.findIndex(([c]) => c === BUILD.cat)), b = (k: string, t: string, on: boolean, tip: string) => `<button data-build="${k}" aria-pressed="${on}" data-name="${esc(t)}" data-tip="${esc(tip)}">${esc(t)}</button>`;
  return `<div class="works"><div class="pick">${BUILD_CATS.map(([c, t]) => b('cat:' + c, t, BUILD.cat === c, c === 'adornos' ? 'Portales, monumentos y detalles de calle de cada cultura.' : `Edificios: ${t.toLowerCase()}.`)).join('')}</div>
    <div class="pick">${BUILD.cat === 'adornos' ? '' : b('done:1', 'Terminado', BUILD.done, 'Aparece listo para usar, sin costo.') + b('done:0', 'Como obra', !BUILD.done, 'Se abre la obra y el pueblo lleva los materiales y la levanta.') + '<i></i>' + [1, 2, 3].map((l) => b('lvl:' + l, `Nivel ${l}`, BUILD.lvl === l, 'Nivel de las viviendas y murallas que coloques terminadas.')).join('') + '<i></i>'}<label>Estilo <select data-arq aria-label="Estilo de construcción"><option value="">${BUILD.cat === 'adornos' ? 'todas las culturas' : 'el de cada pueblo'}</option>${COSMOS.map((c) => `<option value="${c.id}"${BUILD.arq === c.id ? ' selected' : ''}>${esc(c.adj)}</option>`).join('')}</select></label></div></div>`
    + set(sets[n].filter((t) => BUILD.cat !== 'adornos' || !BUILD.arq || t.id === 'o-quitar' || ORN[t.id.slice(2)]?.cult === BUILD.arq).map(tool)) + set(tools.map(tool));
}
