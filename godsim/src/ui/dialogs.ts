import { hashSeed } from '../core/rng';
import { SPECIES } from '../entities/species';
import type { Shape } from '../world/worldgen';
import type { SaveMeta } from '../persistence/storage';
import { CASES } from '../sim/cases';
import type { Sim } from '../sim/sim';
import { TOGGLES } from './bar';
import { esc } from './html';

export interface NewWorld { name: string; seed: number; w: number; h: number; shape: Shape; land: number; warmth: number; popCap: number; species: number[] }
const A = ['Ald', 'Bre', 'Cor', 'Dru', 'Esk', 'Fal', 'Gor', 'Hel', 'Il', 'Kar', 'Lor', 'Mor', 'Nar', 'Or', 'Per', 'Quel', 'Rav', 'Sel', 'Tor', 'Ul', 'Var', 'Zer'], Z = ['adia', 'andar', 'aria', 'enor', 'eth', 'imar', 'ion', 'odia', 'orn', 'una', 'uvia', 'ystra'];
const any = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)];
export const randomName = () => any(A) + any(Z);
export const randomSeed = () => `${any(A)}${any(Z)}-${Math.floor(Math.random() * 900 + 100)}`.toLowerCase();
export const SIZES: [string, number, number][] = [['Pequeño', 128, 96], ['Mediano', 192, 144], ['Grande', 256, 192], ['Enorme', 320, 224]];

export const newWorldHtml = (cancel: boolean) => `<form id="new-form"><h2>Mundo nuevo</h2>
<div class="two"><label>Nombre<input name="name" maxlength="28" value="${randomName()}"></label>
<label>Semilla<span class="inline"><input name="seed" maxlength="40" value="${randomSeed()}"><button type="button" data-act="reseed">Otra</button></span></label></div>
<fieldset><legend>Tamaño</legend><div class="seg">${SIZES.map(([n, w, h], i) => `<label><input type="radio" name="size" value="${i}"${i === 1 ? ' checked' : ''}><span>${n}<small>${w}×${h}</small></span></label>`).join('')}</div></fieldset>
<fieldset><legend>Forma</legend><div class="seg">${[['continentes', 'Continentes'], ['pangea', 'Pangea'], ['archipielago', 'Archipiélago']].map(([v, n], i) => `<label><input type="radio" name="shape" value="${v}"${i ? '' : ' checked'}><span>${n}</span></label>`).join('')}</div></fieldset>
<div class="two"><label>Tierra emergida <output>45 %</output><input type="range" name="land" min="20" max="75" value="45" data-unit=" %"></label>
<label>Clima <output>0 °C</output><input type="range" name="warmth" min="-12" max="12" value="0" data-unit=" °C"></label></div>
<label>Población máxima aproximada <output>2200 hab.</output><input type="range" name="cap" min="600" max="10000" step="200" value="2200" data-unit=" hab."></label>
<fieldset><legend>Pueblos fundadores</legend><div class="checks">${SPECIES.map((s, i) => `<label><input type="checkbox" name="sp" value="${i}"${i === 2 ? '' : ' checked'}> ${s.plural}</label>`).join('')}</div><small>Podés dejarlo vacío y poblar el mundo a mano con las herramientas de Vida.</small></fieldset>
<fieldset><legend>O empezar en el valle de prueba</legend><div class="seg">${[100, 500, 2000, 10000].map((n) => `<button type="button" data-act="valley" data-id="${n}">${n.toLocaleString('es-AR')} hab.</button>`).join('')}</div><small>Un pueblo ya formado entre un bosque, una mina, una cantera, un río y tierra fértil, para mirar la economía de cerca. Con 10.000 habitantes el tiempo corre más lento.</small></fieldset>
<fieldset><legend>O mirar un reino con sus leyes</legend><div class="seg cases">${CASES.map((c) => `<button type="button" data-act="case" data-id="${c.id}" title="${esc(c.desc)}">${c.name}<small>${c.pop.toLocaleString('es-AR')} hab.</small></button>`).join('')}</div><small>Cada uno arranca con su gobierno, sus impuestos y sus problemas. Lo que pase después lo deciden ellos.</small></fieldset>
<footer>${cancel ? '<button type="button" data-act="close">Cancelar</button>' : ''}<button class="go">Crear mundo</button></footer></form>`;

export function readNewWorld(f: HTMLFormElement): NewWorld {
  const d = new FormData(f), s = (k: string) => String(d.get(k) ?? ''), [, w, h] = SIZES[+s('size')], seed = s('seed').trim() || randomSeed();
  return { name: s('name').trim() || randomName(), seed: /^\d{1,10}$/.test(seed) ? +seed >>> 0 : hashSeed(seed), w, h, shape: s('shape') as Shape, land: +s('land') / 100, warmth: +s('warmth'), popCap: +s('cap'), species: d.getAll('sp').map(Number) };
}

export const savesHtml = (list: SaveMeta[] | null, armed: string) => `<h2>Partidas</h2>
<div class="acts"><button data-act="save-new"${list ? '' : ' disabled'}>Guardar en una ranura nueva</button><button data-act="export">Exportar a un archivo</button><button data-act="import">Abrir un archivo</button></div>
${list ? list.length ? `<ul class="saves">${list.map((m) => `<li><div><b>${esc(m.name)}</b>${m.auto ? '<em>automática</em>' : ''}<small>Año ${m.year}, ${m.pop} habitantes. ${new Date(m.at).toLocaleString('es')}</small></div><button data-act="load" data-id="${esc(m.id)}">Cargar</button>${m.auto ? '' : `<button data-act="over" data-id="${esc(m.id)}">${armed === 'o' + m.id ? '¿Reemplazar?' : 'Reemplazar'}</button>`}<button data-act="del" data-id="${esc(m.id)}">${armed === 'd' + m.id ? '¿Borrar?' : 'Borrar'}</button></li>`).join('')}</ul>` : '<p class="mute">Todavía no guardaste ninguna partida.</p>' : '<p class="warn">Este navegador no permite guardar aquí. Exportá la partida a un archivo para conservarla.</p>'}
<footer><button data-act="close">Cerrar</button></footer>`;

/** Menú de configuración: lo que quien juega quiere ver y que le cuenten. Nada de esto cambia lo que pasa en el mundo. */
export function configHtml(sim: Sim, view: Record<'labels' | 'bonds' | 'night' | 'weather', boolean>): string {
  const p = sim.st.press, on = !p.hush, sw = (attr: string, v: boolean, t: string, d: string, off = false) => `<button type="button" class="rule" role="switch" ${attr} aria-checked="${v}"${off ? ' disabled' : ''}><span><b>${t}</b><small>${d}</small></span><i></i></button>`;
  return `<h2>Ajustes</h2>
<h3>Noticias</h3><div class="deck">${sw(`data-act="nw" data-id="note:todo:${on ? 0 : 1}"`, on, 'Noticias del mundo', on ? 'Los medios publican y los hechos se avisan.' : 'Apagadas: no se escribe ni se avisa nada. Las guerras, los nacimientos y todo lo demás siguen pasando.')}
${sw(`data-act="nw" data-id="note:on:${p.note.on ? 0 : 1}"`, on && p.note.on, 'Avisos sobre el mapa', 'Cada noticia aparece un momento a un costado.', !on)}${sw(`data-act="nw" data-id="note:stop:${p.note.stop ? 0 : 1}"`, on && p.note.stop, 'Pausar ante lo extraordinario', 'El juego se detiene cuando pasa algo que cambia la historia.', !on)}</div>
<h3>Mapa</h3><div class="deck">${TOGGLES.map(([k, n, , d]) => sw(`data-toggle="${k}"`, view[k as 'labels'], n, d)).join('')}</div>
<footer><button data-act="close">Cerrar</button></footer>`;
}

export const helpHtml = () => `<h2>Cómo se juega</h2>
<p>Moldeás la tierra, soltás pueblos y animales, y mirás qué historia hacen. Cada persona del mapa tiene necesidades, familia y biografía: tocala para conocerla.</p>
<p>También podés <b>jugar con cualquiera</b>: tocá Jugar en su ficha, o la herramienta Jugar en Personas. Caminás con W A S D, las flechas o tocando el mapa. Tocar a alguien es hablarle, tocar a un enemigo es atacarlo. Abajo están las acciones de su oficio, de su cargo y de su vida: usalas con un toque o con las teclas del 1 al 9, y cambiá de solapa con Q y E. Quien hace magia apunta y lanza, quien predica junta gente, quien manda una hueste elige adónde marcha, y quien tiene una banca vota cada ley cuando llega. X para lo que esté haciendo, V abre las votaciones y el botón derecho muestra la ficha de lo que toques. Con Automático decide por su cuenta; con Poderes volvés a la barra de siempre sin soltarlo.</p>
<dl><div class="kv"><dt>Arrastrar</dt><dd>mover el mapa</dd></div><div class="kv"><dt>Rueda o pellizco</dt><dd>acercar y alejar</dd></div><div class="kv"><dt>W A S D o flechas</dt><dd>mover el mapa</dd></div><div class="kv"><dt>Espacio</dt><dd>pausar y seguir</dd></div><div class="kv"><dt>0 a 5</dt><dd>velocidad del tiempo</dd></div><div class="kv"><dt>[ y ]</dt><dd>achicar y agrandar el pincel</dd></div><div class="kv"><dt>Botón derecho</dt><dd>mover el mapa con una herramienta activa</dd></div><div class="kv"><dt>Escape</dt><dd>soltar la herramienta o cerrar el panel</dd></div></dl>
<p>La economía es física: nada aparece en un depósito si alguien no lo sacó de su fuente y lo cargó hasta ahí. Tocá un pueblo para ver sus reservas, obras y oficios, y para cambiar cuánta gente hace cada cosa.</p>
<p>Cada reino tiene leyes que se votan, se cumplen a medias y se derogan. Tocá el nombre de un reino para ver su gobierno, sus leyes, sus juicios y sus cuentas. Podés impulsar una ley y esperar el voto, o imponerla.</p>
<p>Todo sale de la barra de abajo. <b>Mundo</b> abre la crónica, los reinos, la diplomacia y las demás ventanas. <b>Reinos</b> tiene la guerra, la paz, las alianzas y los vasallajes: tocá un reino en el mapa y después el otro. En <b>Personas</b>, la mano y el imán levantan gente y animales y los sueltan donde quieras. <b>Vista</b> cambia lo que muestra el mapa.</p>
<p>Cada ejército tiene su cadena de mando, del general a la tropa. Si los mandos pierden la lealtad pueden dar un golpe de Estado; en la pestaña Ejército de un reino se ve quién seguiría a quién.</p>
<p>Las leyes y ordenanzas son simples, medias o complejas. Una ciudad con escuela de derecho y juristas puede sostener más normas, y sólo un reino con esas escuelas llega por su cuenta a las complejas. Las academias dan a cada ciudad una corriente de filosofía que cambia su vida.</p>
<p>Cada escuela de derecho sigue una <b>corriente jurídica</b>, y de ahí salen las leyes que se empujan, los principios que aplican los jueces y las ganas de codificar. En la ventana de un reino, <b>Códigos</b> reúne las leyes sueltas y reparte qué dicta el reino y qué dicta cada ciudad; <b>Doctrina</b> muestra corrientes, principios, costumbres y precedentes; <b>Economía</b> cambia el rumbo económico y compara el antes y el después.</p>
<p>El trabajo se mide: jornadas largas cansan y se rinde menos, los jornales bajos endeudan a la gente con la despensa y quien debe compra menos. Si el descontento crece, los oficios paran. Está en la pestaña Trabajo de cada pueblo.</p>
<p><b>Mitos</b> suelta criaturas fantásticas, buenas o malas, despierta el don arcano de alguien y llama aventureros. El <b>Bestiario</b>, en Mundo, dice dónde está cada una. Si preferís un mundo sin magia o sin criaturas, apagalas en Reglas.</p>
<p>Con <b>Editar</b>, arriba en la ventana de una persona, un pueblo, un reino o un terreno, cambiás lo que quieras: aptitudes, carácter, bienes, recursos, cargos, régimen, saberes. Cada ciudad tiene además su concejo, sus oficiales, sus arcas y sus ordenanzas en la pestaña Gobierno. En <b>Instituciones</b> está quién integra cada cuerpo (concejo, juzgado, senado, magistraturas, tribunado, escuelas) y en qué edificio se reúne; en <b>Ejército</b>, la cadena de mando de su guarnición.</p>
<p>Un año tiene 12 meses de 10 días. A ×1 pasa en unos 20 segundos; a ×30, en menos de uno si el equipo acompaña.</p>
<footer><button data-act="close">Entendido</button></footer>`;
