import type { Heritage } from '../sim/state';

/** Qué aporta un edificio propio de una cultura mientras está en pie. Cada clave se consulta en un solo lugar del motor. */
export type Boon = 'animo' | 'lealtad' | 'fe' | 'saber' | 'salud' | 'lugar' | 'legit' | 'apoyo' | 'arcas' | 'armas' | 'justicia' | 'grano' | 'agua' | 'bienes';
export const BOONS: Record<Boon, [string, (v: number) => string]> = {
  animo: ['Ánimo', (v) => `los vecinos ganan ${dec(v)} de ánimo por mes`], lealtad: ['Lealtad', (v) => `la gente se apega al reino ${dec(v)} por mes`], fe: ['Fe', (v) => `convierte hasta a ${v} vecinos por mes al credo de la ciudad`],
  saber: ['Saber', (v) => `suma ${v} de saber por mes al reino`], salud: ['Salud', (v) => `las pestes aparecen un ${v} % menos y las heridas curan antes`], lugar: ['Lugar', (v) => `${v} personas más viven sin hacinarse`], legit: ['Legitimidad', (v) => `en la capital suma ${v} a la legitimidad`],
  apoyo: ['Apoyo al concejo', (v) => `el concejo gana ${dec(v)} de apoyo por mes`], arcas: ['Arcas', (v) => `la ciudad cobra un ${v} % de lo que venden sus caravanas`], armas: ['Armas', (v) => `la tropa de la plaza se entrena sola: ${v} % por mes de mejorar`], justicia: ['Justicia', (v) => `la confianza en los jueces sube ${dec(v)} por mes`],
  grano: ['Grano', (v) => `guarda ${v} de alimento`], agua: ['Agua', (v) => `reserva ${v} de agua`], bienes: ['Bienes', (v) => `guarda ${v} de mercadería`],
};
const dec = (v: number) => String(v).replace('.', ',');
export interface Relic { /** Cosmovisión que lo levanta (culture/cosmos.ts). */ cult: string; name: string; fem?: boolean; /** Obra mayor: una por ciudad, y sólo cuando la cultura maduró. */ great?: boolean; wood: number; stone: number; mats: number; planks: number; need: number; hp: number; tech: string; about: string; fx: Partial<Record<Boon, number>> }
const r = (cult: string, name: string, fem: boolean, great: boolean, [wood, stone, mats, planks]: number[], tech: string, fx: Relic['fx'], about: string): Relic => ({ cult, name, fem, great, wood, stone, mats, planks, need: great ? 190 : 75, hp: great ? 260 : 120, tech, about, fx });

/** Los edificios que sólo una cultura sabe levantar: dos por cosmovisión, uno de todos los días y una obra mayor. */
export const HERITAGE: Record<Heritage, Relic> = {
  zigurat: r('mesopotamia', 'Zigurat', false, true, [10, 20, 46, 0], 'construccion', { fe: 3, legit: 4, grano: 160 }, 'Terrazas de adobe que suben hacia los dioses. Al pie se guarda el grano de todos.'),
  tablillas: r('mesopotamia', 'Casa de las tablillas', true, false, [14, 4, 18, 0], 'escritura', { saber: 6, justicia: 0.3 }, 'Los escribas anotan contratos, deudas y sentencias en barro fresco.'),
  piramide: r('egipto', 'Pirámide', true, true, [12, 90, 0, 0], 'construccion', { legit: 8, animo: 0.6 }, 'Morada eterna de quien gobernó. Se ve desde todo el valle.'),
  casa_vida: r('egipto', 'Casa de la vida', true, false, [10, 22, 6, 0], 'escritura', { salud: 25, saber: 4 }, 'Médicos y escribas copian remedios y cuidan a los enfermos junto al templo.'),
  acropolis: r('atenas', 'Acrópolis', true, true, [10, 70, 0, 8], 'construccion', { fe: 2, animo: 0.9, legit: 3 }, 'Mármol sobre la roca: la ciudad entera pagó sus columnas y se mira en ellas.'),
  agora: r('atenas', 'Ágora', true, false, [14, 20, 0, 4], 'comercio', { apoyo: 1.2, arcas: 3, lealtad: 0.15 }, 'Pórticos para vender, discutir y votar. Nadie queda lejos de lo que se decide.'),
  memorial: r('esparta', 'Memorial de los caídos', false, true, [4, 60, 0, 0], 'construccion', { lealtad: 0.7, legit: 4, armas: 6 }, 'Los nombres de quienes no volvieron la espalda. Los jóvenes entrenan delante.'),
  comedor: r('esparta', 'Comedor común', false, false, [26, 10, 0, 0], 'construccion', { lealtad: 0.35, armas: 8 }, 'Todos comen lo mismo en la misma mesa, también quien reina.'),
  anfiteatro: r('roma', 'Anfiteatro', false, true, [16, 80, 14, 0], 'construccion', { animo: 1.8, legit: 3 }, 'Gradas de piedra para toda la ciudad. Los juegos hacen olvidar un mal año.'),
  acueducto: r('roma', 'Acueducto', false, false, [8, 36, 8, 0], 'construccion', { agua: 220, salud: 20, lugar: 90 }, 'Trae agua limpia sobre arcos desde las sierras.'),
  estupa: r('india', 'Estupa', true, true, [8, 40, 24, 0], 'construccion', { fe: 4, animo: 0.9 }, 'Un monte de ladrillo alrededor del cual se camina en silencio.'),
  pozo_esc: r('india', 'Pozo escalonado', false, false, [6, 30, 4, 0], 'construccion', { agua: 180, fe: 1, animo: 0.3 }, 'Escaleras talladas que bajan hasta el agua, también en la peor sequía.'),
  pagoda: r('china', 'Pagoda', true, true, [46, 16, 14, 24], 'construccion', { fe: 2, saber: 8, animo: 0.6 }, 'Pisos de madera con aleros que se levantan, y en lo alto los textos.'),
  examenes: r('china', 'Sala de exámenes', true, false, [22, 10, 4, 8], 'escritura', { saber: 6, apoyo: 0.6, justicia: 0.2 }, 'Quien quiere un cargo se encierra tres días a escribir.'),
  santuario: r('hebrea', 'Santuario de la Alianza', false, true, [24, 50, 0, 12], 'construccion', { fe: 3, lealtad: 0.6, justicia: 0.3 }, 'Guarda la ley que se dio a todos, también al rey.'),
  casa_estudio: r('hebrea', 'Casa de estudio', true, false, [14, 16, 4, 4], 'escritura', { saber: 5, fe: 1 }, 'Se discute cada palabra del texto y las dos opiniones quedan anotadas.'),
  apadana: r('persia', 'Sala de las cien columnas', true, true, [20, 64, 8, 10], 'construccion', { legit: 7, apoyo: 0.8, lealtad: 0.3 }, 'Los enviados de cada pueblo suben la escalinata con sus regalos.'),
  caravasar: r('persia', 'Caravasar', false, false, [14, 18, 14, 0], 'comercio', { arcas: 4, bienes: 140 }, 'Patio cerrado donde duermen mercaderes, bestias y cargas.'),
  gran_salon: r('germania', 'Gran salón', false, true, [70, 8, 0, 20], 'construccion', { animo: 1.1, lealtad: 0.6, armas: 4 }, 'Hidromiel, juramentos y canciones bajo un solo techo.'),
  arboleda: r('germania', 'Arboleda sagrada', true, false, [16, 10, 0, 0], 'construccion', { fe: 2, apoyo: 0.9 }, 'Bajo el roble mayor se reúne la asamblea y nadie entra armado.'),
  templo_mayor: r('mexica', 'Templo mayor', false, true, [10, 76, 10, 0], 'construccion', { fe: 3, armas: 6, legit: 4 }, 'Dos santuarios sobre una pirámide: uno para la lluvia y otro para la guerra.'),
  calmecac: r('mexica', 'Calmécac', false, false, [14, 24, 4, 0], 'construccion', { saber: 4, armas: 8 }, 'Los hijos de la nobleza aprenden aquí a leer el cielo y a pelear.'),
  templo_sol: r('andina', 'Templo del Sol', false, true, [6, 84, 0, 0], 'construccion', { fe: 3, legit: 5, animo: 0.4 }, 'Muros de piedra que encajan sin argamasa y una plancha de oro que mira al amanecer.'),
  qollqa: r('andina', 'Depósitos de altura', false, false, [10, 24, 0, 0], 'construccion', { grano: 320 }, 'Silos redondos en la ladera: el viento frío conserva la comida para el año malo.'),
  castillo: r('japon', 'Castillo de tejados', false, true, [44, 50, 8, 18], 'construccion', { legit: 6, armas: 6, lealtad: 0.3 }, 'Torre blanca de varios techos sobre una base de piedra en talud.'),
  torii: r('japon', 'Santuario del torii', false, false, [26, 6, 0, 6], 'construccion', { fe: 2, animo: 0.7 }, 'Un portal rojo separa el mundo de todos los días del de los espíritus.'),
  gran_cupula: r('otomana', 'Complejo de la gran cúpula', false, true, [14, 66, 20, 6], 'construccion', { fe: 3, salud: 20, saber: 5 }, 'Bajo una sola cúpula hay culto, escuela, cocina para pobres y hospital.'),
  gran_bazar: r('otomana', 'Gran bazar', false, false, [18, 20, 10, 4], 'comercio', { arcas: 4, bienes: 120, animo: 0.2 }, 'Calles techadas con un gremio en cada una.'),
};
export const HERITAGES = Object.keys(HERITAGE) as Heritage[];
export const heritageOf = (cult: string): Heritage[] => HERITAGES.filter((h) => HERITAGE[h].cult === cult);
export const boonText = (h: Heritage): string => { const l = Object.entries(HERITAGE[h].fx).map(([k, v]) => BOONS[k as Boon][1](v!)); const t = l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0]; return t[0].toUpperCase() + t.slice(1) + '.'; };
