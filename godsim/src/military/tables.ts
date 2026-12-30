import { F } from './forms';
import { KIN_ROLES } from './kinroles';
/** Tablas de la organización militar: cómo se llama cada escalón en cada cultura, qué clases de tropa hay y qué doctrinas las ordenan. Archivo hoja: no importa nada de la simulación. */
export type Kind = 0 | 1 | 2;
/** Nombres de escuadra, centuria, cohorte y legión, y de quien manda cada una; al final, segundo al mando y portaestandarte. */
export interface Ladder { units: [string, string, string, string]; heads: [string, string, string, string]; aide: string; sign: string; /** Género de los tres nombres de unidad: 1 femenino. */ fem: [0 | 1, 0 | 1, 0 | 1] }
const L = (units: Ladder['units'], heads: Ladder['heads'], aide: string, sign: string, fem: Ladder['fem']): Ladder => ({ units, heads, aide, sign, fem });
export const LADDERS: Record<string, Ladder> = {
  '': L(['escuadra', 'compañía', 'batallón', 'hueste'], ['cabo', 'capitán', 'comandante', 'mariscal'], 'alférez', 'abanderado', [1, 0, 1]),
  roma: L(['contubernio', 'centuria', 'cohorte', 'legión'], ['decano', 'centurión', 'prefecto', 'legado'], 'optio', 'signífero', [1, 1, 1]),
  atenas: L(['fila', 'lochos', 'taxis', 'falange'], ['cabeza de fila', 'locago', 'taxiarca', 'estratego'], 'uragós', 'semeióforo', [0, 1, 1]),
  esparta: L(['enomotia', 'pentecostis', 'lochos', 'mora'], ['enomotarca', 'penteconter', 'locago', 'polemarca'], 'uragós', 'heraldo', [1, 0, 1]),
  egipto: L(['decena', 'compañía', 'hueste', 'división'], ['jefe de diez', 'jefe de compañía', 'jefe de hueste', 'gran jefe de tropa'], 'escriba de la tropa', 'portaestandarte', [1, 1, 1]),
  mesopotamia: L(['decena', 'kisru', 'ala', 'gran hueste'], ['rab eshirti', 'rab kisri', 'shaknu', 'turtanu'], 'ayudante del kisru', 'portador del dios', [0, 1, 1]),
  persia: L(['decena', 'satabam', 'hazarabam', 'baivarabam'], ['datapatis', 'satapatis', 'hazarapatis', 'baivarapatis'], 'segundo del ciento', 'portador del halcón', [0, 0, 0]),
  india: L(['patti', 'gulma', 'gana', 'vahini'], ['pattipala', 'gulmika', 'ganaka', 'senapati'], 'segundo del gulma', 'portador del dhvaja', [0, 0, 0]),
  china: L(['fila de cinco', 'centena', 'batallón', 'cuerpo'], ['jefe de cinco', 'jefe de cien', 'comandante de batallón', 'jefe de cuerpo'], 'segundo de la centena', 'portador del banderín', [1, 0, 0]),
  hebrea: L(['decena', 'centena', 'millar', 'campamento'], ['jefe de diez', 'jefe de cien', 'jefe de mil', 'jefe del campamento'], 'segundo de la centena', 'portador de la enseña', [1, 0, 0]),
  germania: L(['cuña', 'centena', 'estirpe', 'gran mesnada'], ['decano', 'centenario', 'cabeza de estirpe', 'duque'], 'escudero mayor', 'portador del lobo', [1, 1, 1]),
  mexica: L(['cuadrilla', 'pantli', 'escuadrón del calpulli', 'xiquipilli'], ['guerrero mayor', 'jefe del pantli', 'tiachcauh', 'tlacatécatl'], 'segundo del pantli', 'portador de la insignia', [0, 0, 0]),
  andina: L(['chunka', 'pachaka', 'waranqa', 'hunu'], ['chunka kamayuq', 'pachaka kuraka', 'waranqa kuraka', 'hunu kuraka'], 'segundo de la pachaka', 'portador de la unancha', [1, 1, 0]),
  japon: L(['kumi', 'ban', 'sonae', 'gun'], ['kumigashira', 'bangashira', 'jefe del sonae', 'taishō'], 'segundo del ban', 'portador del nobori', [0, 0, 0]),
  otomana: L(['decena', 'bölük', 'orta', 'ocak'], ['onbaşı', 'bölükbaşı', 'çorbacı', 'ağa'], 'segundo del bölük', 'portador del tug', [0, 1, 0]),
};
export const ladder = (cosmos: string): Ladder => LADDERS[cosmos] ?? LADDERS[''];
/** Escala del juego: cada soldado del mapa representa a unos cinco. */
export const SIZE = { squad: 8, cent: 24, coh: 3, leg: 3 };

/** Clase de tropa de una centuria: qué puesto ocupa (`unit` de cada persona), con qué se arma y cuánto cuesta tenerla en campaña. */
export interface Role { id: string; name: string; unit: 0 | 1 | 2 | 3; arms: string[]; tech?: string; /** Dónde se la pone: frente, atrás, costado o adelante. */ post: 'linea' | 'atras' | 'ala' | 'van'; /** Raciones por persona y pasos por día frente a lo común. */ eat: number; pace: number; /** Daño que da y recibe frente a lo común. */ hit: number; keep: number; /** Oficio de la tropa que rinde fuera del combate. */ craft?: 'obra' | 'maquina' | 'vista'; desc: string;
  /** Cuánto aguanta antes de quebrarse frente a lo común, y monedas de más por mes de campaña. */ nerve: number; cost: number; /** Clase común a la que se parece: ocupa su lugar en la doctrina. */ like?: string; /** Razas que la forman por su cuerpo o su costumbre. */ kin?: string[]; /** Otros pueblos la pueden aprender. */ lend?: boolean; /** Los vecinos ya pelean así, sin cuartel. */ folk?: boolean; /** Biomas donde rinde más, y lo que rinde menos afuera. */ land?: number[] }
const T = (id: string, name: string, unit: Role['unit'], post: Role['post'], arms: string[], desc: string, o: Partial<Role> = {}): Role => ({ id, name, unit, post, arms, desc, eat: 1, pace: 1, hit: 1, keep: 1, nerve: 1, cost: 0, ...o });
export const ROLES: Role[] = [
  T('milicia', 'Milicia', 0, 'linea', ['lanza', 'hacha'], 'Vecinos en armas. Pelean por su casa y se quiebran pronto.', { hit: 0.94, nerve: 0.9 }),
  T('pesada', 'Infantería pesada', 0, 'linea', ['espada', 'lanza'], 'Sostiene el frente. Come más y marcha más lento.', { eat: 1.1, pace: 0.94, keep: 0.92 }),
  T('ligera', 'Infantería ligera', 0, 'van', ['lanza', 'daga'], 'Rápida en terreno quebrado. En línea cede ante la pesada.', { eat: 0.95, pace: 1.12, keep: 1.08 }),
  T('lanceros', 'Lanceros', 0, 'linea', ['lanza'], 'Baratos. Paran a los jinetes.'),
  T('espadachines', 'Espadachines', 0, 'linea', ['espada', 'hacha'], 'Rompen una línea que ya perdió el orden.', { tech: 'metalurgia', hit: 1.05 }),
  T('piqueros', 'Piqueros', 0, 'linea', ['pica', 'dori', 'ge'], 'Con el frente cerrado no hay quien se acerque; de costado no pueden girar.', { tech: 'estrategia', pace: 0.9, hit: 1.12 }),
  T('hostigadores', 'Hostigadores', 1, 'van', ['honda', 'arco'], 'Tiran, se corren y vuelven a tirar.', { eat: 0.95, pace: 1.15, keep: 1.08 }),
  T('cazadores', 'Arqueros cazadores', 1, 'atras', ['arco'], 'Gente de monte con el arco de todos los días. Hieren de lejos, pero no saben tirar juntos ni sostener el lugar.', { hit: 0.9, keep: 1.06, pace: 1.08, nerve: 0.92, eat: 0.95 }),
  T('arqueros', 'Arqueros', 1, 'atras', ['arco_recurvo', 'arco'], 'Hieren de lejos mientras tengan flechas.', { tech: 'arqueria' }),
  T('ballesteros', 'Ballesteros', 1, 'atras', ['ballesta'], 'Atraviesan la armadura. Cargan despacio.', { tech: 'ingenieria' }),
  T('cab_ligera', 'Caballería ligera', 2, 'ala', ['lanza'], 'Rodea, persigue y avisa.', { tech: 'equitacion', eat: 1.35, pace: 1.25, craft: 'vista' }),
  T('cab_pesada', 'Caballería pesada', 2, 'ala', ['lanza_cab', 'espada'], 'Una carga suya decide el día, si el suelo la deja.', { tech: 'acero', eat: 1.6, keep: 0.9, hit: 1.1 }),
  T('cab_arquera', 'Arqueros a caballo', 2, 'ala', ['arco_recurvo', 'arco'], 'Tiran al galope y no se dejan alcanzar.', { tech: 'equitacion', eat: 1.4, pace: 1.25 }),
  T('carros', 'Carros de guerra', 2, 'ala', ['lanza', 'arco'], 'Arrollan en el llano. En el monte no sirven.', { tech: 'domesticacion', eat: 1.7, hit: 1.18 }),
  T('exploradores', 'Exploradores', 1, 'van', ['arco', 'honda', 'lanza'], 'Ven antes que nadie. Poca pelea.', { pace: 1.2, craft: 'vista', hit: 0.9 }),
  T('ingenieros', 'Ingenieros', 0, 'atras', ['hacha', 'maza'], 'Levantan campamentos, puentes y caminos el doble de rápido.', { tech: 'ingenieria', craft: 'obra', hit: 0.92 }),
  T('zapadores', 'Zapadores', 0, 'atras', ['maza', 'hacha'], 'Minan la muralla: el sitio avanza más rápido.', { tech: 'fortificacion', craft: 'obra' }),
  T('artilleria', 'Artillería', 0, 'atras', ['daga', 'lanza'], 'Sirve las máquinas: tiran más seguido y mejor.', { tech: 'matematicas', craft: 'maquina', eat: 1.1, pace: 0.85, hit: 0.85 }),
  T('auxiliares', 'Tropas auxiliares', 0, 'van', ['lanza', 'arco'], 'Forasteros que sirven con sus propias armas.', { pace: 1.05 }),
  T('mercenarios', 'Mercenarios', 0, 'linea', ['espada', 'hacha', 'lanza'], 'Pelean bien mientras haya oro.', { hit: 1.06 }),
  T('hacheros', 'Hacheros', 0, 'linea', ['hacha'], 'Parten escudos y puertas. Pegan mucho y se cubren poco.', { hit: 1.1, keep: 1.08, eat: 1.05 }),
  T('escuderos', 'Escuderos', 0, 'linea', ['lanza', 'maza'], 'Escudo grande y nada más: aguantan donde los pongan y tapan a los tiradores.', { hit: 0.88, keep: 0.86, pace: 0.95 }),
  T('honderos', 'Honderos', 1, 'van', ['honda'], 'Baratos y con munición en cualquier arroyo. Poco pueden contra una armadura.', { eat: 0.92, pace: 1.12, hit: 0.94, keep: 1.06 }),
  T('marina', 'Infantería de marina', 0, 'linea', ['hacha', 'lanza', 'daga'], 'Pelea en cubierta y en la playa: el barro y la orilla no la desordenan. Tierra adentro es infantería común.', { tech: 'armada', land: [1, 2, 3, 4, 13], pace: 1.04 }),
  T('real', 'Guardia real', 3, 'linea', ['espada', 'alabarda', 'lanza'], 'Cobra del tesoro y duerme en palacio. Se debe a quien gobierna, no al general.', { eat: 1.15, hit: 1.05, keep: 0.94, nerve: 1.2, cost: 0.02 }),
  T('campeones', 'Campeones', 3, 'van', ['mandoble', 'espada', 'hacha'], 'Los que ya tienen nombre. Pelean adelante de todos y cuando caen se nota.', { eat: 1.15, hit: 1.14, keep: 1.04, nerve: 1.15, cost: 0.012 }),
  T('mesnaderos', 'Mesnaderos', 0, 'linea', ['espada', 'lanza'], 'Los hombres y mujeres de una casa: comen de su mesa y siguen a su señor, aunque el reino mande otra cosa.', { eat: 1.1, hit: 1.04, keep: 0.95, nerve: 1.08 }),
  T('orden', 'Hermanos de armas', 0, 'linea', ['espada', 'maza', 'lanza'], 'Una orden que reza y pelea. La sostiene el diezmo y no se rinde fácil.', { hit: 1.03, keep: 0.96, nerve: 1.2 }),
  T('guardia', 'Guardia de élite', 3, 'linea', ['mandoble', 'espada', 'alabarda'], 'Los mejores. Se guardan para el momento justo.', { tech: 'acero', eat: 1.2, hit: 1.06, keep: 0.94, nerve: 1.1 }),
  ...KIN_ROLES.map((r): Role => ({ eat: 1, pace: 1, hit: 1, keep: 1, nerve: 1, cost: 0, ...r })),
];
export const ROLE: Record<string, Role> = Object.fromEntries(ROLES.map((r) => [r.id, r]));
/** La clase común de una tropa: la propia de un pueblo se cuenta como aquella a la que se parece. */
export const baseRole = (id: string): string => ROLE[id]?.like ?? id;

export type Plan = 'frente' | 'escalon' | 'flanco' | 'envolver' | 'defensa' | 'hostigar' | 'fingida' | 'embestida' | 'evitar' | 'doble' | 'concentrar' | 'profundidad' | 'altura' | 'emboscada' | 'distraer' | 'contraataque' | 'paso';
export const PLANS: Record<Plan, [string, string]> = {
  frente: ['Avanzar en línea', 'Todo el frente avanza a la vez.'], escalon: ['Orden oblicuo', 'Un ala fuerte golpea primero y la otra se retrasa.'], flanco: ['Atacar por el flanco', 'El centro sujeta mientras una parte rodea.'],
  envolver: ['Rodear', 'Las dos alas cierran por detrás.'], defensa: ['Mantener la posición', 'Se espera al enemigo en buen suelo, con reserva y flancos cubiertos.'], hostigar: ['Hostigar', 'Tirar de lejos y no dejarse alcanzar.'],
  fingida: ['Retirada fingida', 'Ceder terreno para que persigan en desorden y dar la vuelta.'], embestida: ['Embestir', 'Todos a la carga, sin esperar la orden de nadie.'], evitar: ['Retirarse en orden', 'La retaguardia cubre y el resto se va formado.'],
  doble: ['Doble envolvimiento', 'El centro cede sin romperse mientras las dos alas se cierran por detrás. Si el centro se quiebra antes, se pierde todo.'], concentrar: ['Concentrar fuerzas', 'Casi todo golpea un solo punto y el resto apenas cubre.'], profundidad: ['Defensa en profundidad', 'Varias líneas: la primera frena, se repliega detrás de la segunda y vuelta a empezar.'],
  altura: ['Tomar la altura', 'Subir a la loma más cercana y obligarlos a pelear cuesta arriba.'], emboscada: ['Emboscar', 'Esconderse en el monte y caerles encima cuando pasen. Si los descubren, quedan mal parados.'], distraer: ['Fijar y distraer', 'Unos pocos hacen ruido de un lado para que el golpe llegue por el otro.'],
  contraataque: ['Esperar y contraatacar', 'Aguantar el primer choque y cargar cuando el otro se canse o se desordene.'], paso: ['Cerrar el paso', 'Plantarse donde el terreno es angosto: ahí el número no sirve.'],
};
/** Lo que pide cada plan para salir como se pensó: capacidad de quien manda, disciplina de la tropa y unidades sueltas. Sin eso se puede ordenar igual, y sale mal. */
export const NEEDS: Partial<Record<Plan, { wit: number; disc: number; units: number }>> = { escalon: { wit: 40, disc: 45, units: 3 }, flanco: { wit: 30, disc: 30, units: 2 }, envolver: { wit: 45, disc: 40, units: 3 }, fingida: { wit: 45, disc: 48, units: 2 }, doble: { wit: 64, disc: 55, units: 4 }, concentrar: { wit: 35, disc: 30, units: 3 }, profundidad: { wit: 50, disc: 48, units: 3 }, altura: { wit: 28, disc: 20, units: 1 }, emboscada: { wit: 32, disc: 25, units: 1 }, distraer: { wit: 50, disc: 40, units: 3 }, contraataque: { wit: 42, disc: 45, units: 2 }, paso: { wit: 30, disc: 25, units: 1 } };
/** Con qué se contesta cada plan enemigo, si se lo reconoce a tiempo. */
export const REPLY: Partial<Record<Plan, Plan[]>> = { flanco: ['contraataque', 'defensa'], envolver: ['concentrar', 'evitar'], doble: ['concentrar', 'evitar'], hostigar: ['envolver', 'embestida'], fingida: ['defensa', 'altura'], embestida: ['contraataque', 'defensa'], concentrar: ['envolver', 'profundidad'], defensa: ['hostigar', 'flanco'], contraataque: ['hostigar', 'fingida'], distraer: ['contraataque', 'concentrar'], escalon: ['flanco', 'concentrar'], frente: ['flanco', 'escalon'], altura: ['hostigar', 'envolver'], profundidad: ['concentrar', 'flanco'], paso: ['hostigar', 'evitar'], emboscada: ['evitar', 'hostigar'] };
export { F };

/** Una doctrina no suma puntos: decide qué tropa se forma, qué formaciones conoce, qué planes prefiere su general y qué costumbres tiene en campaña. */
export interface Doctrine {
  id: string; name: string; desc: string; /** Lo que hay que saber, tener y pagar por soldado para adoptarla. */ tech: string[]; men: number; gold: number; days: number;
  /** Parte de cada clase de tropa, en orden. */ mix: [string, number][]; forms: number[]; plans: Partial<Record<Plan, number>>; /** Parte que se guarda en reserva. */ reserve: number;
  /** La reserva releva a los cansados. */ relief: boolean; /** Campamento cada noche de sitio: 0 no, hasta 3. */ camp: number; road: boolean; /** Cuánto persigue: 0 nada, 1 hasta el final. */ chase: number; /** Techo de disciplina que alcanza entrenando. */ drill: number; /** Sorprende en el monte. */ ambush: number; /** Vencer a quién: la que mejor la enfrenta. */ foil: string[]; cults: string[];
}
export const DOCTRINES: Doctrine[] = [
  { id: 'tribal', name: 'Hueste vecinal', desc: 'Cada barrio pelea junto, con lo que tiene. Sin reserva ni maniobra: una embestida y que decida el coraje.', tech: [], men: 0, gold: 0, days: 0, mix: [['milicia', 0.55], ['hacheros', 0.15], ['hostigadores', 0.2], ['honderos', 0.1]], forms: [F.linea, F.cuna, F.abierto, F.profunda], plans: { embestida: 0.3, frente: 0.1, emboscada: 0.05 }, reserve: 0, relief: false, camp: 0, road: false, chase: 0.8, drill: 45, ambush: 0.25, foil: [], cults: ['germania', 'mexica'] },
  { id: 'legion', name: 'Doctrina legionaria', desc: 'Cohortes flexibles que se relevan, campamento fortificado en cada parada, caminos, puentes y víveres contados. Se adapta en medio del combate.', tech: ['metalurgia', 'construccion'], men: 16, gold: 0.5, days: 300, mix: [['pesada', 0.6], ['hostigadores', 0.12], ['cab_ligera', 0.1], ['ingenieros', 0.09], ['auxiliares', 0.09]], forms: [F.manipular, F.cohortes, F.linea, F.muro, F.testudo, F.cuadro, F.cuna, F.columna, F.escalon], plans: { frente: 0.12, defensa: 0.08, flanco: 0.08, escalon: 0.08, contraataque: 0.06, concentrar: 0.05 }, reserve: 0.34, relief: true, camp: 3, road: true, chase: 0.35, drill: 88, ambush: 0, foil: ['falange', 'hoplita'], cults: ['roma', 'andina', 'otomana'] },
  { id: 'falange', name: 'Falange macedónica', desc: 'Un frente cerrado de picas que clava al enemigo mientras la caballería lo golpea de costado. Pide suelo parejo.', tech: ['estrategia'], men: 16, gold: 0.4, days: 260, mix: [['piqueros', 0.62], ['cab_pesada', 0.12], ['cab_ligera', 0.12], ['hostigadores', 0.14]], forms: [F.picas, F.falange, F.linea, F.cuna, F.carga, F.abierto, F.columna], plans: { flanco: 0.22, frente: 0.12, escalon: 0.08, distraer: 0.05 }, reserve: 0.12, relief: false, camp: 1, road: false, chase: 0.5, drill: 80, ambush: 0, foil: ['tribal', 'feudal', 'hoplita'], cults: ['atenas'] },
  { id: 'hoplita', name: 'Falange de hoplitas', desc: 'Ciudadanos con lanza y escudo grande, hombro con hombro y formados por ciudad. Todo se juega en el choque.', tech: ['metalurgia'], men: 10, gold: 0.25, days: 180, mix: [['lanceros', 0.5], ['pesada', 0.27], ['escuderos', 0.08], ['hostigadores', 0.15]], forms: [F.falange, F.muro, F.linea, F.profunda, F.escalon], plans: { frente: 0.25, defensa: 0.1, paso: 0.12, escalon: 0.05 }, reserve: 0, relief: false, camp: 1, road: false, chase: 0.1, drill: 78, ambush: 0, foil: ['tribal', 'estepa'], cults: ['atenas', 'esparta', 'hebrea'] },
  { id: 'estepa', name: 'Guerra a caballo', desc: 'Jinetes que tiran, huyen, vuelven y persiguen. Nunca aceptan el choque que el otro quiere.', tech: ['equitacion', 'arqueria'], men: 12, gold: 0.7, days: 300, mix: [['cab_arquera', 0.4], ['cab_ligera', 0.25], ['cab_pesada', 0.1], ['arqueros', 0.25]], forms: [F.hostigar, F.abierto, F.cuna, F.carga, F.columna], plans: { hostigar: 0.27, fingida: 0.22, envolver: 0.13, doble: 0.08 }, reserve: 0.15, relief: true, camp: 0, road: false, chase: 1, drill: 74, ambush: 0.15, foil: ['falange', 'feudal'], cults: ['persia'] },
  { id: 'feudal', name: 'Mesnada feudal', desc: 'Caballería de los señores, lanzas de los vasallos, arqueros y milicias de las villas. Mucho castillo y mucho sitio; cada señor obedece cuando quiere.', tech: ['fortificacion'], men: 10, gold: 0.35, days: 220, mix: [['cab_pesada', 0.25], ['lanceros', 0.35], ['ballesteros', 0.12], ['arqueros', 0.2], ['zapadores', 0.08]], forms: [F.linea, F.cuna, F.carga, F.muro, F.erizo, F.columna], plans: { embestida: 0.2, frente: 0.1, defensa: 0.08, altura: 0.08 }, reserve: 0.1, relief: false, camp: 1, road: false, chase: 0.9, drill: 62, ambush: 0, foil: ['tribal', 'hoplita'], cults: ['japon', 'india'] },
  { id: 'guerrilla', name: 'Guerra irregular', desc: 'Golpear y desaparecer. Emboscadas en el monte, víveres robados y ningún campo de batalla.', tech: [], men: 6, gold: 0.1, days: 150, mix: [['ligera', 0.45], ['hostigadores', 0.4], ['exploradores', 0.15]], forms: [F.abierto, F.hostigar, F.linea, F.acecho], plans: { hostigar: 0.25, fingida: 0.15, evitar: 0.12, emboscada: 0.3, paso: 0.08 }, reserve: 0.1, relief: false, camp: 0, road: false, chase: 0.4, drill: 60, ambush: 0.6, foil: ['legion', 'falange', 'feudal'], cults: ['germania', 'hebrea', 'andina'] },
  { id: 'imperial', name: 'Ejército de armas combinadas', desc: 'Cada arma tiene su cuerpo, su señal y su sitio: ballestas detrás, picas delante, carros o jinetes a los lados.', tech: ['escritura', 'estrategia'], men: 20, gold: 0.6, days: 320, mix: [['lanceros', 0.3], ['espadachines', 0.12], ['ballesteros', 0.13], ['arqueros', 0.17], ['cab_ligera', 0.14], ['artilleria', 0.07], ['guardia', 0.07]], forms: [F.linea, F.mixta, F.erizo, F.cuadro, F.muro, F.abierto, F.columna, F.escalon], plans: { defensa: 0.1, flanco: 0.13, envolver: 0.1, profundidad: 0.1, distraer: 0.1, doble: 0.05 }, reserve: 0.25, relief: true, camp: 2, road: true, chase: 0.5, drill: 82, ambush: 0, foil: ['estepa', 'legion'], cults: ['china', 'otomana', 'persia'] },
  { id: 'carros', name: 'Guerra de carros', desc: 'Los carros rompen el frente en el llano y la infantería entra por el hueco.', tech: ['domesticacion', 'metalurgia'], men: 12, gold: 0.5, days: 240, mix: [['carros', 0.22], ['lanceros', 0.4], ['arqueros', 0.28], ['guardia', 0.1]], forms: [F.linea, F.cuna, F.carga, F.mixta, F.muro, F.abierto], plans: { frente: 0.13, embestida: 0.12, flanco: 0.1, concentrar: 0.08 }, reserve: 0.1, relief: false, camp: 1, road: false, chase: 0.8, drill: 70, ambush: 0, foil: ['tribal', 'hoplita'], cults: ['egipto', 'mesopotamia', 'india', 'china'] },
];
export const DOC: Record<string, Doctrine> = Object.fromEntries(DOCTRINES.map((d) => [d.id, d]));

export type OrderKind = 'mantener' | 'avanzar' | 'cargar' | 'flanquear' | 'hostigar' | 'reserva' | 'retirarse' | 'perseguir' | 'reagruparse' | 'huir' | 'reforzar';
export const ORDERS: Record<OrderKind, string> = { mantener: 'mantiene la posición', avanzar: 'avanza', cargar: 'carga', flanquear: 'rodea el flanco', hostigar: 'hostiga', reserva: 'queda en reserva', retirarse: 'se retira en orden', perseguir: 'persigue', reagruparse: 'se reagrupa', huir: 'huye', reforzar: 'acude a reforzar' };
/** Objetivo de la campaña, separado de cómo se pelea cada batalla. */
export type Goal = 'asalto' | 'cerco' | 'correria' | 'corte' | 'campal' | 'socorro';
export const GOALS: Record<Goal, [string, string]> = {
  asalto: ['Tomar la ciudad', 'Marcha directa y asalto.'], cerco: ['Rendirla por hambre', 'Rodea la plaza y espera; pocas bajas y mucho tiempo.'], correria: ['Correría', 'Quema campos, carga con lo que puede y vuelve.'],
  corte: ['Cortar los víveres', 'Se planta en el camino por donde come el ejército enemigo.'], campal: ['Buscar batalla', 'Va contra el ejército enemigo, no contra una ciudad.'], socorro: ['Socorrer una plaza', 'Rompe el cerco de una ciudad propia.'],
};
export type Bent = 'ataque' | 'equilibrio' | 'defensa';
export const BENTS: Record<Bent, [string, string]> = { ataque: ['Ofensiva', 'Sale más gente a campaña y queda menos en las plazas.'], equilibrio: ['Equilibrio', 'Un tercio de la tropa guarda las plazas.'], defensa: ['Defensa', 'Casi toda la tropa se queda; sólo sale si puede ganar.'] };

/** Cómo piensa ganar la guerra un reino. No es un objetivo de una hueste: decide cuánta gente sale, adónde, qué se arriesga y cuándo se negocia. */
export type Way = 'ofensiva' | 'defensiva' | 'desgaste' | 'maniobra' | 'guerrilla' | 'profundidad' | 'arrasada' | 'bloqueo';
export interface WayDef { name: string; desc: string; cost: string; /** Cuánta gente sale frente a lo común, parte que queda en las plazas y cuántas huestes a la vez. */ out: number; stay: number; hosts: number; /** Ganas de salir a tierra ajena si nadie amenaza la propia, 1 lo común. */ raid?: number; /** Objetivos y planes que prefiere. */ goals: Partial<Record<Goal, number>>; plans: Partial<Record<Plan, number>> }
export const WAYS: Record<Way, WayDef> = {
  ofensiva: { name: 'Ofensiva', desc: 'Entrar en su tierra y tomarle las ciudades.', cost: 'Lejos de casa la comida se acaba y las plazas propias quedan flacas.', out: 1.3, stay: 0.6, hosts: 2, goals: { asalto: 0.18, campal: 0.08 }, plans: { frente: 0.04, concentrar: 0.05, flanco: 0.03 } },
  defensiva: { name: 'Defensiva', desc: 'Quedarse en las murallas y salir sólo a romper cercos.', cost: 'El enemigo elige cuándo y dónde, y quema los campos.', out: 0.45, stay: 1.7, hosts: 1, raid: 0.12, goals: { campal: 0.3, asalto: -0.2, cerco: -0.2 }, plans: { defensa: 0.08, altura: 0.06, paso: 0.05, contraataque: 0.05 } },
  desgaste: { name: 'Desgaste', desc: 'Evitar la batalla grande y dejar que el tiempo, el hambre y el sueldo hagan el trabajo.', cost: 'Es larga: cansa también a los propios.', out: 0.85, stay: 1.1, hosts: 1, goals: { cerco: 0.12, corte: 0.2, correria: 0.08 }, plans: { hostigar: 0.08, evitar: 0.05, profundidad: 0.05 } },
  maniobra: { name: 'Maniobra', desc: 'Moverse más rápido, cortarle el camino y pelear donde no quiere.', cost: 'Pide un general capaz y noticias frescas: sin eso, es perderse en el monte.', out: 1.05, stay: 0.9, hosts: 2, goals: { corte: 0.15, campal: 0.15 }, plans: { flanco: 0.07, distraer: 0.06, envolver: 0.05, fingida: 0.03 } },
  guerrilla: { name: 'Guerrillas', desc: 'Partidas chicas que golpean y se esfuman.', cost: 'No toma ciudades ni protege las propias.', out: 0.7, stay: 0.9, hosts: 3, goals: { correria: 0.35, corte: 0.2, asalto: -0.25 }, plans: { emboscada: 0.14, hostigar: 0.1, evitar: 0.05 } },
  profundidad: { name: 'Defensa en profundidad', desc: 'Dejar entrar al enemigo, estirarle los víveres y golpearlo cuando esté lejos de los suyos.', cost: 'Los pueblos de la frontera pagan la espera.', out: 0.7, stay: 1.3, hosts: 1, raid: 0.3, goals: { corte: 0.25, campal: 0.2, asalto: -0.1 }, plans: { profundidad: 0.1, contraataque: 0.07 } },
  arrasada: { name: 'Tierra arrasada', desc: 'Quemar los propios campos para que el invasor no tenga qué comer.', cost: 'El hambre y la bronca quedan en casa.', out: 0.55, stay: 1.4, hosts: 1, raid: 0.12, goals: { corte: 0.3 }, plans: { evitar: 0.12, hostigar: 0.08 } },
  bloqueo: { name: 'Bloqueo y asedio', desc: 'Cerrarle los puertos y los caminos y esperar que abra las puertas.', cost: 'Cuesta meses de víveres y las fiebres del campamento no distinguen bandos.', out: 1.1, stay: 0.9, hosts: 1, goals: { cerco: 0.35, corte: 0.08 }, plans: { defensa: 0.06, contraataque: 0.04 } },
};
