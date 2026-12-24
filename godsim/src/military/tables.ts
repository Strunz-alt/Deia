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
export interface Role { id: string; name: string; unit: 0 | 1 | 2 | 3; arms: string[]; tech?: string; /** Dónde se la pone: frente, atrás, costado o adelante. */ post: 'linea' | 'atras' | 'ala' | 'van'; /** Raciones por persona y pasos por día frente a lo común. */ eat: number; pace: number; /** Daño que da y recibe frente a lo común. */ hit: number; keep: number; /** Oficio de la tropa que rinde fuera del combate. */ craft?: 'obra' | 'maquina' | 'vista'; desc: string }
const T = (id: string, name: string, unit: Role['unit'], post: Role['post'], arms: string[], desc: string, o: Partial<Role> = {}): Role => ({ id, name, unit, post, arms, desc, eat: 1, pace: 1, hit: 1, keep: 1, ...o });
export const ROLES: Role[] = [
  T('milicia', 'Milicia', 0, 'linea', ['lanza', 'hacha'], 'Vecinos en armas. Pelean por su casa y se quiebran pronto.', { hit: 0.94 }),
  T('pesada', 'Infantería pesada', 0, 'linea', ['espada', 'lanza'], 'Sostiene el frente. Come más y marcha más lento.', { eat: 1.1, pace: 0.94, keep: 0.92 }),
  T('ligera', 'Infantería ligera', 0, 'van', ['lanza', 'daga'], 'Rápida en terreno quebrado. En línea cede ante la pesada.', { eat: 0.95, pace: 1.12, keep: 1.08 }),
  T('lanceros', 'Lanceros', 0, 'linea', ['lanza'], 'Baratos. Paran a los jinetes.'),
  T('espadachines', 'Espadachines', 0, 'linea', ['espada', 'hacha'], 'Rompen una línea que ya perdió el orden.', { tech: 'metalurgia', hit: 1.05 }),
  T('piqueros', 'Piqueros', 0, 'linea', ['pica', 'dori', 'ge'], 'Con el frente cerrado no hay quien se acerque; de costado no pueden girar.', { tech: 'estrategia', pace: 0.9 }),
  T('hostigadores', 'Hostigadores', 1, 'van', ['honda', 'arco'], 'Tiran, se corren y vuelven a tirar.', { eat: 0.95, pace: 1.15, keep: 1.08 }),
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
  T('guardia', 'Guardia de élite', 3, 'linea', ['mandoble', 'espada', 'alabarda'], 'Los mejores. Se guardan para el momento justo.', { tech: 'acero', eat: 1.2, hit: 1.06, keep: 0.94 }),
];
export const ROLE: Record<string, Role> = Object.fromEntries(ROLES.map((r) => [r.id, r]));

export type Plan = 'frente' | 'escalon' | 'flanco' | 'envolver' | 'defensa' | 'hostigar' | 'fingida' | 'embestida' | 'evitar';
export const PLANS: Record<Plan, [string, string]> = {
  frente: ['Avanzar en línea', 'Todo el frente avanza a la vez.'], escalon: ['Orden oblicuo', 'Un ala fuerte golpea primero y la otra se retrasa.'], flanco: ['Atacar por el flanco', 'El centro sujeta mientras una parte rodea.'],
  envolver: ['Rodear', 'Las dos alas cierran por detrás.'], defensa: ['Mantener la posición', 'Se espera al enemigo en buen suelo, con reserva y flancos cubiertos.'], hostigar: ['Hostigar', 'Tirar de lejos y no dejarse alcanzar.'],
  fingida: ['Retirada fingida', 'Ceder terreno para que persigan en desorden y dar la vuelta.'], embestida: ['Embestir', 'Todos a la carga, sin esperar la orden de nadie.'], evitar: ['Retirarse en orden', 'La retaguardia cubre y el resto se va formado.'],
};
/** Formaciones de `FORMS` (entities/gear.ts) por nombre. */
export const F = { linea: 0, muro: 1, cuna: 2, abierto: 3, erizo: 4, columna: 5, cuadro: 6, falange: 7, testudo: 8, escalon: 9, hostigar: 10 } as const;

/** Una doctrina no suma puntos: decide qué tropa se forma, qué formaciones conoce, qué planes prefiere su general y qué costumbres tiene en campaña. */
export interface Doctrine {
  id: string; name: string; desc: string; /** Lo que hay que saber, tener y pagar por soldado para adoptarla. */ tech: string[]; men: number; gold: number; days: number;
  /** Parte de cada clase de tropa, en orden. */ mix: [string, number][]; forms: number[]; plans: Partial<Record<Plan, number>>; /** Parte que se guarda en reserva. */ reserve: number;
  /** La reserva releva a los cansados. */ relief: boolean; /** Campamento cada noche de sitio: 0 no, hasta 3. */ camp: number; road: boolean; /** Cuánto persigue: 0 nada, 1 hasta el final. */ chase: number; /** Techo de disciplina que alcanza entrenando. */ drill: number; /** Sorprende en el monte. */ ambush: number; /** Vencer a quién: la que mejor la enfrenta. */ foil: string[]; cults: string[];
}
export const DOCTRINES: Doctrine[] = [
  { id: 'tribal', name: 'Hueste vecinal', desc: 'Cada barrio pelea junto, con lo que tiene. Sin reserva ni maniobra: una embestida y que decida el coraje.', tech: [], men: 0, gold: 0, days: 0, mix: [['milicia', 0.7], ['hostigadores', 0.3]], forms: [F.linea, F.cuna, F.abierto], plans: { embestida: 0.3, frente: 0.1 }, reserve: 0, relief: false, camp: 0, road: false, chase: 0.8, drill: 45, ambush: 0.25, foil: [], cults: ['germania', 'mexica'] },
  { id: 'legion', name: 'Doctrina legionaria', desc: 'Cohortes flexibles que se relevan, campamento fortificado en cada parada, caminos, puentes y víveres contados. Se adapta en medio del combate.', tech: ['metalurgia', 'construccion'], men: 16, gold: 0.5, days: 300, mix: [['pesada', 0.6], ['hostigadores', 0.12], ['cab_ligera', 0.1], ['ingenieros', 0.09], ['auxiliares', 0.09]], forms: [F.linea, F.muro, F.testudo, F.cuadro, F.cuna, F.columna, F.escalon], plans: { frente: 0.12, defensa: 0.1, flanco: 0.08, escalon: 0.08 }, reserve: 0.34, relief: true, camp: 3, road: true, chase: 0.35, drill: 88, ambush: 0, foil: ['falange', 'hoplita'], cults: ['roma', 'andina', 'otomana'] },
  { id: 'falange', name: 'Falange macedónica', desc: 'Un frente cerrado de picas que clava al enemigo mientras la caballería lo golpea de costado. Pide suelo parejo.', tech: ['estrategia'], men: 16, gold: 0.4, days: 260, mix: [['piqueros', 0.62], ['cab_pesada', 0.12], ['cab_ligera', 0.12], ['hostigadores', 0.14]], forms: [F.falange, F.linea, F.cuna, F.abierto, F.columna], plans: { flanco: 0.25, frente: 0.15 }, reserve: 0.12, relief: false, camp: 1, road: false, chase: 0.5, drill: 80, ambush: 0, foil: ['tribal', 'feudal', 'hoplita'], cults: ['atenas'] },
  { id: 'hoplita', name: 'Falange de hoplitas', desc: 'Ciudadanos con lanza y escudo grande, hombro con hombro y formados por ciudad. Todo se juega en el choque.', tech: ['metalurgia'], men: 10, gold: 0.25, days: 180, mix: [['lanceros', 0.55], ['pesada', 0.3], ['hostigadores', 0.15]], forms: [F.falange, F.muro, F.linea], plans: { frente: 0.28, defensa: 0.12 }, reserve: 0, relief: false, camp: 1, road: false, chase: 0.1, drill: 78, ambush: 0, foil: ['tribal', 'estepa'], cults: ['atenas', 'esparta', 'hebrea'] },
  { id: 'estepa', name: 'Guerra a caballo', desc: 'Jinetes que tiran, huyen, vuelven y persiguen. Nunca aceptan el choque que el otro quiere.', tech: ['equitacion', 'arqueria'], men: 12, gold: 0.7, days: 300, mix: [['cab_arquera', 0.4], ['cab_ligera', 0.25], ['cab_pesada', 0.1], ['arqueros', 0.25]], forms: [F.hostigar, F.abierto, F.cuna, F.columna], plans: { hostigar: 0.3, fingida: 0.25, envolver: 0.15 }, reserve: 0.15, relief: true, camp: 0, road: false, chase: 1, drill: 74, ambush: 0.15, foil: ['falange', 'feudal'], cults: ['persia'] },
  { id: 'feudal', name: 'Mesnada feudal', desc: 'Caballería de los señores, lanzas de los vasallos, arqueros y milicias de las villas. Mucho castillo y mucho sitio; cada señor obedece cuando quiere.', tech: ['fortificacion'], men: 10, gold: 0.35, days: 220, mix: [['cab_pesada', 0.25], ['lanceros', 0.35], ['ballesteros', 0.12], ['arqueros', 0.2], ['zapadores', 0.08]], forms: [F.linea, F.cuna, F.muro, F.erizo, F.columna], plans: { embestida: 0.22, frente: 0.1, defensa: 0.1 }, reserve: 0.1, relief: false, camp: 1, road: false, chase: 0.9, drill: 62, ambush: 0, foil: ['tribal', 'hoplita'], cults: ['japon', 'india'] },
  { id: 'guerrilla', name: 'Guerra irregular', desc: 'Golpear y desaparecer. Emboscadas en el monte, víveres robados y ningún campo de batalla.', tech: [], men: 6, gold: 0.1, days: 150, mix: [['ligera', 0.45], ['hostigadores', 0.4], ['exploradores', 0.15]], forms: [F.abierto, F.hostigar, F.linea], plans: { hostigar: 0.28, fingida: 0.2, evitar: 0.12 }, reserve: 0.1, relief: false, camp: 0, road: false, chase: 0.4, drill: 60, ambush: 0.6, foil: ['legion', 'falange', 'feudal'], cults: ['germania', 'hebrea', 'andina'] },
  { id: 'imperial', name: 'Ejército de armas combinadas', desc: 'Cada arma tiene su cuerpo, su señal y su sitio: ballestas detrás, picas delante, carros o jinetes a los lados.', tech: ['escritura', 'estrategia'], men: 20, gold: 0.6, days: 320, mix: [['lanceros', 0.3], ['espadachines', 0.12], ['ballesteros', 0.13], ['arqueros', 0.17], ['cab_ligera', 0.14], ['artilleria', 0.07], ['guardia', 0.07]], forms: [F.linea, F.erizo, F.cuadro, F.muro, F.abierto, F.columna, F.escalon], plans: { defensa: 0.15, flanco: 0.15, envolver: 0.12 }, reserve: 0.25, relief: true, camp: 2, road: true, chase: 0.5, drill: 82, ambush: 0, foil: ['estepa', 'legion'], cults: ['china', 'otomana', 'persia'] },
  { id: 'carros', name: 'Guerra de carros', desc: 'Los carros rompen el frente en el llano y la infantería entra por el hueco.', tech: ['domesticacion', 'metalurgia'], men: 12, gold: 0.5, days: 240, mix: [['carros', 0.22], ['lanceros', 0.4], ['arqueros', 0.28], ['guardia', 0.1]], forms: [F.linea, F.cuna, F.muro, F.abierto], plans: { frente: 0.15, embestida: 0.12, flanco: 0.1 }, reserve: 0.1, relief: false, camp: 1, road: false, chase: 0.8, drill: 70, ambush: 0, foil: ['tribal', 'hoplita'], cults: ['egipto', 'mesopotamia', 'india', 'china'] },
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
