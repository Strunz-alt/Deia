import { hashSeed } from '../core/rng';
import { seedName } from '../faith/awe';
import { CLANS, SPECIES, type Clan } from '../entities/races';
import { BANDS, FREQ, SPREADS, uncanny, type Peopling, type Spread } from '../sim/peopling';
import type { Shape } from '../world/worldgen';
import type { SaveMeta } from '../persistence/storage';
import { CASES } from '../sim/cases';
import { ACTIONS, keyName, keyOf, prefs } from './prefs';
import { esc } from './html';

export interface NewWorld { name: string; seed: number; w: number; h: number; shape: Shape; land: number; warmth: number; popCap: number; species: number[]; how: Peopling; /** Cada reino con un solo pueblo: nace con la fundación de aldeas apagada. */ lone: boolean; /** Nombre divino de quien juega. */ god: string }
const A = ['Ald', 'Bre', 'Cor', 'Dru', 'Esk', 'Fal', 'Gor', 'Hel', 'Il', 'Kar', 'Lor', 'Mor', 'Nar', 'Or', 'Per', 'Quel', 'Rav', 'Sel', 'Tor', 'Ul', 'Var', 'Zer'], Z = ['adia', 'andar', 'aria', 'enor', 'eth', 'imar', 'ion', 'odia', 'orn', 'una', 'uvia', 'ystra'];
const any = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)];
export const randomName = () => any(A) + any(Z);
export const randomGod = () => seedName(Math.floor(Math.random() * 2 ** 32));
export const randomSeed = () => `${any(A)}${any(Z)}-${Math.floor(Math.random() * 900 + 100)}`.toLowerCase();
export const SIZES: [string, number, number][] = [['Pequeño', 128, 96], ['Mediano', 192, 144], ['Grande', 256, 192], ['Enorme', 320, 224]];

export const newWorldHtml = (cancel: boolean) => `<form id="new-form"><h2>Mundo nuevo</h2>
<div class="two"><label>Nombre<input name="name" maxlength="28" value="${randomName()}"></label>
<label>Semilla<span class="inline"><input name="seed" maxlength="40" value="${randomSeed()}"><button type="button" data-act="reseed">Otra</button></span></label></div>
<label>Tu nombre divino<span class="inline"><input name="god" maxlength="24" value="${randomGod()}"><button type="button" data-act="regod">Otro</button></span></label>
<fieldset><legend>Tamaño</legend><div class="seg">${SIZES.map(([n, w, h], i) => `<label><input type="radio" name="size" value="${i}"${i === 1 ? ' checked' : ''}><span>${n}<small>${w}×${h}</small></span></label>`).join('')}</div></fieldset>
<fieldset><legend>Forma</legend><div class="seg">${[['continentes', 'Continentes'], ['pangea', 'Pangea'], ['archipielago', 'Archipiélago']].map(([v, n], i) => `<label><input type="radio" name="shape" value="${v}"${i ? '' : ' checked'}><span>${n}</span></label>`).join('')}</div></fieldset>
<div class="two"><label>Tierra emergida <output>45 %</output><input type="range" name="land" min="20" max="75" value="45" data-unit=" %"></label>
<label>Clima <output>0 °C</output><input type="range" name="warmth" min="-12" max="12" value="0" data-unit=" °C"></label></div>
<label>Población máxima aproximada <output>2200 hab.</output><input type="range" name="cap" min="600" max="10000" step="200" value="2200" data-unit=" hab."></label>
<fieldset class="races"><legend>Razas del mundo</legend><div class="seg"><button type="button" data-act="races" data-id="todas">Todas</button><button type="button" data-act="races" data-id="ninguna">Ninguna</button><button type="button" data-act="races" data-id="azar">Ocho al azar</button></div>
${(Object.keys(CLANS) as Clan[]).map((c, n) => `<details${n ? '' : ' open'}><summary>${CLANS[c]}<span data-clan="${c}"></span></summary><div class="rg">${SPECIES.map((s, i) => (s.clan === c ? `<div class="race"><label title="${esc(s.desc)}"><input type="checkbox" name="sp" data-c="${c}" value="${i}"${FIRST.includes(i) ? ' checked' : ''}> ${s.plural}</label><select name="f${i}" aria-label="Frecuencia de ${esc(s.plural)}">${FREQ.map(([v, t]) => `<option value="${v}"${v === 1 ? ' selected' : ''}>${t}</option>`).join('')}</select></div>` : '')).join('')}</div></details>`).join('')}
<label class="line"><input type="checkbox" name="uncanny" checked> Permitir razas sobrenaturales <small>muertos que vuelven, seres construidos, hadas, linajes de otros planos</small></label>
<label class="line"><input type="checkbox" name="lone"> Un solo pueblo por reino <small>nadie funda aldeas nuevas; se cambia cuando quieras en Ajustes</small></label>
<label>Civilizaciones iniciales <output>6</output><input type="range" name="civs" min="0" max="24" value="6" data-unit=""></label>
<div class="seg">${SPREADS.map(([v, n, d], i) => `<label title="${d}"><input type="radio" name="spread" value="${v}"${i ? '' : ' checked'}><span>${n}</span></label>`).join('')}</div><h4>Gente de cada una</h4><div class="seg">${BANDS.map(([v, n, d]) => `<label title="${d}"><input type="radio" name="band" value="${v}"${v === 40 ? ' checked' : ''}><span>${n}<small>${v} personas</small></span></label>`).join('')}</div><small>Con menos civilizaciones que razas, entran las más frecuentes. Con una sola raza, el mundo entero es suyo. En cero, poblás a mano desde Vida.</small></fieldset>
<fieldset><legend>O empezar en el valle de prueba</legend><div class="seg">${[100, 500, 2000, 10000].map((n) => `<button type="button" data-act="valley" data-id="${n}">${n.toLocaleString('es-AR')} hab.</button>`).join('')}</div><small>Un pueblo ya formado entre un bosque, una mina, una cantera, un río y tierra fértil, para mirar la economía de cerca. Con 10.000 habitantes el tiempo corre más lento.</small></fieldset>
<fieldset><legend>O mirar un reino con sus leyes</legend><div class="seg cases">${CASES.map((c) => `<button type="button" data-act="case" data-id="${c.id}" title="${esc(c.desc)}">${c.name}<small>${c.pop.toLocaleString('es-AR')} hab.</small></button>`).join('')}</div><small>Cada uno arranca con su gobierno, sus impuestos y sus problemas. Lo que pase después lo deciden ellos.</small></fieldset>
<footer>${cancel ? '<button type="button" data-act="close">Cancelar</button>' : ''}<button class="go">Crear mundo</button></footer></form>`;

/** Razas marcadas al abrir la ventana: una muestra de lo distintas que pueden ser. */
const FIRST = [0, 1, 2, 3, 21, 34];
/** Cuántas razas hay marcadas en cada familia, a la vista aunque esté plegada. */
export function raceCount(): void { for (const e of document.querySelectorAll<HTMLElement>('#dlg [data-clan]')) { const l = [...document.querySelectorAll<HTMLInputElement>(`#dlg [data-c=${e.dataset.clan}]`)]; e.textContent = `${l.filter((q) => q.checked).length} de ${l.length}`; } }
function peopling(d: FormData): { species: number[]; how: Peopling } {
  const species = d.getAll('sp').map(Number).filter((i) => d.get('uncanny') || !uncanny(i)), civs = Number(d.get('civs')), weight: Record<number, number> = {}; for (const i of species) weight[i] = Number(d.get('f' + i) ?? 1);
  return { species: civs ? species : [], how: { civs, weight, spread: (d.get('spread') as Spread) ?? 'apartadas', band: +(d.get('band') ?? 40) } };
}
export function readNewWorld(f: HTMLFormElement): NewWorld {
  const d = new FormData(f), s = (k: string) => String(d.get(k) ?? ''), [, w, h] = SIZES[+s('size')], seed = s('seed').trim() || randomSeed();
  return { name: s('name').trim() || randomName(), seed: /^\d{1,10}$/.test(seed) ? +seed >>> 0 : hashSeed(seed), w, h, shape: s('shape') as Shape, land: +s('land') / 100, warmth: +s('warmth'), popCap: +s('cap'), ...peopling(d), lone: !!d.get('lone'), god: s('god').trim() || randomGod() };
}

export const savesHtml = (list: SaveMeta[] | null, armed: string) => `<h2>Partidas</h2>
<div class="acts"><button data-act="save-new"${list ? '' : ' disabled'}>Guardar en una ranura nueva</button><button data-act="export">Exportar a un archivo</button><button data-act="import">Abrir un archivo</button></div>
${list ? list.length ? `<ul class="saves">${list.map((m) => `<li><div><b>${esc(m.name)}</b>${m.auto ? '<em>automática</em>' : ''}<small>Año ${m.year}, ${m.pop} habitantes. ${new Date(m.at).toLocaleString('es')}</small></div><button data-act="load" data-id="${esc(m.id)}">Cargar</button>${m.auto ? '' : `<button data-act="over" data-id="${esc(m.id)}">${armed === 'o' + m.id ? '¿Reemplazar?' : 'Reemplazar'}</button>`}<button data-act="del" data-id="${esc(m.id)}">${armed === 'd' + m.id ? '¿Borrar?' : 'Borrar'}</button></li>`).join('')}</ul>` : '<p class="mute">Todavía no guardaste ninguna partida.</p>' : '<p class="warn">Este navegador no permite guardar aquí. Exportá la partida a un archivo para conservarla.</p>'}
<footer><button data-act="close">Cerrar</button></footer>`;

export const helpHtml = () => `<h2>Cómo se juega</h2>
<p>Moldeás la tierra, soltás pueblos y animales, y mirás qué historia hacen. Cada persona del mapa tiene necesidades, familia y biografía: tocala para conocerla.</p>
<p>También podés <b>jugar con cualquiera</b>: tocá Jugar en su ficha, o el poder Jugar, en Civilizaciones. Caminás con W A S D, las flechas o tocando el mapa. Tocar a alguien es hablarle, tocar a un enemigo es atacarlo. Abajo están las acciones de su oficio, de su cargo y de su vida: usalas con un toque o con las teclas del 1 al 9, y cambiá de solapa con Q y E. Quien hace magia apunta y lanza, quien predica junta gente, quien manda una hueste elige adónde marcha, y quien tiene una banca vota cada ley cuando llega. X para lo que esté haciendo, V abre las votaciones y el botón derecho muestra la ficha de lo que toques. Con Automático decide por su cuenta; con Poderes volvés a la barra de siempre sin soltarlo.</p>
<dl>${[['Dejar el cursor quieto', 'ver los datos principales de lo que hay debajo; con Shift, todos'], ['Clic', 'abrir la ficha completa a un costado'], ['Dedo apoyado', 'lo mismo que el cursor, en pantallas táctiles'], ['Arrastrar', 'mover el mapa'], ['Rueda o pellizco', 'acercar y alejar'], ['W A S D o flechas', 'mover el mapa'], ['0 a 5', 'velocidad del tiempo'], ['6 a 9', 'tus cuatro primeras favoritas'], ['+ y −', 'acercar y alejar'], ...ACTIONS.map(([id, n]) => [keyName(keyOf(prefs, id)) || 'sin tecla', n.toLowerCase()]), ['Botón derecho', 'en el mapa, mirar algo sin soltar el poder; en un casillero, ordenarlo, marcarlo o darle una tecla'], ['Escape', 'cancelar, soltar el poder, cerrar la ventana, plegar la barra: de a uno']].map(([k, d]) => `<div class="kv"><dt>${k}</dt><dd>${d}</dd></div>`).join('')}</dl>
<p>Las ventanas se apoyan a un lado para que sigas viendo el mapa. Arrastrá su cabecera para llevarla a la izquierda, al centro o a la derecha, achicala con –, o fijala con ◉ para abrir otra al lado y comparar.</p>
<p>La economía es física: nada aparece en un depósito si alguien no lo sacó de su fuente y lo cargó hasta ahí. Tocá un pueblo para ver sus reservas, obras y oficios, y para cambiar cuánta gente hace cada cosa.</p>
<p>Cada reino tiene leyes que se votan, se cumplen a medias y se derogan. Tocá el nombre de un reino para ver su gobierno, sus leyes, sus juicios y sus cuentas. Podés impulsar una ley y esperar el voto, o imponerla.</p>
<p>Todo sale de la barra de abajo. <b>Mundo</b> abre la crónica, los reinos, las ciudades, la gente y la diplomacia; en <b>Más</b> están las otras ventanas. Mundo nuevo, Partidas, Ajustes y esta ayuda están en el <b>Menú</b>, arriba, junto al nombre del mundo. Los poderes están repartidos por tema: <b>Creación</b>, <b>Vida</b>, <b>Civilizaciones</b>, <b>Naturaleza</b>, <b>Militar</b>, <b>Magia</b>, <b>Destrucción</b> y <b>Administración</b>. En <b>A mano</b> quedan tus favoritas y lo último que usaste. <b>Vista</b> cambia lo que muestra el mapa. Con <b>Buscar</b> encontrás cualquier poder, ciudad, reino o persona por su nombre. Al elegir un poder la barra se achica a una línea con el pincel y las opciones: <b>Otros poderes</b> la vuelve a abrir. Los poderes de guerra y diplomacia se usan tocando un reino y después el otro.</p>
<p>Cada ejército tiene su cadena de mando, del general a la tropa. Si los mandos pierden la lealtad pueden dar un golpe de Estado; en la pestaña Ejército de un reino se ve quién seguiría a quién.</p>
<p>Las leyes y ordenanzas son simples, medias o complejas. Una ciudad con escuela de derecho y juristas puede sostener más normas, y sólo un reino con esas escuelas llega por su cuenta a las complejas. Las academias dan a cada ciudad una corriente de filosofía que cambia su vida.</p>
<p>Cada escuela de derecho sigue una <b>corriente jurídica</b>, y de ahí salen las leyes que se empujan, los principios que aplican los jueces y las ganas de codificar. En la ventana de un reino, <b>Códigos</b> reúne las leyes sueltas y reparte qué dicta el reino y qué dicta cada ciudad; <b>Doctrina</b> muestra corrientes, principios, costumbres y precedentes; <b>Economía</b> cambia el rumbo económico y compara el antes y el después.</p>
<p>El trabajo se mide: jornadas largas cansan y se rinde menos, los jornales bajos endeudan a la gente con la despensa y quien debe compra menos. Si el descontento crece, los oficios paran. Está en la pestaña Trabajo de cada pueblo.</p>
<p><b>Magia</b> suelta criaturas fantásticas, buenas o malas, despierta el don arcano de alguien y llama aventureros. El <b>Bestiario</b>, en Mundo, dice dónde está cada una. Si preferís un mundo sin magia o sin criaturas, apagalas en Reglas.</p>
<p>Tenés un <b>nombre divino</b>. Quienes ven tus actos deciden si fuiste vos, otro dios, alguien o el azar, y con lo que ven y lo que les cuentan crece o se apaga su fe, con amor o con temor. Está en <b>Historias y plegarias</b>, en Mundo; la ficha de cada hecho compara lo que pasó con lo que creen.</p>
<p>Un narrador sigue de dos a cuatro <b>historias</b> a la vez: venganzas, tronos, guerras, credos, familias partidas. No inventa ni cambia nada. Podés fijar una, descartarla o pedir otra. Al volver a una partida o después de avanzar rápido te resume en qué quedó todo.</p>
<p>Con <b>Editar</b>, arriba en la ventana de una persona, un pueblo, un reino o un terreno, cambiás lo que quieras: aptitudes, carácter, bienes, recursos, cargos, régimen, saberes. Cada ciudad tiene además su concejo, sus oficiales, sus arcas y sus ordenanzas en la pestaña Gobierno. En <b>Instituciones</b> está quién integra cada cuerpo (concejo, juzgado, senado, magistraturas, tribunado, escuelas) y en qué edificio se reúne; en <b>Ejército</b>, la cadena de mando de su guarnición.</p>
<p>Un año tiene 12 meses de 10 días. A ×1 pasa en unos 20 segundos; a ×30, en menos de uno si el equipo acompaña.</p>
<footer><button data-act="close">Entendido</button></footer>`;
