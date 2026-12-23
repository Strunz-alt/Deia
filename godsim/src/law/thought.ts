import { nearestBuilding } from '../economy/buildings';
import { fullName } from '../entities/life';
import type { Sim } from '../sim/sim';
import { P, S, type Kingdom, type Person, type Settlement } from '../sim/state';
import { LAW } from './catalog';
import { lawSchool } from './tiers';

/** Qué valora una corriente más allá de cada ley: codificar, respetar la costumbre, seguir los fallos anteriores y mirar los hechos. De -1 a 1. */
export type Trait = 'code' | 'custom' | 'prec' | 'facts';
export interface Current {
  id: string; name: string; desc: string; /** Qué tan propia es de una persona. */ fit: (p: Person) => number;
  traits: Partial<Record<Trait, number>>;
  /** Simpatía por leyes, por grupo («Grupo») o por rama («@rama»). De -10 a 10. */ lean: Record<string, number>; /** Principios que enseña. */ prin: string[];
}
const q = (p: Person, i: number) => p.pers[i], no = (p: Person, i: number) => 100 - p.pers[i];
/** Corrientes del pensamiento jurídico. Cada escuela de derecho sigue una; de ellas sale para qué lado se inclinan las leyes. */
export const CURRENTS: Current[] = [
  { id: 'teologico', name: 'Iusnaturalismo teológico', desc: 'Hay una ley divina por encima de la humana, y la ley injusta no obliga. Empuja leyes del culto, la familia y la piedad, y rechaza la usura.', fit: (p) => q(p, P.PIE) * 1.9 - 20, traits: { custom: 0.3, code: -0.2 },
    lean: { del_sacros: 9, jueces_sacer: 8, t_diezmo: 7, ex_relig: 6, deberes_rel: 7, int_prohib: 8, int_permit: -8, jubileo: 7, viudas: 6, derecho_guerra: 6, prisioneros: 5, manumision: 5, mat_mono: 5, divorcio: -7, tolerancia: -5, magia_prohib: 6, indulto: 4, descanso: 5, catedra_libre: -5, hospitalidad: 4 }, prin: ['equidad', 'buena_fe', 'pro_operario'] },
  { id: 'racional', name: 'Iusnaturalismo racional', desc: 'La razón descubre derechos que todos tienen por nacer, sean quienes sean. Empuja la igualdad, los límites al poder y las garantías, y quiere escribirlos en un código.', fit: (p) => q(p, P.CUR) * 0.95 + no(p, P.PIE) * 0.6 + q(p, P.SOC) * 0.4, traits: { code: 0.7, custom: -0.4 },
    lean: { igualdad: 9, esclav_prohib: 9, esclav_hered: -9, esclav_deudas: -9, ciud_universal: 8, limite_const: 8, presuncion: 7, tolerancia: 8, defensa_letrada: 6, privilegios: -9, estamental: -7, prop_privada: 5, contratos_lib: 5, lib_trabajo: 7, enganche: -8, cod_constitucional: 8, cod_civil: 6, cod_penal: 6, corporales: -6, ordalia: -9, combate: -8, poderes_emerg: -7, edad_min: 5 }, prin: ['igualdad_trato', 'legalidad', 'pacta', 'dignidad'] },
  { id: 'naturalismo', name: 'Naturalismo jurídico', desc: 'El derecho debe seguir a la naturaleza y a las necesidades de la vida: tierra, agua, salud y descanso.', fit: (p) => q(p, P.CUR) * 1.0 + no(p, P.AMB) * 0.9 + 5, traits: { facts: 0.6, custom: 0.2 },
    lean: { '@agraria': 6, barbecho: 8, reforestar: 8, veda: 8, aguas: 7, sanidad: 7, descanso: 6, jornada: 5, criat_proteg: 7, prop_comunal: 4, ec_agro: 6, ec_taller: -6, pena_muerte: -3, jubilacion: 4 }, prin: ['precaucion', 'proporcion', 'dignidad'] },
  { id: 'positivismo', name: 'Positivismo', desc: 'Es derecho lo que sancionó quien podía sancionarlo, sea justo o no. Quiere leyes escritas, publicadas y ordenadas, y desconfía de la costumbre.', fit: (p) => q(p, P.LOY) * 0.9 + q(p, P.CUR) * 0.7 + no(p, P.PIE) * 0.3, traits: { code: 0.9, custom: -0.9, prec: -0.3 },
    lean: { Codificación: 7, codificacion: 7, publicidad: 8, del_estado: 5, auditoria: 5, contr_escritos: 6, archivo: 6, carrera_adm: 5, ordalia: -9, combate: -9, jueces_sacer: -7, presupuesto: 5, pesos: 5, limites: 4 }, prin: ['legalidad', 'jerarquia', 'irretro'] },
  { id: 'nominalismo', name: 'Nominalismo', desc: 'Sólo existen personas y casos concretos; los «órdenes» y los «cuerpos» son palabras. Prefiere pactos y leyes puntuales, y rechaza los códigos y los estamentos.', fit: (p) => q(p, P.CUR) * 0.8 + q(p, P.COU) * 0.5 + no(p, P.LOY) * 0.8, traits: { code: -1, prec: 0.6, custom: 0.2 },
    lean: { Codificación: -9, codificacion: -4, contratos_lib: 8, estamental: -8, privilegios: -6, prop_privada: 6, jurado: 6, resp_contr: 5, gremios: -5, sindicatos: -3, lib_trabajo: 6, catedra_libre: 6, ciud_merito: 6, ec_plan: -6, mat_libre: 5, divorcio: 4 }, prin: ['pacta', 'equidad', 'cosa_juzgada'] },
  { id: 'decisionismo', name: 'Decisionismo', desc: 'Manda quien decide cuando nadie más puede. Refuerza a quien gobierna, las penas ejemplares y los poderes de emergencia.', fit: (p) => q(p, P.AMB) * 0.95 + q(p, P.AGR) * 0.9, traits: { code: 0.1, custom: -0.5, prec: -0.6 },
    lean: { poderes_emerg: 9, del_estado: 7, pena_muerte: 6, censura: 4, limite_const: -9, tribunado: -7, veto_mag: -7, huelga_prohib: 6, huelga: -5, sindicatos: -4, jueces_desig: 6, jurado: -6, tes_central: 6, gob_prov: 5, autonomia: -7, ec_guerra: 4, ec_autarq: 4, prohib_secesion: 6, toque_queda: 5, suc_imperial: 5 }, prin: ['jerarquia', 'bien_comun'] },
  { id: 'historicismo', name: 'Escuela histórica', desc: 'El derecho nace del pueblo, como la lengua, y no se inventa. Cuida las costumbres y resiste los códigos y las novedades.', fit: (p) => q(p, P.LOY) * 1.0 + no(p, P.CUR) * 0.8, traits: { custom: 1, code: -0.8, prec: 0.3 },
    lean: { Codificación: -8, consejo_ancianos: 7, composicion: 6, her_familiar: 5, usufructo: 5, servidumbre: 5, contr_testigos: 5, autonomia: 6, gremios: 5, ferias: 4, moneda_oficial: -3, igualdad: -3, integracion: -6, provincia: 4, hospitalidad: 3, pastos_com: 6, reforma_agr: -5, aut_paterna: 4 }, prin: ['costumbre', 'buena_fe'] },
  { id: 'exegesis', name: 'Escuela de la exégesis', desc: 'El código lo dice todo: el juez lee y aplica, sin interpretar. Pide códigos completos y jueces que respondan por lo que fallan.', fit: (p) => q(p, P.LOY) * 1.1 + q(p, P.PIE) * 0.3 + no(p, P.SOC) * 0.4, traits: { code: 1, custom: -1, prec: -0.8 },
    lean: { Codificación: 10, publicidad: 6, resp_judicial: 7, jurado: -6, contr_escritos: 5, primogenito: -2, division: 3, indulto: -5, apelacion: 4 }, prin: ['legalidad', 'irretro', 'cosa_juzgada'] },
  { id: 'conceptual', name: 'Jurisprudencia de conceptos', desc: 'El derecho es un sistema de figuras exactas. Pule los contratos, la propiedad y las sociedades hasta que todo encaja.', fit: (p) => q(p, P.CUR) * 0.7 + no(p, P.SOC) * 0.9 + q(p, P.LOY) * 0.2, traits: { code: 0.6, custom: -0.3, prec: 0.1 },
    lean: { Propiedad: 3, Contratos: 4, resp_contr: 6, contr_escritos: 6, sociedades: 6, letras: 5, tutela: 6, adopcion: 4, servidumbre: 5, usufructo: 4, quiebra: 5, cod_civil: 8, cod_mercantil: 7, limites: 5, archivo: 5 }, prin: ['pacta', 'buena_fe', 'cosa_juzgada'] },
  { id: 'utilitarismo', name: 'Utilitarismo jurídico', desc: 'Una ley vale por el bien que produce para la mayoría. Prefiere penas que sirvan de algo, salud, obras y cuentas claras.', fit: (p) => q(p, P.CUR) * 0.55 + q(p, P.AMB) * 0.55 + q(p, P.SOC) * 0.6, traits: { facts: 0.8, code: 0.4, custom: -0.3 },
    lean: { prision: 6, trabajos_forz: 5, pena_muerte: -5, talion: -8, corporales: -4, sanidad: 7, auditoria: 6, presupuesto: 6, f_obras: 6, ec_obras: 6, t_progresivo: 5, seguridad: 6, pesos: 5, divorcio: 4, libre_comp: 6, ec_libre: 4, contrat_pub: 6, reserva_grano: 5, instruccion: 2 }, prin: ['proporcion', 'bien_comun', 'capacidad'] },
  { id: 'realismo', name: 'Realismo jurídico', desc: 'El derecho es lo que los jueces hacen de verdad. Sigue los fallos anteriores, forma buenos jueces y mira cómo se cumple cada ley.', fit: (p) => q(p, P.COU) * 0.7 + q(p, P.CUR) * 0.7 + no(p, P.PIE) * 0.35, traits: { prec: 1, facts: 0.7, code: -0.5 },
    lean: { apelacion: 8, resp_judicial: 6, jueces_elect: 6, jurado: 6, juicio_publico: 6, contr_testigos: 5, Codificación: -4, conciliacion: 5, resp_estado: 5, auditoria: 4, ordalia: -8 }, prin: ['precedente', 'debido', 'primacia'] },
  { id: 'sociologico', name: 'Escuela sociológica', desc: 'Primero se mira cómo vive la gente y después se legisla. Empuja el derecho del trabajo, la salud y la tierra para quien la siembra.', fit: (p) => q(p, P.SOC) * 1.05 + q(p, P.CUR) * 0.6, traits: { facts: 1, custom: 0.5, prec: 0.2 },
    lean: { '@laboral': 5, jornada: 8, seguridad: 8, accidentes: 8, descanso: 6, sal_minimo: 6, conciliacion: 8, sal_maximo: -7, enganche: -8, huelga_prohib: -6, sanidad: 6, viudas: 6, jubilacion: 7, edad_min: 7, ec_bienestar: 6, arrend_tope: 5, divorcio: 3 }, prin: ['pro_operario', 'primacia', 'dignidad'] },
  { id: 'critica', name: 'Escuela crítica', desc: 'La ley suele ser la voluntad de quien manda, vestida de justicia. Quiere darla vuelta: tierra repartida, huelga libre y fin de los privilegios.', fit: (p) => q(p, P.AGR) * 0.7 + no(p, P.LOY) * 0.9 + q(p, P.SOC) * 0.2, traits: { custom: -0.4, facts: 0.5, code: -0.1 },
    lean: { huelga: 9, sindicatos: 9, huelga_prohib: -10, sal_minimo: 8, sal_maximo: -9, reforma_agr: 9, prop_comunal: 7, prop_noble: -9, privilegios: -10, estamental: -9, igualdad: 7, esclav_prohib: 9, t_riqueza: 7, t_progresivo: 7, jubileo: 7, enganche: -10, tribunado: 7, ec_plan: 6, ec_laissez: -9, int_permit: -7, ex_noble: -9, ec_bienestar: 6 }, prin: ['pro_operario', 'igualdad_trato', 'irrenunciable'] },
  { id: 'economico', name: 'Análisis económico', desc: 'La mejor regla es la que cuesta menos y hace producir más. Libera precios, contratos y comercio, y desconfía de topes y pisos.', fit: (p) => q(p, P.AMB) * 1.15 + no(p, P.PIE) * 0.55, traits: { facts: 0.5, custom: 0.1, code: 0.1 },
    lean: { '@mercantil': 4, precios_lib: 8, precios_reg: -9, contratos_lib: 8, int_permit: 8, int_prohib: -9, prop_privada: 8, prop_comunal: -7, sal_minimo: -8, sal_maximo: -3, gremios: -6, monopolio: -7, ec_laissez: 8, ec_libre: 8, ec_plan: -10, ec_autarq: -7, sociedades: 7, banca: 7, letras: 6, t_arancel: -5, quiebra: 6, jornada: -4, reforma_agr: -7 }, prin: ['pacta', 'proporcion'] },
  { id: 'garantismo', name: 'Garantismo', desc: 'El castigo es el último recurso y el Estado es el más fuerte de la sala. Pide pruebas firmes, defensa y penas humanas.', fit: (p) => no(p, P.AGR) * 1.05 + q(p, P.SOC) * 0.5, traits: { prec: 0.3, code: 0.4, custom: -0.3 },
    lean: { presuncion: 10, defensa_letrada: 9, apelacion: 7, pena_muerte: -10, talion: -9, corporales: -9, toque_queda: -7, poderes_emerg: -8, juicio_publico: 6, resp_judicial: 6, resp_estado: 8, limite_const: 7, indemnizacion: 5, prisioneros: 6, cod_penal: 6, cod_procesal: 7, del_sacros: -6 }, prin: ['dubio', 'legalidad', 'debido'] },
];
export const CURRENT: Record<string, Current> = Object.fromEntries(CURRENTS.map((c) => [c.id, c]));

const memo = new Map<string, number>();
/** Lo que opina una corriente de una ley, de -10 a 10. */
export function leans(cur: string, id: string): number {
  const c = CURRENT[cur]; if (!c) return 0; const key = cur + id; let v = memo.get(key); if (v === undefined) { const d = LAW[id]; v = c.lean[id] ?? c.lean[d.group] ?? c.lean['@' + d.branch] ?? 0; memo.set(key, v); } return v;
}
/** Inclinación de todas las escuelas del reino sobre una ley, según el peso de cada corriente. */
export const leaning = (k: Kingdom, id: string): number => { let v = 0; for (const c in k.legal.jur) v += k.legal.jur[c] * leans(c, id); return v; };
/** Rasgo dominante del pensamiento jurídico del reino, de -1 a 1. */
export const doctrine = (k: Kingdom, t: Trait): number => { let v = 0; for (const c in k.legal.jur) v += k.legal.jur[c] * (CURRENT[c]?.traits[t] ?? 0); return v; };
/** La corriente que mejor le calza a una persona. */
export const mind = (p: Person): Current => CURRENTS.reduce((a, b) => (b.fit(p) > a.fit(p) ? b : a));
/** Qué tan seguro está el derecho del reino de sí mismo: sin escuelas, las corrientes casi no pesan. */
export const voice = (k: Kingdom): number => Object.values(k.legal.jur).reduce((a, b) => a + b, 0);

const weight = (p: Person) => p.skills[S.LORE] + p.fame * 0.6;
export function adopt(sim: Sim, s: Settlement, head: Person, id: string, how: string): void {
  s.juris = id; head.fame += 6; const n = CURRENT[id].name; sim.bio(head, `Llevó la escuela de derecho de ${s.name} hacia: ${n.toLowerCase()}.`);
  sim.log('cultura', `${fullName(head)} ${how} la escuela de derecho de ${s.name}. Corriente: ${n.toLowerCase()}.`, 2, { who: [head.id], set: s.id, k: [s.kingdom] });
}
/** Vida de una escuela de derecho: la conduce su mejor jurista, y de vez en cuando otro le disputa la cátedra. */
export function jurisMonth(sim: Sim, s: Settlement, adults: Person[]): void {
  const { rng } = sim; if (!nearestBuilding(sim, s, 'esc_derecho', s.x, s.y)) { if (s.juris) s.juris = ''; return; } const l = adults.filter((p) => p.job === 'jurista' && !p.army).sort((a, b) => weight(b) - weight(a) || a.id - b.id); if (!l.length) { if (s.juris && rng.chance(0.03)) s.juris = ''; return; }
  if (!s.juris) { adopt(sim, s, l[0], mind(l[0]).id, 'abre'); return; }
  if (l.length < 2 || !rng.chance(0.012)) return; const r = l[1 + rng.int(Math.min(3, l.length - 1))], m = mind(r); if (m.id === s.juris) return;
  // Disputa pública: pesa el saber, la fama y qué tan convencido está cada uno.
  if (weight(r) + m.fit(r) * 0.2 + rng.next() * 40 > weight(l[0]) + CURRENT[s.juris].fit(l[0]) * 0.2 + rng.next() * 40) adopt(sim, s, r, m.id, `vence en una disputa a ${fullName(l[0])} y conduce`); else { l[0].fame += 2; }
}
/** Mezcla de corrientes del reino, una vez por mes. Suma 1 cuando hay escuelas fuertes; menos si apenas empiezan. */
export function jurisRealm(sim: Sim, k: Kingdom): void { const m: Record<string, number> = {}; let n = 0; for (const s of sim.livingSetts(k.id)) { const v = s.juris ? lawSchool(sim, s) * (s.id === k.capital ? 1.6 : 1) : 0; if (v) { m[s.juris] = (m[s.juris] ?? 0) + v; n += v; } } const f = n ? Math.min(1, 0.45 + n * 0.15) / n : 0; for (const c in m) m[c] *= f; k.legal.jur = m; }
