import type { Sim } from '../sim/sim';
import { LEVELS } from '../news/events';
import { NORMS } from '../divine/realm';
import { TOGGLES } from './bar';
import { esc } from './html';
import { ico } from './icons';
import { ACTIONS, DELAYS, MODES, SCALES, keyName, keyOf, prefs, type Dock, type Prefs } from './prefs';
import { toolById } from './tools';

/** Ajustes: lo que quien juega quiere ver y cómo quiere manejarlo. Nada de esto cambia lo que pasa en el mundo, salvo la regla sobre fundar aldeas, que está también en Reglas del mundo. */
export function configHtml(sim: Sim, view: Record<'labels' | 'bonds' | 'night' | 'weather' | 'everyone' | 'forms', boolean>, wait = '', no = ''): string {
  const p = sim.st.press, on = !p.hush, free = !sim.st.off.includes('colonias'), sw = (attr: string, v: boolean, t: string, d: string, off = false) => `<button type="button" class="rule" role="switch" ${attr} aria-checked="${v}"${off ? ' disabled' : ''}><span><b>${t}</b><small>${d}</small></span><i></i></button>`, flip = (k: 'hover' | 'ask' | 'shrink' | 'mini' | 'counts' | 'travel', t: string, d: string) => sw(`data-pref="${k}:${prefs[k] ? 0 : 1}"`, prefs[k], t, d);
  const pick = (k: keyof Prefs, t: string, l: [string | number, string][]) => `<div class="opt"><span>${t}</span><div class="pick">${l.map(([v, n]) => `<button type="button" data-pref="${k}:${v}" aria-pressed="${String(prefs[k]) === String(v)}">${n}</button>`).join('')}</div></div>`, sides: [Dock, string][] = [['izquierda', 'Izquierda'], ['centro', 'Centro'], ['derecha', 'Derecha']];
  const key = (id: string, name: string) => `<button type="button" class="rule key" data-bind="${id}"><span><b>${esc(name)}</b></span><kbd>${wait === id ? 'apretá una tecla' : esc(keyName(keyOf(prefs, id)) || 'sin tecla')}</kbd></button>`, own = Object.keys(prefs.keys).filter((id) => !ACTIONS.some(([a]) => a === id) && toolById(id));
  return `<h2>Ajustes</h2>
<h3>Cuánto querés ver</h3><div class="deck">${MODES.map(([m, n, d]) => `<button type="button" class="rule" role="radio" data-pref="mode:${m}" aria-checked="${prefs.mode === m}"><span><b>${n}</b><small>${d}</small></span><i></i></button>`).join('')}</div>
<h3>Interfaz</h3>${pick('scale', 'Tamaño de letra y botones', SCALES)}${pick('sheet', 'Las fichas se abren a la', sides)}${pick('board', 'Los paneles grandes, a la', sides)}${pick('feed', 'Los avisos aparecen a la', [['izquierda', 'Izquierda'], ['derecha', 'Derecha']])}
<div class="deck">${flip('mini', 'Minimapa', 'El mundo entero en un rincón.')}${flip('counts', 'Cifras de arriba', 'Habitantes, ciudades, reinos y guerras. Tocalas para abrir su ventana.')}${flip('shrink', 'Achicar la barra al tomar un poder', 'Queda una sola línea con el poder, el pincel y las opciones. Se abre otra vez con un toque o con su tecla.')}${flip('travel', 'El mapa sigue a los enlaces', 'Al tocar un nombre, el mapa va hasta ahí. Apagado, el mapa se queda donde está.')}</div>
<h3>Al pasar el cursor</h3><div class="deck">${flip('hover', 'Ficha rápida', 'Los datos principales de lo que está debajo, sin hacer clic.')}${flip('ask', 'Preguntar antes de arrasar', 'Los poderes destructivos piden confirmación si van a alcanzar a gente o edificios.')}</div>${prefs.hover ? pick('delay', 'Aparece', DELAYS) + pick('more', 'Se amplía', [[700, 'Pronto'], [1500, 'Normal'], [3000, 'Tarde'], [10000, 'Sólo con Shift']]) : ''}
<h3>Noticias</h3><div class="deck">${sw(`data-act="nw" data-id="note:todo:${on ? 0 : 1}"`, on, 'Noticias del mundo', on ? 'Los medios publican y los hechos se avisan.' : 'Apagadas: no se escribe ni se avisa nada. Las guerras, los nacimientos y todo lo demás siguen pasando.')}
${sw(`data-act="nw" data-id="note:on:${p.note.on ? 0 : 1}"`, on && p.note.on, 'Avisos sobre el mapa', 'Cada noticia aparece un momento a un costado.', !on)}${sw(`data-act="nw" data-id="note:stop:${p.note.stop ? 0 : 1}"`, on && p.note.stop, 'Pausar ante lo extraordinario', 'El juego se detiene cuando pasa algo que cambia la historia.', !on)}</div>
${on && p.note.on ? `<div class="opt"><span>Avisar desde</span><div class="pick">${[1, 2, 3, 4].map((v) => `<button type="button" data-act="nw" data-id="note:min:${v}" aria-pressed="${p.note.min === v}">${LEVELS[v]}</button>`).join('')}</div></div><p class="mute">En la Crónica, solapa Medios y avisos, elegís de qué temas.</p>` : ''}
<h3>Reinos</h3><div class="deck">${sw(`data-act="norm" data-id="colonias" data-n="${free ? 0 : 1}"`, free, NORMS.colonias[0], free ? NORMS.colonias[1] : 'Apagado: cada reino se queda con los pueblos que tiene. Si nació con uno solo, ése es su capital y no funda otros. Todavía puede ganar ciudades en una guerra.')}</div>
<h3>Rendimiento</h3>${pick('detail', 'Detalle del dibujo', [['auto', 'Automático'], ['completo', 'Completo'], ['liviano', 'Liviano']])}<p class="mute">En automático, cuando hay demasiada gente a la vista se dejan de dibujar herramientas y adornos chicos hasta que el juego vuelve a ir suelto. La historia no cambia.</p>
<h3>Mapa</h3><div class="deck">${TOGGLES.map(([k, n, , d]) => sw(`data-toggle="${k}"`, view[k as 'labels'], n, d)).join('')}</div>
<h3>Teclas</h3>${no ? `<p class="warn" role="status">${esc(no)}</p>` : '<p class="mute">Tocá una y apretá la tecla nueva. Los poderes se asignan con clic derecho sobre su casillero; del 6 al 9 usan tus primeras cuatro favoritas.</p>'}<div class="deck keys">${ACTIONS.map(([id, n]) => key(id, n)).join('')}${own.map((id) => key(id, toolById(id)!.name)).join('')}</div>
<footer><button type="button" data-pref="reset:1">${ico('nuevo')}Volver a lo de siempre</button><button data-act="close">Cerrar</button></footer>`;
}
/** Cambia una preferencia a partir de `clave:valor`. */
export function setPref(p: Prefs, text: string, fresh: Prefs): void {
  const [k, v] = text.split(':') as [keyof Prefs | 'reset', string]; if (k === 'reset') { const { fav, recent } = p; Object.assign(p, fresh, { fav, recent }); return; }
  const was = p[k]; if (typeof was === 'boolean') (p as unknown as Record<string, boolean>)[k] = v === '1'; else if (typeof was === 'number') (p as unknown as Record<string, number>)[k] = +v; else if (typeof was === 'string') (p as unknown as Record<string, string>)[k] = v;
}
