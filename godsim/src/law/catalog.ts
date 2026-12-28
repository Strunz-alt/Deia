import type { Branch, FactionKind, InstKind } from './types';

/** Situación del reino con la que se juzga si una ley conviene. Son mediciones, no opiniones. */
export interface Ctx {
  pop: number; towns: number; war: boolean; exh: number; crime: number; impunity: number; hungry: number; food: number; gini: number; deficit: number; reserve: number; corr: number; evasion: number; trust: number; legit: number; stab: number;
  strangers: number; slaves: number; conquered: number; plural: number; trade: number; debts: number; pious: number; amb: number; agr: number; soldiers: number; judges: number; officials: number; burden: number; suits: number; merchants: number; farmers: number; priests: number; nobles: number; orphans: number;
  /** Trabajo: cansancio medio, accidentes cada cien adultos por año, salario real, parte de la gente endeudada con la despensa, bronca, parte de asalariados y de ancianos. */ tired: number; hurt: number; wage: number; owing: number; anger: number; workers: number; elders: number;
  /** Suelo (0-1), bosque cercano (0-1), juristas (fuerza de las escuelas), oro frente a lo que hace falta, nivel de precios. */ soil: number; wood: number; school: number; gold: number; infl: number; /** Inflación anual, desocupación, crecimiento anual del producto por persona, deuda pública sobre producto y parte de metal bajo en la moneda. */ pi: number; un: number; grow: number; debt: number; alloy: number;
  /** Leyes sueltas de cada rama, fuera de todo código, y coherencia del código si lo hay. */ loose: Partial<Record<Branch, number>>; /** Inclinación de las escuelas de derecho a codificar, -1 a 1. */ codify: number;
}
export type Likes = Partial<Record<FactionKind, number>>;
export interface LawDef {
  id: string; name: string; branch: Branch; group: string; /** Qué hace, tal como lo ejecuta el código. */ desc: string;
  /** Sólo una ley por casillero puede regir a la vez. */ slot?: string; /** Leyes incompatibles: al sancionar ésta, caen. */ vs?: string[]; /** Leyes sin las cuales no tiene sentido. */ with?: string[];
  tech?: string; pop?: number; towns?: number; /** Carga sobre la administración. */ cost: number;
  who: string; inst: InstKind[]; pen?: string; /** Valor ajustable: nombre, inicial, mínimo, máximo, paso, unidad. */ p?: [string, number, number, number, number, string];
  /** Cosmovisión de la que sale (culture/cosmos.ts). */ cult?: string;
  like: Likes; /** Conveniencia para el gobierno, de -100 a 100. */ need: (c: Ctx) => number;
}
const all: LawDef[] = [];
type Opt = Partial<Omit<LawDef, 'id' | 'name' | 'branch' | 'group' | 'desc'>>;
let B: Branch = 'constitucional', G = '', D: Opt = {};
const L = (id: string, name: string, desc: string, like: Likes, need: LawDef['need'], o: Opt = {}) => all.push({ id, name, branch: B, group: G, desc, cost: 1, who: 'Todo el reino', inst: [], ...D, ...o, like, need });
/** Conveniencia de codificar: cuantas más leyes sueltas tenga la rama y más formadas estén las escuelas, mejor. */
const code = (b: Branch) => (c: Ctx): number => (c.loose[b] ?? 0) * 3.4 * (1 + c.codify) + c.school * 1.5 + (c.stab > 40 ? 3 : -4) - 11;
const ar = 'aristocratas', ca = 'campesinos', co = 'comerciantes', at = 'artesanos', mi = 'militares', sa = 'sacerdotes', es = 'esclavos', cm = 'comunes', go = 'gobernantes';


// ================================================================ I. Constitucional
B = 'constitucional'; G = 'Sucesión y mandato'; D = { who: 'Quien gobierna', inst: ['corona'] };
L('suc_hered', 'Sucesión hereditaria', 'El poder pasa al primer hijo adulto; si no hay, a los hermanos. Un pariente ambicioso puede disputarlo.', { [go]: 3, [ar]: 1, [cm]: -1 }, (c) => (c.legit > 55 ? 12 : -8), { slot: 'suc' });
L('suc_elect', 'Sucesión electiva', 'Al quedar vacante el poder, los electores votan entre tres candidatos. Votan la asamblea, el Senado o los ancianos, según cuál exista.', { [go]: -3, [ar]: 1, [cm]: 2, [co]: 2 }, (c) => (c.legit < 40 ? 22 : 0), { slot: 'suc', inst: ['asamblea', 'senado', 'ancianos'] });
L('suc_imperial', 'Ley de sucesión imperial', 'Quien gobierna designa en vida a la persona más capaz de su confianza, sea o no de su sangre. Evita la guerra civil si la legitimidad supera 40.', { [mi]: 1, [go]: 1, [ar]: -1 }, (c) => (c.towns > 4 ? 25 : -20), { slot: 'suc', towns: 3 });
L('mandato', 'Mandato temporal', 'El gobierno dura un plazo fijo; al vencer hay elección o nueva designación.', { [go]: -3, [cm]: 2, [co]: 1, [ar]: 1 }, (c) => (c.legit < 45 ? 14 : -6), { p: ['Años de mandato', 4, 1, 10, 1, 'años'] });
L('reeleccion', 'Reelección indefinida', 'Quien termina un mandato puede volver a presentarse. Sin esta ley queda excluido.', { [go]: 3, [cm]: -1, [ar]: -1 }, (c) => (c.legit > 60 ? 15 : -8), { with: ['mandato'] });
G = 'Instituciones y límites'; D = {};
L('consejo_ancianos', 'Consejo de ancianos', 'Las personas de más edad y prestigio forman un consejo que opina sobre cada proyecto y, si falta otro cuerpo, elige gobernante.', { [ar]: 1, [ca]: 1, [sa]: 1, [cm]: 1 }, (c) => (c.pop < 250 ? 14 : -4), { inst: ['ancianos'] });
L('senado', 'Senado legislativo', 'Las familias con más patrimonio y fama ocupan bancas vitalicias y votan cada ley.', { [ar]: 3, [co]: 1, [go]: -2, [cm]: -1 }, (c) => (c.pop > 120 ? 12 : -15) + (c.legit < 45 ? 10 : 0), { inst: ['senado'], tech: 'escritura', pop: 60, cost: 2 });
L('asamblea', 'Asamblea popular', 'Vota toda la ciudadanía adulta de la capital. Sin ciudadanía no hay voto.', { [cm]: 3, [ca]: 2, [at]: 2, [ar]: -2, [go]: -2 }, (c) => (c.stab < 45 ? 14 : -4), { inst: ['asamblea'], cost: 2 });
L('magistraturas', 'Magistraturas anuales', 'Cada año se eligen magistrados que votan los proyectos.', { [ar]: 1, [cm]: 1, [co]: 1, [go]: -1 }, (c) => (c.pop > 100 ? 10 : -10) + c.suits * 2, { inst: ['magistrados'], tech: 'escritura', cost: 2 });
L('veto_mag', 'Derecho de veto de magistrados', 'Un magistrado o tribuno puede frenar un proyecto aprobado si perjudica a su grupo.', { [cm]: 1, [ar]: 1, [go]: -2 }, () => -4, { inst: ['magistrados', 'tribunado'] });
L('tribunado', 'Tribunado popular', 'La gente común elige tribunos. Con derecho de veto, frenan lo que perjudica a campesinos, artesanos y comunes.', { [cm]: 3, [ca]: 2, [at]: 2, [ar]: -3, [go]: -1 }, (c) => (c.stab < 40 ? 24 : 0) + (c.gini > 0.55 ? 10 : 0), { inst: ['tribunado'] });
L('censura', 'Censura pública', 'Una vez por año pierde su cargo, sea senador, magistrado, juez o recaudador, quien robó o fue condenado.', { [cm]: 1, [ar]: -1 }, (c) => c.corr * 0.9 - 8, { inst: ['senado', 'magistrados'] });
L('poderes_emerg', 'Poderes extraordinarios de emergencia', 'Con guerra, hambre o revuelta se gobierna por decreto durante medio año, sin votaciones.', { [mi]: 2, [go]: 2, [cm]: -1, [ar]: -1 }, (c) => (c.war ? 18 : 0) + (c.stab < 35 ? 16 : 0) - 6, { inst: ['corona'] });
L('codificacion', 'Recopilación de leyes', 'Las normas sueltas se copian en un solo libro, sin ordenarlas ni corregirlas: administrar las que no están en un código cuesta un 20 % menos.', { [cm]: 1, [co]: 1, [go]: 1 }, (c) => (c.stab > 40 ? 9 : 0), { tech: 'escritura' });
L('limite_const', 'Limitación constitucional del gobernante', 'Ninguna ley sale por decreto: siempre vota otra institución. Las conjuras pierden motivo.', { [ar]: 2, [co]: 2, [cm]: 2, [go]: -3 }, (c) => (c.legit < 40 ? 22 : -10));
G = 'Acceso a la ciudadanía';
L('ciud_nac', 'Ciudadanía por nacimiento', 'Quien nace en el reino es ciudadano, aunque sus padres sean forasteros.', { [cm]: 1, [co]: 1, [ar]: -1 }, (c) => c.strangers * 40 - 4);
L('ciud_merito', 'Ciudadanía por mérito', 'Cada año se admite a los forasteros con fama o maestría en su oficio.', { [at]: 1, [co]: 2, [ar]: -1 }, (c) => c.strangers * 50 - 3, { inst: ['magistrados', 'corona'] });

// ================================================================ II. Penal y procesal
B = 'penal'; G = 'Delitos tipificados'; D = { inst: ['tribunales'], cost: 1 };
L('del_personas', 'Delitos contra las personas', 'Se persiguen homicidio, lesiones, secuestro, rapto, tortura y violencia en el hogar. La costumbre sólo castiga el homicidio y el hurto.', { [cm]: 2, [ca]: 1 }, (c) => 8 + c.crime * 1.2);
L('del_bienes', 'Delitos contra la propiedad', 'Se persiguen robo, saqueo, incendio, vandalismo, abigeato, usurpación y falsificación de títulos.', { [co]: 2, [ar]: 2, [at]: 1, [ca]: 1 }, (c) => 6 + c.crime * 1.2);
L('del_estado', 'Delitos contra el Estado', 'Se persiguen traición, rebelión, deserción, corrupción, malversación, espionaje, evasión y falsificación de moneda.', { [go]: 3, [mi]: 2, [cm]: -1 }, (c) => 8 + c.corr * 0.6 + (c.war ? 10 : 0) + c.evasion * 20);
L('del_sacros', 'Delitos contra los dioses', 'Se persiguen blasfemia, sacrilegio y profanación de tumbas.', { [sa]: 3, [cm]: -1, [co]: -1 }, (c) => (c.pious - 55) * 1.1 + c.priests * 150);
L('cultos_prohib', 'Prohibición de cultos ajenos', 'Practicar otra fe es delito. Las minorías pierden lealtad.', { [sa]: 2, [co]: -2, [cm]: -1 }, (c) => (c.pious - 62) * 1.2 - c.plural * 40, { vs: ['tolerancia'] });
L('deberes_rel', 'Obligaciones religiosas', 'Faltar a los ritos es una falta leve. La gente dedica más tiempo a rezar.', { [sa]: 3, [at]: -1, [co]: -1 }, (c) => (c.pious - 60) * 0.9);
L('tolerancia', 'Tolerancia de cultos', 'Las diferencias de fe no restan lealtad a los pueblos.', { [co]: 2, [cm]: 1, [sa]: -2 }, (c) => c.plural * 70 - 8, { vs: ['cultos_prohib'], inst: [] });
G = 'Penas'; D = { inst: ['tribunales'], who: 'Personas condenadas' };
L('multa', 'Multas', 'Faltas y delitos leves se pagan al Estado. Quien no puede pagar queda debiendo.', { [ar]: 1, [go]: 1 }, (c) => 12 + (c.deficit > 0 ? 8 : 0));
L('indemnizacion', 'Indemnizaciones privadas', 'El condenado repara a la víctima o a su familia con sus propios bienes.', { [cm]: 2, [co]: 1, [ca]: 1 }, () => 14);
L('prision', 'Prisión', 'Los condenados se encierran en una cárcel construida, con guardias y ración pública. Sin cárcel se aplica otra pena; sin guardias se fugan.', { [co]: 1, [cm]: 1 }, (c) => c.crime * 1.5 - 4 + (c.pop > 200 ? 8 : -12), { pop: 80, cost: 3, tech: 'construccion' });
L('exilio', 'Exilio', 'El condenado sale del territorio y no puede volver a establecerse en el reino.', { [ar]: 1 }, () => 9);
L('trabajos_forz', 'Trabajos forzados', 'El condenado trabaja en canteras, bosques y obras sin paga hasta cumplir el plazo.', { [at]: -1, [go]: 1 }, (c) => 4 + c.crime + (c.deficit > 0 ? 6 : 0), { cost: 2 });
L('corporales', 'Castigos corporales', 'Azotes por delitos medianos: el condenado pierde salud y ánimo.', { [mi]: 1, [cm]: -1, [es]: -2 }, (c) => (c.agr - 50) * 0.5 + 2);
L('pena_muerte', 'Pena de muerte', 'Se ejecuta a los culpables de los delitos más graves.', { [mi]: 1, [go]: 1, [sa]: -1 }, (c) => (c.agr - 48) * 0.6 + c.crime * 0.6);
L('confiscacion', 'Confiscación por condena', 'Los bienes y tierras del condenado por delitos graves pasan al Estado.', { [go]: 2, [ar]: -3, [co]: -2 }, (c) => (c.deficit > 0 ? 14 : -6));
L('composicion', 'Composición pecuniaria', 'La familia ofendida acepta un pago y el pleito termina sin otra pena.', { [ar]: 1, [ca]: 1, [co]: 1 }, (c) => (c.pop < 200 ? 14 : 2));
L('talion', 'Ley del talión', 'La pena repite el daño: quien mata muere y quien hiere recibe la misma herida.', { [cm]: 1, [ca]: 1, [ar]: -1, [sa]: -1 }, (c) => (c.pop < 300 ? 8 : 0) + (c.agr - 55) * 0.4);
L('indulto', 'Indulto', 'Quien gobierna puede perdonar a un condenado famoso o cercano. Suma apoyo o parece favoritismo, según el caso.', { [go]: 2, [cm]: -1 }, (c) => (c.legit > 55 ? 4 : -2), { inst: ['corona'] });
B = 'procesal'; G = 'Procedimiento'; D = { inst: ['tribunales'], who: 'Partes y jueces' };
L('juicio_publico', 'Juicio público', 'Los juicios son a la vista de todos: suben la confianza y cuesta más comprar al juez.', { [cm]: 2, [at]: 1, [ar]: -1 }, (c) => (50 - c.trust) * 0.5, { slot: 'publicidad_juicio' });
L('juicio_privado', 'Juicio privado', 'El juez resuelve a puertas cerradas y en la mitad del tiempo, con más riesgo de arreglos.', { [ar]: 2, [go]: 1, [cm]: -2 }, (c) => (c.suits > 8 ? 10 : -6), { slot: 'publicidad_juicio' });
L('jueces_elect', 'Jueces elegidos por ciudadanos', 'Cada pueblo elige por votación a sus jueces entre la gente más respetada.', { [cm]: 2, [ca]: 1, [ar]: -1, [go]: -1 }, (c) => c.pop / 40 + c.suits * 2 - 4 + (c.trust < 40 ? 8 : 0), { slot: 'jueces', cost: 2 });
L('jueces_desig', 'Jueces designados por el gobernante', 'Se nombra como jueces a las personas más instruidas y leales al gobierno.', { [go]: 2, [ar]: 1, [cm]: -1 }, (c) => c.pop / 40 + c.suits * 2 - 2, { slot: 'jueces', cost: 2 });
L('jueces_sacer', 'Jueces sacerdotales', 'Los sacerdotes juzgan en el templo, además de oficiar.', { [sa]: 3, [co]: -1 }, (c) => (c.pious - 55) * 0.8 + c.suits, { slot: 'jueces' });
L('jurado', 'Tribunal de jurado', 'Siete ciudadanos votan la culpabilidad, cada uno según las pruebas y su relación con el acusado.', { [cm]: 2, [at]: 1, [ar]: -1 }, (c) => (c.trust < 45 ? 12 : 0), { slot: 'prueba', cost: 2 });
L('combate', 'Juicio por combate', 'Acusador y acusado pelean: vence quien mejor combate, no quien tiene razón.', { [mi]: 2, [cm]: -1, [co]: -2 }, (c) => (c.agr - 66) * 0.7, { slot: 'prueba' });
L('ordalia', 'Ordalía', 'Una prueba física decide. Deja heridas y acierta por azar.', { [sa]: 1, [co]: -2 }, (c) => (c.pious - 68) * 0.6, { slot: 'prueba' });
L('apelacion', 'Derecho de apelación', 'Una condena grave puede revisarse una vez ante la capital. Corrige errores y demora.', { [cm]: 1, [ar]: 1, [co]: 1 }, (c) => (c.trust < 50 ? 10 : 2) - c.suits, { cost: 2 });
L('resp_judicial', 'Responsabilidad judicial', 'El juez que recibe sobornos o condena a un inocente es juzgado.', { [cm]: 2, [ar]: -1 }, (c) => c.corr * 0.6 - 4);
L('publicidad', 'Publicidad de las leyes', 'Las leyes se graban en la plaza. Baja el delito menor y nadie alega ignorancia.', { [cm]: 3, [ca]: 1, [co]: 1, [ar]: -1 }, (c) => 10 + (50 - c.trust) * 0.3, { tech: 'escritura' });
L('presuncion', 'Presunción de inocencia', 'Hace falta más prueba para condenar: menos inocentes presos y más culpables libres. Prohíbe el tormento.', { [cm]: 1, [co]: 1, [mi]: -1 }, (c) => (c.trust < 45 ? 6 : 0) - c.impunity * 12, { tech: 'filosofia' });
L('defensa_letrada', 'Defensa letrada', 'Un jurista defiende a cada acusado en las ciudades con escuela de derecho: hace falta más prueba para condenar y se equivoca menos la justicia.', { [cm]: 2, [co]: 1, [mi]: -1 }, (c) => (c.trust < 50 ? 10 : 1) - c.impunity * 8, { tech: 'escritura' });
L('toque_queda', 'Toque de queda', 'De noche no se circula: la vigilancia rinde más y el ánimo de la gente baja.', { [mi]: 1, [go]: 1, [cm]: -1, [co]: -1 }, (c) => c.crime * 5 + (c.war ? 5 : -6));

// ================================================================ III. Civil
B = 'civil'; G = 'Propiedad'; D = { who: 'Titulares de parcelas', inst: ['tribunales'] };
L('prop_privada', 'Propiedad privada', 'Los campos se reparten en parcelas con dueño. El dueño guarda parte de la cosecha y cobra renta a quien trabaja su tierra.', { [ar]: 2, [co]: 3, [ca]: 1, [cm]: -1 }, (c) => (c.pop > 90 ? 12 : -10) + c.merchants * 120, { slot: 'prop', tech: 'agricultura', cost: 3 });
L('prop_comunal', 'Propiedad comunal', 'La tierra es de todos y la cosecha entera va a la despensa común.', { [ca]: 2, [cm]: 2, [ar]: -3, [co]: -2 }, (c) => (c.pop < 120 ? 14 : -4) + (c.gini > 0.6 ? 14 : 0), { slot: 'prop' });
L('prop_estatal', 'Propiedad estatal', 'La tierra es del Estado, que se queda con un tercio de lo cosechado.', { [go]: 3, [ar]: -2, [ca]: -2 }, (c) => (c.deficit > 0 ? 12 : -8) + (c.agr - 60) * 0.3, { slot: 'prop', cost: 3 });
L('prop_noble', 'Propiedad nobiliaria', 'Los campos se asignan a las familias nobles; los demás trabajan para ellas.', { [ar]: 3, [ca]: -3, [cm]: -2 }, (c) => c.nobles * 120 - 12, { slot: 'prop', with: ['estamental'], cost: 2 });
L('her_familiar', 'Herencia familiar', 'Los bienes pasan a la pareja; si no hay, se reparten entre los hijos.', { [ca]: 1, [cm]: 1 }, () => 6, { slot: 'herencia' });
L('primogenito', 'Herencia por primogenitura', 'Todo pasa al primer hijo vivo. Las fortunas se conservan y los hermanos lo resienten.', { [ar]: 2, [go]: 1, [cm]: -1 }, (c) => c.nobles * 80 - 3, { slot: 'herencia' });
L('division', 'División hereditaria', 'Los bienes se reparten por igual entre los hijos. Las fortunas se fragmentan.', { [cm]: 2, [ca]: 1, [ar]: -2 }, (c) => (c.gini - 0.45) * 60, { slot: 'herencia' });
L('confisc_estatal', 'Confiscación estatal', 'El Estado toma parcelas sin heredero o de grandes deudores del fisco.', { [go]: 2, [ar]: -2, [co]: -2 }, (c) => (c.deficit > 0 ? 12 : -8) + c.evasion * 14);
L('usufructo', 'Usufructo', 'Quien trabaja tierra comunal o del Estado guarda una parte de lo que cosecha.', { [ca]: 3, [es]: 1, [ar]: -1 }, (c) => c.farmers * 20 - 3);
L('servidumbre', 'Servidumbre de paso', 'Atravesar una parcela ajena es un derecho: desaparecen los pleitos por el camino.', { [ca]: 1, [co]: 1 }, (c) => c.suits * 1.4 - 2);
L('limites', 'Límites de propiedad', 'Se amojonan los terrenos. Los pleitos de linderos bajan a un tercio y tienen prueba.', { [ca]: 1, [ar]: 1 }, (c) => c.suits * 2 + 2, { tech: 'construccion', cost: 2 });
L('prot_cultivos', 'Protección de cultivos', 'La guardia recorre los campos: robar o quemar cosechas se denuncia y se investiga antes.', { [ca]: 2 }, (c) => c.farmers * 12 + (c.food < 0.4 ? 8 : -2));
G = 'Familia'; D = { who: 'Familias', inst: [] };
L('mat_mono', 'Matrimonio monógamo', 'Una sola pareja a la vez.', { [sa]: 1, [cm]: 1 }, () => 4, { slot: 'matrimonio' });
L('mat_poli', 'Matrimonio polígamo', 'Un varón con patrimonio puede tener hasta tres esposas. Sus bienes se dividen entre más hijos.', { [ar]: 1, [go]: 1, [sa]: -1, [cm]: -1 }, (c) => (c.war ? 6 : -10) + c.exh * 0.2, { slot: 'matrimonio' });
L('mat_aristo', 'Matrimonio aristocrático', 'La nobleza sólo se casa entre sí.', { [ar]: 2, [cm]: -2, [co]: -1 }, (c) => c.nobles * 60 - 8, { slot: 'eleccion', with: ['estamental'] });
L('mat_libre', 'Matrimonio libre', 'Cada quien elige por afinidad, sin pensar en rango ni fortuna.', { [cm]: 2, [at]: 1, [ar]: -1 }, () => 3, { slot: 'eleccion' });
L('mat_concert', 'Matrimonio concertado', 'Las familias acuerdan la unión según patrimonio y prestigio; hay dote. La pareja empieza con menos afecto.', { [ar]: 2, [ca]: 1, [cm]: -1 }, (c) => c.nobles * 50 - 2, { slot: 'eleccion' });
L('aut_paterna', 'Autoridad paterna', 'Los hijos adultos sin pareja entregan al padre un quinto de lo que ganan.', { [ar]: 1, [ca]: 1, [cm]: -1 }, () => 2, { slot: 'autoridad' });
L('aut_compart', 'Autoridad compartida', 'Madre y padre deciden por igual: la herencia de cada uno va primero a los hijos de ambos.', { [cm]: 1, [at]: 1 }, () => 2, { slot: 'autoridad' });
L('divorcio', 'Divorcio', 'Una pareja enemistada puede separarse y repartir sus bienes por mitades.', { [cm]: 1, [sa]: -2 }, () => 2);
L('her_conyugal', 'Herencia conyugal', 'La viuda o el viudo recibe la mitad antes de repartir el resto.', { [cm]: 1 }, () => 4);
L('adopcion', 'Adopción legal', 'Parejas sin hijos adoptan huérfanos, que pasan a ser sus herederos.', { [cm]: 1, [ar]: 1 }, (c) => c.orphans * 160);
L('tutela', 'Tutela de menores', 'Un tutor administra los bienes del huérfano hasta su mayoría de edad. Sin ella, los pierde.', { [cm]: 1, [ca]: 1 }, (c) => c.orphans * 140 + 1);
L('viudas', 'Protección de viudas', 'Las viudas no pagan impuestos personales y reciben ración pública.', { [cm]: 2, [sa]: 1 }, (c) => (c.war ? 8 : 2));
G = 'Contratos'; D = { who: 'Quienes contratan', inst: ['tribunales'] };
L('contratos_lib', 'Libertad contractual', 'Cualquiera puede prestar y pedir prestado. Sin esta ley ni otra de contratos no hay crédito.', { [co]: 3, [at]: 1 }, (c) => c.merchants * 150 + 3, { cost: 1 });
L('contr_escritos', 'Contratos escritos', 'El contrato queda por escrito: en un juicio por deuda la prueba es casi segura.', { [co]: 2, [ca]: -1 }, (c) => c.debts * 60 + 2, { tech: 'escritura', cost: 2 });
L('contr_testigos', 'Contratos ante testigos', 'Dos vecinos presencian el trato y sirven de prueba.', { [ca]: 1, [co]: 1 }, (c) => c.debts * 50 + 1);
L('resp_contr', 'Responsabilidad contractual', 'El acreedor puede demandar al deudor moroso y el juez ordena el embargo.', { [co]: 3, [ar]: 1, [ca]: -1 }, (c) => c.debts * 70 + 1);
L('deudas_reg', 'Regulación de deudas', 'Nadie puede deber más que lo que vale la mitad de lo que tiene, y hay plazo extra en años de hambre.', { [ca]: 2, [cm]: 2, [co]: -1 }, (c) => c.debts * 60 + (c.hungry > 15 ? 10 : 0));
L('int_permit', 'Intereses permitidos', 'El acreedor fija el interés: hay más crédito y más deudores quebrados.', { [co]: 3, [ar]: 1, [ca]: -2, [cm]: -2 }, (c) => c.merchants * 100 - 4, { slot: 'interes' });
L('int_prohib', 'Intereses prohibidos', 'Se presta sin ganancia: sólo hay crédito entre amigos y parientes.', { [ca]: 2, [cm]: 2, [sa]: 1, [co]: -3 }, (c) => c.debts * 80 + (c.pious - 60) * 0.3 - 6, { slot: 'interes' });
L('int_limite', 'Límites a los intereses', 'El interés anual no puede pasar de un tope.', { [ca]: 1, [cm]: 1, [co]: -1 }, (c) => c.debts * 80 + 1, { slot: 'interes', p: ['Interés máximo', 0.1, 0.02, 0.4, 0.02, '%'] });
G = 'Condición de las personas'; D = { who: 'Habitantes del reino', inst: [] };
L('ciud_universal', 'Ciudadanía universal', 'Todos los habitantes libres son ciudadanos.', { [cm]: 2, [co]: 1, [ar]: -2 }, (c) => c.strangers * 40 + (c.stab < 40 ? 8 : -2), { slot: 'ciudadania' });
L('ciud_restr', 'Ciudadanía restringida', 'Sólo es ciudadano quien tiene madre y padre ciudadanos. Los demás no votan, no poseen tierra ni ocupan cargos.', { [ar]: 2, [cm]: -1, [co]: -1 }, (c) => c.conquered * 14 - 5, { slot: 'ciudadania' });
L('estamental', 'Sociedad estamental', 'Las familias de más patrimonio y fama forman una nobleza que se hereda.', { [ar]: 3, [go]: 1, [cm]: -2, [ca]: -1 }, (c) => (c.gini > 0.45 ? 10 : -8), { slot: 'igualdad' });
L('igualdad', 'Igualdad ante la ley', 'Desaparecen la nobleza y sus ventajas: la misma pena y el mismo impuesto para todos.', { [cm]: 3, [ca]: 2, [at]: 2, [ar]: -3 }, (c) => (c.stab < 40 ? 14 : -4) + (50 - c.trust) * 0.2, { slot: 'igualdad', vs: ['privilegios', 'prop_noble', 'mat_aristo', 'ex_noble'] });
L('privilegios', 'Privilegios nobiliarios', 'La nobleza cambia toda pena corporal o de cárcel por una multa y ocupa primero los cargos.', { [ar]: 3, [cm]: -3, [ca]: -2 }, (c) => c.nobles * 60 - 6, { with: ['estamental'] });
L('esclav_hered', 'Esclavitud hereditaria', 'Los cautivos de guerra y los hijos de madre esclava son esclavos: trabajan para su dueño, sin paga ni voto.', { [ar]: 2, [go]: 1, [es]: -3, [cm]: -1, [at]: -1 }, (c) => c.conquered * 10 + (c.agr - 62) * 0.6 - 4, { vs: ['esclav_prohib'], cost: 2 });
L('esclav_deudas', 'Esclavitud por deudas', 'El deudor insolvente queda en servidumbre de su acreedor.', { [co]: 1, [ar]: 2, [ca]: -3, [cm]: -3, [es]: -3 }, (c) => c.debts * 25 + (c.agr - 68) * 0.4 - 8, { vs: ['esclav_prohib'] });
L('esclav_prohib', 'Prohibición de la esclavitud', 'Nadie puede ser propiedad de otro. Al sancionarse, todas las personas esclavas quedan libres.', { [es]: 3, [cm]: 1, [ca]: 1, [ar]: -2 }, (c) => c.slaves * 40 + (c.stab < 35 && c.slaves ? 18 : 0) - (c.slaves ? 4 : -1), { vs: ['esclav_hered', 'esclav_deudas'] });
L('manumision', 'Manumisión', 'Una persona esclava puede comprar su libertad o recibirla de su dueño. Pasa a ser liberta, con derechos limitados.', { [es]: 3, [cm]: 1, [sa]: 1 }, (c) => c.slaves * 60 - (c.slaves ? 0 : 6));
L('ciud_militar', 'Ciudadanía por servicio militar', 'Un forastero o liberto se vuelve ciudadano tras cinco años de armas.', { [mi]: 3, [ar]: -1 }, (c) => c.strangers * 30 + (c.war ? 10 : 0) - 3);
L('extranjeria', 'Extranjería regulada', 'Los forasteros pagan un cuarto más de impuestos personales y se los admite sólo si sobra comida.', { [cm]: 1, [at]: 1, [co]: -2 }, (c) => c.strangers * 30 - 3 + (c.food < 0.3 ? 8 : 0), { slot: 'forasteros' });
L('hospitalidad', 'Derecho de hospitalidad', 'Quien llega recibe techo y comida: vienen más migrantes y se integran antes.', { [co]: 2, [sa]: 1 }, (c) => (c.food > 0.9 ? 12 : -6), { slot: 'forasteros' });
G = 'Saber'; D = {};
L('magia_prohib', 'Prohibición de la magia', 'Los hechiceros esconden su don y dejan de ayudar en las ciudades. La magia de sombra se persigue con más rigor.', { [sa]: 3, [ca]: 1, [cm]: -1 }, (c) => (c.trust < 40 ? 3 : -8), { slot: 'magia' });
L('magia_licencia', 'Licencia arcana', 'Las torres llevan registro de sus hechiceros: recuperan maná más rápido y los accidentes caen a la mitad.', { [co]: 1, [at]: 1, [sa]: -1 }, (c) => (c.stab > 45 ? 6 : 0), { slot: 'magia', tech: 'escritura' });
L('recompensas', 'Recompensa por monstruos', 'El tesoro paga a los aventureros por cada criatura maligna abatida: salen más partidas y mejor armadas.', { [cm]: 1, [ca]: 2, [mi]: 1 }, (c) => (c.reserve > 0.2 ? 7 : -2));
L('criat_proteg', 'Criaturas protegidas', 'Nadie caza unicornios, hadas ni guardianes del bosque. Se acercan más seguido y bendicen el lugar.', { [sa]: 1, [cm]: 1, [mi]: -1 }, (c) => (c.stab > 50 ? 4 : 0));
L('mecenazgo', 'Mecenazgo del saber', 'La experiencia cotidiana suma un 60 % más al conocimiento del reino.', { [sa]: 1, [at]: 1, [ar]: 1 }, (c) => (c.reserve > 0.5 ? 10 : 2));
L('catedra_libre', 'Libertad de cátedra', 'Las academias enseñan lo que quieran: su influencia y su aporte al conocimiento suben a la mitad más.', { [cm]: 1, [at]: 1, [sa]: -1 }, (c) => (c.reserve > 0.4 ? 7 : 0) + (c.trust - 50) * 0.1, { tech: 'filosofia' });
L('sanidad', 'Ley de sanidad', 'Cuarentenas y pozos vigilados: las epidemias nacen y se contagian un tercio menos.', { [cm]: 1, [at]: 1 }, (c) => (c.pop > 250 ? 7 : -3), { tech: 'medicina' });
L('instruccion', 'Instrucción militar', 'Cada adulto aprende a pelear hasta un mínimo. La gente llega mejor preparada a la leva.', { [mi]: 2, [ca]: -1 }, (c) => (c.war ? 14 : -4) + (c.agr - 55) * 0.2);

// ================================================================ IV. Tributaria
B = 'tributaria'; G = 'Impuestos directos'; const P = (n: string, d: number, a: number, b: number, s: number, u = '%') => [n, d, a, b, s, u] as LawDef['p']; D = { inst: ['funcionarios'], who: 'Adultos libres', cost: 1 };
const money = (base: number) => (c: Ctx) => base + c.deficit * 34 - c.reserve * 22 - c.burden * 90;
L('t_capita', 'Impuesto per cápita', 'Cada adulto debe lo mismo por año, tenga mucho o poco.', { [ar]: 1, [cm]: -2, [ca]: -2, [go]: 1 }, money(2), { p: P('Medidas de grano por adulto', 0.3, 0.1, 2, 0.1, 'grano') });
L('t_progresivo', 'Impuesto progresivo', 'La tasa se aplica completa sólo por encima de la fortuna media; los pobres casi no pagan.', { [ar]: -3, [co]: -2, [cm]: 2, [ca]: 1 }, (c) => money(0)(c) + (c.gini - 0.4) * 30, { slot: 'renta', p: P('Tasa sobre el patrimonio alto', 0.05, 0.01, 0.25, 0.01), tech: 'escritura', cost: 2 });
L('t_proporcional', 'Impuesto proporcional', 'Todos pagan la misma parte de lo que ganaron en el año.', { [co]: -1, [cm]: -1 }, money(2), { slot: 'renta', p: P('Tasa sobre ingresos', 0.08, 0.01, 0.4, 0.01), cost: 2 });
L('t_riqueza', 'Impuesto sobre la riqueza', 'Grava cada año oro, grano guardado, tierras y casas de quienes superan un mínimo.', { [ar]: -3, [co]: -3, [cm]: 2, [ca]: 1 }, (c) => money(-2)(c) + (c.gini - 0.45) * 40, { p: P('Tasa anual', 0.03, 0.01, 0.2, 0.01), cost: 2 });
L('t_hogar', 'Impuesto por hogar', 'Cada casa habitada paga una suma fija.', { [cm]: -1, [ca]: -1 }, money(2), { p: P('Medidas de grano por casa', 0.8, 0.2, 5, 0.2, 'grano') });
L('t_tierras', 'Impuesto sobre tierras', 'Paga el dueño de cada parcela según su superficie.', { [ar]: -2, [ca]: -1, [cm]: 1 }, money(3), { p: P('Medidas de grano por parcela', 0.8, 0.2, 5, 0.2, 'grano'), who: 'Dueños de tierra' });
L('t_cosechas', 'Impuesto sobre cosechas', 'Quien cosecha lleva a pie la parte pública al granero del Estado. Deja menos en la despensa común.', { [ca]: -3, [ar]: -1, [go]: 2, [mi]: 1 }, (c) => money(12)(c) - (c.food < 0.3 ? 25 : 0) - (c.hungry > 20 ? 25 : 0), { p: P('Parte de la cosecha', 0.08, 0.01, 0.5, 0.01), who: 'Agricultores', cost: 1 });
L('t_diezmo', 'Diezmo religioso', 'Una parte de la cosecha va al templo, que mantiene a sus sacerdotes y socorre a los pobres.', { [sa]: 3, [ca]: -2, [co]: -1 }, (c) => (c.pious - 52) * 0.8 + c.priests * 100 - c.burden * 50, { p: P('Parte de la cosecha', 0.05, 0.01, 0.2, 0.01), who: 'Agricultores', inst: ['sacerdotes'] });
L('t_ganado', 'Impuesto sobre ganado', 'El Estado recibe parte de la leche y la lana que rinde el rebaño.', { [ca]: -1 }, money(0), { p: P('Parte de lo producido', 0.1, 0.02, 0.4, 0.02), who: 'Pastores' });
L('t_viviendas', 'Impuesto sobre viviendas', 'Las casas pagan según su nivel: poco las humildes, mucho las de varios pisos.', { [ar]: -2, [co]: -1 }, money(0), { p: P('Medidas de grano por nivel', 0.4, 0.1, 3, 0.1, 'grano') });
G = 'Comercio y producción'; D = { inst: ['funcionarios'], who: 'Comerciantes', cost: 1 };
L('t_arancel', 'Arancel comercial', 'Parte de lo que traen las caravanas extranjeras queda para el Estado. Encarece lo importado; con tasas altas dejan de venir y el otro reino puede responder con las suyas.', { [co]: -3, [at]: 1, [go]: 1 }, (c) => money(0)(c) + Math.min(14, c.trade * 0.02), { p: P('Tasa', 0.08, 0.02, 0.6, 0.02), tech: 'comercio' });
L('t_export', 'Impuesto de exportación', 'Se retiene parte de lo que sale hacia otros reinos.', { [co]: -2, [cm]: 1 }, (c) => money(-3)(c) + (c.food < 0.3 ? 12 : 0), { p: P('Tasa', 0.06, 0.02, 0.6, 0.02), tech: 'comercio' });
L('t_mercado', 'Impuesto de mercado', 'Parte de cada venta entre pueblos del reino va al Estado.', { [co]: -2, [at]: -1 }, money(1), { p: P('Tasa', 0.05, 0.01, 0.3, 0.01), tech: 'comercio' });
L('t_peaje', 'Peaje de caminos', 'Las caravanas pagan en cada pueblo que cruzan.', { [co]: -2 }, money(-2), { p: P('Tasa por pueblo', 0.02, 0.01, 0.15, 0.01), tech: 'comercio' });
L('t_puerto', 'Peaje portuario', 'Las cargas que entran en un pueblo con puerto pagan una tasa.', { [co]: -2 }, money(-2), { p: P('Tasa', 0.05, 0.01, 0.3, 0.01), tech: 'navegacion' });
L('t_produccion', 'Impuesto de producción', 'Los talleres entregan al Estado parte de lo que fabrican: herramientas, tablas, ropa, armas.', { [at]: -3 }, money(1), { p: P('Parte de lo fabricado', 0.08, 0.02, 0.4, 0.02), who: 'Artesanos' });
L('t_minero', 'Impuesto minero', 'Los mineros entregan al Estado parte del mineral extraído.', { [at]: -1, [ca]: -1 }, money(2), { p: P('Parte del mineral', 0.1, 0.02, 0.5, 0.02), who: 'Mineros' });
L('monopolio', 'Monopolio estatal', 'Todo el oro que se extrae es del Estado.', { [go]: 2, [co]: -2, [at]: -1 }, money(2), { who: 'Mineros', tech: 'metalurgia' });
L('licencias', 'Licencias comerciales', 'Artesanos y comerciantes pagan por año el derecho a ejercer.', { [co]: -2, [at]: -2 }, money(-1), { p: P('Medidas de grano por oficio', 1, 0.5, 6, 0.5, 'grano'), who: 'Artesanos y comerciantes' });
L('t_transac', 'Impuesto sobre transacciones', 'Préstamos y herencias dejan una parte al Estado.', { [co]: -2, [ar]: -2 }, money(-1), { p: P('Tasa', 0.05, 0.01, 0.4, 0.01), who: 'Contratantes y herederos' });
G = 'Prestaciones y obligaciones'; D = { who: 'Adultos libres en edad de trabajar', inst: ['administracion'], cost: 1 };
L('serv_militar', 'Servicio militar obligatorio', 'El pueblo mantiene bajo armas a una parte fija de sus adultos, que dejan su oficio.', { [mi]: 3, [ca]: -2, [cm]: -1, [at]: -1 }, (c) => (c.war ? 22 : -10) + (c.agr - 55) * 0.4, { p: P('Parte de los adultos', 0.06, 0.02, 0.2, 0.01) });
L('leva_extra', 'Leva extraordinaria', 'En guerra, los ejércitos pueden llamar hasta un cuarto de los civiles.', { [mi]: 2, [ca]: -2, [cm]: -2 }, (c) => (c.war ? 18 : -8));
L('trab_comun', 'Trabajo comunitario', 'Cada adulto dedica unos días por año a obras y limpieza del pueblo.', { [cm]: -1 }, (c) => (c.pop < 400 ? 8 : 2), { p: P('Días por año', 5, 2, 20, 1, 'días') });
L('mant_caminos', 'Mantenimiento de caminos', 'Los vecinos reparan los caminos por turno; por ellos se anda más rápido.', { [co]: 1, [ca]: -1 }, (c) => c.merchants * 60 + c.towns, { p: P('Días por año', 3, 1, 15, 1, 'días') });
L('tributo_especie', 'Tributo en especie', 'Quien no tiene con qué pagar cubre su deuda con grano de la despensa del pueblo.', { [ca]: -1 }, (c) => 12 + c.deficit * 14 - (c.hungry > 20 ? 20 : 0));
L('tributo_guerra', 'Tributo de guerra', 'Los reinos vencidos deben entregar el doble al vencedor.', { [mi]: 2, [go]: 1 }, (c) => (c.war ? 12 : 0) + (c.agr - 58) * 0.4);
L('corvea', 'Corvea', 'Campesinos y comunes trabajan gratis varias semanas por año en obras del Estado.', { [ca]: -3, [cm]: -2, [go]: 2, [ar]: 1 }, (c) => (c.deficit > 0 ? 10 : -8) + (c.agr - 58) * 0.4, { p: P('Días por año', 15, 5, 45, 5, 'días'), who: 'Campesinos y comunes' });
L('contrib_guerra', 'Contribución extraordinaria de guerra', 'Mientras hay guerra, los impuestos personales suben a la mitad más y cada pueblo entrega al arca parte del grano que le sobra.', { [mi]: 1, [cm]: -2, [co]: -2, [ca]: -2 }, (c) => (c.war ? 14 + c.deficit * 20 : -10));
L('reserva_grano', 'Reserva obligatoria de grano', 'El Estado no gasta un fondo de grano equivalente a dos meses de comida y lo abre en las hambrunas.', { [ca]: 2, [cm]: 2 }, (c) => (c.food < 0.5 ? 14 : 6));
G = 'Tesorería y control'; D = { who: 'Administración', inst: ['administracion'], cost: 1 };
L('tes_central', 'Tesoro centralizado', 'Los funcionarios llevan en caravana lo recaudado a la capital.', { [go]: 2, [ar]: -1 }, (c) => (c.towns > 1 ? 14 : -12), { slot: 'tesoro', towns: 2, cost: 2 });
L('tes_local', 'Tesorerías locales', 'Cada pueblo administra lo que recauda y manda a la capital sólo un tercio.', { [cm]: 1, [ar]: 1, [go]: -1 }, (c) => (c.towns > 3 ? 8 : -6), { slot: 'tesoro', towns: 2 });
L('presupuesto', 'Presupuesto público', 'El gasto se ordena: primero justicia y guardia, luego ejército, luego el resto. Sin él cobra primero la corte.', { [co]: 1, [cm]: 1 }, (c) => c.deficit * 16 + 4, { tech: 'escritura' });
L('deuda_pub', 'Deuda pública', 'Cuando no alcanza para los sueldos, el Estado pide prestado a vecinos con ahorros y a reinos amigos. Hay que devolver con interés: si no paga, pierde el crédito por años.', { [co]: 2, [go]: 2, [cm]: -1 }, (c) => c.deficit * 24 + (c.war ? 8 : 0) - c.debt * 30 - 3, { tech: 'moneda', cost: 2 });
L('f_militar', 'Fondo militar', 'Las armas y armaduras públicas van a la tropa y los soldados cobran antes que nadie. Los pueblos con comida de sobra apartan una parte hasta juntar nueve meses de gastos.', { [mi]: 3 }, (c) => (c.war ? 14 : -3) + c.soldiers * 30);
L('f_emerg', 'Fondo de emergencia', 'Ante hambre o epidemia el Estado reparte su grano.', { [cm]: 2, [ca]: 2 }, (c) => (c.hungry > 10 ? 18 : 5));
L('f_obras', 'Fondo de obras públicas', 'El Estado aporta materiales y paga a los albañiles en cada obra del pueblo.', { [at]: 2, [cm]: 1 }, (c) => c.reserve * 16);
L('ex_relig', 'Exenciones religiosas', 'Los sacerdotes no pagan impuestos personales.', { [sa]: 3, [co]: -1 }, (c) => c.priests * 200 - 3 - c.deficit * 12);
L('ex_noble', 'Exenciones nobiliarias', 'La nobleza no paga impuestos personales ni de tierras.', { [ar]: 3, [cm]: -3, [ca]: -2, [co]: -1 }, (c) => c.nobles * 40 - 4 - c.deficit * 25, { with: ['estamental'] });
L('auditoria', 'Auditoría pública', 'Se revisan las cuentas: lo robado baja a un cuarto y los recaudadores deshonestos van a juicio.', { [cm]: 2, [co]: 1, [ar]: -1 }, (c) => c.corr * 0.9 - 4, { tech: 'escritura', cost: 3 });
L('recaud_priv', 'Recaudación privada autorizada', 'Los comerciantes cobran impuestos a cambio de una parte. Se cobra más y se abusa más.', { [co]: 3, [cm]: -2, [ca]: -2 }, (c) => c.evasion * 24 - 5, { inst: ['funcionarios'] });

// ================================================================ V. Expansión e imperio
B = 'imperial'; G = 'Territorios'; D = { who: 'Pueblos del reino', inst: ['administracion'], towns: 2 };
L('colonizacion', 'Ley de colonización', 'Las expediciones salen antes y con ayuda del tesoro.', { [ca]: 1, [mi]: 1, [cm]: 1 }, (c) => (c.food > 0.8 ? 10 : -4) + (c.amb - 50) * 0.3, { towns: 1 });
L('tierras_conq', 'Administración de tierras conquistadas', 'Los campos de un pueblo tomado pasan al Estado y a los soldados que lo tomaron.', { [mi]: 3, [ar]: 1 }, (c) => c.conquered * 18 + (c.war ? 6 : -6));
L('ciud_conq', 'Ciudadanía de los conquistados', 'La gente de los pueblos tomados recibe la ciudadanía.', { [cm]: 1, [ar]: -2, [co]: 1 }, (c) => c.conquered * 24 - 5);
L('provincia', 'Estatuto de provincia', 'Los pueblos conquistados se rigen como provincias: conservan su derecho civil y lo van perdiendo de a poco.', { [ar]: 1, [go]: 1 }, (c) => c.conquered * 20 - 4, { cost: 2 });
L('gob_prov', 'Gobierno provincial', 'La capital nombra al alcalde de cada ciudad con poca autonomía. Si es capaz, sube la lealtad; si es corrupto, roba.', { [ar]: 2, [go]: 2, [cm]: -1 }, (c) => c.towns * 2.5 - 5, { cost: 2, inst: ['gobernadores'], towns: 3 });
L('autonomia', 'Autonomía municipal', 'Las ciudades ganan autonomía: votan a su alcalde y su propio derecho civil. Las más leales pasan a ser municipios y retienen sus impuestos.', { [cm]: 2, [co]: 1, [go]: -2 }, (c) => c.towns * 1.5 + (c.stab < 40 ? 12 : -4), { towns: 3 });
L('integracion', 'Integración cultural', 'La cultura oficial se difunde el triple de rápido en los pueblos conquistados, que al principio se resienten.', { [go]: 1, [ar]: 1 }, (c) => c.conquered * 14 + c.plural * 8 - 4);
L('prohib_secesion', 'Prohibición de secesión', 'Los pueblos se animan menos a separarse, pero toda secesión es guerra.', { [go]: 3, [mi]: 1, [cm]: -1 }, (c) => (c.stab < 50 ? 10 : 0) + c.towns);
G = 'Poder exterior';
L('tributo_somet', 'Tributo de pueblos sometidos', 'Los pueblos conquistados pagan la mitad más de impuesto que el resto.', { [mi]: 1, [ar]: 1 }, (c) => c.conquered * 12 + c.deficit * 14 - 4);
L('caminos_mil', 'Caminos militares', 'Soldados sin guerra construyen caminos entre los pueblos; la capital gobierna más lejos.', { [mi]: 1, [co]: 2 }, (c) => c.towns * 2 + (c.war ? -8 : 2), { tech: 'construccion' });
L('recl_imperial', 'Reclutamiento imperial', 'Los ejércitos llaman gente de todos los pueblos, no sólo de los cercanos.', { [mi]: 2, [ca]: -1 }, (c) => (c.war ? 16 : -4) + c.towns);
L('fronteras', 'Protección de fronteras', 'Los pueblos junto a otro reino mantienen más guardias y soldados.', { [mi]: 2, [ca]: 1 }, (c) => (c.war ? 12 : 3), { towns: 1 });

// ================================================================ VI. Laboral
B = 'laboral'; G = 'Jornada y salud'; D = { who: 'Quienes trabajan', inst: ['administracion', 'tribunales'] };
L('jornada', 'Límite de la jornada', 'Nadie trabaja más horas por día que el tope. Se produce menos por jornada, pero baja el cansancio, y la gente descansada rinde más y se accidenta menos. Sin esta ley se trabajan unas doce horas.', { [at]: 3, [cm]: 3, [ca]: 2, [es]: 1, [co]: -3, [ar]: -2 }, (c) => (c.tired - 34) * 0.9 + (c.anger - 45) * 0.2 - (c.hungry > 15 ? 14 : 0), { p: ['Tope', 10, 6, 14, 1, 'horas'], cost: 2 });
L('descanso', 'Día de descanso', 'Un día de cada diez no se trabaja: el ánimo sube, se produce un 4 % menos y el cansancio baja mucho. Donde la gente está agotada, se termina rindiendo más.', { [cm]: 2, [ca]: 1, [es]: 1, [sa]: 1, [co]: -1 }, (c) => (c.food > 0.6 ? 5 : -14) + (c.tired - 38) * 0.6);
L('seguridad', 'Seguridad en el trabajo', 'Andamios firmes, minas apuntaladas y herramienta en buen estado: los accidentes caen a menos de la mitad donde la ley se cumple. El pueblo gasta algo de madera en eso.', { [at]: 3, [cm]: 2, [co]: -1 }, (c) => c.hurt * 7 - 5, { cost: 2 });
L('accidentes', 'Reparación de accidentes', 'Quien se lastima trabajando recibe grano hasta recuperarse, primero de las arcas públicas y si no de la despensa.', { [at]: 3, [cm]: 2, [co]: -1, [go]: -1 }, (c) => c.hurt * 5 + (c.trust - 50) * 0.1 - 5);
L('edad_min', 'Edad mínima de trabajo', 'Los chicos no trabajan y aprenden letras. Sin esta ley, cuando el salario no alcanza, las familias pobres los mandan al campo y al taller.', { [cm]: 1, [at]: 2, [sa]: 1, [ca]: -1, [co]: -1 }, (c) => (c.wage - 0.8) * 14 + (c.trust - 45) * 0.15);
L('jubilacion', 'Retiro de los ancianos', 'Los viejos dejan el oficio y reciben una ración por mes de las arcas públicas.', { [cm]: 2, [at]: 2, [ca]: 1, [go]: -1 }, (c) => c.elders * 60 + c.reserve * 8 - c.deficit * 30 - 6, { cost: 2 });
G = 'Salario';
L('sal_minimo', 'Salario mínimo', 'Ningún jornal puede comprar menos que este piso, medido en lo que cuesta vivir. Lo paga la despensa del pueblo: hay menos deudas y más consumo, pero si pasa de lo que rinde el trabajo los talleres toman menos gente.', { [at]: 3, [cm]: 3, [ca]: 1, [co]: -3, [ar]: -1 }, (c) => (0.9 - c.wage) * 30 + c.owing * 40 - (c.hungry > 18 ? 16 : 0) - 4, { slot: 'jornal', p: ['Piso', 0.9, 0.5, 1.8, 0.1, 'veces lo necesario'], cost: 2 });
L('sal_maximo', 'Tope de jornales', 'Nadie puede cobrar más que lo fijado. La despensa ahorra y quienes trabajan se empobrecen.', { [co]: 3, [ar]: 3, [at]: -3, [cm]: -3 }, (c) => (c.wage - 1.6) * 14 + (c.gold < 0.4 ? 6 : 0) - 8, { slot: 'jornal', p: ['Tope', 1, 0.4, 2, 0.1, 'veces lo necesario'] });
L('pago_termino', 'Pago en término', 'El jornal se paga entero cada trimestre: el pueblo pone hasta siete décimos de su oro en vez de cuatro.', { [at]: 2, [cm]: 2, [co]: -1 }, (c) => (0.95 - c.wage) * 18 + c.gold * 5 - 5);
L('inembargable', 'Jornal inembargable', 'Ningún acreedor puede llevarse las últimas tres medidas de grano de una familia.', { [cm]: 2, [ca]: 2, [at]: 1, [co]: -2 }, (c) => (c.debts + c.owing) * 34 - 4);
G = 'Contrato y conflicto';
L('contrato_trab', 'Contrato de trabajo', 'Lo que se trabajó y no se pagó queda anotado como deuda de la despensa, que la salda en grano.', { [at]: 2, [cm]: 2, [co]: -1 }, (c) => (1 - c.wage) * 16 + c.workers * 20 - 4, { tech: 'escritura', cost: 2 });
L('enganche', 'Peonaje por deudas', 'Quien debe a la despensa trabaja más horas hasta pagar y no puede irse a otro pueblo. Se produce algo más; crecen el cansancio y la bronca.', { [ar]: 3, [co]: 2, [ca]: -3, [cm]: -3, [at]: -2 }, (c) => c.owing * 14 + (c.agr - 62) * 0.5 - 8, { slot: 'peonaje' });
L('lib_trabajo', 'Libertad de trabajo', 'Nadie puede quedar atado por lo que debe: lo fiado que pasa de tres medidas se perdona y cualquiera puede irse.', { [ca]: 2, [cm]: 2, [at]: 1, [ar]: -2 }, (c) => c.owing * 32 + (c.stab < 40 ? 6 : 0) - 4, { slot: 'peonaje' });
L('sindicatos', 'Libertad sindical', 'Los oficios negocian juntos: cuando hay bronca consiguen aumentos sin parar, y la jornada baja una hora.', { [at]: 3, [cm]: 2, [co]: -3, [go]: -1, [ar]: -1 }, (c) => (c.anger - 42) * 0.5 + c.workers * 10 - 4, { pop: 80 });
L('huelga', 'Derecho de huelga', 'Parar es legal: las huelgas duran menos y terminan en un aumento, sin castigo ni daño al gobierno.', { [at]: 3, [cm]: 2, [co]: -3, [go]: -2 }, (c) => (c.anger - 52) * 0.5 + (c.stab < 45 ? 5 : -3), { slot: 'huelga' });
L('huelga_prohib', 'Prohibición de la huelga', 'Parar es delito: hay menos huelgas, y las que estallan se cortan por la fuerza y dejan rencor.', { [co]: 3, [go]: 2, [ar]: 2, [at]: -3, [cm]: -2 }, (c) => (c.anger - 60) * 0.3 + (c.agr - 58) * 0.5 - 5, { slot: 'huelga' });
L('conciliacion', 'Conciliación obligatoria', 'Antes de parar, un tercero escucha a las dos partes: una huelga dura la tercera parte.', { [at]: 1, [co]: 2, [cm]: 1 }, (c) => (c.anger - 50) * 0.4 + 2, { tech: 'escritura' });
L('gremios', 'Ordenanza de gremios', 'Herreros, carpinteros y artesanos se agrupan: se aprende más rápido el oficio y se cierra el paso a uno de cada diez.', { [at]: 3, [co]: -1 }, (c) => (c.stab > 45 ? 5 : 0));
G = 'Codificación'; D = { inst: ['tribunales'], who: 'Jueces y juristas', tech: 'escritura', cost: 2 };
L('cod_laboral', 'Código del Trabajo', 'Una comisión de juristas ordena todas las leyes del trabajo en un solo cuerpo.', { [at]: 2, [cm]: 2, [co]: -1 }, code('laboral'));

// ================================================================ VII. Mercantil
B = 'mercantil'; G = 'Comercio y moneda'; D = { who: 'Quienes compran y venden', inst: ['tribunales'] };
L('prot_mercad', 'Protección de comerciantes', 'Los ataques a caravanas bajan a menos de la mitad y se comercia aun con reinos distantes.', { [co]: 3 }, (c) => c.trade * 0.02 + c.merchants * 80, { cost: 2, inst: ['tribunales'] });
L('ferias', 'Mercados y ferias', 'Dos meses por año hay feria: los comerciantes viajan más lejos y llevan más carga.', { [co]: 2, [at]: 2, [ca]: 1 }, (c) => c.merchants * 100 + 4, { tech: 'comercio' });
L('pesos', 'Pesos y medidas', 'Medidas iguales para todos: en cada trato se pierde la mitad.', { [co]: 2, [ca]: 1, [at]: 1 }, (c) => c.merchants * 120 + 2, { tech: 'comercio' });
L('moneda_oficial', 'Moneda oficial', 'El Estado acuña: los sueldos se pagan mejor en metal y las caravanas cargan un quinto más.', { [co]: 2, [go]: 1 }, (c) => c.merchants * 100 + 4, { tech: 'moneda', cost: 2 });
L('precios_lib', 'Libertad de precios', 'Los precios siguen a la escasez sin freno y más rápido: la necesidad atrae caravanas, y el Estado y los dueños cobran más.', { [co]: 3, [ca]: 1, [cm]: -1 }, (c) => c.merchants * 60 - (c.hungry > 15 ? 15 : 0), { slot: 'precios' });
L('precios_reg', 'Precios regulados', 'Nada puede venderse a más de una vez y media su costo, hasta donde el Estado llega a controlar. Si el precio de equilibrio es mayor, falta mercadería, se produce menos y parte se esconde.', { [cm]: 3, [at]: -1, [co]: -3, [ca]: -1 }, (c) => (c.hungry > 15 ? 20 : -6) + (c.gini > 0.6 ? 6 : 0), { slot: 'precios', cost: 2 });
L('quiebra', 'Quiebra', 'Quien no puede pagar entrega lo que tiene y queda libre del resto.', { [at]: 1, [cm]: 2, [co]: -1 }, (c) => c.debts * 70 - 1);
L('patentes', 'Privilegio de invención', 'Los maestros de taller publican sus métodos a cambio de protección: cada uno suma conocimiento al reino todos los meses.', { [at]: 3, [co]: 1 }, (c) => (c.stab > 50 ? 8 : 0), { tech: 'escritura' });
L('sociedades', 'Sociedades de comercio', 'Varios socios arman una caravana y reparten el riesgo: cada viaje lleva un cuarto más de carga.', { [co]: 3, [ar]: 1 }, (c) => c.merchants * 120 + 2, { tech: 'comercio', cost: 2 });
L('letras', 'Letras de cambio', 'Se paga con un papel y no con oro en el bolsillo: las distancias pesan un tercio menos en los negocios.', { [co]: 3 }, (c) => c.merchants * 110 + (c.gold < 0.5 ? 5 : 0), { tech: 'moneda', cost: 2 });
L('banca', 'Casas de banca', 'Quienes tienen de sobra prestan al doble de gente y más barato.', { [co]: 3, [at]: 1, [ca]: -1 }, (c) => c.merchants * 100 + c.debts * 12, { tech: 'moneda', cost: 2 });
L('libre_comp', 'Defensa de la competencia', 'Se persigue a quien acapara: ningún precio pasa de tres veces su base.', { [cm]: 2, [at]: 1, [co]: -2 }, (c) => (c.gini - 0.5) * 24 + (c.hungry > 10 ? 6 : 0) - 2, { vs: ['monopolio', 'precios_lib'], cost: 2 });
L('jubileo', 'Jubileo de deudas', 'Cada siete años se borran las deudas entre vecinos y lo fiado por la despensa. Quienes prestan se cuidan más.', { [ca]: 3, [cm]: 3, [sa]: 2, [co]: -3, [ar]: -2 }, (c) => (c.debts + c.owing) * 34 + (c.pious - 60) * 0.2 - 8);
G = 'Codificación'; D = { inst: ['tribunales'], who: 'Jueces y juristas', tech: 'escritura', cost: 2 };
L('cod_mercantil', 'Código de Comercio', 'Una comisión de juristas ordena todas las leyes del comercio en un solo cuerpo.', { [co]: 3 }, code('mercantil'));

// ================================================================ VIII. Agrario y ambiental
B = 'agraria'; G = 'Tierra y ambiente'; D = { who: 'Quienes viven de la tierra', inst: ['administracion'] };
L('barbecho', 'Barbecho obligatorio', 'Una parte de la tierra descansa: se cosecha algo menos ahora y el suelo recupera fertilidad.', { [ca]: 1, [ar]: -1 }, (c) => (0.42 - c.soil) * 70 + (c.food > 0.7 ? 5 : -8));
L('reforestar', 'Reposición del bosque', 'Por cada árbol talado se planta otro: el monte cercano se recupera año tras año.', { [ca]: 1, [sa]: 1, [at]: -1 }, (c) => (0.4 - c.wood) * 40);
L('veda', 'Veda de caza', 'De primavera a verano no se caza ni se captura: los animales alcanzan a criar.', { [ar]: 1, [sa]: 1, [cm]: -1 }, (c) => (c.food > 0.8 ? 5 : -12) + (0.4 - c.wood) * 12);
L('aguas', 'Reparto del agua', 'Acequias comunes con turno para cada familia: la sequía daña mucho menos los cultivos.', { [ca]: 3, [ar]: -1 }, (c) => c.farmers * 20 + (c.food < 0.5 ? 8 : 0) - 4, { cost: 2, tech: 'agricultura' });
L('pastos_com', 'Pastos comunes', 'Cualquiera suelta su ganado en los pastos del pueblo: entra un tercio más de animales.', { [ca]: 2, [cm]: 1, [ar]: -2 }, (c) => c.farmers * 14 - 2);
L('arrend_tope', 'Tope a los arriendos', 'El dueño cobra la mitad de renta y quien siembra tierra ajena se queda con más.', { [ca]: 3, [cm]: 1, [ar]: -3 }, (c) => (c.gini - 0.45) * 44 + c.owing * 14 - 3, { cost: 2 });
L('reforma_agr', 'Reforma agraria', 'Cada año se expropia una parcela a quien tiene más de cuatro y se la da a una familia sin tierra.', { [ca]: 3, [cm]: 2, [ar]: -3, [co]: -1 }, (c) => (c.gini - 0.55) * 60 + (c.stab < 40 ? 10 : -4), { cost: 3, with: ['prop_privada'] });
G = 'Codificación'; D = { inst: ['tribunales'], who: 'Jueces y juristas', tech: 'escritura', cost: 2 };
L('cod_agraria', 'Código Rural', 'Una comisión de juristas ordena todas las leyes de la tierra y del ambiente en un solo cuerpo.', { [ca]: 2, [ar]: 1 }, code('agraria'));

// ================================================================ IX. Administrativo
B = 'administrativa'; G = 'Administración pública'; D = { who: 'Funcionarios', inst: ['administracion'] };
L('carrera_adm', 'Carrera administrativa', 'A los cargos se entra por capacidad y no por favor: cada funcionario rinde un cuarto más y baja la corrupción.', { [cm]: 1, [at]: 1, [co]: 1, [ar]: -2 }, (c) => c.corr * 0.4 + c.officials * 0.4 - 3, { tech: 'escritura', cost: 2 });
L('archivo', 'Archivo público', 'Todo acto queda asentado: la administración puede con más leyes y los contratos se prueban mejor.', { [co]: 2, [ar]: 1 }, (c) => (c.pop > 150 ? 7 : -4) + c.suits, { tech: 'escritura' });
L('contrat_pub', 'Licitación pública', 'Las obras del Estado se adjudican a la vista de todos: cuestan un quinto menos y se roba menos.', { [at]: 2, [co]: 1, [ar]: -1 }, (c) => c.corr * 0.5 - 2, { cost: 2 });
L('expropiacion', 'Expropiación por utilidad pública', 'El Estado puede quedarse con minas y bosques privados pagando su precio.', { [go]: 2, [ar]: -3, [co]: -1 }, (c) => c.reserve * 8 - 8 + (c.amb - 55) * 0.2);
L('resp_estado', 'Responsabilidad del Estado', 'El Estado repara a quien condenó siendo inocente y responde por sus abusos: sube la confianza en la justicia.', { [cm]: 2, [at]: 1, [co]: 1, [go]: -2 }, (c) => (50 - c.trust) * 0.4 + c.corr * 0.2 - 3, { cost: 2 });
G = 'Codificación'; D = { inst: ['tribunales'], who: 'Jueces y juristas', tech: 'escritura', cost: 2 };
L('cod_administrativa', 'Código Administrativo', 'Una comisión de juristas ordena todas las leyes de la administración en un solo cuerpo.', { [go]: 1, [co]: 1 }, code('administrativa'));
B = 'constitucional'; L('cod_constitucional', 'Constitución escrita', 'Una convención reúne en un texto solemne las reglas del mando y los derechos. Cambiarlas exige mucho más acuerdo.', { [cm]: 2, [co]: 2, [ar]: 1, [go]: -2 }, code('constitucional'));
B = 'penal'; L('cod_penal', 'Código Penal', 'Una comisión de juristas ordena todos los delitos y las penas en un solo cuerpo.', { [cm]: 2, [co]: 1, [at]: 1 }, code('penal'));
B = 'procesal'; L('cod_procesal', 'Código de Procedimientos', 'Una comisión de juristas ordena las reglas de los juicios en un solo cuerpo.', { [cm]: 1, [co]: 2 }, code('procesal'));
B = 'civil'; L('cod_civil', 'Código Civil', 'Una comisión de juristas ordena las leyes de la familia, la propiedad y los contratos en un solo cuerpo.', { [co]: 2, [ar]: 1, [at]: 1 }, code('civil'));
B = 'tributaria'; L('cod_tributaria', 'Código Fiscal', 'Una comisión de juristas ordena todos los tributos en un solo cuerpo.', { [co]: 2, [go]: 1 }, code('tributaria'));

// ================================================================ X. Internacional
B = 'internacional'; G = 'Trato entre reinos'; D = { who: 'Los demás reinos', inst: ['corona'] };
L('alianza', 'Derecho de alianza', 'Los pactos se logran con el doble de facilidad y sostienen también en la guerra.', { [co]: 1, [mi]: 1 }, (c) => (c.war ? 8 : 5) - (c.agr - 60) * 0.3, { towns: 1 });
L('botin', 'Ley de reparto de botín', 'La mitad del oro tomado se reparte entre los soldados. Sin ella, todo va al tesoro.', { [mi]: 3, [go]: -1 }, (c) => (c.war ? 10 : -2) + (c.agr - 55) * 0.3, { towns: 1 });
L('derecho_guerra', 'Derecho de guerra', 'Las huestes propias no saquean ni queman depósitos, y los demás reinos lo aprecian.', { [cm]: 1, [sa]: 2, [mi]: -2 }, (c) => (c.trust - 55) * 0.3 - (c.agr - 50) * 0.3);
L('embajadas', 'Embajadas permanentes', 'Una persona del reino vive en cada corte vecina: las relaciones mejoran año tras año.', { [co]: 2, [go]: 1, [mi]: -1 }, (c) => 6 - (c.agr - 50) * 0.3, { tech: 'escritura' });
L('tratados', 'Fuerza de los tratados', 'Lo pactado se cumple: los acuerdos comerciales se firman antes y resisten el doble de malos tratos.', { [co]: 3, [ar]: 1 }, (c) => c.merchants * 60 + 4);
L('prisioneros', 'Trato a los prisioneros', 'Al hacer la paz se devuelve a los cautivos con vida: quedan la mitad de rencores.', { [cm]: 1, [sa]: 2, [mi]: -1 }, (c) => (c.war ? 8 : 0) - (c.agr - 55) * 0.4);
L('corso', 'Patente de corso', 'En la guerra, particulares con licencia roban a los comerciantes enemigos y dejan parte al tesoro. Los demás reinos lo ven mal.', { [mi]: 2, [co]: -1, [go]: 1 }, (c) => (c.war ? 9 : -10) + c.deficit * 16);

// ================================================================ XI. Política económica
B = 'economica'; G = 'Rumbo de la economía'; D = { who: 'Todo el reino', inst: ['corona', 'administracion'], slot: 'econ', pop: 60, cost: 2 };
L('ec_mercant', 'Mercantilismo', 'Vender mucho y comprar poco: el fisco premia con un 8 % lo que se vende afuera, el arancel sube a la mitad más y el tesoro atesora oro. Los vecinos desconfían y pueden responder con recargos.', { [co]: 1, [go]: 3, [at]: 2, [cm]: -1 }, (c) => Math.min(6, c.trade * 0.01) + (1 - Math.min(1, c.gold)) * 14 + (c.amb - 55) * 0.2 - 7);
L('ec_libre', 'Librecambio', 'Fronteras abiertas: se comercia más lejos, con aranceles a la mitad y sin represalias. Entran bienes más baratos y los talleres que no pueden competir venden menos.', { [co]: 3, [ca]: 1, [at]: -2 }, (c) => c.merchants * 160 + Math.min(9, c.trade * 0.01) - 6, { tech: 'comercio' });
L('ec_autarq', 'Autarquía', 'Vivir de lo propio: no se comercia con otros reinos salvo por hambre y se apunta a tener más reservas de todo.', { [at]: 2, [ca]: 1, [mi]: 1, [co]: -3 }, (c) => (c.war ? 14 : 0) + (c.exh > 40 ? 6 : 0) + (c.agr - 60) * 0.2 - 6);
L('ec_plan', 'Economía planificada', 'El Estado fija precios y metas y paga jornales parejos: hay más reservas y menos desigualdad. Con el precio fijo faltan los bienes escasos, y rendir más no paga más.', { [cm]: 2, [go]: 2, [co]: -3, [ar]: -2, [at]: -1 }, (c) => (c.gini - 0.5) * 40 + (c.hungry > 12 ? 10 : 0) + c.officials * 0.2 - 8, { cost: 4 });
L('ec_laissez', 'Dejar hacer', 'El Estado no se mete: precios sueltos, más crédito y jornadas más largas. La ley del trabajo se cumple a medias.', { [co]: 3, [ar]: 2, [at]: -1, [cm]: -2 }, (c) => c.merchants * 120 + (c.corr > 20 ? 6 : 0) - 6, { cost: 0.5 });
L('ec_obras', 'Plan de obras públicas', 'El tesoro paga jornales a quien no llega a fin de mes para levantar y reparar obra pública, que hace rendir más a todos. Sin fondos no hay obras.', { [at]: 3, [cm]: 3, [ar]: -1 }, (c) => c.reserve * 14 + (0.9 - c.wage) * 16 - c.deficit * 40 - 6, { cost: 3 });
L('ec_agro', 'Fomento agrario', 'El fisco compra bueyes, arados y cercos para el campo: sube el capital por labrador y se siembra más tierra. Rinde cada vez menos cuanto más hay, y lo comprado se gasta.', { [ca]: 3, [ar]: 1, [at]: -1 }, (c) => (0.7 - c.food) * 30 + c.hungry * 0.6 - 2);
L('ec_taller', 'Industrialización', 'El fisco compra bancos, hornos y herramientas, y se produce de más para vender, con jornadas más largas y más accidentes. El capital rinde cada vez menos y se gasta.', { [at]: 2, [co]: 3, [ca]: -2, [cm]: -1 }, (c) => c.workers * 20 + c.merchants * 80 + (c.food > 0.7 ? 6 : -10) - 8, { tech: 'metalurgia', cost: 3 });
L('ec_austero', 'Austeridad', 'Gastar lo mínimo: los sueldos públicos bajan una cuarta parte y el tesoro se recupera. Soldados y funcionarios lo resienten.', { [co]: 1, [ar]: 1, [mi]: -3, [go]: -1 }, (c) => c.deficit * 50 + c.debt * 30 - c.reserve * 10 - 8, { cost: 1 });
L('ec_bienestar', 'Reparto social', 'El Estado da cada mes una ración a los más pobres y salda parte de lo que deben: sube el consumo y se vacía el tesoro.', { [cm]: 3, [ca]: 2, [es]: 1, [ar]: -2, [co]: -1 }, (c) => c.reserve * 14 + c.owing * 30 + (c.stab < 45 ? 8 : 0) - c.deficit * 40 - 8, { cost: 3 });
L('ec_moneda', 'Envilecer la moneda', 'La ceca recoge moneda y devuelve más piezas con menos oro, mezclado con cobre, estaño o hierro. El tesoro cobra en el acto; después suben los precios, y los sueldos los siguen.', { [go]: 3, [co]: -2, [cm]: -2, [at]: -2 }, (c) => c.deficit * 44 + (c.war ? 8 : 0) - (c.infl - 1) * 60 - Math.max(0, c.pi) * 60 - 12, { tech: 'moneda' });
L('ec_metal', 'Moneda sana', 'El tesoro funde de a poco la moneda mala y se obliga a no aguarla: vuelve la confianza, bajan los precios y se presta más barato. Cuesta oro, y con precios en baja las ventas se enfrían.', { [co]: 3, [ar]: 2, [cm]: 1, [go]: -2 }, (c) => c.alloy * 60 + Math.max(0, c.pi) * 60 - c.deficit * 40 - 5, { tech: 'moneda', cost: 2 });
L('ec_ciclica', 'Política anticíclica', 'El Estado guarda en los años buenos y contrata gente cuando sobra mano de obra o cae la producción. Si no guardó, depende de que le presten.', { [cm]: 3, [at]: 3, [ar]: -1, [co]: 1 }, (c) => (c.un - 0.16) * 70 + Math.max(0, -c.grow) * 60 + c.reserve * 6 - c.debt * 20 - 4, { tech: 'escritura', cost: 3 });
L('ec_guerra', 'Economía de guerra', 'Fraguas y graneros al servicio de las armas: el triple de reservas militares y una hora más de trabajo por día.', { [mi]: 3, [go]: 1, [cm]: -2, [co]: -1 }, (c) => (c.war ? 20 : -20));

// ================================================================ XII. Derecho de la antigüedad
// Cada cultura trae dos. Sólo las legisla quien la vive y la maduró, o quien las aprende de un vecino.
G = 'Derecho antiguo'; const old = (b: Branch, cult: string, cost = 1): void => { B = b; D = { cult, cost, inst: ['corona'] }; };
old('penal', 'mesopotamia'); L('tarifa_rango', 'Tarifa de penas según el rango', 'Por herir o matar a un igual se paga con el propio cuerpo; por ofender a alguien de menor rango alcanza con plata. Inspirada en el código de Hammurabi.', { [ar]: 3, [cm]: -1, [es]: -2, [go]: 1 }, (c) => c.crime * 1.2 + 6, { vs: ['wergeld'], who: 'Quien daña a otra persona' });
old('mercantil', 'mesopotamia'); L('edicto_deudas', 'Edicto de equidad', 'Cuando más de una de cada cinco personas debe, la corona borra las deudas y lo fiado. Sube la legitimidad y enoja a quienes prestan.', { [ca]: 3, [cm]: 3, [co]: -3, [go]: 1 }, (c) => (c.debts + c.owing) * 40 + 3, { who: 'Quien debe' });
old('tributaria', 'egipto'); L('nilometro', 'Tributo según la crecida', 'La tasa sobre las cosechas sigue al granero: baja a menos de la mitad en años malos y sube un cuarto en los buenos.', { [ca]: 3, [go]: 1, [cm]: 1 }, (c) => (c.hungry > 5 ? 10 : 5), { with: ['t_cosechas'], who: 'Quien cosecha' });
old('procesal', 'egipto'); L('kenbet', 'Consejo de notables', 'Juzgan las cinco personas de más edad del pueblo. Se equivocan menos que un jurado y no se dejan llevar por la amistad.', { [cm]: 2, [ca]: 1, [sa]: 1 }, (c) => (c.trust < 55 ? 9 : 4), { slot: 'prueba', who: 'Personas acusadas' });
old('procesal', 'atenas', 2); L('heliea', 'Tribunal popular por sorteo', 'Quince ciudadanos sorteados votan cada causa. Comprar a tantos es casi imposible, pero la simpatía pesa.', { [cm]: 3, [at]: 2, [ar]: -2 }, (c) => c.corr * 0.3 + (c.trust < 50 ? 8 : 3), { slot: 'prueba', inst: ['tribunales'], who: 'Personas acusadas' });
old('constitucional', 'atenas'); L('ostracismo', 'Ostracismo', 'Cada dos años la capital vota si aleja a la persona más peligrosa para la ciudad. Desarma su conjura y no pierde sus bienes.', { [cm]: 3, [go]: 2, [ar]: -3 }, (c) => (60 - c.stab) * 0.3 + 4, { inst: ['asamblea'], who: 'Gente poderosa' });
old('administrativa', 'esparta', 2); L('agoge', 'Crianza común', 'De los siete a los veintidós años se entrena para la guerra: crece el combate y se olvidan las letras.', { [mi]: 3, [go]: 1, [cm]: -1 }, (c) => (c.war ? 12 : 4) + (c.agr - 50) * 0.2, { inst: ['funcionarios'], who: 'Niñez y juventud' });
old('constitucional', 'esparta'); L('eforos', 'Colegio de éforos', 'Cinco vigilantes revisan cada año a quien gobierna: lo multan si hay corrupción o la guerra se alarga, y lo deponen si perdió todo respeto.', { [ar]: 1, [cm]: 2, [mi]: 1, [go]: -3 }, (c) => (50 - c.legit) * 0.4 + c.corr * 0.2 + 4, { inst: ['magistrados'], who: 'Quien gobierna' });
old('procesal', 'roma', 2); L('pretor', 'Edicto del pretor', 'Quien juzga anuncia al empezar el año con qué criterios lo hará: los juicios duran un quinto menos y las sentencias varían poco.', { [co]: 2, [ar]: 1, [cm]: 1 }, (c) => c.suits * 2 + (c.trust < 60 ? 8 : 4), { tech: 'escritura', inst: ['tribunales'], who: 'Jueces' });
old('civil', 'roma'); L('clientela', 'Patronos y clientes', 'Cada mes las familias ricas sostienen a gente pobre, que a cambio les da su apoyo: quien da gana fama y quien recibe, lealtad.', { [ar]: 3, [cm]: 1, [go]: 1 }, (c) => c.gini * 14, { vs: ['ayni'], who: 'Ricos y pobres' });
old('laboral', 'india'); L('oficio_cuna', 'Oficio por nacimiento', 'Cada cual sigue el oficio de su familia: rinde un 8 % más quien lo hace, y cuesta mucho cambiar de lugar.', { [ar]: 3, [sa]: 3, [at]: 1, [es]: -3, [cm]: -2 }, (c) => c.workers * 14 + (c.pious - 50) * 0.2, { who: 'Todo el mundo' });
old('penal', 'india'); L('danda', 'Multas escalonadas', 'La primera falta se paga siempre con multa, salvo las peores. Nobles y funcionarios pagan el triple.', { [cm]: 2, [co]: 1, [ar]: -2 }, (c) => c.crime + c.deficit * 20 + 5, { inst: ['tribunales'], who: 'Personas condenadas' });
old('penal', 'china'); L('grupos_cinco', 'Grupos de cinco familias', 'Los vecinos responden unos por otros: casi todo delito se denuncia, y cuando alguien es condenado pagan también cuatro de los suyos.', { [go]: 3, [cm]: -2, [ca]: -2 }, (c) => c.crime * 1.6 + c.impunity * 12, { inst: ['funcionarios'], who: 'Vecinos' });
old('administrativa', 'china', 2); L('examenes', 'Exámenes para el servicio público', 'Los cargos los ocupa quien más sabe, sin mirar su cuna: los funcionarios rinden un quinto más y roban menos.', { [cm]: 2, [at]: 1, [co]: 1, [ar]: -3 }, (c) => c.corr * 0.4 + c.officials * 0.5 + 5, { tech: 'escritura', inst: ['funcionarios'], who: 'Funcionarios' });
old('procesal', 'hebrea'); L('dos_testigos', 'Dos testigos', 'Sin dos testigos, una falta grave sólo se castiga con pruebas abrumadoras. Hay menos inocentes condenados y más culpables libres.', { [cm]: 2, [es]: 1, [sa]: 1, [go]: -1 }, (c) => (c.trust < 60 ? 8 : 5) - c.impunity * 10, { who: 'Personas acusadas' });
old('agraria', 'hebrea'); L('espigueo', 'El rincón del campo', 'La vigésima parte de cada cosecha queda para quien menos tiene.', { [cm]: 3, [ca]: 1, [sa]: 2, [ar]: -1 }, (c) => c.hungry * 0.6 + c.gini * 12, { who: 'Quien cosecha' });
old('imperial', 'persia'); L('ley_pueblos', 'A cada pueblo su ley', 'La corona respeta los dioses y las costumbres de cada ciudad: la diferencia de cultura y de credo casi deja de restar lealtad.', { [cm]: 2, [co]: 2, [sa]: -1, [go]: 1 }, (c) => c.plural * 24 + c.conquered * 24 + 4, { who: 'Ciudades de otra cultura o credo' });
old('administrativa', 'persia', 2); L('postas', 'Camino real y postas', 'Mensajeros de relevo unen las ciudades: la administración alcanza a más leyes y la distancia pesa un tercio menos.', { [co]: 2, [mi]: 2, [go]: 2, [ca]: -1 }, (c) => c.towns * 4 - c.deficit * 20, { towns: 2, inst: ['funcionarios'] });
old('penal', 'germania'); L('wergeld', 'Precio de sangre', 'Una muerte la paga entera la familia de quien mató a la familia de la víctima, y con eso termina la venganza. Si no alcanza, el culpable se va.', { [ar]: 1, [ca]: 1, [cm]: 1, [mi]: 1 }, (c) => c.crime + 6, { vs: ['talion', 'tarifa_rango'], who: 'Familias' });
old('constitucional', 'germania'); L('thing', 'Asamblea al aire libre', 'Una vez por año la gente libre se reúne, confirma a quien gobierna y despacha de una vez las causas atrasadas.', { [cm]: 3, [ca]: 2, [mi]: 1, [go]: -1 }, (c) => c.suits * 2 + (55 - c.legit) * 0.2 + 4, { inst: ['asamblea'], who: 'Gente libre' });
old('penal', 'mexica'); L('rigor_nobles', 'Rigor con quien manda', 'Nobles y funcionarios no tienen trato especial: su falta cuenta como más grave, y si es seria pierden el rango.', { [cm]: 3, [ca]: 2, [ar]: -3 }, (c) => c.corr * 0.4 + c.nobles * 20 + 4, { vs: ['privilegios'], who: 'Nobles y funcionarios' });
old('internacional', 'mexica'); L('guerra_florida', 'Guerra florida', 'Cada año se pacta un combate con un reino vecino: las dos tropas se entrenan, hay heridos y no cambia de manos ninguna tierra.', { [mi]: 3, [sa]: 2, [cm]: -1 }, (c) => (c.agr - 45) * 0.3 + (c.war ? -10 : 5), { who: 'Soldados' });
old('laboral', 'andina'); L('mita', 'Turnos de obra', 'Cada familia presta su turno en las obras de todos: se construye un cuarto más rápido y la gente se cansa más.', { [go]: 3, [at]: 1, [cm]: -1 }, (c) => (c.pop < 900 ? 6 : 3) - c.tired * 0.05 + 3, { who: 'Gente común' });
old('agraria', 'andina'); L('ayni', 'Reciprocidad', 'Quien tiene de más ayuda cada mes a quien no tiene, que después devuelve la mano: se alivian los dos.', { [cm]: 3, [ca]: 3, [ar]: -1, [co]: -1 }, (c) => c.gini * 14 + c.hungry * 0.4, { vs: ['clientela'], who: 'Toda la comunidad' });

old('agraria', 'japon', 2); L('handen', 'Reparto de arrozales', 'Cada seis años se cuenta a la gente y se reparte la tierra de siembra: quien tiene de más entrega, quien no tiene recibe.', { [ca]: 3, [cm]: 1, [go]: 1, [ar]: -3 }, (c) => c.gini * 16 + 3, { vs: ['prop_noble'], inst: ['funcionarios'], who: 'Quien siembra' });
old('penal', 'japon'); L('harae', 'Purificación', 'Quien comete una falta que no es grave la lava con una ofrenda al templo: no va preso ni le queda antecedente.', { [sa]: 3, [cm]: 2, [mi]: -1 }, (c) => (c.pious - 50) * 0.2 + 6, { inst: ['sacerdotes'], who: 'Personas condenadas' });
old('administrativa', 'otomana', 2); L('timar', 'Tierras por servicio', 'La tropa vive de tierras del Estado que se le dan mientras sirve: su paga del tesoro baja casi a la mitad y es más leal.', { [mi]: 3, [go]: 2, [ca]: -2, [ar]: -1 }, (c) => c.deficit * 30 + (c.war ? 8 : 4), { inst: ['administracion'], who: 'Soldados y campesinos' });
old('imperial', 'otomana', 2); L('devshirme', 'Leva de jóvenes', 'Cada cuatro años se llevan jóvenes de los pueblos de otra cultura o credo para criarlos como soldados y funcionarios. Son la gente más leal al trono; sus pueblos no lo perdonan.', { [go]: 3, [mi]: 1, [ar]: -3, [cm]: -2 }, (c) => (c.agr - 45) * 0.2 + c.plural * 18 + 2, { towns: 2, inst: ['funcionarios'], who: 'Jóvenes de pueblos sometidos' });

export const CATALOG: readonly LawDef[] = all;
export const LAW: Record<string, LawDef> = Object.fromEntries(all.map((l) => [l.id, l]));
export const BRANCHES: Record<Branch, string> = { constitucional: 'Constitución', administrativa: 'Administrativo', penal: 'Penal', procesal: 'Procesal', civil: 'Civil', laboral: 'Laboral', mercantil: 'Mercantil', agraria: 'Agrario y ambiental', tributaria: 'Tributos', economica: 'Política económica', internacional: 'Internacional', imperial: 'Territorio' };
export const FACTION_NAMES: Record<FactionKind, string> = { aristocratas: 'Aristocracia', campesinos: 'Campesinado', comerciantes: 'Comerciantes', artesanos: 'Artesanos', militares: 'Militares', sacerdotes: 'Sacerdocio', esclavos: 'Personas esclavas', comunes: 'Gente común', gobernantes: 'Familia gobernante' };
export const INST_NAMES: Record<InstKind, string> = { corona: 'Jefatura de gobierno', senado: 'Senado', asamblea: 'Asamblea popular', magistrados: 'Magistraturas', tribunado: 'Tribunado', ancianos: 'Consejo de ancianos', sacerdotes: 'Consejo sacerdotal', administracion: 'Administración central', gobernadores: 'Gobernadores provinciales', funcionarios: 'Funcionarios y recaudadores', tribunales: 'Tribunales' };
