import type { Job } from '../sim/state';

/** Lo que un pueblo hace de verdad, medido de 0 a 1 una vez por año. */
export type Deed = 'campo' | 'templo' | 'saber' | 'comercio' | 'armas' | 'foro' | 'juicio' | 'ley' | 'obra' | 'orden' | 'igual';
export const DEEDS: Record<Deed, string> = {
  campo: 'Graneros llenos', templo: 'Templos y fieles', saber: 'Escuelas y gente que estudia', comercio: 'Comerciantes y mercados', armas: 'Gente de armas', foro: 'Participación en asambleas y concejos',
  juicio: 'Delitos resueltos', ley: 'Leyes escritas', obra: 'Edificios en pie', orden: 'Estabilidad del reino', igual: 'Bienes repartidos',
};
/** Tierra donde nace una cultura: cada dato va de 0 a 1. */
export interface Land { mar: number; rio: number; llano: number; bosque: number; monte: number; seco: number; frio: number; calor: number }
/**
 * Cosmovisión: cómo entiende el mundo un pueblo. Decide qué lo hace crecer, qué oficios le salen mejor,
 * con qué arma pelea y qué leyes inventa. Los nombres son los de las civilizaciones que las inspiran.
 */
export interface Cosmos {
  id: string; name: string; adj: string; icon: string; view: string; /** Cómo juzga. */ court: string;
  /** Afinidad con la tierra natal y con cada especie (humano, elfo, enano, orco). */ land: Partial<Land>; sp: [number, number, number, number];
  /** Qué hazañas la hacen madurar, y cuánto. */ grows: Partial<Record<Deed, number>>;
  /** Oficios en que rinde más cuando madura. */ gift: Partial<Record<Job, number>>;
  /** Valor que adopta al madurar. */ value: string; arm: string; laws: [string, string]; /** Leyes del catálogo común a las que se inclina. */ lean: Record<string, number>;
}
/** Edad a la que se alcanza cada etapa. */
export const RIPE = { arma: 30, ley: 55, apogeo: 80 } as const;
export const STAGES: [number, string][] = [[80, 'Apogeo'], [55, 'Madura'], [30, 'En ascenso'], [0, 'Naciente']];
export const stageOf = (ripe: number): string => STAGES.find(([n]) => ripe >= n)![1];

export const COSMOS: readonly Cosmos[] = [
  { id: 'mesopotamia', name: 'Mesopotámica', adj: 'mesopotámica', icon: 'ladrillos', view: 'Los dioses fundaron las ciudades y prestan el cetro a un rey, que debe escribir la justicia en piedra para que el fuerte no oprima al débil.', court: 'La pena sale de una tarifa escrita, y cambia según el rango de quien ofende y de quien sufre.',
    land: { rio: 1, llano: 0.6, calor: 0.3 }, sp: [0.3, 0, 0.2, 0], grows: { ley: 3, campo: 2, templo: 1 }, gift: { agricultor: 0.1, 'albañil': 0.08, funcionario: 0.1 }, value: 'agraria', arm: 'hacha_pico', laws: ['tarifa_rango', 'edicto_deudas'], lean: { talion: 8, publicidad: 7, contr_escritos: 6, codificacion: 6, reserva_grano: 4 } },
  { id: 'egipto', name: 'Egipcia', adj: 'egipcia', icon: 'pala', view: 'El mundo se sostiene mientras se cumpla la Maat: verdad, medida y equilibrio. Quien gobierna responde por el orden del río, de las cosechas y de los muertos.', court: 'Un consejo de notables ancianos escucha a las partes y busca restablecer el equilibrio.',
    land: { rio: 0.8, seco: 0.8, calor: 0.6 }, sp: [0.2, 0.1, 0, 0], grows: { campo: 3, obra: 2, templo: 2 }, gift: { agricultor: 0.1, 'albañil': 0.12, 'médico': 0.1 }, value: 'agraria', arm: 'jopesh', laws: ['nilometro', 'kenbet'], lean: { reserva_grano: 9, tes_central: 6, prop_estatal: 4, del_sacros: 5, archivo: 5, ec_obras: 5 } },
  { id: 'atenas', name: 'Ateniense', adj: 'ateniense', icon: 'asamblea', view: 'La ciudad es de quienes hablan en la plaza. La razón ordena el mundo y ninguna persona vale tanto como para estar por encima de las demás.', court: 'Quince ciudadanos sorteados el mismo día votan sin deliberar: no hay a quién sobornar.',
    land: { mar: 1, monte: 0.4 }, sp: [0.3, 0.3, 0, 0], grows: { foro: 3, saber: 2, comercio: 1 }, gift: { 'filósofo': 0.12, comerciante: 0.08, artesano: 0.1, investigador: 0.08 }, value: 'erudita', arm: 'dori', laws: ['heliea', 'ostracismo'], lean: { asamblea: 9, publicidad: 6, juicio_publico: 5, mandato: 6, ciud_restr: 3, catedra_libre: 6 } },
  { id: 'esparta', name: 'Espartana', adj: 'espartana', icon: 'cuartel', view: 'Cada persona nace para la ciudad. La austeridad y la disciplina son más fuertes que cualquier muralla, y ni los reyes escapan a la ley de los antepasados.', court: 'Los éforos vigilan a todos, incluida la corona.',
    land: { monte: 0.7, llano: 0.3 }, sp: [0.2, 0, 0.2, 0.7], grows: { armas: 4, orden: 1, igual: 1 }, gift: { soldado: 0.12, guardia: 0.12, cazador: 0.08 }, value: 'guerrera', arm: 'xifos', laws: ['agoge', 'eforos'], lean: { serv_militar: 9, f_militar: 6, extranjeria: 5, consejo_ancianos: 5, int_prohib: 4, privilegios: 2 } },
  { id: 'roma', name: 'Romana', adj: 'romana', icon: 'normas', view: 'El derecho es el arte de dar a cada uno lo suyo. Los dioses cumplen los pactos que se pronuncian bien, y las personas también deben hacerlo.', court: 'El pretor fija en un edicto cómo juzgará: los pleitos duran menos y se resuelven igual.',
    land: { llano: 0.6, mar: 0.4, monte: 0.3 }, sp: [0.4, 0, 0.1, 0], grows: { ley: 3, juicio: 2, armas: 1, obra: 1 }, gift: { jurista: 0.15, 'albañil': 0.1, soldado: 0.06, juez: 0.1 }, value: 'artesana', arm: 'gladio', laws: ['pretor', 'clientela'], lean: { senado: 7, magistraturas: 7, tribunado: 4, contratos_lib: 6, prop_privada: 6, aut_paterna: 5, Codificación: 4, mant_caminos: 5 } },
  { id: 'india', name: 'Índica', adj: 'índica', icon: 'bendecir', view: 'Todo lo que existe tiene su dharma, el deber que lo sostiene. El rey empuña el castigo como un bastón: si no lo usa reina el pez grande, y si abusa lo destruye.', court: 'Las faltas se pagan con multas escalonadas, más altas cuanto más alto está quien ofende.',
    land: { calor: 0.9, bosque: 0.5, rio: 0.4 }, sp: [0.2, 0.3, 0, 0], grows: { templo: 3, saber: 2, orden: 1 }, gift: { artesano: 0.1, sacerdote: 0.1, 'médico': 0.1 }, value: 'contemplativa', arm: 'gada', laws: ['oficio_cuna', 'danda'], lean: { estamental: 5, multa: 8, criat_proteg: 5, veda: 5, deberes_rel: 4, pesos: 4 } },
  { id: 'china', name: 'China', adj: 'china', icon: 'estudio', view: 'El Cielo da su mandato a quien gobierna bien y lo retira con hambre y desorden. La armonía viene de los ritos; donde faltan, de leyes claras e iguales para todos.', court: 'Cada grupo de cinco familias responde por los suyos: casi nada queda oculto.',
    land: { rio: 0.6, llano: 0.7, bosque: 0.2 }, sp: [0.3, 0, 0.1, 0], grows: { saber: 3, orden: 2, campo: 1 }, gift: { funcionario: 0.15, investigador: 0.1, artesano: 0.08 }, value: 'erudita', arm: 'ge', laws: ['grupos_cinco', 'examenes'], lean: { carrera_adm: 9, archivo: 6, codificacion: 6, corporales: 4, instruccion: 6, tes_central: 5, igualdad: 2 } },
  { id: 'hebrea', name: 'Hebrea', adj: 'hebrea', icon: 'carta', view: 'Un pueblo entero selló una alianza y recibió la ley para todos, también para el rey. La tierra es prestada: hay que dejar parte a quien no tiene y descansar.', court: 'Nadie recibe una pena grave por la palabra de una sola persona.',
    land: { seco: 0.8, monte: 0.5 }, sp: [0.3, 0.1, 0.1, 0], grows: { templo: 2, igual: 2, juicio: 2 }, gift: { pastor: 0.12, sacerdote: 0.08, jurista: 0.1 }, value: 'contemplativa', arm: 'honda', laws: ['dos_testigos', 'espigueo'], lean: { jubileo: 10, descanso: 9, int_prohib: 7, barbecho: 6, manumision: 6, hospitalidad: 5, limite_const: 4 } },
  { id: 'persia', name: 'Persa', adj: 'persa', icon: 'comercio', view: 'La verdad y la mentira pelean en el mundo y cada cual elige. Quien reina sobre muchos pueblos los gobierna mejor si respeta sus dioses y sus leyes.', court: 'Los jueces reales aplican a cada pueblo su propia ley.',
    land: { seco: 0.7, monte: 0.4, llano: 0.4 }, sp: [0.3, 0, 0, 0.2], grows: { orden: 2, comercio: 2, obra: 1, armas: 1 }, gift: { comerciante: 0.1, soldado: 0.06, funcionario: 0.08 }, value: 'mercantil', arm: 'arco_recurvo', laws: ['ley_pueblos', 'postas'], lean: { tolerancia: 10, gob_prov: 7, provincia: 6, autonomia: 6, caminos_mil: 5, moneda_oficial: 5, embajadas: 4 } },
  { id: 'germania', name: 'Germánica', adj: 'germánica', icon: 'talar', view: 'El destino está tejido y sólo queda la honra. La ley no la escribe nadie: la recuerdan los hombres y mujeres libres reunidos al aire libre.', court: 'La muerte se paga entre familias con el precio de sangre, y así se corta la venganza.',
    land: { bosque: 1, frio: 0.9 }, sp: [0.2, 0.2, 0.3, 0.3], grows: { foro: 2, armas: 2, igual: 1 }, gift: { 'leñador': 0.12, cazador: 0.1, herrero: 0.1 }, value: 'guerrera', arm: 'francisca', laws: ['wergeld', 'thing'], lean: { composicion: 7, asamblea: 5, prop_comunal: 5, combate: 5, ordalia: 4, hospitalidad: 4, botin: 4 } },
  { id: 'mexica', name: 'Mexica', adj: 'mexica', icon: 'rayo', view: 'Los dioses se sacrificaron para que el sol ande y la gente les debe la vida. Por eso se pelea y se siembra, y por eso se exige más a quien más recibió.', court: 'Quien es noble o tiene un cargo recibe el doble de castigo por la misma falta.',
    land: { calor: 0.8, bosque: 0.4, monte: 0.4 }, sp: [0.1, 0, 0, 0.6], grows: { armas: 2, templo: 2, comercio: 1, orden: 1 }, gift: { agricultor: 0.08, soldado: 0.08, comerciante: 0.08 }, value: 'belicosa', arm: 'macuahuitl', laws: ['rigor_nobles', 'guerra_florida'], lean: { del_sacros: 6, instruccion: 7, tributo_somet: 7, pena_muerte: 4, resp_judicial: 5, prop_comunal: 4 } },
  { id: 'andina', name: 'Andina', adj: 'andina', icon: 'montana', view: 'Todo es recíproco: la tierra da si se le da, y nadie levanta solo su techo. El trabajo es la única riqueza y se devuelve con trabajo.', court: 'Robar, mentir y holgazanear son las tres faltas; se juzgan ante la comunidad.',
    land: { monte: 1, frio: 0.4 }, sp: [0.1, 0, 0.8, 0], grows: { obra: 3, campo: 2, igual: 2 }, gift: { 'albañil': 0.14, minero: 0.08, pastor: 0.08 }, value: 'artesana', arm: 'chaska', laws: ['mita', 'ayni'], lean: { trab_comun: 8, reserva_grano: 8, prop_comunal: 7, corvea: 5, ec_plan: 5, mant_caminos: 6 } },
];
export const COSMO: Record<string, Cosmos> = Object.fromEntries(COSMOS.map((c) => [c.id, c]));
