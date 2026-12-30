import { PEOPLE } from '../culture/peoples';
import { R } from '../sim/state';
import { raceArms, raceSuits } from './racearms';

/**
 * Catálogo de armas y armaduras: sólo datos. Quién las lleva y cuánto pesan en una pelea está en `gear.ts`.
 * Cada cultura tiene al menos cinco armas y tres armaduras propias, hechas con lo que da su tierra.
 */
export type Fam = 'espada' | 'hacha' | 'lanza' | 'asta' | 'arco' | 'ballesta' | 'daga' | 'martillo' | 'maza' | 'honda' | 'jabalina';
export type Blow = 'corte' | 'punta' | 'golpe' | 'tiro';
/** Para quién es: fila, segunda fila, tiradores, jinetes, tropa de elite y oficiales, o el cinto (segunda arma). */
export type Duty = 'linea' | 'asta' | 'tiro' | 'jinete' | 'elite' | 'cinto';
export type Cost = [number, number][];
export const FAMS: Record<Fam, string> = { espada: 'Espada', hacha: 'Hacha', lanza: 'Lanza', asta: 'Arma de asta', arco: 'Arco', ballesta: 'Ballesta', daga: 'Daga', martillo: 'Martillo de guerra', maza: 'Contundente', honda: 'Honda', jabalina: 'Arrojadiza' };
export const BLOWS: Record<Blow, string> = { corte: 'filo', punta: 'punta', golpe: 'golpe', tiro: 'proyectil' };

export interface ArmDef {
  id: string; name: string; fem?: boolean; dmg: number; reach: number; /** Pasos de espera extra entre golpes. */ slow: number; /** No deja mano para el escudo. */ two?: boolean;
  /** Daño extra contra jinetes, contra armadura (parte que ignora) y probabilidad de romper el escudo. */ cav: number; pierce: number; split: number;
  /** Suma a la probabilidad de acertar. */ acc: number; /** Kilos. */ wt: number; /** Cuánto aguanta: 1 es lo común. */ dur: number; /** Materiales: `WEAPONS` son piezas de metal ya forjadas en la herrería. */ cost: Cost;
  fam: Fam; kind: Blow; duty: Duty; /** Si no es de metal, de qué está hecha. */ mat?: string; tech?: string; /** Cosmovisión que la inventó: sólo la usa su gente y quien la aprenda de ella. */ cult?: string; /** Raza que la hace: la comparten todas sus culturas (racearms.ts). */ race?: string; desc: string;
}
const W = R.WEAPONS, PL = R.PLANKS, ST = R.STONE, LE = R.LEATHER, WO = R.WOOL, CL = R.CLOTH, AR = R.ARMOR;
type Base = Pick<ArmDef, 'kind' | 'acc' | 'wt' | 'dur' | 'cost' | 'reach' | 'duty' | 'dmg'> & { two?: boolean };
/** Punto de partida de cada familia: cada arma parte de acá y se aparta en lo que la hace distinta. */
const BASE: Record<Fam, Base> = {
  espada: { kind: 'corte', acc: 0.03, wt: 1.3, dur: 1, cost: [[W, 1]], reach: 1, duty: 'linea', dmg: 1.1 }, hacha: { kind: 'corte', acc: -0.01, wt: 1.9, dur: 1.1, cost: [[W, 1]], reach: 1, duty: 'linea', dmg: 1.14 },
  lanza: { kind: 'punta', acc: 0.03, wt: 1.8, dur: 0.85, cost: [[W, 1]], reach: 1, duty: 'linea', dmg: 0.98 }, asta: { kind: 'punta', acc: 0, wt: 3, dur: 0.85, cost: [[W, 1]], reach: 2, duty: 'asta', dmg: 1.05, two: true },
  arco: { kind: 'tiro', acc: 0, wt: 0.9, dur: 0.8, cost: [[PL, 1], [LE, 0.4]], reach: 6, duty: 'tiro', dmg: 0.75, two: true }, ballesta: { kind: 'tiro', acc: 0.05, wt: 4.5, dur: 0.9, cost: [[W, 1], [PL, 1]], reach: 7, duty: 'tiro', dmg: 1.1, two: true },
  daga: { kind: 'punta', acc: 0.06, wt: 0.5, dur: 1.1, cost: [[W, 0.5]], reach: 1, duty: 'cinto', dmg: 0.78 }, martillo: { kind: 'golpe', acc: -0.04, wt: 3.4, dur: 1.5, cost: [[W, 1.3], [PL, 0.4]], reach: 1, duty: 'elite', dmg: 1.28, two: true },
  maza: { kind: 'golpe', acc: 0, wt: 2, dur: 1.6, cost: [[W, 1]], reach: 1, duty: 'linea', dmg: 1 }, honda: { kind: 'golpe', acc: -0.02, wt: 0.3, dur: 0.9, cost: [[LE, 0.4]], reach: 5, duty: 'tiro', dmg: 0.7 },
  jabalina: { kind: 'tiro', acc: -0.02, wt: 1.2, dur: 0.6, cost: [[W, 0.6], [PL, 0.4]], reach: 4, duty: 'tiro', dmg: 0.95 },
};
const N = (id: string, name: string, fam: Fam, desc: string, o: Partial<ArmDef> = {}): ArmDef => ({ id, name, fam, slow: 0, cav: 0, pierce: 0, split: 0, ...BASE[fam], desc, ...o });
const F = { fem: true } as const, ONE = { two: undefined } as const, TWO = { two: true } as const;

/** El orden es el índice que guarda `Person.arm`: lo nuevo se agrega siempre al final. `Person.weapon` dice el material (0 madera, 1 hierro, 2 acero). */
export const ARMS: ArmDef[] = [
  N('garrote', 'Garrote', 'maza', 'Lo que hay a mano cuando el pueblo no tiene armas en su depósito.', { cost: [], dur: 0.7, wt: 1.5, mat: 'madera' }),
  N('lanza', 'Lanza', 'lanza', 'Barata y fácil de usar. Frena a los jinetes.', { ...F, cav: 0.35, pierce: 0.05 }),
  N('espada', 'Espada', 'espada', 'Equilibrada: el arma de quien ya sabe pelear.', { ...F, tech: 'metalurgia' }),
  N('hacha', 'Hacha de guerra', 'hacha', 'Parte escudos.', { ...F, dmg: 1.16, pierce: 0.1, split: 0.22 }),
  N('maza', 'Maza', 'maza', 'Abolla la armadura: más de la mitad de su protección no sirve contra ella.', { ...F, dmg: 0.98, pierce: 0.6, split: 0.05, tech: 'metalurgia' }),
  N('daga', 'Daga', 'daga', 'Rápida y fácil de esconder. Duplica el daño por sorpresa.', { ...F, slow: -1, cav: -0.2, pierce: 0.2 }),
  N('pica', 'Pica', 'asta', 'Larga: golpea desde la segunda fila y detiene una carga.', { ...F, dmg: 1, slow: 1, cav: 0.9, pierce: 0.1, wt: 4, tech: 'estrategia' }),
  N('alabarda', 'Alabarda', 'asta', 'Hacha y pica en un mismo mango. Pide las dos manos.', { ...F, dmg: 1.34, slow: 1, cav: 0.45, pierce: 0.3, split: 0.12, duty: 'elite', kind: 'corte', tech: 'acero' }),
  N('arco', 'Arco', 'arco', 'Hiere de lejos. Los escudos lo detienen.', { tech: 'arqueria', mat: 'madera' }),
  N('ballesta', 'Ballesta', 'ballesta', 'Atraviesa la armadura, pero tarda en cargarse.', { ...F, dmg: 1.2, slow: 3, cav: 0.1, pierce: 0.55, tech: 'ingenieria' }),
  N('lanza_cab', 'Lanza de caballería', 'lanza', 'Demoledora en la carga: el primer golpe de cada combate vale el doble.', { ...F, dmg: 1.05, cav: 0.1, pierce: 0.25, split: 0.05, wt: 2.6, duty: 'jinete', tech: 'equitacion' }),
  N('baston', 'Bastón arcano', 'maza', 'Poca cosa como garrote. En manos de un hechicero encauza el maná.', { ...TWO, dmg: 0.7, cost: [], mat: 'madera' }),
  N('hacha_pico', 'Hacha de pico', 'hacha', 'Hoja angosta con tubo para el mango: atraviesa cascos y corazas.', { ...F, dmg: 1.08, pierce: 0.45, split: 0.08, kind: 'punta', cult: 'mesopotamia' }),
  N('jopesh', 'Jopesh', 'espada', 'Espada curva como una hoz. Engancha el escudo y lo arranca.', { dmg: 1.12, split: 0.28, acc: 0, cult: 'egipto' }),
  N('dori', 'Dori', 'asta', 'Lanza larga de una mano: golpea desde la segunda fila sin soltar el escudo.', { ...ONE, dmg: 0.94, slow: 1, cav: 0.55, pierce: 0.1, wt: 2, duty: 'linea', cult: 'atenas' }),
  N('xifos', 'Xifos', 'espada', 'Hoja muy corta para pelear pegado al enemigo. Golpea más seguido que nadie.', { dmg: 0.94, slow: -1, pierce: 0.12, wt: 0.9, cult: 'esparta' }),
  N('gladio', 'Gladio', 'espada', 'Espada corta de estocada: entra por los huecos de la armadura.', { dmg: 1.08, pierce: 0.32, split: 0.05, kind: 'punta', acc: 0.05, wt: 1, cult: 'roma' }),
  N('gada', 'Gada', 'maza', 'Maza de cabeza esférica, pesada y lenta. Casi ninguna armadura la detiene.', { ...F, dmg: 1.4, slow: 1, pierce: 0.6, split: 0.12, wt: 4, acc: -0.04, cult: 'india' }),
  N('ge', 'Ge', 'asta', 'Hoja en ángulo sobre un asta larga: descabalga jinetes desde la segunda fila.', { dmg: 1.22, slow: 1, cav: 0.75, pierce: 0.15, duty: 'linea', kind: 'corte', cult: 'china' }),
  N('honda', 'Honda', 'honda', 'Lanza piedras que aturden a través del casco y deja una mano para el escudo.', { ...F, dmg: 0.72, reach: 6, pierce: 0.25, mat: 'cuero', cult: 'hebrea' }),
  N('arco_recurvo', 'Arco recurvo', 'arco', 'De cuerno y tendón: tira más lejos y más fuerte que cualquier otro arco.', { dmg: 0.84, reach: 8, cav: 0.1, pierce: 0.1, cost: [[PL, 1], [LE, 1]], mat: 'cuerno y tendón', cult: 'persia' }),
  N('francisca', 'Francisca', 'hacha', 'Hacha de cabeza curva. Destroza escudos casi golpe por medio.', { ...F, dmg: 1.12, pierce: 0.05, split: 0.45, wt: 1.4, cult: 'germania' }),
  N('macuahuitl', 'Macuahuitl', 'espada', 'Madera con filos de obsidiana. Corta como nada la carne y se quiebra contra el metal.', { dmg: 1.42, cav: 0.3, pierce: -0.3, split: 0.05, acc: 0, wt: 2.2, dur: 0.6, cost: [[PL, 1], [ST, 1]], mat: 'madera y obsidiana', cult: 'mexica' }),
  N('chaska', 'Maza estrellada', 'maza', 'Cabeza de puntas en estrella sobre un mango corto. Abolla y parte.', { ...F, dmg: 1.1, cav: 0.1, pierce: 0.5, split: 0.15, cult: 'andina' }),
  N('tachi', 'Tachi', 'espada', 'Sable largo y curvo, forjado capa sobre capa. El corte más limpio que existe.', { dmg: 1.34, cav: 0.15, pierce: -0.1, dur: 0.85, cult: 'japon' }),
  N('yatagan', 'Yatagán', 'espada', 'Hoja corta de doble curva, sin guarda: pega primero y vuelve a pegar.', { dmg: 1.06, slow: -1, pierce: 0.05, wt: 0.9, cult: 'otomana' }),
  N('mandoble', 'Espada larga', 'espada', 'Hoja de metro y medio a dos manos. Barre y mantiene lejos.', { ...F, ...TWO, dmg: 1.38, slow: 1, cav: 0.1, pierce: 0.12, split: 0.08, wt: 2.8, duty: 'elite', tech: 'acero' }),
  N('martillo', 'Martillo de guerra', 'martillo', 'Pico de un lado y cabeza del otro: la armadura no alcanza.', { dmg: 1.3, slow: 1, cav: 0.1, pierce: 0.7, split: 0.18, tech: 'acero' }),
  // ------------------------------------------------------------ mesopotamia
  N('lanza_sumer', 'Lanza de bronce', 'asta', 'La de la falange más antigua: larga, con hoja de hombros anchos que no se atasca.', { ...F, dmg: 1.06, cav: 0.6, pierce: 0.12, slow: 1, cult: 'mesopotamia' }),
  N('maza_piedra', 'Maza de piedra pulida', 'maza', 'Cabeza de piedra en pera sobre un mango de tamarisco. No pide un gramo de metal.', { ...F, dmg: 0.94, pierce: 0.42, wt: 2.4, dur: 1, cost: [[ST, 1], [PL, 0.4]], mat: 'piedra', cult: 'mesopotamia' }),
  N('sapara', 'Sapara', 'espada', 'Sable de bronce de corte largo y poca punta, orgullo de los reyes de Asur.', { ...F, dmg: 1.22, pierce: -0.08, split: 0.12, duty: 'elite', cult: 'mesopotamia' }),
  N('arco_sitio', 'Arco de sitio', 'arco', 'Se tira de a dos, uno con el pavés: lento, preciso y hecho para barrer almenas.', { dmg: 0.88, reach: 7, slow: 1, acc: 0.07, cost: [[PL, 1.4], [LE, 0.5]], mat: 'madera', tech: 'arqueria', cult: 'mesopotamia' }),
  N('punal_ur', 'Puñal de Ur', 'daga', 'Hoja nervada y vaina calada. Se lleva en la faja junto al sello.', { slow: -1, dmg: 0.82, pierce: 0.28, cult: 'mesopotamia' }),
  // ------------------------------------------------------------ egipto
  N('hacha_epsilon', 'Hacha de media luna', 'hacha', 'Hoja larga atada al mango por tres puntas: abre a quien no lleva armadura.', { ...F, ...TWO, dmg: 1.46, slow: 1, pierce: -0.15, split: 0.1, wt: 2.4, duty: 'elite', cult: 'egipto' }),
  N('arco_angular', 'Arco angular', 'arco', 'En reposo es un triángulo. Madera, cuerno y corteza: el tesoro de los carros.', { dmg: 0.8, reach: 7, acc: 0.04, cost: [[PL, 1], [LE, 0.7]], mat: 'madera y cuerno', tech: 'arqueria', cult: 'egipto' }),
  N('palo_arrojadizo', 'Palo arrojadizo', 'jabalina', 'Curvo y chato, para aves y para piernas. Lo hace cualquiera con una rama.', { dmg: 0.66, reach: 4, kind: 'golpe', acc: 0.03, wt: 0.6, cost: [[PL, 0.6]], mat: 'madera', cult: 'egipto' }),
  N('maza_hoja', 'Maza con hoja', 'martillo', 'Cabeza de piedra montada sobre un filo de bronce: golpea y corta a la vez.', { ...F, ...ONE, dmg: 1.2, pierce: 0.4, split: 0.1, wt: 2.6, slow: 1, cult: 'egipto' }),
  N('lanza_nilo', 'Lanza de hoja ancha', 'lanza', 'Asta corta y hoja de laurel para pelear tras el gran escudo de cuero.', { ...F, dmg: 1.04, cav: 0.3, acc: 0.05, cult: 'egipto' }),
  // ------------------------------------------------------------ atenas
  N('kopis', 'Kopis', 'espada', 'La hoja se adelanta y carga el peso en la punta: corta como un hacha, desde el caballo mejor.', { dmg: 1.24, cav: 0.05, split: 0.14, acc: 0, duty: 'jinete', cult: 'atenas' }),
  N('sarisa', 'Sarisa', 'asta', 'Cinco metros de cornejo a dos manos. De frente nadie llega a tocar a quien la sostiene.', { ...F, dmg: 1.02, reach: 3, slow: 2, cav: 1.1, pierce: 0.14, acc: -0.05, wt: 5.5, tech: 'estrategia', cult: 'atenas' }),
  N('gastrafetes', 'Gastrafetes', 'ballesta', 'Se arma apoyando el vientre. Un juguete de ingenieros que pasa un escudo de lado a lado.', { dmg: 1.34, reach: 8, slow: 4, pierce: 0.5, split: 0.15, tech: 'ingenieria', cult: 'atenas' }),
  N('parazonio', 'Parazonio', 'daga', 'Hoja ancha de ceremonia que también sirve cuando todo sale mal.', { dmg: 0.86, slow: -1, pierce: 0.15, cult: 'atenas' }),
  N('acontio', 'Acontio', 'jabalina', 'Jabalina liviana de los peltastas: tirar, correr y volver a tirar.', { dmg: 0.92, reach: 5, pierce: 0.1, wt: 0.9, cult: 'atenas' }),
  // ------------------------------------------------------------ esparta
  N('sauroter', 'Lanza de dos puntas', 'asta', 'Regatón de bronce atrás: si se quiebra adelante, se da vuelta y sigue matando.', { ...F, ...ONE, dmg: 1.04, slow: 1, cav: 0.45, pierce: 0.18, wt: 2.4, dur: 1.3, cult: 'esparta' }),
  N('labris', 'Labris', 'hacha', 'Doble filo a dos manos. No hay golpe de vuelta perdido.', { ...F, ...TWO, dmg: 1.5, slow: 1, split: 0.3, pierce: 0.08, wt: 3.2, duty: 'elite', cult: 'esparta' }),
  N('bakterion', 'Báculo de mando', 'maza', 'Bastón nudoso en forma de T. Con él se corrige a la tropa y se rompen costillas.', { dmg: 0.86, acc: 0.06, pierce: 0.25, wt: 1.2, dur: 1, cost: [[PL, 0.6]], mat: 'olivo', cult: 'esparta' }),
  N('enquiridion', 'Enquiridión', 'daga', 'Puñal corto como un reproche: «acercate más», contestan cuando se burlan de su largo.', { dmg: 0.88, slow: -1, pierce: 0.34, acc: 0.08, cult: 'esparta' }),
  N('amiento', 'Jabalina con amiento', 'jabalina', 'Una correa en los dedos la hace girar: va más lejos y más derecha.', { ...F, dmg: 1, reach: 6, acc: 0.03, cost: [[W, 0.6], [PL, 0.4], [LE, 0.2]], cult: 'esparta' }),
  // ------------------------------------------------------------ roma
  N('pilo', 'Pilo', 'jabalina', 'Punta dura y cuello blando: se dobla en el escudo y ya no hay quien lo use.', { dmg: 1.1, reach: 3, pierce: 0.42, split: 0.5, slow: 1, wt: 2, duty: 'tiro', cult: 'roma' }),
  N('espata', 'Espata', 'espada', 'Más larga que el gladio, para alcanzar desde la silla.', { ...F, dmg: 1.16, cav: 0.18, pierce: 0.08, wt: 1.4, duty: 'jinete', cult: 'roma' }),
  N('hasta', 'Hasta de los triarios', 'asta', 'La última línea: rodilla en tierra, escudo adelante y lanza firme.', { ...F, ...ONE, dmg: 0.98, slow: 1, cav: 0.8, pierce: 0.08, acc: 0.03, cult: 'roma' }),
  N('pugio', 'Pugio', 'daga', 'Hoja en forma de hoja, con nervio al medio. Más de un gobierno terminó con uno.', { dmg: 0.84, slow: -1, pierce: 0.3, cult: 'roma' }),
  N('dolabra', 'Dolabra', 'hacha', 'Hacha y pico de zapador: abre trincheras, puertas y corazas.', { ...F, dmg: 1.1, pierce: 0.5, split: 0.2, wt: 2.6, slow: 1, duty: 'elite', dur: 1.6, cult: 'roma' }),
  N('manubalista', 'Manubalista', 'ballesta', 'Dos brazos de cuerda torcida en un marco de hierro. Tira derecho como una regla.', { ...F, dmg: 1.18, acc: 0.12, slow: 3, pierce: 0.45, cost: [[W, 1.4], [PL, 1]], tech: 'ingenieria', cult: 'roma' }),
  // ------------------------------------------------------------ india
  N('khanda', 'Khanda', 'espada', 'Recta, de punta roma y doble filo, con guarda que cubre la mano. Parte hueso.', { dmg: 1.26, split: 0.12, pierce: 0.08, acc: 0, wt: 1.7, cult: 'india' }),
  N('katar', 'Katar', 'daga', 'Se empuña de travesaño y se golpea con el puño entero: la malla se abre como tela.', { dmg: 0.94, slow: -1, pierce: 0.55, acc: 0.02, cult: 'india' }),
  N('arco_bambu', 'Arco de bambú', 'arco', 'Alto como quien lo tira, con flechas de caña de una braza. Sólo pide monte.', { dmg: 0.94, reach: 7, slow: 1, acc: -0.02, cost: [[PL, 1.2]], mat: 'bambú', cult: 'india' }),
  N('parashu', 'Parashu', 'hacha', 'El hacha del que limpió la tierra de reyes. Hoja ancha en arco completo.', { dmg: 1.3, split: 0.26, acc: -0.03, wt: 2.3, duty: 'elite', cult: 'india' }),
  N('trisula', 'Trisula', 'asta', 'Tres puntas: la del medio hiere y las otras dos atrapan el arma que viene.', { ...F, dmg: 1.02, cav: 0.5, acc: 0.07, pierce: 0.1, cult: 'india' }),
  // ------------------------------------------------------------ china
  N('jian', 'Jian', 'espada', 'Recta, de dos filos y equilibrio perfecto: la espada de quien también lee.', { dmg: 1.08, acc: 0.1, pierce: 0.15, wt: 0.9, duty: 'elite', cult: 'china' }),
  N('dao', 'Dao', 'espada', 'Sable de un filo, barato de forjar por miles y fácil de enseñar.', { dmg: 1.16, cav: 0.15, wt: 1.2, cost: [[W, 0.8]], duty: 'jinete', cult: 'china' }),
  N('nu', 'Nu', 'ballesta', 'Con gatillo de bronce y cajón de virotes: cualquiera la usa y tira sin pausa.', { dmg: 0.8, reach: 6, slow: -1, pierce: 0.2, acc: 0.03, tech: 'ingenieria', cult: 'china' }),
  N('qiang', 'Qiang', 'lanza', 'Asta flexible de madera de cera y borla roja que confunde el ojo.', { dmg: 1.02, cav: 0.4, acc: 0.08, slow: -1, two: true, wt: 1.6, cult: 'china' }),
  N('chui', 'Chui', 'martillo', 'Un melón de hierro en la punta de un palo. Dos golpes y no queda casco.', { dmg: 1.36, slow: 1, pierce: 0.65, wt: 4.5, acc: -0.06, cult: 'china' }),
  // ------------------------------------------------------------ hebrea
  N('ehud', 'Hoja de Ehud', 'daga', 'Dos filos y un codo de largo, atada al muslo derecho, donde nadie la busca.', { ...F, dmg: 0.96, slow: -1, pierce: 0.25, acc: 0.05, cost: [[W, 0.6]], cult: 'hebrea' }),
  N('romaj', 'Rómaj', 'lanza', 'Lanza de pastor hecha guerrera: punta chica, asta larga y mano firme.', { dmg: 0.96, cav: 0.5, acc: 0.04, cost: [[W, 0.6], [PL, 0.5]], cult: 'hebrea' }),
  N('aguijada', 'Aguijada de bueyes', 'asta', 'Vara de arriero con punta endurecida al fuego. Seiscientos cayeron por una como esta.', { ...F, dmg: 0.9, cav: 0.35, wt: 1.9, dur: 0.6, cost: [[PL, 0.8]], mat: 'roble', cult: 'hebrea' }),
  N('queshet', 'Quéshet', 'arco', 'Arco corto de la tribu de Benjamín: sus tiradores usan las dos manos por igual.', { dmg: 0.78, reach: 6, slow: -1, acc: 0.02, mat: 'madera', tech: 'arqueria', cult: 'hebrea' }),
  N('macabeo', 'Mazo macabeo', 'martillo', 'Cabeza de hierro y mango de encina. De ahí viene el apodo del que lo alzó primero.', { ...ONE, dmg: 1.18, slow: 1, pierce: 0.55, split: 0.12, wt: 3, cult: 'hebrea' }),
  // ------------------------------------------------------------ persia
  N('acinaces', 'Acinaces', 'daga', 'Puñal recto en vaina de oro, colgado a la derecha. Se regala como quien da un título.', { dmg: 0.84, slow: -1, pierce: 0.24, acc: 0.07, cult: 'persia' }),
  N('shamshir', 'Shamshir', 'espada', 'Curva como cola de león: corta al pasar y sigue de largo.', { dmg: 1.3, cav: 0.22, pierce: -0.2, acc: 0.02, wt: 1, duty: 'jinete', cult: 'persia' }),
  N('lanza_granada', 'Lanza de la granada', 'asta', 'El contrapeso es una granada de plata; la llevan los que nunca son menos de diez mil.', { ...F, ...ONE, dmg: 1, cav: 0.5, acc: 0.05, pierce: 0.05, wt: 2.1, cost: [[W, 1.1]], duty: 'linea', cult: 'persia' }),
  N('sagaris', 'Ságaris', 'hacha', 'Hacha de jinete, larga y flaca, con pico atrás para los yelmos.', { dmg: 1.04, pierce: 0.52, cav: 0.12, wt: 1.3, kind: 'punta', cult: 'persia' }),
  N('gorz', 'Gorz', 'maza', 'Cabeza de toro forjada: la maza de los héroes y de los catafractos.', { dmg: 1.3, slow: 1, pierce: 0.55, split: 0.1, wt: 3, duty: 'elite', cult: 'persia' }),
  // ------------------------------------------------------------ germania
  N('framea', 'Frámea', 'lanza', 'Hierro corto y angosto: sirve igual de cerca que de lejos.', { ...F, dmg: 0.98, cav: 0.3, slow: -1, cost: [[W, 0.4], [PL, 0.6]], cult: 'germania' }),
  N('seax', 'Seax', 'daga', 'Cuchillo grande de un solo filo. El que da nombre a un pueblo entero.', { dmg: 0.98, kind: 'corte', wt: 0.8, acc: 0.03, cult: 'germania' }),
  N('angon', 'Angón', 'jabalina', 'Hierro largo con barbas: clavado en el escudo, basta pisar el asta para bajarlo.', { dmg: 1.04, reach: 3, split: 0.42, pierce: 0.3, wt: 1.6, cult: 'germania' }),
  N('hacha_danesa', 'Hacha danesa', 'hacha', 'Filo de un palmo en un mango a la altura del mentón. Corta jinete y caballo.', { ...F, ...TWO, dmg: 1.52, reach: 2, slow: 2, cav: 0.4, split: 0.35, wt: 2.6, acc: -0.04, duty: 'elite', cult: 'germania' }),
  N('arco_tejo', 'Arco de tejo', 'arco', 'De una pieza, albura afuera y duramen adentro. Doblar uno lleva media vida de práctica.', { dmg: 1, reach: 8, slow: 1, pierce: 0.2, acc: -0.03, cost: [[PL, 1.6]], mat: 'tejo', tech: 'arqueria', cult: 'germania' }),
  // ------------------------------------------------------------ mexica
  N('tepoztopilli', 'Tepoztopilli', 'asta', 'Pala de madera ribeteada de obsidiana en la punta de un asta: punza y rebana.', { dmg: 1.2, cav: 0.55, pierce: -0.2, kind: 'corte', dur: 0.5, cost: [[PL, 1.2], [ST, 0.8]], mat: 'madera y obsidiana', cult: 'mexica' }),
  N('atlatl', 'Átlatl', 'jabalina', 'Un gancho de madera alarga el brazo y el dardo sale con el doble de fuerza.', { dmg: 1.12, reach: 6, slow: 1, pierce: 0.25, cost: [[PL, 0.9], [ST, 0.2]], mat: 'madera', cult: 'mexica' }),
  N('cuauhololli', 'Cuauhololli', 'maza', 'Garrote de cabeza redonda para quebrar piernas: vivo, el prisionero vale más.', { dmg: 1.02, pierce: 0.4, acc: 0.03, cost: [[PL, 0.9]], dur: 1, mat: 'encino', cult: 'mexica' }),
  N('tecpatl', 'Técpatl', 'daga', 'Pedernal tallado de dos filos. Corta mejor que el acero y dura mucho menos.', { dmg: 1, slow: -1, pierce: -0.2, kind: 'corte', dur: 0.4, cost: [[ST, 0.6]], mat: 'pedernal', cult: 'mexica' }),
  N('tlahuitolli', 'Tlahuitolli', 'arco', 'Arco simple de los pueblos del norte, con flechas de punta de hueso dentado.', { dmg: 0.82, reach: 6, acc: 0.03, cost: [[PL, 0.8], [LE, 0.2]], mat: 'madera', cult: 'mexica' }),
  // ------------------------------------------------------------ andina
  N('huaraca', 'Huaraca', 'honda', 'Honda trenzada de lana de llama. Arroja piedras al rojo sobre los techos y los cascos.', { ...F, dmg: 0.8, reach: 7, pierce: 0.35, acc: -0.04, cost: [[WO, 0.6]], mat: 'lana', cult: 'andina' }),
  N('macana', 'Macana', 'espada', 'Tabla de chonta, negra y dura como hierro, afilada por los dos cantos.', { ...F, ...TWO, dmg: 1.28, kind: 'golpe', pierce: 0.15, split: 0.12, wt: 2.6, acc: 0, slow: 1, cost: [[PL, 1.2]], mat: 'chonta', duty: 'elite', cult: 'andina' }),
  N('chuqui', 'Chuqui', 'asta', 'Lanza de guerra con punta de bronce y plumas que marcan la compañía.', { dmg: 1.04, cav: 0.65, pierce: 0.08, acc: 0.02, cost: [[W, 0.7], [PL, 0.8]], cult: 'andina' }),
  N('tumi', 'Tumi', 'daga', 'Hoja en media luna bajo el puño: para el rito, para curar y para el final.', { dmg: 0.86, kind: 'corte', slow: -1, acc: 0.04, cost: [[W, 0.4]], cult: 'andina' }),
  N('liwi', 'Liwi', 'jabalina', 'Tres piedras atadas con cuerda: se enreda en las patas y baja a cualquier jinete.', { dmg: 0.58, reach: 4, kind: 'golpe', cav: 1.6, acc: 0.05, wt: 0.8, dur: 1, cost: [[ST, 0.6], [WO, 0.3]], mat: 'piedra y lana', cult: 'andina' }),
  // ------------------------------------------------------------ japon
  N('yumi', 'Yumi', 'arco', 'Asimétrico y altísimo, se toma del tercio de abajo. Tirar bien es casi un rezo.', { dmg: 0.9, reach: 8, acc: 0.06, slow: 1, cost: [[PL, 1.3], [LE, 0.2]], mat: 'bambú', tech: 'arqueria', cult: 'japon' }),
  N('naginata', 'Naginata', 'asta', 'Un sable en la punta de un asta: gira, barre y tiene lejos a tres.', { ...F, dmg: 1.3, cav: 0.6, pierce: -0.05, kind: 'corte', acc: 0.03, slow: 1, wt: 2.4, cult: 'japon' }),
  N('yari', 'Yari', 'lanza', 'Punta recta de tres filos, sin barbas: entra, sale y vuelve a entrar.', { dmg: 1.06, cav: 0.45, pierce: 0.28, wt: 2.2, cult: 'japon' }),
  N('tanto', 'Tantō', 'daga', 'La hoja corta que nunca se deja en la puerta.', { dmg: 0.88, slow: -1, pierce: 0.4, acc: 0.07, dur: 1.2, cult: 'japon' }),
  N('kanabo', 'Kanabō', 'martillo', 'Garrote de encina forrado en tachas de hierro. Contra él ni la mejor laca sirve.', { dmg: 1.44, slow: 2, pierce: 0.75, split: 0.25, wt: 4.2, cost: [[W, 1], [PL, 1]], cult: 'japon' }),
  // ------------------------------------------------------------ otomana
  N('kilij', 'Kilij', 'espada', 'Sable que se ensancha hacia la punta: el peso hace la mitad del trabajo.', { dmg: 1.32, cav: 0.15, split: 0.08, pierce: -0.05, acc: 0, wt: 1.3, duty: 'jinete', cult: 'otomana' }),
  N('mizrak', 'Mizrak', 'asta', 'Lanza de jenízaro con penacho de crin en el cuello.', { dmg: 1.04, cav: 0.7, acc: 0.03, wt: 2.6, cult: 'otomana' }),
  N('bozdogan', 'Bozdogán', 'maza', 'Cabeza de gajos de acero en un mango hueco: liviana de llevar, terrible de recibir.', { dmg: 1.12, pierce: 0.62, wt: 1.8, acc: 0.02, duty: 'elite', cult: 'otomana' }),
  N('teber', 'Teber', 'hacha', 'Media luna calada de los que guardan la puerta del palacio.', { dmg: 1.24, split: 0.24, pierce: 0.12, wt: 2.2, duty: 'elite', cult: 'otomana' }),
  N('arco_turco', 'Arco turco', 'arco', 'Tan curvo que sin cuerda se cierra sobre sí. Corto, veloz y a caballo.', { dmg: 0.76, reach: 8, slow: -1, acc: -0.02, cost: [[PL, 0.8], [LE, 1]], mat: 'cuerno y tendón', tech: 'arqueria', cult: 'otomana' }),
  N('kama_otomana', 'Hanyar', 'daga', 'Puñal curvo de faja, con cachas de hueso.', { dmg: 0.84, slow: -1, acc: 0.08, pierce: 0.22, cult: 'otomana' }),
  ...raceArms(N),
];
export const A = Object.fromEntries(ARMS.map((a, i) => [a.id, i])) as Record<string, number>;
const byCult = new Map<string, number[]>(); ARMS.forEach((a, i) => { if (a.cult) byCult.set(a.cult, [...(byCult.get(a.cult) ?? []), i]); });
/** Armas propias de una cosmovisión, por índice; la primera es la que la distingue. */
export const armsOf = (cult: string): readonly number[] => byCult.get(cult) ?? kinArms(cult);
/** Las culturas de una raza comparten arsenal; cada una se distingue por un arma, que va primero. */
const kin = new Map<string, number[]>();
function kinArms(cult: string): number[] {
  const p = PEOPLE[cult]; if (!p) return []; let l = kin.get(cult); if (!l) { const first = A[p.arm]; l = [first]; ARMS.forEach((a, i) => { if (a.race === p.race && i !== first) l!.push(i); }); kin.set(cult, l); } return l;
}

// ================================================================== armaduras
/** Cómo se dibuja: `cut` es la hechura del torso, `c` y `d` sus colores, `hat` lo que va en la cabeza. */
export interface Look { cut: 'lino' | 'cuero' | 'escama' | 'lamina' | 'placa' | 'malla' | 'musculo' | 'acolchado' | 'piel' | 'bandas'; c: string; d: string; hat?: 'cono' | 'cresta' | 'turbante' | 'kabuto' | 'penacho' | 'yelmo' | 'banda' | 'animal' | 'gorro' | 'cuernos'; h?: string; skirt?: boolean }
export interface Suit {
  id: string; name: string; /** 1 ligera, 2 intermedia, 3 pesada: es también `Person.armor`. */ cls: 1 | 2 | 3; /** Parte del golpe que llega al cuerpo. */ keep: number; /** Movilidad que conserva, 0-1. */ slow: number; /** Lo que resta al esquivar. */ stiff: number; wt: number;
  /** Cuánto rinde contra filo, punta, golpe y proyectil: 1 es lo normal. */ vs: Record<Blow, number>; cost: Cost; tech?: string; cult?: string; race?: string; look: Look; desc: string;
}
const vs = (corte: number, punta: number, golpe: number, tiro: number): Record<Blow, number> => ({ corte, punta, golpe, tiro });
const CLS: Pick<Suit, 'keep' | 'slow' | 'stiff' | 'wt'>[] = [{ keep: 1, slow: 1, stiff: 0, wt: 0 }, { keep: 0.86, slow: 1, stiff: 0.01, wt: 6 }, { keep: 0.72, slow: 0.97, stiff: 0.04, wt: 13 }, { keep: 0.58, slow: 0.88, stiff: 0.09, wt: 22 }];
const G = (id: string, name: string, cls: 1 | 2 | 3, v: Record<Blow, number>, cost: Cost, look: Look, desc: string, o: Partial<Suit> = {}): Suit => ({ id, name, cls, ...CLS[cls], vs: v, cost, look, desc, ...o });
/** Las comunes a todos. `ARMORS[Person.armor]`. */
export const ARMORS: Suit[] = [
  { ...G('', 'Sin armadura', 1, vs(1, 1, 1, 1), [], { cut: 'lino', c: '#000', d: '#000' }, ''), ...CLS[0] },
  G('cuero', 'Cuero', 1, vs(1.1, 0.9, 1, 0.9), [[LE, 1.5]], { cut: 'cuero', c: '#7d5a3c', d: '#4d3524' }, 'Se corta del cuero de los rebaños. Ligera.'),
  G('malla', 'Cota de malla', 2, vs(1.2, 0.9, 0.7, 1), [[AR, 1]], { cut: 'malla', c: '#9aa0a8', d: '#62686f' }, 'Sale de la herrería. Pide metalurgia.', { tech: 'metalurgia' }),
  G('placas', 'Placas de acero', 3, vs(1.1, 1.05, 0.9, 1.1), [[AR, 2]], { cut: 'placa', c: '#c3c9d0', d: '#7f8790', hat: 'yelmo' }, 'Para la élite, los oficiales y los ricos. Pide acero y gasta dos armaduras del depósito.', { tech: 'acero' }),
];
const M = 'metalurgia', S = 'acero';
const C = (cult: string, l: Suit[]): Suit[] => l.map((s) => ({ ...s, cult }));
/** `Person.suit` es el índice; el 0 es «la común de su clase». Lo nuevo va siempre al final. */
export const SUITS: Suit[] = [
  ARMORS[0],
  ...C('mesopotamia', [
    G('capa_tachas', 'Capa de fieltro con tachas', 1, vs(1, 0.8, 1.2, 1.1), [[WO, 1.2], [W, 0.1]], { cut: 'acolchado', c: '#b48a55', d: '#c9a24a', hat: 'gorro', h: '#b98d4a' }, 'Fieltro grueso con discos de cobre: la de los guerreros del estandarte.', { wt: 5 }),
    G('escama_asur', 'Túnica de escamas', 2, vs(1.2, 1, 0.75, 1.15), [[AR, 1], [LE, 0.3]], { cut: 'escama', c: '#a9905e', d: '#6f5a34', hat: 'cono', h: '#b9a26a', skirt: true }, 'Escamas de bronce cosidas hasta la rodilla. Las flechas resbalan.', { tech: M, wt: 14 }),
    G('laminar_asur', 'Coraza laminar de Asur', 3, vs(1.15, 1, 0.85, 1.25), [[AR, 1.9]], { cut: 'lamina', c: '#8f98a3', d: '#565e69', hat: 'cono', h: '#a4adb8', skirt: true }, 'Láminas de hierro atadas del cuello a los tobillos, para quien asalta murallas.', { tech: M, keep: 0.6, slow: 0.85, wt: 24 })]),
  ...C('egipto', [
    G('lino_nilo', 'Lino acolchado', 1, vs(1.05, 0.85, 1.05, 1), [[CL, 1.2]], { cut: 'lino', c: '#efe6cf', d: '#3f7f9a', hat: 'banda', h: '#3f7f9a' }, 'Capas de lino que dejan respirar. Con el calor del desierto, vale más que el bronce.', { wt: 3, stiff: 0 }),
    G('cocodrilo', 'Coraza de cocodrilo', 2, vs(1.15, 0.95, 1, 0.9), [[LE, 2.4]], { cut: 'piel', c: '#5f7a4a', d: '#3b4f2e', hat: 'animal', h: '#5f7a4a' }, 'Piel de la bestia sagrada, lomo afuera. No pide ni un clavo.', { keep: 0.75, wt: 9, slow: 0.98 }),
    G('escama_faraon', 'Escamas del faraón', 3, vs(1.2, 1, 0.8, 1.15), [[AR, 1.7], [CL, 0.6]], { cut: 'escama', c: '#d6ad45', d: '#2f6f8f', hat: 'banda', h: '#d6ad45', skirt: true }, 'Bronce dorado sobre lino azul. Brilla de lejos, que es la idea.', { tech: M, keep: 0.62, wt: 18, slow: 0.91 })]),
  ...C('atenas', [
    G('linotorax', 'Linotórax', 1, vs(1.15, 0.95, 0.95, 1.2), [[CL, 1.6]], { cut: 'lino', c: '#f0ead8', d: '#3b66a8', hat: 'cresta', h: '#c7a24b' }, 'Doce capas de lino pegadas. Pesa la mitad que el bronce y para una flecha.', { keep: 0.83, wt: 5 }),
    G('torax_escamado', 'Tórax escamado', 2, vs(1.15, 1.05, 0.8, 1.1), [[AR, 0.8], [CL, 0.8]], { cut: 'escama', c: '#cfa953', d: '#8d6a2a', hat: 'cresta', h: '#c7a24b' }, 'Lino con la cintura cubierta de escamas, donde más duele.', { tech: M, wt: 11, slow: 0.98 }),
    G('panoplia', 'Panoplia de bronce', 3, vs(1.15, 1.1, 0.8, 1.15), [[AR, 1.9]], { cut: 'musculo', c: '#d0a24a', d: '#8a6426', hat: 'cresta', h: '#d0a24a' }, 'Coraza campana, grebas y yelmo cerrado con cola de caballo.', { tech: M, wt: 21, slow: 0.89 })]),
  ...C('esparta', [
    G('exomis', 'Exomis y pilos', 1, vs(0.9, 0.9, 1, 0.9), [[WO, 0.8]], { cut: 'lino', c: '#9c2f2a', d: '#6d1d1a', hat: 'gorro', h: '#b98f45' }, 'Túnica roja y casco de campana. La armadura es el que está al lado.', { keep: 0.9, wt: 2, stiff: -0.02 }),
    G('spolas', 'Spolas de cuero', 2, vs(1.05, 1, 1, 1), [[LE, 2.2], [W, 0.2]], { cut: 'cuero', c: '#7a3328', d: '#c79a4d', hat: 'cresta', h: '#b98f45' }, 'Cuero endurecido con refuerzos en los hombros: austera, como todo lo suyo.', { keep: 0.74, wt: 9 }),
    G('coraza_lambda', 'Coraza musculada', 3, vs(1.1, 1.15, 0.85, 1.1), [[AR, 2]], { cut: 'musculo', c: '#b8843a', d: '#6b4a1c', hat: 'cresta', h: '#9c2f2a' }, 'Bronce repujado bajo la capa roja. Se hereda y se devuelve sin una abolladura de espalda.', { tech: M, keep: 0.56, wt: 23, slow: 0.9 })]),
  ...C('roma', [
    G('subarmalis', 'Subarmalis', 1, vs(1, 0.9, 1.15, 1), [[CL, 0.8], [LE, 0.6]], { cut: 'cuero', c: '#a5794c', d: '#7b2f2a', hat: 'yelmo', h: '#b0a47e' }, 'Jubón de cuero y lino con flecos. Lo usan los vélites y va debajo de lo demás.', { wt: 4 }),
    G('hamata', 'Lorica hamata', 2, vs(1.25, 0.95, 0.75, 1), [[AR, 1]], { cut: 'malla', c: '#9ea5ad', d: '#8a2f2a', hat: 'yelmo', h: '#b8a062' }, 'Treinta mil anillos con doble hombrera. Se repara en el campamento.', { tech: M, keep: 0.7, wt: 12 }),
    G('segmentata', 'Lorica segmentata', 3, vs(1.2, 1.1, 1, 1.15), [[AR, 1.6], [LE, 0.4]], { cut: 'bandas', c: '#c0c6cc', d: '#8a2f2a', hat: 'yelmo', h: '#c0c6cc' }, 'Aros de hierro que se cierran como un acordeón: protege como una placa y deja mover los brazos.', { tech: M, keep: 0.6, wt: 16, slow: 0.93, stiff: 0.06 })]),
  ...C('india', [
    G('algodon_india', 'Angarkha acolchada', 1, vs(1.1, 0.85, 1.1, 1.05), [[CL, 1.3]], { cut: 'acolchado', c: '#e2a13a', d: '#a8482c', hat: 'turbante', h: '#c8433a' }, 'Algodón tupido, teñido de azafrán, y turbante que para un sablazo.', { wt: 3 }),
    G('kavacha', 'Kavacha de anillos y placas', 2, vs(1.15, 1.05, 0.85, 1.05), [[AR, 1.1]], { cut: 'bandas', c: '#a9a08a', d: '#b86f2e', hat: 'turbante', h: '#e2a13a' }, 'Placas chicas unidas con malla: se dobla como un saco.', { tech: M, wt: 12 }),
    G('mil_clavos', 'Abrigo de los mil clavos', 3, vs(1.15, 1, 1.05, 1.1), [[AR, 1.5], [CL, 1]], { cut: 'acolchado', c: '#8e2f3a', d: '#e0b954', hat: 'cono', h: '#d9b04c', skirt: true }, 'Terciopelo grueso tachonado sobre placas escondidas. Para tigres y príncipes.', { tech: M, keep: 0.61, wt: 17, slow: 0.92 })]),
  ...C('china', [
    G('mian_jia', 'Mian jia', 1, vs(1, 0.9, 1.1, 1.15), [[CL, 1.2]], { cut: 'acolchado', c: '#b23a32', d: '#e6c15a', hat: 'gorro', h: '#7a2622' }, 'Chaqueta acolchada con remaches. Barata: se viste con ella a cien mil.', { wt: 4 }),
    G('lamelar_qin', 'Lamelar de cuero laqueado', 2, vs(1.05, 1, 0.95, 1.15), [[LE, 2], [PL, 0.3]], { cut: 'lamina', c: '#4a3a34', d: '#c23b30', hat: 'gorro', h: '#4a3a34' }, 'Placas de cuero laqueado atadas con cordón rojo. Ni se oxida ni pide hierro.', { keep: 0.74, wt: 10 }),
    G('montana', 'Armadura de montaña', 3, vs(1.2, 1.1, 0.9, 1.2), [[AR, 2.1]], { cut: 'escama', c: '#aab2ba', d: '#c99b3b', hat: 'penacho', h: '#aab2ba', skirt: true }, 'Escamas de acero en forma de estrella, trabadas entre sí como un cerro de puntas.', { tech: S, keep: 0.55, wt: 25, slow: 0.85 })]),
  ...C('hebrea', [
    G('cuero_pastor', 'Zamarra de pastor', 1, vs(0.95, 0.85, 1.15, 0.95), [[LE, 0.7], [WO, 0.8]], { cut: 'piel', c: '#c9b48a', d: '#7a5f3c', hat: 'banda', h: '#3d5f8f' }, 'Lana por dentro y cuero por fuera. Abriga de noche y amortigua de día.', { wt: 4, stiff: 0 }),
    G('shiryon', 'Shiryón', 2, vs(1.2, 1, 0.8, 1), [[AR, 0.9], [LE, 0.4]], { cut: 'escama', c: '#b59a62', d: '#3d5f8f', hat: 'cono', h: '#b59a62' }, 'Coraza de escamas como la que un muchacho rechazó por pesada.', { tech: M, wt: 13 }),
    G('shiryon_rey', 'Shiryón real', 3, vs(1.15, 1.05, 0.9, 1.1), [[AR, 1.8], [CL, 0.4]], { cut: 'lamina', c: '#c6b27a', d: '#274a7a', hat: 'cono', h: '#d3ba66', skirt: true }, 'Láminas de bronce sobre lana azul con borlas en los cuatro bordes.', { tech: M, keep: 0.6, wt: 20 })]),
  ...C('persia', [
    G('tunica_persa', 'Túnica bordada de los inmortales', 1, vs(0.95, 0.85, 1, 1.05), [[CL, 1.1]], { cut: 'lino', c: '#7c4a9c', d: '#e0b441', hat: 'turbante', h: '#e0b441' }, 'Tela pesada con hilo de oro, y debajo lo que el enemigo no espera.', { wt: 3 }),
    G('escama_pez', 'Escamas de pez', 2, vs(1.15, 0.95, 0.85, 1.2), [[AR, 1]], { cut: 'escama', c: '#93a7ad', d: '#7c4a9c', hat: 'cono', h: '#b9a75f' }, 'Escamitas de hierro bajo las mangas: «como de pez», escribió quien las vio.', { tech: M, wt: 12 }),
    G('catafracto', 'Catafracta', 3, vs(1.2, 1.15, 0.8, 1.25), [[AR, 2.3]], { cut: 'lamina', c: '#b7bec5', d: '#5b3a78', hat: 'cono', h: '#b7bec5', skirt: true }, 'Hierro de la cabeza a los pies, sin un palmo de piel. A pie, una condena.', { tech: M, keep: 0.52, wt: 28, slow: 0.8, stiff: 0.12 })]),
  ...C('germania', [
    G('piel_oso', 'Piel de oso', 1, vs(0.95, 0.85, 1.2, 0.85), [[LE, 1.4]], { cut: 'piel', c: '#5b4130', d: '#38281d', hat: 'animal', h: '#5b4130' }, 'Para el frío, para el miedo ajeno y para el que ya no siente el propio.', { wt: 6 }),
    G('brunnia', 'Brunnia', 2, vs(1.25, 0.9, 0.7, 0.95), [[AR, 1]], { cut: 'malla', c: '#8c939b', d: '#4e545b', hat: 'yelmo', h: '#8c939b', skirt: true }, 'Cota de anillos remachados hasta medio muslo. Vale una aldea y se le pone nombre.', { tech: M, keep: 0.7, wt: 14 }),
    G('huscarl', 'Malla doble y yelmo de antifaz', 3, vs(1.3, 1, 0.85, 1.05), [[AR, 1.9], [LE, 0.4]], { cut: 'malla', c: '#b2b9c1', d: '#c79a3c', hat: 'cuernos', h: '#b2b9c1', skirt: true }, 'Malla sobre malla, con refuerzos de lámina. La de los que mueren al lado del jefe.', { tech: M, keep: 0.6, wt: 23, slow: 0.9 })]),
  ...C('mexica', [
    G('ichcahuipilli', 'Ichcahuipilli', 1, vs(1.05, 0.95, 1.1, 1.3), [[CL, 1.3]], { cut: 'acolchado', c: '#f1ecdc', d: '#c9bfa2', hat: 'penacho', h: '#3f9a5a' }, 'Dos dedos de algodón apretado en sal. Quienes traían hierro terminaron copiándola.', { keep: 0.82, wt: 3 }),
    G('tlahuiztli', 'Tlahuiztli', 2, vs(1.05, 1, 1.05, 1.15), [[CL, 1.6], [LE, 0.6]], { cut: 'acolchado', c: '#d8b23a', d: '#a8352c', hat: 'penacho', h: '#d8b23a' }, 'Traje entero sobre el algodón, del color que cada uno se ganó por cautivos.', { keep: 0.74, wt: 6, slow: 1 }),
    G('jaguar', 'Traje de guerrero jaguar', 3, vs(1.1, 1, 1.1, 1.15), [[CL, 1.6], [LE, 1.8]], { cut: 'piel', c: '#d79a3f', d: '#3a2a1c', hat: 'animal', h: '#d79a3f' }, 'La fiera entera, con la cara asomando entre los colmillos. Ni un gramo de metal.', { keep: 0.65, wt: 10, slow: 0.97, stiff: 0.03 })]),
  ...C('andina', [
    G('uncu', 'Uncu acolchado', 1, vs(1, 0.9, 1.15, 1.1), [[WO, 1.2]], { cut: 'lino', c: '#e7e0cc', d: '#a8332e', hat: 'banda', h: '#c8433a' }, 'Túnica ajedrezada de lana doble, rellena entre las capas.', { wt: 3 }),
    G('chaleco_canas', 'Peto de cañas y algodón', 2, vs(1.05, 1, 1.05, 1.1), [[CL, 1], [PL, 1]], { cut: 'bandas', c: '#c9a566', d: '#a8332e', hat: 'penacho', h: '#c8433a' }, 'Tablillas de madera entre algodón y casco de caña trenzada que resiste un mazazo.', { keep: 0.75, wt: 7 }),
    G('peto_orejon', 'Peto de los orejones', 3, vs(1.1, 1.05, 1, 1.05), [[AR, 1.4], [WO, 0.8]], { cut: 'placa', c: '#d9ae48', d: '#8f2b28', hat: 'penacho', h: '#d9ae48' }, 'Discos de bronce al pecho y a la espalda sobre lana roja: la guardia del Inca.', { tech: M, keep: 0.62, wt: 15, slow: 0.94 })]),
  ...C('japon', [
    G('haramaki', 'Haramaki', 1, vs(1.05, 0.95, 0.95, 1.05), [[LE, 1.2], [CL, 0.3]], { cut: 'lamina', c: '#3a3f4a', d: '#b23a3a', hat: 'banda', h: '#f0ead8' }, 'Envuelve el vientre y se ata atrás. Para pelear a pie y rápido.', { keep: 0.84, wt: 5 }),
    G('do_maru', 'Dō-maru', 2, vs(1.15, 1, 0.9, 1.1), [[AR, 0.7], [LE, 0.8]], { cut: 'lamina', c: '#5a2430', d: '#d9a93f', hat: 'kabuto', h: '#3a2a30', skirt: true }, 'Laminillas laqueadas y cordones de seda, con faldón partido en ocho.', { tech: M, keep: 0.7, wt: 11, slow: 0.98 }),
    G('o_yoroi', 'Ō-yoroi', 3, vs(1.15, 1.05, 0.95, 1.3), [[AR, 1.8], [CL, 0.5]], { cut: 'lamina', c: '#a3282c', d: '#1f2530', hat: 'kabuto', h: '#1f2530', skirt: true }, 'Hombreras como escudos y casco con astas: la gran armadura del arquero a caballo.', { tech: M, keep: 0.58, wt: 22, slow: 0.88 })]),
  ...C('otomana', [
    G('dolama', 'Dolama de jenízaro', 1, vs(1, 0.9, 1, 1), [[CL, 1.1]], { cut: 'lino', c: '#3b7a4c', d: '#d8b14a', hat: 'turbante', h: '#f2ecdc' }, 'Paño grueso, faja y gorro alto. Su muralla es la descarga.', { wt: 3, stiff: 0 }),
    G('zirh', 'Zirh', 2, vs(1.2, 0.95, 0.75, 1), [[AR, 1]], { cut: 'malla', c: '#a3a9b0', d: '#b2362f', hat: 'cono', h: '#c0c4c9' }, 'Malla fina con versículos grabados en los anillos del cuello.', { tech: M, wt: 11 }),
    G('krug', 'Krug de espejos', 3, vs(1.15, 1.1, 0.95, 1.15), [[AR, 1.8]], { cut: 'placa', c: '#cdd2d7', d: '#c49a3b', hat: 'cono', h: '#d5b24e', skirt: true }, 'Grandes discos pulidos sobre malla: devuelven el sol y los golpes.', { tech: M, keep: 0.59, wt: 19, slow: 0.91 })]),
  ...raceSuits(G),
];
const suitsBy = new Map<string, number[]>(); SUITS.forEach((s, i) => { if (s.cult) suitsBy.set(s.cult, [...(suitsBy.get(s.cult) ?? []), i]); });
const kinSuits = new Map<string, number[]>(); SUITS.forEach((s, i) => { if (s.race) kinSuits.set(s.race, [...(kinSuits.get(s.race) ?? []), i]); });
export const suitsOf = (cult: string): readonly number[] => suitsBy.get(cult) ?? kinSuits.get(PEOPLE[cult]?.race) ?? [];
/** La armadura que alguien lleva: la de su pueblo o la común de esa clase. */
export const suitOf = (p: { armor: number; suit: number }): Suit => { const s = SUITS[p.suit]; return p.suit && s?.cls === p.armor ? s : ARMORS[p.armor]; };
/** Parte del golpe que deja pasar según con qué se pegue. */
export const letsIn = (s: Suit, kind: Blow): number => 1 - Math.min(0.75, (1 - s.keep) * s.vs[kind]);
