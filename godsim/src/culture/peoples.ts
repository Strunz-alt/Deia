import type { Government } from '../sim/state';
import type { Cosmos, Deed, Land } from './cosmos';
import type { Way } from './defense';
import type { Form, Kind, Mat, Style } from '../render/art/styles';
import { RACE } from '../entities/races';

/**
 * Las culturas de cada raza. La raza pone el cuerpo; la cultura pone la casa, la ley, el oficio y la manera de pelear,
 * y por eso dos pueblos de la misma raza pueden no parecerse en nada. Cada una parte de una forma de sociedad
 * (`WAYS_OF_LIFE`) y se aparta en su tierra, su mirada del mundo, su arquitectura y su arma.
 */
export interface People extends Cosmos {
  race: string; /** Forma de gobierno a la que tiende. */ gov: Government; /** Cosmovisión histórica cuya escuela militar se le parece. */ like: string; fort: [number, Way, Way[]]; style: Style; /** Forma de sociedad. */ way: string;
}
interface Life { gov: Government; court: string; grows: Partial<Record<Deed, number>>; gift: Cosmos['gift']; value: string; laws: [string, string]; lean: Record<string, number>; fort: [number, Way, Way[]]; like: string; icon: string }
/** Formas de sociedad. Ninguna trae premios fijos: dicen qué oficios se aprenden mejor con los años y qué leyes caen bien. */
const LIFE: Record<string, Life> = {
  imperio: { gov: 'imperio', court: 'El trono juzga por medio de gobernadores, y sobre todos ellos está quien gobierna.', grows: { orden: 3, armas: 2, ley: 1 }, gift: { funcionario: 0.1, soldado: 0.08 }, value: 'guerrera', laws: ['recl_imperial', 'provincia'], lean: { caminos_mil: 6, tes_central: 6, tributo_somet: 5, prohib_secesion: 4 }, fort: [70, 'murallas', ['ciudadela']], like: 'china', icon: 'corona' },
  reino: { gov: 'monarquia', court: 'Quien gobierna nombra a los jueces y oye las quejas en persona.', grows: { obra: 3, orden: 2, campo: 1 }, gift: { 'albañil': 0.1, funcionario: 0.06 }, value: 'agraria', laws: ['suc_hered', 'jueces_desig'], lean: { prop_privada: 4, her_familiar: 4, mant_caminos: 4 }, fort: [62, 'murallas', ['ciudadela', 'natural']], like: 'roma', icon: 'corona' },
  feudal: { gov: 'monarquia', court: 'Cada señor juzga en su tierra y el rey sólo a los señores.', grows: { armas: 2, campo: 2, orden: 1 }, gift: { soldado: 0.1, agricultor: 0.06 }, value: 'guerrera', laws: ['prop_noble', 'privilegios'], lean: { estamental: 7, mat_aristo: 5, combate: 4, f_militar: 4, corvea: 4 }, fort: [68, 'ciudadela', ['murallas']], like: 'japon', icon: 'escudo' },
  casas: { gov: 'oligarquia', court: 'Las grandes casas se juzgan entre ellas; a los demás los juzga la casa a la que sirven.', grows: { comercio: 2, armas: 2, saber: 1 }, gift: { artesano: 0.1, comerciante: 0.08 }, value: 'artesana', laws: ['mat_aristo', 'privilegios'], lean: { estamental: 6, her_familiar: 5, senado: 4, tes_local: 3 }, fort: [58, 'ciudadela', ['natural']], like: 'japon', icon: 'asamblea' },
  mercantil: { gov: 'republica', court: 'Los pleitos se arreglan ante testigos y con cuentas a la vista.', grows: { comercio: 4, foro: 1 }, gift: { comerciante: 0.14, artesano: 0.06 }, value: 'mercantil', laws: ['contratos_lib', 'ferias'], lean: { pesos: 6, prot_mercad: 6, contr_escritos: 5, letras: 4, ec_libre: 4 }, fort: [54, 'murallas', ['natural', 'abierta']], like: 'atenas', icon: 'moneda' },
  clan: { gov: 'confederacion', court: 'La parentela del ofendido acepta un pago o lo rechaza, y los ancianos cuidan que alcance.', grows: { igual: 3, armas: 1, orden: 1 }, gift: { cazador: 0.1, pastor: 0.08 }, value: 'guerrera', laws: ['consejo_ancianos', 'composicion'], lean: { hospitalidad: 7, prop_comunal: 5, resp_contr: 2, serv_militar: 3 }, fort: [40, 'empalizadas', ['natural', 'abierta']], like: 'germania', icon: 'hoguera' },
  nomada: { gov: 'confederacion', court: 'Se juzga al alba, a caballo de la jornada: quien falta paga en ganado o se va.', grows: { igual: 2, armas: 2, comercio: 1 }, gift: { pastor: 0.14, cazador: 0.1 }, value: 'nómada', laws: ['hospitalidad', 'pastos_com'], lean: { t_ganado: 4, exilio: 5, prop_comunal: 5, embajadas: 3 }, fort: [12, 'abierta', ['vigias']], like: 'persia', icon: 'camino' },
  academia: { gov: 'republica', court: 'Quien acusa tiene que probar: la opinión de un sabio vale menos que una prueba.', grows: { saber: 5, ley: 1 }, gift: { investigador: 0.14, 'filósofo': 0.08, 'médico': 0.06 }, value: 'erudita', laws: ['mecenazgo', 'catedra_libre'], lean: { archivo: 7, publicidad: 4, carrera_adm: 5, patentes: 4 }, fort: [46, 'murallas', ['vigias']], like: 'china', icon: 'estudio' },
  gremio: { gov: 'republica', court: 'Los maestros de cada oficio juzgan lo de su oficio.', grows: { obra: 2, comercio: 2, igual: 1 }, gift: { herrero: 0.12, artesano: 0.12, carpintero: 0.08 }, value: 'artesana', laws: ['gremios', 'sindicatos'], lean: { jornada: 5, seguridad: 5, prot_mercad: 4, conciliacion: 5, ec_taller: 4 }, fort: [54, 'murallas', ['ciudadela']], like: 'roma', icon: 'martillo' },
  sagrado: { gov: 'teocracia', court: 'Los sacerdotes leen la ley sagrada y dictan penitencia antes que castigo.', grows: { templo: 4, orden: 1 }, gift: { sacerdote: 0.14, 'médico': 0.08 }, value: 'contemplativa', laws: ['deberes_rel', 'jueces_sacer'], lean: { t_diezmo: 6, ex_relig: 6, del_sacros: 5, indulto: 3 }, fort: [48, 'ciudadela', ['natural']], like: 'egipto', icon: 'bendecir' },
  agrario: { gov: 'democracia', court: 'Se junta el pueblo después de la cosecha y arregla todo de una vez.', grows: { campo: 4, igual: 2 }, gift: { agricultor: 0.14, cocinero: 0.1 }, value: 'agraria', laws: ['asamblea', 'reserva_grano'], lean: { prot_cultivos: 6, aguas: 5, limites: 4, adopcion: 3, descanso: 3 }, fort: [28, 'natural', ['empalizadas', 'abierta']], like: 'hebrea', icon: 'pala' },
  marino: { gov: 'republica', court: 'Lo que pasa en el agua lo juzgan los capitanes; lo que pasa en tierra, sus vecinos.', grows: { comercio: 3, campo: 1, foro: 1 }, gift: { pescador: 0.14, comerciante: 0.1 }, value: 'marinera', laws: ['t_puerto', 'embajadas'], lean: { corso: 4, sociedades: 5, extranjeria: 3, ec_libre: 4 }, fort: [38, 'natural', ['murallas', 'vigias']], like: 'atenas', icon: 'pez' },
  caverna: { gov: 'monarquia', court: 'El pleito se dirime en la galería en que ocurrió, con la roca por testigo.', grows: { obra: 4, orden: 1 }, gift: { minero: 0.15, 'albañil': 0.08 }, value: 'artesana', laws: ['t_minero', 'seguridad'], lean: { prop_estatal: 3, accidentes: 5, patentes: 3, reserva_grano: 5 }, fort: [76, 'murallas', ['ciudadela', 'natural']], like: 'andina', icon: 'pico' },
  guerrero: { gov: 'dictadura', court: 'La disputa entre iguales se resuelve peleando; la de los demás, por orden del jefe.', grows: { armas: 5, orden: 1 }, gift: { soldado: 0.12, guardia: 0.1 }, value: 'belicosa', laws: ['botin', 'ciud_militar'], lean: { combate: 7, serv_militar: 7, corporales: 4, tributo_guerra: 4 }, fort: [24, 'abierta', ['empalizadas', 'vigias']], like: 'esparta', icon: 'cuartel' },
  oculto: { gov: 'oligarquia', court: 'Se juzga a puerta cerrada y se anuncia sólo la pena.', grows: { saber: 2, comercio: 2, orden: 1 }, gift: { hechicero: 0.1, funcionario: 0.08, comerciante: 0.05 }, value: 'erudita', laws: ['toque_queda', 'tes_central'], lean: { extranjeria: 5, juicio_privado: 6, exilio: 4, monopolio: 3 }, fort: [36, 'natural', ['vigias', 'ciudadela']], like: 'hebrea', icon: 'ojo' },
  comuna: { gov: 'democracia', court: 'Todos oyen a las dos partes y nadie se va hasta que se ponen de acuerdo.', grows: { igual: 4, foro: 2 }, gift: { artesano: 0.08, agricultor: 0.08 }, value: 'contemplativa', laws: ['igualdad', 'ciud_universal'], lean: { asamblea: 6, prop_comunal: 5, esclav_prohib: 7, juicio_publico: 5, ec_bienestar: 5 }, fort: [26, 'abierta', ['empalizadas', 'natural']], like: 'germania', icon: 'familia' },
  orden: { gov: 'teocracia', court: 'El capítulo de la orden escucha, vota y ejecuta el mismo día.', grows: { armas: 3, templo: 2, orden: 1 }, gift: { guardia: 0.12, sacerdote: 0.08, soldado: 0.05 }, value: 'guerrera', laws: ['del_sacros', 'instruccion'], lean: { serv_militar: 4, f_militar: 5, deberes_rel: 5, hospitalidad: 3 }, fort: [70, 'ciudadela', ['murallas']], like: 'roma', icon: 'escudo' },
  colmena: { gov: 'monarquia', court: 'La falta de una es de su cámara: la cámara entera la repara.', grows: { campo: 3, obra: 2, orden: 2 }, gift: { agricultor: 0.1, 'albañil': 0.12 }, value: 'agraria', laws: ['trab_comun', 'prop_comunal'], lean: { estamental: 6, ec_plan: 6, reserva_grano: 6, corvea: 4 }, fort: [70, 'terraplenes', ['murallas']], like: 'egipto', icon: 'ladrillos' },
  bosque: { gov: 'confederacion', court: 'Se camina hasta el árbol más viejo y ahí se habla hasta que oscurece.', grows: { igual: 2, templo: 2, campo: 1 }, gift: { cazador: 0.12, 'médico': 0.1 }, value: 'silvana', laws: ['criat_proteg', 'reforestar'], lean: { veda: 7, pastos_com: 4, barbecho: 4, prop_comunal: 4, consejo_ancianos: 4 }, fort: [26, 'natural', ['empalizadas', 'vigias']], like: 'germania', icon: 'arbol' },
  fiesta: { gov: 'ciudad-estado', court: 'Quien ofendió paga la comida; quien no puede pagarla, la sirve.', grows: { igual: 2, comercio: 2, templo: 1, campo: 1 }, gift: { cocinero: 0.14, artesano: 0.08 }, value: 'mercantil', laws: ['descanso', 'ferias'], lean: { hospitalidad: 7, mat_libre: 5, divorcio: 3, tolerancia: 5 }, fort: [20, 'abierta', ['natural']], like: 'hebrea', icon: 'copa' },
  taller: { gov: 'oligarquia', court: 'Se examina la pieza, no la excusa.', grows: { obra: 3, comercio: 2, saber: 1 }, gift: { herrero: 0.14, minero: 0.08, artesano: 0.06 }, value: 'artesana', laws: ['patentes', 'ec_taller'], lean: { t_produccion: 3, licencias: 4, trabajos_forz: 2, accidentes: 4, expropiacion: 2 }, fort: [52, 'murallas', ['terraplenes']], like: 'mesopotamia', icon: 'martillo' },
  legion: { gov: 'dictadura', court: 'El reglamento es corto y se aplica igual al recluta y al general.', grows: { orden: 3, armas: 3 }, gift: { soldado: 0.12, 'albañil': 0.08 }, value: 'guerrera', laws: ['serv_militar', 'instruccion'], lean: { igualdad: 3, f_militar: 6, fronteras: 5, caminos_mil: 4 }, fort: [66, 'terraplenes', ['murallas']], like: 'roma', icon: 'espada' },
};
export const WAYS_OF_LIFE: Record<string, string> = { imperio: 'imperio', reino: 'reino', feudal: 'reino de señores', casas: 'grandes casas', mercantil: 'ciudades de comercio', clan: 'clanes', nomada: 'pueblo andariego', academia: 'ciudades de estudio', gremio: 'gobierno de los oficios', sagrado: 'pueblo del templo', agrario: 'comunas del campo', marino: 'pueblo del agua', caverna: 'mundo de abajo', guerrero: 'pueblo en armas', oculto: 'gobierno a puerta cerrada', comuna: 'comunidad de iguales', orden: 'orden sagrada', colmena: 'ciudad de castas', bosque: 'gente del bosque', fiesta: 'ciudad de fiestas', taller: 'pueblo de fragua', legion: 'ejército que gobierna' };

const LAND: Record<string, keyof Land> = { M: 'mar', R: 'rio', L: 'llano', B: 'bosque', O: 'monte', S: 'seco', F: 'frio', C: 'calor' };
/** Con qué se levanta cada forma de casa: pared, cubierta y si muestra las vigas. */
const MAKE: Record<Form, [Kind, Mat, boolean]> = {
  plano: ['sillar', 'paja', false], almenado: ['ladrillo', 'paja', false], alero: ['liso', 'pizarra', true], cupula: ['sillar', 'pizarra', false], templo: ['sillar', 'teja', false], choza: ['tronco', 'paja', true], talud: ['liso', 'paja', false], tejado: ['tabla', 'tablilla', true],
  arbol: ['tronco', 'tablilla', false], cueva: ['piedra', 'pizarra', false], colmena: ['liso', 'paja', false], coral: ['liso', 'pizarra', false], nido: ['tronco', 'paja', false], cripta: ['sillar', 'pizarra', false], hongo: ['liso', 'teja', false], carpa: ['liso', 'paja', true], megalito: ['piedra', 'pizarra', false], madriguera: ['piedra', 'paja', false], chatarra: ['tabla', 'tablilla', true],
};
/** `raza id | nombre con artículo | forma de sociedad | tierra | casa: forma, pared, techo, remate | nº de su arma en el arsenal de la raza | mirada del mundo | leyes propias, si se apartan de las de su forma de sociedad`. */
const ROWS = `
humano feudos | los Reinos feudales | feudal | L6B4F2 | tejado #cfc6b4 #8a4a3a #3a5aa0 | 0 | Entre el cielo y el arado hay un juramento: cada uno protege a quien le sirve y sirve a quien lo protege.
humano lonjas | las Repúblicas mercantiles | mercantil | M9R4 | tejado #e6d2ae #b85a3a #2f7f8a | 1 | La palabra dada vale más que la sangre, y una firma vale más que la palabra dada.
humano estepa | los Nómadas de las estepas | nomada | L9F3S4 | carpa #e4dccb #c9bfa6 #a83a34 | 2 | El cielo es la única casa que no se cae. La tierra se usa, se agradece y se deja.

elfo altos | los Altos reinos élficos | reino | B6O4 | alero #ece6d8 #5f86a4 #c8a24c | 0 | Todo lo que se hace bien se hace para siempre; por eso nada se hace apurado. | archivo consejo_ancianos
elfo ramas | los Clanes de la fronda | bosque | B9 | arbol #8a6a48 #4f7f45 #d2b25a | 1 | El bosque no es del pueblo: el pueblo es una de las cosas que el bosque hace.
elfo espuma | los Elfos de la costa | marino | M9B2 | templo #e2ecec #4f93a8 #d9c07a | 2 | El mar trae a los que se fueron. Cada barco lleva una silla vacía.
elfo errantes | los Elfos errantes | nomada | L4B4R3 | carpa #dfe6d2 #7f9f86 #8a5aa0 | 3 | Una ciudad es una canción demasiado larga. Mejor cantarla caminando.

enano montes | los Reinos de las montañas | caverna | O9F3 | cueva #9a948c #5c6470 #c89a3c | 0 | La montaña estaba antes y va a estar después. Uno le pide permiso, saca lo justo y le deja una sala hermosa.
enano hermandad | las Repúblicas de los gremios | gremio | O5R4 | tejado #a89884 #6f5648 #b8763a | 1 | Vale quien hace. El apellido se hereda; el oficio se demuestra cada mañana.
enano hondos | los Enanos de las Profundidades | oculto | O8 | cueva #6c6a72 #3f424c #6fb0a0 | 2 | Más abajo hay más verdad. Las respuestas no se gritan: se escuchan golpear en la piedra. | t_minero toque_queda
enano sinsala | los Enanos errantes | mercantil | L4S3O2 | carpa #b89a70 #8a5a44 #d0a040 | 3 | Perdieron una sala y guardan la llave. Todo negocio es un paso hacia la puerta.

orco estandarte | los Imperios guerreros | imperio | S5O4 | almenado #8a6248 #5f3a30 #c23a30 | 0 | Un solo grito asusta más que cien gritos sueltos. Por eso hay un estandarte.
orco tribus | las Confederaciones de clanes | clan | S6O3L2 | choza #7a5a40 #8f7a4a #a83a2a | 1 | Hermano contra hermano, clan contra clan y todos contra el de afuera, en ese orden.
orco rebaños | los Pastores de la llanura | nomada | L7S5 | carpa #a88a64 #7a5a40 #d08a3a | 2 | El rebaño no miente: si engorda, los espíritus están contentos.
orco tratantes | los Orcos comerciantes | mercantil | S4R4M3 | chatarra #9a7450 #7f4a34 #d0a83c | 3 | Quien pelea por una vaca pierde dos. Se puede ganar sin romper nada, y además al otro día vuelven.

alto_elfo torre | los Reinos de las torres | reino | B4O6 | alero #f2eee4 #5a7fb8 #d8b65a | 0 | El mundo se está gastando desde el primer día. El deber es recordar cómo era y tallarlo.
alto_elfo liceo | las Ciudades del saber | academia | B4L4M2 | cupula #eae6f0 #7a6fb0 #e0c878 | 1 | La estrella que se estudia no se apaga. Ignorar es una forma de matar.
alto_elfo corte | las Cortes de la aurora | casas | L5B5 | templo #f4ead8 #c89a5a #6f9fc8 | 2 | La cortesía es la guerra que se gana sin heridos.

drow casas | las Casas subterráneas | casas | O9 | cueva #5a5464 #3c3550 #b04a8a | 0 | Toda casa tiene un piso de abajo. Quien no sabe qué hay en el suyo ya lo perdió.
drow bazar | las Ciudades mercantiles de abajo | mercantil | O5R3S2 | cueva #6a5f70 #4f3f68 #d0a04a | 1 | El veneno y el remedio salen del mismo frasco y se cobran distinto.
drow exilio | los Clanes exiliados | clan | O3B4F3 | madriguera #6f6a68 #45404c #8a4aa0 | 2 | Los echaron de la oscuridad y descubrieron la luna. No piensan volver ni perdonar.

elfo_silvano fronda | los Reinos de la fronda | bosque | B9 | arbol #7f6244 #5b8a42 #e0c060 | 0 | Se nace con un árbol. Cuando uno se enferma, el otro se inclina.
elfo_silvano ciervo | los Clanes del ciervo | nomada | B7F3 | carpa #a89468 #6f8a50 #b8643a | 1 | La presa enseña el camino. Matar sin dar las gracias trae hambre.
elfo_silvano claro | las Comunas del claro | comuna | B6L4 | arbol #96764c #7f9c4c #6fa8a0 | 2 | En el claro entran todos o el claro se cierra.

elfo_marino faros | los Reinos del faro | reino | M9 | templo #e6eff0 #3f86a0 #e0b85a | 0 | Una luz que no se apaga es la única promesa que se le puede hacer a quien está lejos.
elfo_marino velas | las Ligas de la vela | marino | M9R3 | alero #dfe8e4 #5fa0a8 #c86a5a | 1 | El viento no tiene dueño, pero tiene amigos.
elfo_marino marea | los Santuarios de la marea | sagrado | M8B2 | coral #d8e4e2 #6fb0b0 #e8d8a0 | 2 | Dos veces por día el mar explica todo, y dos veces lo borra.

goblin zoco | las Ciudades mercantiles | mercantil | R4L4O2 | chatarra #8a7450 #6f7f4a #d8a83a | 0 | Todo tiene un precio, y si no lo tiene es que nadie preguntó bien.
goblin cuevas | los Clanes subterráneos | caverna | O9 | madriguera #6f6250 #50583c #b8583a | 1 | Nadie persigue a un goblin por un túnel de goblin. No dos veces.
goblin caravana | las Confederaciones nómadas | nomada | L5S5 | carpa #9a8456 #7f5a3a #6fae4a | 2 | Si se puede desarmar en una noche, es casa. Lo demás es trampa.
goblin pistones | los Reinos industriales | taller | O5R4 | chatarra #7a6a58 #5a5450 #d86a2c | 3 | Si explota, se anota. Si no explota, se vende.

mediano huerta | las Comunas agrícolas | agrario | L9R3 | madriguera #cbb888 #6f9a4a #d8a03c | 0 | Un año bueno se guarda para el malo, y una silla para quien llegue tarde.
mediano despensa | las Repúblicas comerciales | mercantil | L6M3R3 | tejado #e2cfa4 #a8583a #4f8a5a | 1 | Nadie regatea con la boca llena. Primero se come y después se habla de plata.
mediano orilla | las Comunidades ribereñas | marino | R9L3 | madriguera #c8c090 #5f9a7a #3f7fa0 | 2 | El río ya sabe adónde va. Alcanza con no estorbarlo y tener listo el almuerzo. | aguas asamblea

gnomo liceos | las Ciudades académicas | academia | O4B3L3 | cupula #d8d2c4 #6a7fa8 #d0a040 | 0 | Una pregunta bien hecha abre más puertas que una llave, y no hace ruido.
gnomo relojes | las Repúblicas artesanales | gremio | O5R4 | tejado #cfc0a0 #7a5f7a #d8a848 | 1 | El universo hace tic. Falta averiguar qué hace tac.
gnomo setas | los Gnomos del bosque | bosque | B9 | hongo #e0d4b4 #b8483a #f0e6c8 | 2 | Lo chico sostiene lo grande. Nadie le preguntó nunca a un bosque quién lo cose por debajo.

kobold corredor | los Reinos de las cavernas | caverna | O9 | madriguera #6f5a4a #54402f #c88a3a | 0 | Uno solo es comida. Cien en un pasillo angosto son el pasillo.
kobold brasa | los Clanes dracónicos | sagrado | O6S4C3 | cueva #7a4f40 #5a2f2a #e07a2c | 1 | El Gran Padre duerme. Cada moneda que se le lleva alarga su sueño y nuestra suerte.
kobold resorte | los Ingenieros kobold | taller | O6R3 | chatarra #7f6a50 #5a4a40 #6fa0a8 | 2 | Una buena trampa no se ve; una muy buena se agradece.

ogro valle | los Reinos de los valles | reino | L5B4R3 | megalito #a09078 #7a7448 #a8643a | 0 | El jefe come último. Si sobra poco, no hay guerra: hay cosecha.
ogro peñasco | los Clanes de las montañas | clan | O9F3 | megalito #8a8478 #6a6a60 #7f3a30 | 1 | La montaña no habla y todos le hacen caso.
ogro alquiler | las Ciudades de mercenarios | mercantil | L5S3 | tejado #a08460 #6f4a38 #c8a03c | 2 | Pelear por otro es un trabajo honrado: se cobra antes y no se odia a nadie. | ciud_militar contratos_lib

minotauro dédalo | los Reinos laberínticos | reino | O6L3 | plano #c8a888 #a0563c #3a4f8a | 0 | La verdad está en el centro y el camino recto no llega. Un pueblo que se pierde con facilidad se gobierna con dificultad.
minotauro vacada | las Confederaciones de pastores | nomada | L9S3 | carpa #b89870 #8a6a44 #a83a30 | 1 | El pasto alto acerca a los primos. El pasto corto muestra quién era primo.
minotauro arena | las Repúblicas de gladiadores | guerrero | L4S4M2 | templo #d8bc94 #b0503a #d0a040 | 2 | En la arena mandan los que se levantan. Afuera también, con votos. | combate asamblea

centauro galope | las Confederaciones de las praderas | nomada | L9S3 | carpa #c0a87c #8a7048 #b8483a | 0 | Donde se junta el polvo de todos, ahí está la asamblea.
centauro arboleda | los Reinos forestales | bosque | B8L3 | arbol #8f7450 #5f8048 #c8a050 | 1 | El astro que nació con uno lo mira de noche. Conviene no hacer papelones.
centauro postas | las Ligas comerciales | mercantil | L7R3 | tejado #d0b688 #a0623c #3f7f8a | 2 | Una carta que llega antes que el enemigo vale una batalla.

lagarto pantano | los Imperios de los pantanos | imperio | R7C6 | talud #b8a888 #5f7a48 #c8503a | 0 | El sol puso un huevo en el barro. El imperio es la cáscara.
lagarto corriente | las Confederaciones fluviales | marino | R9C3 | nido #9a8a5a #7f8a4a #4fa0a0 | 1 | El río une a los que no se hablan. Por eso se le cuenta todo.
lagarto selva | los Reinos de las selvas | sagrado | B7C7 | talud #a8a080 #4f7a50 #e0a83a | 2 | Lo que se pudre alimenta. Los abuelos están en la fruta.

arpia riscos | los Reinos de los riscos | reino | O9 | nido #8f8068 #6a5c4c #a83a4a | 0 | La altura no se hereda: se sostiene batiendo las alas.
arpia bandada | las Confederaciones migratorias | nomada | O4F4M3 | nido #a08c68 #80704a #5f86b0 | 1 | Dos patrias, un camino y ningún equipaje.
arpia acantilado | las Ciudades costeras | marino | M8O4 | nido #b0a68c #6f8a90 #d0a848 | 2 | El naufragio de otro es la marea que trae la mesa puesta. | corso t_puerto

gnoll horda | las Hordas territoriales | guerrero | S9L3 | carpa #b0905c #7a5434 #a83228 | 0 | El límite del mundo es hasta donde se oye la risa.
gnoll rastro | los Reinos de cazadores | clan | S6L5 | choza #a88a58 #8a7a44 #c8783a | 1 | La hembra vieja sabe dónde hay agua. Con eso alcanza para gobernar.
gnoll hueste | las Ciudades mercenarias | mercantil | S6R3 | almenado #c09a64 #8a5a3a #5f3a68 | 2 | La lealtad se paga por mes y se cumple hasta el último día. | ciud_militar botin

satiro majada | las Comunidades pastoriles | comuna | O5L5 | choza #c0a878 #8a9a50 #a8503a | 0 | Si la cabra subió, hay camino.
satiro ronda | las Ciudades festivas | fiesta | L5C3O3 | templo #e8d8b8 #b0583c #7a3a78 | 1 | El vino dice la verdad a la noche y la música la perdona a la mañana.
satiro hiedra | los Clanes de los bosques | bosque | B9 | arbol #86683f #6f8a3c #b84a50 | 2 | El bosque tiene un ritmo. Quien lo pisa a destiempo se cae solo.

ciclope cantera | los Reinos de canteros | taller | O9 | megalito #a8a294 #7f7a70 #c8903a | 0 | Una piedra bien puesta no necesita explicación.
ciclope cráter | los Clanes de volcanes | clan | O7C5 | megalito #6a5a54 #4a3a38 #e0682c | 1 | Abajo arde la primera fragua. Los demás fuegos son prestados.
ciclope yunque | las Ciudades de artesanos | gremio | O5M3L2 | plano #b8a890 #8a6048 #4f86a0 | 2 | Con un solo ojo se mira una cosa por vez, y se la mira bien.

gigante cumbre | los Reinos de las cumbres | reino | O8F6 | megalito #b8c0c4 #7f95a8 #d0b060 | 0 | Desde arriba las fronteras no se ven. Hay que bajar para pelearse, y da pereza.
gigante pasos | los Gigantes nómadas | nomada | F7L4 | carpa #c8c4b8 #8f9aa0 #8a4a3a | 1 | Los valles son huellas. Alguien caminó antes y no era chico.
gigante trueno | los Imperios de los gigantes | imperio | O5F4 | megalito #a8a8a0 #6a7480 #a83a34 | 2 | El trueno manda sin gritar dos veces.

draconido solio | los Imperios dracónicos | imperio | O5S5C3 | cupula #c89a78 #8a3a34 #e0b040 | 0 | La sangre recuerda haber volado. Gobernar es volver a hacerlo con otros.
draconido honor | las Repúblicas guerreras | legion | O5L4 | templo #c8ac88 #7a4a4a #4f7fa8 | 1 | Nadie nace dracónido del todo: el resto se jura. | asamblea ciud_militar
draconido ascua | los Dracónidos nómadas | nomada | S8C3 | carpa #b88a60 #90503a #e08a34 | 2 | Un clan es un fuego que se lleva de un lugar a otro sin dejarlo apagar.
draconido llama | las Órdenes dracónicas | orden | O7 | cupula #a88a84 #5f3f58 #e8a83c | 3 | Hubo un aliento primero y las palabras vinieron después. Rezar es respirar con cuidado.

gargola aguja | las Ciudades sagradas | sagrado | L4O5 | cripta #a4a09c #6a6a78 #c0a868 | 0 | Alguien las puso a mirar y se fue. Siguen mirando, por si vuelve.
gargola escombro | los Clanes de ruinas | clan | O5S3 | cripta #8a867c #5f5c58 #6f9a70 | 1 | Lo roto también es una casa, y hace menos preguntas.
gargola vigía | los Reinos de montaña | reino | O9F2 | cueva #8c8c90 #585a68 #a84a40 | 2 | Quietas se ve más. El reino es todo lo que se alcanza a cuidar sin dormir.

golem obra | las Ciudades de constructores | gremio | L5O5 | megalito #b0a48c #7f7060 #4fa0b0 | 0 | Fueron hechos para levantar muros. Ahora eligen cuáles.
golem núcleo | las Repúblicas de los núcleos | academia | O5S3 | plano #a8a8a0 #606c78 #5fd0c0 | 1 | Piensan despacio y a coro. Una duda compartida pesa la mitad.
golem custodia | las Órdenes guardianas | orden | O6S4 | cripta #989488 #6a6458 #d0a848 | 2 | La orden decía «proteger». No decía a quién, y ahí empezó la conciencia.

titan albor | las Dinastías primordiales | reino | O7M3 | templo #e6dcc4 #b08a50 #5f7fb8 | 0 | Recuerdan cuando el cielo quedaba más cerca, y se les nota en el trato.
titan elemento | los Clanes elementales | clan | O6C3F3 | megalito #9a8f88 #5f5a60 #e0702c | 1 | Fuego, agua, piedra y viento son cuatro parientes que no se ponen de acuerdo.
titan camino | los Titanes errantes | nomada | L5S4 | megalito #b4ac98 #8a8270 #7a5aa0 | 2 | Cada mil años conviene dar la vuelta entera y ver qué cambió.

vampiro velada | las Aristocracias nocturnas | casas | O5F5B2 | cripta #7f7480 #40303f #a82a3a | 0 | La sangre es una deuda antigua. Los buenos modales, el interés.
vampiro cortina | las Repúblicas ocultas | oculto | L4R3F2 | tejado #8a8088 #4a4454 #8a2f4a | 1 | El mejor gobierno es el que los vecinos no saben que existe.
vampiro bruma | los Clanes vampíricos nómadas | nomada | F6B4 | carpa #6f6870 #4a3a44 #b0404a | 2 | Un cofre con tierra, una noche larga y nadie que cuente los años.

esqueleto osario | los Reinos de los antiguos | reino | S5O4 | cripta #b8b09c #7a7468 #4f7f9a | 0 | El rey murió hace trescientos años y sigue siendo puntual.
esqueleto filas | las Legiones eternas | legion | L4S4 | cripta #a89f8c #605a54 #a8382f | 1 | La orden fue «no se muevan de acá». Con el tiempo hicieron una ciudad.
esqueleto libres | las Comunidades libres de huesos | comuna | L5F2 | tejado #c0b8a4 #7f7a80 #6fa86f | 2 | Ya no deben nada: ni comida, ni miedo, ni obediencia. ¿Qué se hace con tanta tarde?

espectro corte | las Cortes ancestrales | casas | O4F5 | cripta #9aa0b0 #5a6078 #b0c8e0 | 0 | Mientras alguien diga su nombre, el muerto conserva el cargo.
espectro umbral | las Comunidades del umbral | sagrado | B4F4 | cripta #a8acb4 #6a7480 #8fd0c0 | 1 | No están de este lado ni del otro: tienen la puerta, y la cuidan.
espectro cuenta | las Órdenes vengadoras | orden | O4S3F3 | cripta #868a98 #46465c #c84a5a | 2 | Hay una cuenta sin cerrar. Cuando se cierra, uno descansa; por eso cuesta tanto.

liche tomo | los Imperios arcanos | imperio | S5O5 | cripta #8f8a96 #4a3f68 #7fe0a0 | 0 | El que sabe no muere. El que no muere termina sabiendo. No hay otra política. | magia_licencia tes_central
liche glosa | las Repúblicas de eruditos | academia | F4O4L2 | cupula #a09aa8 #5a5080 #d0b868 | 1 | Llevan cuatro siglos discutiendo una nota al pie, y es la nota más importante del mundo.
liche sello | las Órdenes de guardianes | orden | O6F4 | cripta #86888c #4f5460 #68c8d8 | 2 | Hay libros que no deben abrirse. Alguien tiene que quedarse para siempre al lado.

driade copa | los Reinos arbóreos | bosque | B9 | arbol #7a5f40 #4a8a48 #e8a0b0 | 0 | La reina es un roble. Contesta en primavera.
driade raíces | las Confederaciones del bosque | comuna | B7R3 | arbol #846a48 #6a9a50 #d8c860 | 1 | Por debajo se dan la mano hasta los árboles que arriba se tapan el sol. | reforestar prop_comunal
driade yema | los Santuarios vivientes | sagrado | B6C3 | arbol #907450 #80a85c #b070b0 | 2 | Cada semilla es una oración que alguien contesta dentro de cien años.

hada corte | las Cortes feéricas | casas | B7L3 | hongo #ece0ec #b06aa8 #e8d070 | 0 | Hay dos cortes y un baile. Quien pisa mal queda invitado para siempre.
hada corola | las Comunidades libres de hadas | comuna | L6B4 | hongo #f0e8d0 #7ab0c8 #e89080 | 1 | Nadie manda en un prado y sin embargo florece todo junto.
hada estación | los Reinos estacionales | reino | B5F3C3 | arbol #b89c80 #d08a50 #80b0d0 | 2 | Cuatro coronas y un solo trono: cada estación se sienta tres meses y se levanta sin discutir. | mandato suc_elect

tiefling puerto | las Repúblicas cosmopolitas | mercantil | M6R4S2 | cupula #c8a890 #8a4058 #e0a848 | 0 | Todos vienen de algún lado del que no se habla. Eso los hace vecinos. | ciud_merito tolerancia
tiefling pacto | los Principados de linaje | casas | S5O4 | almenado #a87a70 #5f3040 #d88a3a | 1 | Un antepasado firmó algo. Los nietos leen la letra chica.
tiefling borde | las Confederaciones fronterizas | clan | S6C3 | almenado #b88a68 #7a4a3a #c8483a | 2 | En la frontera no importan los cuernos: importa si uno se queda cuando se pone feo.

aasimar sol | los Reinos solares | reino | L6C4 | templo #f2e6c4 #d0a040 #5f94c8 | 0 | La luz no pide permiso ni elige ventana.
aasimar balanza | las Repúblicas de justicia | academia | L5M3 | templo #ece8dc #7f98b8 #d8b04c | 1 | Quien juzga a otro queda juzgado por cómo lo hizo. | presuncion apelacion
aasimar senda | las Órdenes peregrinas | orden | O5S3 | cupula #e0d8c8 #a88a5a #b04a50 | 2 | El templo está al final del camino, y el final del camino se corre.

licantropo colmillo | los Clanes de las montañas | clan | O8F4 | choza #7f6a54 #6a6458 #a83a34 | 0 | La luna llama a todos por el mismo nombre.
licantropo lobera | los Reinos de los bosques | feudal | B8F3 | tejado #8a7258 #54604c #c8a050 | 1 | El que guía va adelante en la caza y atrás en la nieve.
licantropo huella | las Confederaciones nómadas de la manada | nomada | F6L4 | carpa #948270 #6f6a64 #5f86a8 | 2 | Siempre hay otra colina. La manada es lo que no cambia al otro lado.

felino duna | los Reinos del desierto | reino | S9C5 | cupula #e0bc84 #4f9a98 #d8a040 | 0 | El sol es de quien encuentra la sombra primero.
felino liana | las Ciudades selváticas | casas | B7C6 | talud #c0ac84 #4f7a4c #d0603a | 1 | No se ruge en la mesa. Se ruge después.
felino vela | las Repúblicas marítimas felinas | marino | M8C3 | plano #ecdcb8 #c0683c #3f86a8 | 2 | Odian mojarse, y por eso hacen los mejores barcos.

rata trono | los Imperios subterráneos | imperio | O6R3 | madriguera #6a6056 #46403c #a83a3a | 0 | Debajo de cada imperio hay otro más viejo, con más habitantes y mejor memoria. | toque_queda recl_imperial
rata feria | las Repúblicas mercantiles de las ratas | mercantil | R5L4 | chatarra #8a7a64 #5f5448 #d0a03a | 1 | La basura de uno es el capital de otro. Falta saber quién es uno.
rata cloaca | los Clanes de las alcantarillas | clan | R5S2 | madriguera #6f6c5c #4a5044 #7fae4a | 2 | Un hermano por cada baldosa. Que venga el gato.

aviaro dosel | los Imperios celestes | imperio | O9 | nido #d0c4a4 #5f86b8 #e0b04a | 0 | El que ve primero decide. El que decide primero, vuela más alto.
aviaro percha | las Repúblicas de las alturas | academia | O7L3 | nido #c0b48c #7f8f58 #d0683c | 1 | Desde arriba se entiende el dibujo. Abajo cada uno cree que su surco es el mundo.
aviaro rumbo | las Confederaciones migratorias del ala | nomada | L4F4M3 | nido #b8a884 #90704c #4f9aa8 | 2 | Vuela adelante el que no está cansado. No hace falta más constitución.

tortuga rada | los Reinos costeros | reino | M8C2 | madriguera #a8a884 #5f8a68 #d0a850 | 0 | Hoy se empieza lo que inaugurarán los nietos. No hay por qué correr.
tortuga cauce | las Confederaciones fluviales de la tortuga | agrario | R9 | madriguera #a0a07c #6a8a50 #4f8fa8 | 1 | El río tarda mil años en doblar. Tiene razón.
tortuga atolón | las Repúblicas marítimas de la tortuga | marino | M9 | coral #c0c4a8 #4f9490 #e0a05a | 2 | Se nace en una playa, se vive en el mar y se vota en la misma playa.

insectoide panal | los Imperios colmena | colmena | L6S4C3 | colmena #d0a864 #a8783c #5f3a20 | 0 | Hay un solo pensamiento y muchas patas.
insectoide castas | las Repúblicas de castas | gremio | L5C4 | colmena #c09a70 #8a6a44 #3f8a80 | 1 | Cada casta vota lo que sabe. La obrera decide el túnel; la guerrera, la puerta. | estamental asamblea
insectoide enjambre | los Clanes errantes del enjambre | nomada | S6L4 | colmena #b8986c #7f6a48 #a83a50 | 2 | La reina viaja en el medio. El centro del mundo se mueve.
insectoide celda | las Ciudades independientes | mercantil | L4R4C2 | colmena #dcb880 #90603a #6f9a3a | 3 | Una salió de la fila, no pasó nada, y desde entonces salen.

ursino invierno | los Reinos boreales | feudal | F8B4 | tejado #94785c #6a7f8c #a8483a | 0 | El invierno es largo y la paciencia es más larga. Quien guarda, gobierna.
ursino panales | las Confederaciones forestales | bosque | B9F3 | arbol #7f6248 #5a704a #d8a03c | 1 | El bosque da miel una vez por año. El resto del año se conversa de la miel.
ursino feria | las Ciudades mercantiles del oso | mercantil | R5F4B2 | tejado #b89870 #8a4f3a #3f7f8a | 2 | Un buen trato se cierra con un abrazo, y conviene que sea bueno.

zorro linternas | los Reinos caravaneros | mercantil | S5L5 | alero #e6d4b0 #b0503a #d8a040 | 0 | El camino más corto pasa por la casa de quien uno quiere conocer.
zorro mesa | las Repúblicas diplomáticas | academia | L6R3 | alero #ece0c8 #c0643c #4f7f8a | 1 | Ganar es que el otro vuelva a su casa contento de haber perdido. | embajadas tratados
zorro matorral | los Clanes zorrunos del bosque | bosque | B8F2 | madriguera #b89060 #8a5a3a #d86a3a | 2 | Nueve entradas y una sola puerta de verdad.

sirenido arrecife | los Reinos de los arrecifes | reino | M9C3 | coral #e8c8b8 #d0707a #6fd0c8 | 0 | El primer canto levantó el arrecife. Cada casa es una nota que se quedó.
sirenido corriente | las Confederaciones oceánicas | marino | M9 | coral #d0d8d0 #5f9ab8 #e8b070 | 1 | La corriente no tiene orillas y se la reconoce igual.
sirenido abismo | las Ciudades de las profundidades | oculto | M8F3 | coral #8a90b0 #4a4a80 #70e0d8 | 2 | Donde no llega la luz cada uno trae la suya.

triton tridente | los Imperios submarinos | imperio | M9 | coral #b0c4c4 #3f7a90 #e0b850 | 0 | El mar es uno solo y no necesita dos reyes.
triton muelle | las Repúblicas portuarias | mercantil | M8R4 | templo #d8dccc #4f8f9a #d07a4a | 1 | Media calle seca y media mojada: así nadie se siente visita.
triton islote | las Confederaciones de islas | marino | M9C2 | nido #b8ac84 #5f9088 #c85a4a | 2 | Una isla sola es una roca. Diez son un camino.

sahuagin fauce | los Imperios depredadores | guerrero | M9 | coral #7f8a70 #3f5a54 #c8342c | 0 | Nadar o hundirse. Morder o alimentar. Lo demás es espuma.
sahuagin fosa | los Clanes de las profundidades | clan | M8F2 | coral #64707a #3a4458 #90c040 | 1 | Abajo, donde aprieta, se sabe quién es quién.
sahuagin colmillar | las Confederaciones de arrecifes | legion | M8C4 | coral #a09878 #5a6a50 #d86a3a | 2 | Cada arrecife caza su agua. Al que entra lo cazan todos.

anfibio juncal | los Reinos de los deltas | reino | R9C3 | nido #b0a468 #6f9048 #d07848 | 0 | La lluvia es una visita. La creciente, una visita con familia.
anfibio nenúfar | las Repúblicas lacustres | comuna | R7B2 | hongo #c8c88c #5fa068 #e8a8b8 | 1 | Cuando cantan todos juntos es una votación. | asamblea aguas
anfibio charco | las Confederaciones pantanosas | clan | R8C4 | nido #8f8a58 #5f7a40 #a860a0 | 2 | Todo charco fue mar y todo mar va a ser charco.
`;
const plain = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const strip = (t: string): string => t.replace(/^(los|las|el|la) /, '');
export const PEOPLES: readonly People[] = ROWS.trim().split('\n').filter(Boolean).map((row): People => {
  const [head, title, way, land, house, arm, view, own] = row.split('|').map((x) => x.trim()), [race, key] = head.split(' '), l = LIFE[way], [form, wall, roof, trim] = house.split(' '), [kind, mat, half] = MAKE[form as Form], r = RACE[race], id = plain(`${race}_${key}`), laws = own ? (own.split(' ') as [string, string]) : l.laws;
  const at: Partial<Land> = {}; for (const [, c, n] of land.matchAll(/([A-Z])(\d)/g)) at[LAND[c]] = +n / 9; const name = strip(title), lean = { ...l.lean }; for (const q of own ? [...l.laws, ...laws] : laws) lean[q] = Math.max(lean[q] ?? 0, laws.includes(q) ? 9 : 5);
  // Los elfos, los enanos y los orcos también pueden vivir según una cosmovisión histórica, pero prefieren la propia.
  return { id, race, way, name: name[0].toUpperCase() + name.slice(1), adj: `de ${title}`, icon: l.icon, view, court: l.court, land: at, sp: { [r]: r === 0 ? 0.3 : r < 4 ? 1 : 0 }, grows: l.grows, gift: l.gift, value: l.value, arm: `${race}_${+arm + 1}`, laws, lean, gov: l.gov, like: l.like, fort: l.fort, style: { wall, kind, beam: half ? '#5b4030' : trim, half, roof, mat, form: form as Form, trim } };
});
export const PEOPLE: Record<string, People> = Object.fromEntries(PEOPLES.map((p) => [p.id, p]));
/** Rito de cada raza: mes, nombre, qué se hace y qué deja. Sus culturas lo comparten, como una lengua. */
export const RACE_RITE: Record<string, [number, string, string, 'animo' | 'lealtad' | 'descanso' | 'fe' | 'trato' | 'armas' | 'saber']> = {
  humano: [8, 'Feria de la cosecha', 'Se pagan deudas, se cierran tratos y se bailan tres noches.', 'trato'], elfo: [4, 'Noche de las hojas nuevas', 'Se canta hasta el amanecer sin repetir una canción.', 'animo'], enano: [10, 'Día del yunque', 'Cada uno muestra lo mejor que hizo en el año.', 'saber'], orco: [6, 'Prueba de sangre', 'Combates sin filo entre clanes; quien cae invita.', 'armas'],
  alto_elfo: [2, 'Lectura de los anales', 'Se lee en voz alta un siglo elegido por sorteo.', 'saber'], drow: [11, 'Noche sin velas', 'Se apaga todo y cada casa dice una sola verdad.', 'lealtad'], elfo_silvano: [3, 'Primer retoño', 'Cada familia planta un árbol y le pone nombre.', 'fe'], elfo_marino: [5, 'Bendición de las velas', 'Se arrojan flores al agua por los que no volvieron.', 'trato'],
  goblin: [7, 'Gran trueque', 'Todo cambia de manos tres veces antes de la noche.', 'animo'], mediano: [9, 'Segunda cena', 'Mesa larga en la calle; se empieza a comer y no se sabe cuándo se termina.', 'animo'], gnomo: [1, 'Feria de los inventos', 'Se muestra lo que anduvo y se premia lo que explotó mejor.', 'saber'], kobold: [0, 'Entrega al Gran Padre', 'Se lleva una moneda a la cueva más honda.', 'lealtad'], ogro: [10, 'La gran olla', 'Se cocina todo junto y se cuentan las peleas viejas.', 'trato'],
  minotauro: [6, 'Noche del laberinto', 'Se entra sin luz y se sale con una promesa.', 'fe'], centauro: [4, 'La gran carrera', 'Dos días de galope alrededor de la tierra propia.', 'armas'], lagarto: [6, 'Sol alto', 'Todo el pueblo se tiende al sol y nadie manda.', 'descanso'], arpia: [2, 'Canto de los riscos', 'Coro de una sola nota contra el viento.', 'animo'], gnoll: [8, 'Risa larga', 'Se ríe hasta que se vayan los malos espíritus.', 'trato'], satiro: [8, 'Vendimia', 'Se pisa la uva y se perdona todo.', 'animo'], ciclope: [0, 'Primer golpe', 'Se enciende la fragua del año con un solo martillazo.', 'fe'], gigante: [11, 'Banquete del deshielo', 'Se comparte lo último del invierno.', 'trato'], draconido: [5, 'Renovación del juramento', 'Se repite el juramento ante una llama.', 'lealtad'], gargola: [9, 'Vigilia de los nombres', 'Se dicen los nombres de todos los que cuidaron.', 'fe'], golem: [3, 'Día de la pregunta', 'Cada uno hace en público una pregunta que no sabe contestar.', 'saber'], titan: [0, 'Recuento de las edades', 'Se cuenta otra vez cómo empezó el mundo, y no coinciden.', 'saber'],
  vampiro: [10, 'Baile de la noche más larga', 'Máscaras, reverencias y una tregua hasta el alba.', 'lealtad'], esqueleto: [9, 'Revista de las filas', 'Se pasa lista a vivos y muertos; contestan todos.', 'lealtad'], espectro: [10, 'Noche del umbral', 'Se dejan abiertas las puertas y se escucha.', 'fe'], liche: [1, 'Disputa solemne', 'Un año de lecturas se discute en una noche.', 'saber'], driade: [3, 'Floración', 'Todo florece el mismo día y nadie trabaja.', 'descanso'], hada: [5, 'Baile del solsticio', 'Se baila en ronda y se paga lo prometido.', 'animo'], tiefling: [7, 'Quema de los pactos', 'Se queman papeles de deudas viejas.', 'trato'], aasimar: [6, 'Día de la luz', 'Se visita a los presos y a los enfermos.', 'fe'],
  licantropo: [9, 'Luna de la manada', 'Se sale a cazar juntos y se vuelve juntos.', 'armas'], felino: [7, 'Siesta sagrada', 'Un día entero sin hacer nada, con ceremonia.', 'descanso'], rata: [11, 'Noche de las migas', 'Se comparte lo guardado y se cuentan los hermanos.', 'trato'], aviaro: [2, 'Primer vuelo', 'Los jóvenes saltan y todo el pueblo mira.', 'lealtad'], tortuga: [1, 'Vuelta a la playa', 'Se camina hasta donde se nació.', 'descanso'], insectoide: [4, 'Danza de las rutas', 'Se baila el camino a la mejor comida.', 'saber'], ursino: [10, 'Última comida', 'Se come por tres meses en una tarde.', 'descanso'], zorro: [8, 'Desfile de las linternas', 'Cada quien lleva una cara que no es la suya.', 'animo'],
  sirenido: [5, 'Gran coro', 'Cantan todas las aguas y se casan muchos.', 'trato'], triton: [6, 'Justa de los tridentes', 'Se compite entre olas por una corona de nácar.', 'armas'], sahuagin: [7, 'Marea roja', 'Se caza lo más grande que haya cerca.', 'armas'], anfibio: [4, 'Coro de la lluvia', 'Se canta hasta que llueve; siempre llueve.', 'fe'],
};
