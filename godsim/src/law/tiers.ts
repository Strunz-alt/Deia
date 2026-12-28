import { hasBuilding, nearestBuilding } from '../economy/buildings';
import type { Sim } from '../sim/sim';
import type { Kingdom, Settlement } from '../sim/state';
import { LAW } from './catalog';
import { hasTech } from '../politics/tech';

export type Tier = 1 | 2 | 3;
export const TIER_NAMES = ['', 'Simple', 'Media', 'Compleja'];
export const TIER_NOTES = ['', 'Costumbre puesta por escrito. La entiende cualquiera.', 'Pide registros, cargos o cuentas. Cada pueblo soporta pocas sin una escuela de derecho.', 'Pide juristas formados: sólo se sanciona donde hay una escuela de derecho.'];
/** Leyes que no son simples. Todo lo que no aparece acá es ley simple. Incluye las ordenanzas municipales. */
const MID = new Set(('suc_elect mandato reeleccion consejo_ancianos asamblea censura poderes_emerg ciud_nac tolerancia prision trabajos_forz confiscacion jueces_desig juicio_publico publicidad indulto cultos_prohib del_estado '
  + 'prop_estatal prop_noble usufructo servidumbre limites primogenito her_conyugal adopcion viudas mat_concert aut_compart divorcio contr_testigos deudas_reg int_permit int_prohib prot_mercad ferias pesos precios_reg ciud_restr privilegios esclav_deudas manumision ciud_militar extranjeria mecenazgo '
  + 't_arancel t_export t_riqueza t_tierras t_ganado t_minero licencias monopolio leva_extra mant_caminos contrib_guerra reserva_grano tes_local f_militar f_emerg f_obras ex_noble recaud_priv '
  + 'colonizacion tierras_conq ciud_conq gob_prov caminos_mil alianza fronteras prohib_secesion gremios catedra_libre sanidad instruccion magia_licencia criat_proteg '
  + 'jornada seguridad accidentes edad_min jubilacion sal_minimo sal_maximo pago_termino sindicatos huelga conciliacion sociedades libre_comp barbecho aguas arrend_tope archivo contrat_pub expropiacion embajadas tratados corso ec_mercant ec_libre ec_autarq ec_laissez ec_obras ec_agro ec_austero ec_bienestar ec_moneda ec_guerra ec_metal '
  + 'heliea agoge pretor handen timar devshirme danda examenes postas edicto_deudas eforos '
  + 'tasa_vecinal juez_paz obras escuela hospicio milicia').split(' '));
const HARD = new Set(('suc_imperial senado magistraturas veto_mag tribunado limite_const ciud_merito codificacion jueces_elect jurado apelacion resp_judicial presuncion defensa_letrada tutela contr_escritos resp_contr int_limite moneda_oficial precios_lib quiebra ciud_universal igualdad esclav_prohib patentes '
  + 't_progresivo presupuesto auditoria tes_central provincia autonomia integracion recl_imperial derecho_guerra carta arbitraje edificacion '
  + 'contrato_trab letras banca reforma_agr carrera_adm resp_estado ec_plan ec_taller ec_ciclica deuda_pub cod_constitucional cod_administrativa cod_penal cod_procesal cod_civil cod_laboral cod_mercantil cod_agraria cod_tributaria').split(' '));
export const tierOf = (id: string): Tier => (HARD.has(id) ? 3 : MID.has(id) ? 2 : 1);

/** Fuerza de la escuela de derecho de una ciudad, 0 a 3: una por estar abierta y el resto según cuántos juristas trabajan en ella. */
export function lawSchool(sim: Sim, s: Settlement): number {
  if (!nearestBuilding(sim, s, 'esc_derecho', s.x, s.y)) return 0; let n = 0; for (const p of sim.mem(s.id)) if (!p.dead && p.job === 'jurista') n++; return 1 + (n >= 2 ? 1 : 0) + (n >= 6 ? 1 : 0);
}
/** Cuántas normas propias (ordenanzas y fuero) puede tener una ciudad, por dificultad. */
export const cityRoom = (sim: Sim, s: Settlement): number[] => { const n = lawSchool(sim, s), h = hasBuilding(sim, s, 'concejo') ? 1 : 0; return [0, 4 + n * 3 + h * 3, 1 + n * 2 + h * 2, n * 2]; };
export const cityUsed = (s: Settlement): number[] => { const u = [0, 0, 0, 0]; for (const o of s.city.ord) u[tierOf(o.id)]++; for (const [id, f] of Object.entries(s.city.fuero)) if (f.on) u[tierOf(id)]++; return u; };
export const cityFits = (sim: Sim, s: Settlement, id: string): boolean => { const t = tierOf(id); return cityUsed(s)[t] < cityRoom(sim, s)[t]; };

/** El edificio del Senado, si está en pie en la capital. */
export const senateHouse = (sim: Sim, k: Kingdom) => { const c = sim.sett(k.capital); return c && hasBuilding(sim, c, 'senado'); };
/** Las leyes que reúne un código ocupan la mitad. Cuántas leyes puede sostener un reino: suma lo que aportan todas sus escuelas. Las simples no tienen tope. */
export function realmRoom(sim: Sim, k: Kingdom): number[] { let n = 0; for (const s of sim.livingSetts(k.id)) n += lawSchool(sim, s); const h = senateHouse(sim, k) ? 1 : 0; return [0, Infinity, 14 + (hasTech(k, 'escritura') ? 6 : 0) + n * 5 + h * 6, n * 5 + h * 2]; }
export const realmUsed = (k: Kingdom): number[] => { const u = [0, 0, 0, 0]; for (const l of k.legal.laws) { const b = LAW[l.id].branch; u[tierOf(l.id)] += k.legal.codes.some((c) => c.b === b && c.done >= 1 && c.arts.includes(l.id)) ? 0.5 : 1; } for (const t of [1, 2, 3]) u[t] = Math.floor(u[t]); return u; };
export const realmFits = (sim: Sim, k: Kingdom, id: string): boolean => { const t = tierOf(id); return t === 1 || realmUsed(k)[t] < realmRoom(sim, k)[t]; };
