import type { Sim } from '../sim/sim';
import type { Kingdom } from '../sim/state';
import { fact } from './legal';
import { CURRENT, voice } from './thought';
import { lawSchool } from './tiers';
import type { Branch } from './types';

/** Principios jurídicos: no son leyes que se voten, sino reglas que las escuelas enseñan y los jueces terminan aplicando. */
export interface Rule { id: string; name: string; branch: Branch; desc: string }
export const PRINCIPLES: Rule[] = [
  { id: 'legalidad', name: 'Legalidad', branch: 'penal', desc: 'No hay delito ni pena sin ley previa: ninguna costumbre alcanza para castigar y condenar exige algo más de prueba.' },
  { id: 'dubio', name: 'En la duda, a favor del acusado', branch: 'penal', desc: 'Hace falta bastante más prueba para condenar: menos inocentes presos y más culpables sueltos.' },
  { id: 'proporcion', name: 'Proporcionalidad', branch: 'penal', desc: 'La pena sigue al daño: la muerte queda para los crímenes más graves y la cárcel se acorta un cuarto.' },
  { id: 'irretro', name: 'Irretroactividad', branch: 'procesal', desc: 'Nadie responde por lo que ayer era lícito: la gente confía en las reglas y la estabilidad mejora mes a mes.' },
  { id: 'debido', name: 'Debido proceso', branch: 'procesal', desc: 'Nadie es condenado sin ser oído: los juicios duran un quinto más y se equivocan menos.' },
  { id: 'cosa_juzgada', name: 'Cosa juzgada', branch: 'procesal', desc: 'Lo resuelto no se vuelve a discutir: los juicios se cierran un 15 % antes.' },
  { id: 'precedente', name: 'Fuerza del precedente', branch: 'procesal', desc: 'Los casos iguales se resuelven igual: lo que se falló antes pesa el doble.' },
  { id: 'costumbre', name: 'La costumbre es fuente', branch: 'civil', desc: 'Lo que el pueblo siempre hizo vale como ley: las costumbres arraigan antes y se pierden más despacio.' },
  { id: 'buena_fe', name: 'Buena fe', branch: 'civil', desc: 'Los tratos se cumplen con lealtad: las deudas se prueban mejor y dejan menos rencor.' },
  { id: 'pacta', name: 'Lo pactado obliga', branch: 'civil', desc: 'Los contratos se cumplen: se presta más y al primer incumplimiento ya se puede demandar.' },
  { id: 'equidad', name: 'Equidad', branch: 'civil', desc: 'El juez corrige la ley cuando aplicarla sería injusto: en años de hambre las deudas esperan.' },
  { id: 'pro_operario', name: 'A favor de quien trabaja', branch: 'laboral', desc: 'Ante la duda gana quien trabaja: la ley del trabajo se cumple mejor y la despensa reconoce los jornales impagos.' },
  { id: 'primacia', name: 'Primacía de la realidad', branch: 'laboral', desc: 'Vale lo que pasa en el taller y no lo que dice el papel: la ley del trabajo alcanza también a quienes trabajan sin libertad.' },
  { id: 'irrenunciable', name: 'Derechos irrenunciables', branch: 'laboral', desc: 'Nadie puede hipotecar su sustento: lo que se debe a la despensa nunca pasa de cuatro medidas.' },
  { id: 'dignidad', name: 'Dignidad humana', branch: 'constitucional', desc: 'Ninguna persona es un medio: los castigos corporales dañan la confianza en la justicia, y suben el ánimo y la salud de los presos.' },
  { id: 'igualdad_trato', name: 'Igualdad de trato', branch: 'constitucional', desc: 'El juez no mira la cuna ni el origen: noble y forastero se juzgan con la misma vara.' },
  { id: 'jerarquia', name: 'Jerarquía de las normas', branch: 'constitucional', desc: 'La ley de abajo no contradice a la de arriba: las normas del reino cuestan menos de administrar.' },
  { id: 'bien_comun', name: 'Bien común', branch: 'administrativa', desc: 'El interés de todos va primero: las obras y el auxilio público rinden más.' },
  { id: 'capacidad', name: 'Capacidad contributiva', branch: 'tributaria', desc: 'Cada quien paga según lo que tiene: los más pobres deben la mitad y los más ricos un quinto más.' },
  { id: 'precaucion', name: 'Precaución', branch: 'agraria', desc: 'Ante el riesgo de un daño sin vuelta, se frena: el monte cercano se repone solo y se accidenta menos gente.' },
];
export const PRINCIPLE: Record<string, Rule> = Object.fromEntries(PRINCIPLES.map((p) => [p.id, p]));
export const holds = (k: Kingdom | undefined, id: string): boolean => !!k && k.legal.prin.some((p) => p.id === id);
/** Cuántos principios puede sostener el reino con las escuelas que tiene. */
export const principleRoom = (sim: Sim, k: Kingdom): number => { let n = 0; for (const s of sim.livingSetts(k.id)) n += lawSchool(sim, s); return n ? Math.min(12, 2 + n) : 0; };
/** Peso con que las escuelas del reino enseñan un principio, 0-1. */
export const taught = (k: Kingdom, id: string): number => { let v = 0; for (const c in k.legal.jur) if (CURRENT[c]?.prin.includes(id)) v += k.legal.jur[c]; return v; };
export function setPrinciple(sim: Sim, k: Kingdom, id: string, on: boolean, how: 'doctrina' | 'divina'): void {
  const p = PRINCIPLE[id]; if (!p || holds(k, id) === on) return; k.legal.prin = on ? [...k.legal.prin, { id, t: sim.tick, how }] : k.legal.prin.filter((q) => q.id !== id);
  const e = sim.log('ley', on ? `Los jueces de ${k.name} empiezan a aplicar un principio: ${p.name.toLowerCase()}.` : `En ${k.name} deja de invocarse un principio: ${p.name.toLowerCase()}.`, 2, { k: [k.id], set: k.capital }); fact(sim, k, 'juicio', e.s);
}
export function principlesMonth(sim: Sim, k: Kingdom): void {
  const { rng } = sim, l = k.legal.prin; if (!l.length && !voice(k)) return;
  if (l.length < principleRoom(sim, k)) for (const p of PRINCIPLES) if (!holds(k, p.id)) { const v = taught(k, p.id); if (v > 0.2 && rng.chance(v * 0.02)) { setPrinciple(sim, k, p.id, true, 'doctrina'); break; } }
  for (const p of k.legal.prin) if (p.how === 'doctrina' && taught(k, p.id) < 0.05 && rng.chance(0.006)) { setPrinciple(sim, k, p.id, false, 'doctrina'); break; }
  if (holds(k, 'irretro')) k.legal.stab = Math.min(100, k.legal.stab + 0.15);
}
