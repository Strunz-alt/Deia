import { raceText } from './race';
import { ORNAMENTS, ornamentLock, type Ornament } from '../culture/ornaments';
import { ornamentSprite } from '../render/art/ornaments';
import { unrestParts } from '../politics/revolt';
import { playLock } from '../player/control';
import { partyLock } from '../myth/parties';
import { MYTHS } from '../myth/bestiary';
import { mythSprite } from '../render/art/myths';
import { REGIONS } from '../regions/data';
import { regionLock } from '../regions/place';
import { moveLock, townLock, treatyLock, wedLock, type TownDeed, type Treaty } from '../divine/realm';
import { POWERS, pickPerson } from '../divine/powers';
import { borderLock, folkLock, landLock, ornaments, powerLock, reworkLock } from '../divine/locks';
import { fullName } from '../entities/life';
import { ANIMALS, SPECIES } from '../entities/species';
import { marine, roams } from '../ai/animals';
import { milLock } from '../politics/command';
import type { Layer } from '../render/overlay';
import { GROUND } from '../render/palette';
import type { Pick } from '../render/renderer';
import { animalSprite, buildingSprite } from '../render/sprites';
import type { Command } from '../sim/commands';
import { postLock } from '../sim/edit';
import type { Sim } from '../sim/sim';
import { B, BIOMES } from '../world/biomes';
import { ORE } from '../world/world';
import { iconUrl, raceLook } from './icons';
import { COSMO } from '../culture/cosmos';
import { colonyLock, raiseLock, townFor, type Folk, type Rework } from '../divine/works';
import { BUILDINGS } from '../economy/buildings';
import { HERITAGE, HERITAGES } from '../economy/heritage';
import { kcol } from '../render/palette';
import { canPort } from '../sea/ships';
import type { BuildingType, Heritage } from '../sim/state';

export type Aim = 'reino' | 'ciudad' | 'persona' | /** Un punto del mapa; vale su índice más uno. */ 'lugar';
/** Cómo se construye: lo elige quien juega en la bandeja de Construir. No es parte de la partida. */
export const BUILD = { done: true, lvl: 1, arq: '', cat: 'hogar' };
export const BUILD_CATS: [string, string, BuildingType[]][] = [
  ['hogar', 'Vivienda y campo', ['casa', 'pozo', 'granja', 'corral', 'establo', 'granero', 'almacen', 'deposito', 'campamento']],
  ['oficios', 'Oficios y comercio', ['aserradero', 'horno', 'herreria', 'taller', 'molino', 'mercado', 'aduana', 'gremio', 'puerto', 'astillero', 'taberna', 'casa_avent']],
  ['gobierno', 'Gobierno y justicia', ['ayuntamiento', 'concejo', 'palacio', 'senado', 'tesoreria', 'juzgado', 'tribunal', 'carcel']],
  ['saber', 'Saber, fe y salud', ['templo', 'escuela', 'biblioteca', 'universidad', 'academia', 'esc_derecho', 'esc_magia', 'torre_arcana', 'hospital', 'banos', 'teatro']],
  ['defensa', 'Defensa', ['muralla', 'torre', 'cuartel', 'armeria', 'esc_militar']],
  ['culturas', 'De cada cultura', HERITAGES], ['adornos', 'Adornos', []],
];
export interface Step { aim: Aim; ask: string }
export interface Tool {
  id: string; name: string; /** Rótulo del casillero cuando el nombre no entra. */ tag?: string; desc: string; radius: number;
  /** Se puede pintar arrastrando. */ drag: boolean;
  color: string; icon: () => string; swatch?: string;
  /** Capa que se enciende mientras está en la mano. */ layer?: Layer;
  /** Agarra lo que toca y lo suelta donde termina el arrastre. */ grab?: boolean;
  /** Se usa señalando una cosa tras otra; `run` recibe los ids en ese orden. */
  /** En vez de dar una orden, abre el editor de lo señalado. */ edits?: boolean;
  steps?: Step[]; run?(sim: Sim, ids: number[]): Command | string;
  /** Orden que produce, o un aviso si ahí no se puede. */
  /** Empieza un trazo: la herramienta toma nota de dónde. Devuelve un aviso si ahí no puede empezar. */
  begin?(sim: Sim, x: number, y: number): string;
  /** Figura que acompaña al puntero. */ ghost?(sim: Sim, x: number, y: number): HTMLCanvasElement;
  cast?(sim: Sim, x: number, y: number, r: number, hit: Pick): Command | string;
}
export interface ToolGroup { id: string; name: string; sets: Tool[][] }

const ic = (id: string) => () => iconUrl(id);
const land = (id: 'subir' | 'bajar' | 'bosque' | 'fertil' | 'talar' | 'calor' | 'frio' | 'borrar', name: string, desc: string, radius: number, color: string): Tool => ({ id, name, desc, radius, drag: true, color, icon: ic(id), cast: (s, x, y, r) => landLock(s, id, x, y, r) || { k: 'terreno', x, y, r, op: id } });
const biome = (b: number): Tool => ({ id: 'b' + b, name: BIOMES[b].name, desc: `Transforma el suelo en ${BIOMES[b].name.toLowerCase()}.`, radius: 3, drag: true, color: '#fff6d8', icon: () => '', swatch: GROUND[b][0], cast: (_s, x, y, r) => ({ k: 'terreno', x, y, r, op: 'bioma', b }) });
const ore = (b: number, id: string, name: string): Tool => ({ id: 'm' + b, name, desc: `Siembra un yacimiento de ${name.toLowerCase()} en tierra firme.`, radius: 2, drag: true, color: '#ffd94a', icon: ic('mena_' + id), layer: 'recursos', cast: (s, x, y, r) => (BIOMES[s.w.biome[s.idx(x, y)]].cost >= 99 ? 'Los yacimientos van en tierra firme.' : { k: 'terreno', x, y, r, op: 'mena', b }) });
const SHORT = [B.PLAINS, B.FOREST, B.HILLS, B.MOUNTAIN, B.PEAK, B.DESERT, B.SAVANNA, B.JUNGLE, B.SWAMP, B.TAIGA, B.TUNDRA, B.SNOW, B.BEACH, B.RIVER, B.LAKE, B.SEA, B.DEEP, B.STEPPE, B.COLD, B.OASIS, B.MAGIC, B.CLIFF, B.ASH, B.REEF];

const pact = (op: Treaty, name: string, desc: string, one: string, two: string, color = '#ffe26b'): Tool => ({ id: 't-' + op, name, desc, radius: 0, drag: false, color, icon: ic(op), layer: 'politica', steps: two ? [{ aim: 'reino', ask: one }, { aim: 'reino', ask: two }] : [{ aim: 'reino', ask: one }], run: (s, [a, b]) => treatyLock(s, op, s.king(a), s.king(b)) || { k: 'trato', op, a, b: b ?? 0 } });
const deed = (op: TownDeed, name: string, desc: string, ask: string): Tool => ({ id: 'v-' + op, name, desc, radius: 0, drag: false, color: '#ffe26b', icon: ic(op), layer: 'politica', steps: op === 'ceder' ? [{ aim: 'ciudad', ask }, { aim: 'reino', ask: 'Tocá el reino que la recibe.' }] : [{ aim: 'ciudad', ask }], run: (s, [a, b]) => townLock(s, op, s.sett(a), s.king(b)) || { k: 'villa', op, s: a, r: b } });
const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) + (t.endsWith('.') ? '' : '.') : '');
const who = (id: string, name: string, desc: string, ask: string, run: (s: Sim, id: number) => Command | string): Tool => ({ id, name, desc, radius: 0, drag: false, color: '#ffe26b', icon: ic(id), steps: [{ aim: 'persona', ask }], run: (s, [a]) => run(s, a) });

const adorn = (d: Ornament): Tool => ({ id: 'o-' + d.id, name: d.name, desc: `Adorno ${COSMO[d.cult].adj}. ${d.desc}`, radius: 0, drag: false, color: '#ffe26b', icon: () => ornamentSprite(d.id, d.cult).toDataURL(), ghost: () => ornamentSprite(d.id, d.cult), cast: (s, x, y) => ornamentLock(s, townFor(s, x, y), x, y) || { k: 'adornar', o: d.id, x, y, r: 0 } });
const sweep: Tool = { id: 'o-quitar', name: 'Quitar adornos', tag: 'Quitar', desc: 'Retira los adornos del círculo sin tocar casas ni caminos.', radius: 1, drag: true, color: '#ff7a5c', icon: ic('borrar'), cast: (s, x, y, r) => (ornaments(s, x, y, r) ? { k: 'adornar', o: '', x, y, r } : 'Ahí no hay adornos.') };
const site = (t: BuildingType): Tool => ({
  id: 'e-' + t, name: BUILDINGS[t].name, desc: `${t in HERITAGE ? `Obra ${COSMO[HERITAGE[t as Heritage].cult].adj}. ` : ''}${BUILDINGS[t].desc}`, radius: 0, drag: t === 'casa', color: '#ffe26b', icon: () => buildingSprite(t, 1, 0, kcol(7), 1).toDataURL(),
  ghost: (s, x, y) => { const q = townFor(s, x, y); return buildingSprite(t, t === 'casa' || t === 'muralla' ? BUILD.lvl : 1, q?.sp ?? 0, kcol(s.king(q?.kingdom ?? 0)?.color ?? 7), 1, 0, BUILD.arq || (q && s.culture(q.culture)?.cosmos) || ''); },
  cast: (s, x, y) => raiseLock(s, t, x, y, BUILD.done, BUILD.lvl) || { k: 'alzar', t, x, y, done: BUILD.done, lvl: BUILD.lvl, arq: BUILD.arq },
});
const redo = (op: Rework, name: string, desc: string, icon: string, radius = 1): Tool => ({ id: 'r-' + op, name, desc, radius, drag: true, color: '#8ff0c8', icon: ic(icon), cast: (s, x, y, r) => reworkLock(s, op, x, y, r, BUILD.arq) || { k: 'reformar', op, x, y, r, arq: BUILD.arq } });
const crowd = (op: Folk, name: string, desc: string, icon: string, color = '#8ff0c8'): Tool => ({ id: 'g-' + op, name, desc, radius: 2, drag: false, color, icon: ic(icon), cast: (s, x, y, r) => folkLock(s, op, x, y, r) || { k: 'gentes', op, x, y, r } });
const stock = (op: 'llenar' | 'vaciar' | 'barco' | 'hijos', name: string, desc: string, icon: string, ask: string): Tool => ({ id: 'c-' + op, name, desc, radius: 0, drag: false, color: op === 'vaciar' ? '#ff7a5c' : '#8ff0c8', icon: ic(icon), layer: 'politica', steps: [{ aim: 'ciudad', ask }], run: (s, [a]) => (op === 'barco' && !canPort(s, s.sett(a)!) ? `${s.sett(a)!.name} no tiene costa.` : { k: 'surtir', s: a, op }) });
/** Ampliar una frontera: el trazo empieza en la ciudad que crece. */
const stretch = (): Tool => { let town = 0; return { id: 'l-ampliar', name: 'Ampliar frontera', desc: 'Empezá el trazo dentro de una ciudad y arrastrá: todo lo que pintes pasa a ser suyo, también si era de otra.', radius: 3, drag: true, color: '#ffe26b', icon: ic('ampliar'), layer: 'politica', begin: (s, x, y) => { town = s.sett(s.w.owner[s.idx(x, y)])?.id ?? 0; return town ? '' : 'Empezá el trazo dentro del territorio de una ciudad.'; }, cast: (s, x, y, r) => (town ? borderLock(s, town, x, y, r) || { k: 'lindes', s: town, x, y, r } : 'Empezá el trazo dentro del territorio de una ciudad.') }; };

const myths = (good: boolean): Tool[] => MYTHS.flatMap((d, sp) => (d.good !== good ? [] : [{ id: 'm-' + d.id, name: d.pack[1] > 2 ? d.plural : d.name, desc: `${d.does} ${d.desc}`, radius: 0, drag: false, color: good ? '#8ff0c8' : '#ff7a5c', icon: () => mythSprite(d.id, 0).toDataURL(), cast: (s, x, y) => (s.st.off.includes('criaturas') ? 'Las criaturas fantásticas están apagadas en Reglas.' : !d.fly && BIOMES[s.w.biome[s.idx(x, y)]].cost >= 99 ? 'Necesita tierra firme.' : { k: 'criatura', x, y, sp }) } satisfies Tool]));
export const GROUPS: ToolGroup[] = [
  { id: 'terreno', name: 'Terreno', sets: [
    [land('subir', 'Elevar', 'Levanta el suelo: del mar a la playa, de la llanura a la montaña.', 4, '#fff6d8'), land('bajar', 'Hundir', 'Rebaja el suelo hasta volverlo mar.', 4, '#7fd0f0'), land('bosque', 'Forestar', 'Hace crecer árboles donde el bioma los admite.', 3, '#8fdc6a'), land('talar', 'Talar', 'Quita los árboles.', 3, '#e0b070'),
      land('fertil', 'Fertilizar', 'Mejora el suelo y lo limpia de males.', 4, '#d8f06a'), land('calor', 'Calentar', 'Sube la temperatura del lugar: la nieve cede y avanza el desierto.', 5, '#ff9a6a'), land('frio', 'Enfriar', 'Baja la temperatura del lugar: llegan la taiga, la tundra y la nieve.', 5, '#9adcff'), land('borrar', 'Demoler', 'Quita edificios, caminos y cultivos.', 1, '#ff7a5c')],
    SHORT.map(biome),
    [ore(ORE.STONE, 'piedra', 'Piedra'), ore(ORE.IRON, 'hierro', 'Hierro'), ore(ORE.COAL, 'carbon', 'Carbón'), ore(ORE.GOLD, 'oro_m', 'Oro'), ore(ORE.COPPER, 'cobre', 'Cobre'), ore(ORE.TIN, 'estano', 'Estaño'), ore(ORE.CLAY, 'arcilla', 'Arcilla')]] },
  { id: 'vida', name: 'Vida', sets: [
    SPECIES.map((d, sp): Tool => ({ id: 's' + sp, name: d.plural, desc: `${d.desc} ${raceText(sp)}`, radius: 0, drag: false, color: '#ffe26b', icon: () => raceLook(sp).toDataURL(), cast: (s, x, y) => (BIOMES[s.w.biome[s.idx(x, y)]].cost >= 99 ? 'Necesitan tierra firme.' : { k: 'gente', x, y, sp, n: 14 }) })),
    ANIMALS.map((d, sp): Tool => ({ id: 'a' + sp, name: d.plural, desc: `Suelta una manada. Viven en ${d.biomes.map((b) => BIOMES[b].name.toLowerCase()).join(', ')}.`, radius: 2, drag: false, color: '#ffe26b', icon: () => animalSprite(sp, 0).toDataURL(), cast: (s, x, y) => (!roams(sp, s.w.biome[s.idx(x, y)]) ? (marine(sp) ? 'Viven en el mar.' : 'Necesitan tierra firme.') : { k: 'animal', x, y, sp, n: d.herd }) }))] },
  { id: 'mitos', name: 'Mitos', sets: [
    myths(false), myths(true),
    [who('arcano', 'Don arcano', 'Despierta la magia en una persona. La escuela que siga depende de su carácter: un ambicioso cruel puede caer en la sombra.', 'Tocá a quien va a recibir el don.', (_s, id) => ({ k: 'arcano', id })),
      { id: 'partida', name: 'Llamar aventureros', desc: 'Una ciudad reúne una partida. Cazan monstruos, persiguen nigromantes y exploran ruinas.', radius: 0, drag: false, color: '#ffe26b', icon: ic('aventura'), steps: [{ aim: 'ciudad', ask: 'Tocá la ciudad de donde van a salir.' }], run: (s, [a]) => partyLock(s, s.sett(a)) || { k: 'partida', s: a } }]] },
  { id: 'regiones', name: 'Regiones únicas', sets: [REGIONS.map((d): Tool => ({ id: 'z-' + d.id, name: d.name, desc: `${d.geo} ${d.sway}`, radius: 0, drag: false, color: '#ffe26b', icon: () => mythSprite(d.lord, 0).toDataURL(), cast: (s, x, y) => regionLock(s, d.id, x, y) || { k: 'region', kind: d.id, x, y } }))] },
  { id: 'construir', name: 'Construir', sets: [
    [redo('terminar', 'Terminar obra', 'Las obras abiertas del círculo quedan listas en el acto, sin gastar materiales.', 'terminar'), redo('subir', 'Mejorar', 'Sube de nivel viviendas y murallas, y termina obras.', 'mejorar'), redo('arreglar', 'Reparar', 'Deja como nuevos los edificios dañados.', 'reparar'), redo('estilo', 'Cambiar estilo', 'Rehace la fachada con el estilo elegido abajo o, si está en automático, con el de la cultura del pueblo.', 'estilo'), redo('camino', 'Camino', 'Traza caminos: la gente anda más rápido y las cargas llegan antes.', 'camino', 0), redo('campo', 'Campo de cultivo', 'Rotura la tierra para el pueblo más cercano.', 'campo', 1)],
    ...BUILD_CATS.map(([c, , l]) => (c === 'adornos' ? [sweep, ...ORNAMENTS.map(adorn)] : l.map(site)))] },
  { id: 'urbes', name: 'Ciudades', sets: [
    [{ id: 'l-colonia', name: 'Fundar ciudad', desc: 'Una ciudad funda otra donde vos digas, con catorce colonos de su gente y algo para empezar.', radius: 0, drag: false, color: '#ffe26b', icon: ic('fundar'), layer: 'politica', steps: [{ aim: 'ciudad', ask: 'Tocá la ciudad madre.' }, { aim: 'lugar', ask: 'Ahora tocá dónde fundar.' }], run: (s, [a, b]) => { const i = b - 1, x = i % s.w.w, y = (i / s.w.w) | 0; return colonyLock(s, s.sett(a), x, y) || { k: 'colonia', s: a, x, y }; } },
      stretch(), { id: 'l-nadie', name: 'Tierra de nadie', desc: 'Borra fronteras: nadie podrá reclamar ese suelo hasta que amplíes una ciudad sobre él.', radius: 3, drag: true, color: '#ff7a5c', icon: ic('nadie'), layer: 'politica', cast: (s, x, y, r) => borderLock(s, 0, x, y, r) || { k: 'lindes', s: 0, x, y, r } },
      { id: 'transmitir', name: 'Llevar cultura', desc: 'Una ciudad adopta la cultura de otra: sus leyes, sus armas y su forma de construir.', radius: 0, drag: false, color: '#c9a0f0', icon: ic('cultura'), layer: 'cultura', steps: [{ aim: 'ciudad', ask: 'Tocá la ciudad que enseña.' }, { aim: 'ciudad', ask: 'Ahora tocá la que aprende.' }], run: (s, [a, b]) => (a === b ? 'Hacen falta dos ciudades.' : s.sett(a)!.culture === s.sett(b)!.culture ? 'Ya comparten la misma cultura.' : { k: 'transmitir', a, b }) }],
    [stock('llenar', 'Llenar depósitos', 'Todos los depósitos de la ciudad amanecen llenos.', 'abastecer', 'Tocá la ciudad.'), stock('vaciar', 'Vaciar depósitos', 'De lo guardado queda la décima parte.', 'vaciar', 'Tocá la ciudad.'), stock('hijos', 'Muchos hijos', 'Todas las parejas en edad esperan un hijo al mismo tiempo.', 'hijos', 'Tocá la ciudad.'), stock('barco', 'Regalar barco', 'Un mercante nuevo amarra en su costa.', 'barco', 'Tocá una ciudad con costa.')]] },
  { id: 'reinos', name: 'Reinos', sets: [
    [pact('guerra', 'Declarar guerra', 'Un reino le declara la guerra a otro. Los aliados pueden sumarse.', 'Tocá el reino que ataca.', 'Ahora tocá a su enemigo.', '#ff7a5c'), pact('paz', 'Imponer la paz', 'Termina la guerra entre dos reinos en el acto.', 'Tocá uno de los reinos en guerra.', 'Ahora tocá al otro.', '#8ff0c8'), pact('alianza', 'Alianza', 'Dos reinos quedan aliados y se defienden en la guerra.', 'Tocá el primer reino.', 'Ahora tocá a su aliado.', '#8ff0c8'), pact('romper', 'Romper pactos', 'Deshace la alianza y el pacto comercial entre dos reinos.', 'Tocá el primer reino.', 'Ahora tocá al otro.', '#ff7a5c')],
    [pact('vasallo', 'Vasallaje', 'Un reino jura obediencia a otro: le paga tributo y lo sigue a la guerra.', 'Tocá el reino que será el señor.', 'Ahora tocá al vasallo.'), pact('liberar', 'Liberar vasallo', 'Un vasallo recupera su independencia.', 'Tocá al vasallo.', ''), pact('tributo', 'Tributo', 'Un reino le paga a otro durante diez años.', 'Tocá el reino que cobra.', 'Ahora tocá al que paga.'), pact('comercio', 'Pacto comercial', 'Abre el comercio entre dos reinos.', 'Tocá el primer reino.', 'Ahora tocá al otro.')],
    [pact('amistad', 'Amistad', 'Mejora mucho lo que dos reinos piensan uno del otro.', 'Tocá el primer reino.', 'Ahora tocá al otro.', '#8ff0c8'), pact('rencor', 'Rencor', 'Siembra odio entre dos reinos. La guerra puede llegar sola.', 'Tocá el primer reino.', 'Ahora tocá al otro.', '#ff7a5c')],
    [{ id: 'bandera', name: 'Bandera y color', tag: 'Bandera', desc: 'Cambia el color de un reino, el diseño de su bandera y la figura que lleva.', radius: 0, drag: false, color: '#ffe26b', icon: ic('bandera'), layer: 'politica', edits: true, steps: [{ aim: 'reino', ask: 'Tocá el reino.' }] }, pact('unir', 'Unir reinos', 'Un reino absorbe a otro con todas sus ciudades.', 'Tocá el reino que queda.', 'Ahora tocá al que desaparece.'), deed('ceder', 'Ceder ciudad', 'Pasa una ciudad de un reino a otro sin pelear.', 'Tocá la ciudad.'), deed('independencia', 'Independencia', 'Una ciudad funda su propio reino en paz.', 'Tocá la ciudad que se independiza.'), { id: 'motin', name: 'Revuelta', desc: 'La gente sale a la calle por lo que más le duele y busca a quien culpar.', radius: 0, drag: false, color: '#ff7a5c', icon: ic('golpe'), layer: 'politica', steps: [{ aim: 'ciudad', ask: 'Tocá la ciudad que se subleva.' }], run: (s, [a]) => { const c = s.sett(a)!, k = s.king(c.kingdom); return c.riot ? `En ${c.name} ya hay una revuelta.` : !k ? `${c.name} no tiene gobierno.` : { k: 'agitar', s: a, cause: unrestParts(s, c, k)[0]?.[0] ?? 'mando' }; } }, deed('revuelta', 'Secesión', 'Una ciudad se alza en armas para separarse de su reino, que puede combatirla o dejarla ir.', 'Tocá la ciudad que se separa.'), deed('capital', 'Mudar capital', 'Hace de una ciudad la capital de su reino.', 'Tocá la nueva capital.'),
      { id: 'golpe', name: 'Golpe militar', desc: 'El general se alza contra quien gobierna. Triunfa o cae según a quién siga la tropa.', radius: 0, drag: false, color: '#ff7a5c', icon: ic('golpe'), layer: 'politica', steps: [{ aim: 'reino', ask: 'Tocá el reino.' }], run: (s, [r]) => { const k = s.king(r)!, g = s.person(k.mil.gen); return !g ? `${k.name} no tiene un general que pueda alzarse.` : cap(milLock(s, k, 'golpe', g)) || { k: 'mando', r, op: 'golpe', id: g.id }; } }]] },
  { id: 'personas', name: 'Personas', sets: [
    [who('jugar', 'Jugar', 'Tomás el lugar de una persona: caminás, trabajás, peleás y votás con ella.', 'Tocá a quien querés jugar.', (s, id) => playLock(s, s.person(id)) || { k: 'jugar', id }), { id: 'mano', name: 'Mano', desc: 'Agarrá a una persona o un animal, arrastralo y soltalo donde quieras.', radius: 0, drag: true, grab: true, color: '#ffe26b', icon: ic('mano') }, { id: 'iman', name: 'Imán', desc: 'Junta a todos los que estén en el círculo y los lleva mientras arrastrás.', radius: 4, drag: true, grab: true, color: '#ff7a5c', icon: ic('iman') },
      { id: 'mudar', name: 'Mudar de ciudad', desc: 'Una persona y su familia dejan su ciudad y se van a vivir a otra.', radius: 0, drag: false, color: '#ffe26b', icon: ic('mudar'), layer: 'politica', steps: [{ aim: 'persona', ask: 'Tocá a la persona.' }, { aim: 'ciudad', ask: 'Ahora tocá la ciudad adonde va.' }], run: (s, [a, b]) => moveLock(s, s.person(a), s.sett(b)) || { k: 'mudar', id: a, s: b } }],
    [who('coronar', 'Coronar', 'Pone a una persona al frente de su reino.', 'Tocá a quien va a gobernar.', (s, id) => { const p = s.person(id)!, k = s.kingOf(p); return !k ? `${p.name} no tiene reino.` : cap(postLock(s, 'gobernante', k.id, p)) || { k: 'cargo', post: 'gobernante', at: k.id, id, on: true }; }), who('general', 'Dar el mando', 'Pone a una persona al mando del ejército de su reino.', 'Tocá a quien va a ser general.', (s, id) => { const p = s.person(id)!, k = s.kingOf(p); return !k ? `${p.name} no tiene reino.` : cap(postLock(s, 'general', k.id, p)) || { k: 'cargo', post: 'general', at: k.id, id, on: true }; }),
      { id: 'casar', name: 'Casar', desc: 'Une a dos personas en matrimonio, aunque vivan lejos.', radius: 0, drag: false, color: '#ff9ac0', icon: ic('casar'), steps: [{ aim: 'persona', ask: 'Tocá a la primera persona.' }, { aim: 'persona', ask: 'Ahora tocá a su pareja.' }], run: (s, [a, b]) => wedLock(s, s.person(a), s.person(b)) || { k: 'casar', a, b } },
      who('copiar', 'Duplicar', 'Aparece otra persona igual: misma cara, mismo carácter y mismos saberes.', 'Tocá a quien querés duplicar.', (_s, id) => ({ k: 'copiar', id })),
      { id: 'predicar', name: 'Predicar', desc: 'Lleva el credo de una persona a toda una ciudad.', radius: 0, drag: false, color: '#c9a0f0', icon: ic('predicar'), layer: 'religion', steps: [{ aim: 'persona', ask: 'Tocá a una persona creyente.' }, { aim: 'ciudad', ask: 'Ahora tocá la ciudad que se convierte.' }], run: (s, [a, b]) => { const p = s.person(a)!; return p.religion ? { k: 'predicar', rel: p.religion, s: b } : `${p.name} no sigue ningún credo.`; } }],
    [crowd('joven', 'Rejuvenecer', 'Quienes estén en el círculo vuelven a la flor de la edad, sin dejar de ser mayores que sus hijos.', 'joven'), crowd('viejo', 'Envejecer', 'Diez años de golpe para todos los del círculo.', 'viejo', '#ff7a5c'), crowd('armar', 'Armar', 'Los adultos del círculo reciben armas y armadura de acero.', 'armar'), crowd('entrenar', 'Adiestrar', 'Los adultos del círculo pelean y mandan mejor.', 'entrenar'), crowd('reclutar', 'Reclutar', 'Los adultos del círculo dejan su oficio y pasan a ser soldados de su ciudad.', 'reclutar')]] },
  ...(['don', 'desastre'] as const).map((kind): ToolGroup => ({ id: kind, name: kind === 'don' ? 'Dones' : 'Desastres', sets: [POWERS.filter((p) => p.kind === kind).map((p): Tool => ({
    id: p.id, name: p.name, desc: p.desc, radius: p.radius, drag: p.id === 'lava' || p.id === 'vacio', color: kind === 'don' ? '#8ff0c8' : '#ff7a5c', icon: ic(p.id),
    cast: (s, x, y, r, hit) => { if (p.radius) return powerLock(s, p.id, x, y, r) || { k: 'poder', p: p.id, x, y, r }; const id = hit.kind === 'persona' ? hit.id : pickPerson(s, x, y)?.id; return id ? powerLock(s, p.id, x, y, 0, id) || { k: 'poder', p: p.id, x, y, r: 0, id } : 'Señalá a una persona.'; },
  }))] })),
];
const TAG: Record<string, string> = { s6: 'Silvanos', s7: 'Marinos', bandera: 'Bandera', 'o-quitar': 'Quitar', purificar: 'Purificar', inmortalidad: 'Inmortal', acido: 'Ácido', corrupcion: 'Corromper',
  'z-ancestral': 'Ancestral', 'z-hidra': 'Hidra', 'z-grifos': 'Grifos', 'z-dragon': 'Dragón', 'z-espejismos': 'Espejismos', 'z-volcan': 'Fuego eterno', 'z-abismo': 'Abismo', 'z-titanes': 'Titanes',
  'l-colonia': 'Fundar', 'l-ampliar': 'Ampliar', 'l-nadie': 'De nadie', transmitir: 'Cultura', 'c-llenar': 'Llenar', 'c-vaciar': 'Vaciar', 'c-hijos': 'Hijos', 'c-barco': 'Barco', 'r-terminar': 'Terminar', 'r-estilo': 'Estilo', 'r-campo': 'Campo',
  'e-deposito': 'Depósito', 'e-campamento': 'Campamento', 'e-taller': 'Taller', 'e-molino': 'Molino', 'e-casa_avent': 'Aventura', 'e-gremio': 'Gremios', 'e-concejo': 'Concejo', 'e-tribunal': 'Tribunal', 'e-academia': 'Academia', 'e-esc_derecho': 'Derecho', 'e-esc_magia': 'Magia', 'e-torre_arcana': 'Torre arcana', 'e-banos': 'Baños', 'e-torre': 'Torre', 'e-esc_militar': 'Oficiales', 'e-ayuntamiento': 'Alcaldía', 'e-aserradero': 'Aserrar',
  'e-tablillas': 'Tablillas', 'e-casa_vida': 'Casa de vida', 'e-memorial': 'Memorial', 'e-comedor': 'Comedor', 'e-pozo_esc': 'Baori', 'e-examenes': 'Exámenes', 'e-santuario': 'Santuario', 'e-casa_estudio': 'Estudio', 'e-apadana': 'Apadana', 'e-arboleda': 'Arboleda', 'e-templo_mayor': 'Templo mayor', 'e-templo_sol': 'Templo del Sol', 'e-qollqa': 'Qollqa', 'e-castillo': 'Castillo', 'e-torii': 'Torii', 'e-gran_cupula': 'Gran cúpula', 'e-gran_salon': 'Gran salón', 'e-gran_bazar': 'Bazar', 'm-guardian': 'Guardián', arcano: 'Don', partida: 'Partida',  't-guerra': 'Guerra', 't-paz': 'Paz', 't-romper': 'Romper', 't-liberar': 'Liberar', 't-comercio': 'Comercio', 't-unir': 'Unir', 'v-ceder': 'Ceder', 'v-independencia': 'Secesión', 'v-capital': 'Capital', [`b${B.DEEP}`]: 'Océano', [`b${B.SEA}`]: 'Mar', golpe: 'Golpe', mudar: 'Mudar', general: 'General', atomica: 'Atómica' };
for (const t of GROUPS.flatMap((g) => g.sets.flat())) t.tag = TAG[t.id];
const ALL = new Map(GROUPS.flatMap((g) => g.sets.flat()).map((t) => [t.id, t]));
export const toolById = (id: string) => ALL.get(id) ?? null;

/** Qué señaló el jugador según lo que la herramienta espera; 0 si ahí no hay nada de eso. */
export function aimAt(sim: Sim, aim: Aim, hit: Pick, x: number, y: number): number {
  if (aim === 'lugar') return sim.idx(x, y) + 1;
  if (aim === 'persona') return hit.kind === 'persona' ? hit.id : pickPerson(sim, x, y)?.id ?? 0;
  const town = hit.kind === 'asentamiento' ? hit.id : hit.kind === 'edificio' ? sim.buildings.get(hit.id)?.set ?? 0 : 0, s = sim.sett(town) ?? sim.sett(sim.w.owner[sim.idx(x, y)]);
  if (aim === 'ciudad') { if (s) return s.id; const near = sim.livingSetts().map((q) => [q, Math.hypot(q.x - x, q.y - y)] as const).sort((a, b) => a[1] - b[1])[0]; return near && near[1] < 8 ? near[0].id : 0; }
  return s?.kingdom ?? (hit.kind === 'persona' ? sim.kingOf(sim.person(hit.id)!)?.id ?? 0 : 0);
}
export const aimName = (sim: Sim, aim: Aim, id: number): string => (aim === 'persona' ? (sim.person(id) ? fullName(sim.person(id)!) : '') : aim === 'ciudad' ? sim.sett(id)?.name : sim.king(id)?.name) ?? '';
/** Dónde está lo señalado, para dibujar la flecha hacia el puntero. */
export function aimSpot(sim: Sim, aim: Aim, id: number): { x: number; y: number } | null { if (aim === 'lugar') return { x: (id - 1) % sim.w.w, y: ((id - 1) / sim.w.w) | 0 }; const q = aim === 'persona' ? sim.person(id) : aim === 'ciudad' ? sim.sett(id) : sim.sett(sim.king(id)?.capital ?? 0); return q ? { x: q.x, y: q.y } : null; }
