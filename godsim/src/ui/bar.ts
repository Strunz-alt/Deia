import { ORN } from '../culture/ornaments';
import { LAYERS, LAYER_SETS, type Layer } from '../render/overlay';
import { esc } from './html';
import { ico, iconUrl } from './icons';
import { PANELS, panelIcon, type PanelId } from './panels';
import { COSMOS, PEOPLES_OF } from '../culture/cosmos';
import { SPECIES } from '../entities/races';
import { catById, categories, handy, hiddenIn, homeOf, toolsOf, windows, type Category, type Sub } from './catalog';
import { layerIcon } from './find';
import { FAV, keyName, prefs } from './prefs';
import { BUILD, type Tool } from './tools';

/** La barra: arriba las categorías, abajo lo que hay en la que está abierta. Qué va en cada una lo dice `catalog.ts`. */
export const TOGGLES: [string, string, string, string][] = [['labels', 'Nombres', 'nombres', 'Nombres de reinos y ciudades.'], ['bonds', 'Vínculos', 'vinculos', 'Líneas entre capitales: rojo guerra, verde alianza, dorado vasallaje.'], ['forms', 'Filas', 'escudo', 'El nombre de la formación sobre cada tropa: cuando la adopta y mientras pelea así.'], ['night', 'Noche', 'noche', 'Oscurece el mapa de noche.'], ['weather', 'Clima', 'clima', 'Nubes, lluvia y nieve.'], ['everyone', 'Gente', 'poblacion', 'Muestra también a quienes están adentro de un edificio o van de una puerta a otra.']];
/** Qué subcategoría está abierta en cada categoría, y dónde se pidió ver todo en modo básico y si están a la vista las opciones de construir. */
export const OPEN: { sub: Record<string, string>; all: boolean; opts: boolean } = { sub: {}, all: false, opts: false };
export const subOf = (c: Category): Sub => c.subs.find((s) => s.id === OPEN.sub[c.id]) ?? c.subs[0];

/** Teclas de las cuatro primeras favoritas. */
export const FAV_KEYS = ['6', '7', '8', '9'];
export const keyOfTool = (id: string): string => prefs.keys[id] ?? FAV_KEYS[prefs.fav.indexOf(id)] ?? '';
const slot = (attr: string, name: string, desc: string, img: string, key = '') => `<button class="slot" ${attr} data-tip="${esc(desc)}">${img}<span>${esc(name)}</span>${key ? `<kbd>${esc(keyName(key))}</kbd>` : ''}</button>`;
export const toolSlot = (t: Tool) => slot(`data-tool="${t.id}" data-name="${esc(t.name)}"`, t.tag ?? t.name, t.desc, t.swatch ? `<i class="ground" style="--c:${t.swatch}"></i>` : `<img src="${t.icon()}" alt="" draggable="false">`, keyOfTool(t.id));
const panelSlot = (id: PanelId) => { const p = PANELS.find((q) => q[0] === id)!; return slot(`data-panel="${id}" data-name="${esc(p[1])}"`, id === 'historias' ? 'Historias' : p[1], p[2], `<img src="${iconUrl(panelIcon(id))}" alt="">`); };
const layerSlot = (id: Layer) => { const l = LAYERS.find((q) => q.id === id)!; return slot(`data-layer="${id}" data-name="${l.name}"`, id === 'habitabilidad' ? 'Habitable' : id === 'temperatura' ? 'Calor' : l.name, l.desc, `<img src="${iconUrl(layerIcon(id))}" alt="">`); };
const set = (l: string[], name = '', id = '') => (l.length ? `<div class="set${name ? ' named' : ''}"${id ? ` data-set="${id}"` : ''}>${name ? `<h4>${esc(name)}</h4>` : ''}${l.join('')}</div>` : '');
const more = (n: number) => (n > 0 ? `<button class="more" data-act="all">${OPEN.all ? 'Sólo lo esencial' : `${n} más`}</button>` : '');

export const tabsHtml = (): string => ([['mano', 'A mano', 'mano', 'Tus favoritas y lo último que usaste.'], ['mundo', 'Mundo', 'mundo', 'Crónica, reinos, ciudades, gente y las demás ventanas.'], ...categories().map((c) => [c.id, c.name, c.icon, c.desc]), ['vista', 'Vista', 'vista', 'Capas y qué se ve en el mapa.']]).map(([id, n, i, d]) => `<button data-group="${id}" title="${n}: ${esc(d[0].toLowerCase() + d.slice(1))}" aria-controls="tray">${ico(i)}<span>${n}</span></button>`).join('')
  + `<button data-act="find" title="Buscar un poder, un lugar o una persona (${keyName(prefs.keys.buscar ?? 'b')})">${ico('estudio')}<span>Buscar</span></button><button data-act="fold" class="foldbar" aria-controls="tray"></button>`;

/** Una fila con flechas que aparecen si no entra todo. */
const reel = (body: string) => `<button class="roll" data-roll="-1" aria-label="Ver lo anterior" hidden>◀</button><div class="reel">${body}</div><button class="roll" data-roll="1" aria-label="Ver lo que sigue" hidden>▶</button>`;
const row = (body: string) => `<div class="row">${body}</div>`;
function world(): string {
  const { front, behind } = windows(), on = prefs.world, n = behind.reduce((q, [, l]) => q + l.length, 0);
  return row(reel(set(front.map(panelSlot)) + set([`<button class="slot" data-act="world" aria-expanded="${on}" data-name="${on ? 'Menos' : 'Más ventanas'}" data-tip="${on ? 'Guarda otra vez las ventanas de uso menos frecuente.' : `Otras ${n}: ${esc(behind.map(([t]) => t.toLowerCase()).join(', '))}.`}"><i class="plus">${on ? '−' : '+'}</i><span>${on ? 'Menos' : 'Más'}</span></button>`]) + (on ? behind.map(([t, l]) => set(l.map(panelSlot), t)).join('') : '')));
}
const optsButton = () => `<button class="optb" data-act="opts" aria-expanded="${OPEN.opts}" aria-controls="opts" data-name="Opciones" data-tip="Cómo se levanta lo que se construye, de qué nivel y con qué estilo.">Opciones</button>`;
export function trayHtml(id: string): string {
  if (id === 'mundo') return world();
  if (id === 'mano') { const { fav, recent } = handy(); return row(reel((set(fav.map(toolSlot), 'Favoritas', FAV) || '<p class="tip">Para tener un poder siempre a mano, tocá la estrella que aparece al tomarlo, o clic derecho sobre su casillero.</p>') + (set(recent.map(toolSlot), 'Lo último que usaste') || (fav.length ? '' : '<p class="tip">Acá van a aparecer también los últimos que uses.</p>')))); }
  if (id === 'vista') return row(reel(LAYER_SETS.map(([n, l]) => set(l.map(layerSlot), n)).join('') + set(TOGGLES.map(([k, n, i, d]) => slot(`data-toggle="${k}" data-name="${esc(k === 'forms' ? 'Formaciones' : k === 'everyone' ? 'Toda la gente' : n)}"`, n, d, `<img src="${iconUrl(i)}" alt="">`)), 'En el mapa')));
  const c = catById(id); if (!c) return ''; const s = subOf(c), all = OPEN.all, tools = toolsOf(s, prefs, all).filter((t) => s.id !== 'adornos' || !BUILD.arq || t.id === 'o-quitar' || ORN[t.id.slice(2)]?.cult === BUILD.arq), wins = s.panels ?? [];
  // Con tres subcategorías o menos entra todo en una línea; con más, van en una fila fina arriba.
  const subs = c.subs.length < 2 ? '' : `<div class="pick subs" role="group" aria-label="${esc(c.name)}">${c.subs.map((q) => `<button data-sub="${c.id}:${q.id}" aria-pressed="${q === s}">${esc(q.name)}</button>`).join('')}</div>`;
  const links = tools.length && wins.length ? `<span class="wins">Ver ${wins.map((p) => `<button class="lk" data-panel="${p}">${esc(PANELS.find((q) => q[0] === p)![1])}</button>`).join('')}</span>` : '', fams = s.sets ? `<span class="wins fams">Ir a ${s.sets.map((q) => `<button class="lk" data-fam="${q.id}">${esc(q.name)}</button>`).join('')}</span>` : '', tail = (s.works ? optsButton() : '') + links + fams;
  const body = reel((s.sets ? s.sets.map((q) => set(toolsOf(q, prefs, true).map(toolSlot), q.name, q.id)).join('') : set(tools.map(toolSlot), '', s.id)) + (prefs.mode === 'basico' ? more(all ? s.tools.length : hiddenIn(s)) : '') + (tools.length ? '' : set(wins.map(panelSlot))));
  return c.subs.length > 3 ? `<div class="thin">${subs}${tail}</div>${row(body)}` : row(subs + body + tail);
}
/** Qué subcategoría manda en las opciones de construir: la del poder que está en la mano o la que se ve. */
export const worksOf = (group: string, tool = ''): Sub | null => { const c = catById(group), s = tool ? homeOf(tool)?.[1] : c && subOf(c); return s?.works ? s : null; };
export const optsHtml = (s: Sub): string => `<header><b>Cómo se construye</b><button class="x" data-act="opts" aria-label="Cerrar las opciones">×</button></header>${works(s.id)}`;
/** Lo que no es del mundo sino del programa. Vive arriba, junto al nombre del mundo. */
export const systemHtml = (): string => ([['new', 'nuevo', 'Mundo nuevo', 'Crear otro mundo o abrir una situación preparada.'], ['saves', 'partidas', 'Partidas', 'Guardar, abrir, exportar e importar.'], ['config', 'ajustes', 'Ajustes', 'Modo, tamaño, ventanas, avisos y teclas.'], ['help', 'ayuda', 'Ayuda', 'Cómo se juega y atajos de teclado.']]).map(([a, i, n, d]) => `<button class="rule" data-act="${a}">${ico(i, 'big')}<span><b>${n}</b><small>${d}</small></span></button>`).join('');
const arqOpt = (c: { id: string; adj: string; name: string }) => `<option value="${c.id}"${BUILD.arq === c.id ? ' selected' : ''}>${esc(c.adj)}</option>`;
/** Cómo se levanta lo que se construye y con qué estilo. */
function works(sub: string): string {
  const b = (k: string, t: string, on: boolean, tip: string) => `<button data-build="${k}" aria-pressed="${on}" data-name="${esc(t)}" data-tip="${esc(tip)}">${esc(t)}</button>`;
  return `<div class="pick">${sub === 'adornos' ? '' : b('done:1', 'Terminado', BUILD.done, 'Aparece listo para usar, sin costo.') + b('done:0', 'Como obra', !BUILD.done, 'Se abre la obra y el pueblo lleva los materiales y la levanta.') + '<i></i>' + [1, 2, 3].map((l) => b('lvl:' + l, `Nivel ${l}`, BUILD.lvl === l, 'Nivel de las viviendas y murallas que coloques terminadas.')).join('') + '<i></i>'}<label>Estilo <select data-arq aria-label="Estilo de construcción"><option value="">${sub === 'adornos' ? 'todas las culturas' : 'el de cada pueblo'}</option><optgroup label="Históricas">${COSMOS.map(arqOpt).join('')}</optgroup>${sub === 'adornos' ? '' : SPECIES.map((d, i) => `<optgroup label="${esc(d.plural)}">${PEOPLES_OF(i).map(arqOpt).join('')}</optgroup>`).join('')}</select></label></div>`;
}
/** Menú de un casillero: a mano, orden y tecla. */
export function slotMenu(t: Tool, group: string, wait = '', no = ''): string {
  const on = prefs.fav.includes(t.id), key = prefs.keys[t.id] ?? '', b = (v: string, i: string, n: string, off = false) => `<button data-slot="${v}:${t.id}" data-in="${esc(group)}"${off ? ' disabled' : ''}>${ico(i)}${n}</button>`;
  return `<header><b>${esc(t.name)}</b><button class="x" data-slot="cerrar:${t.id}" aria-label="Cerrar">×</button></header>${wait ? `<p role="status">Apretá la tecla que quieras para este poder. Escape cancela.${no ? ` <span class="warn">${esc(no)}</span>` : ''}</p>` : `<div class="acts">${b('fav', 'mano', on ? 'Sacar de A mano' : 'Poner en A mano')}${b('antes', 'bajar', 'Mover antes', !group)}${b('despues', 'subir', 'Mover después', !group)}${b('tecla', 'nombres', key ? `Tecla: ${keyName(key)}` : 'Asignar tecla')}${key ? b('sintecla', 'borrar', 'Quitar la tecla') : ''}</div>`}`;
}
