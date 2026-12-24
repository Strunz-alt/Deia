import { hasTech } from '../politics/tech';
import { free } from '../economy/storage';
import type { Sim } from '../sim/sim';
import { R, type Settlement } from '../sim/state';
import { walkable } from '../world/biomes';
import { inMap } from '../world/world';
import { cosmosOf } from './culture';

/**
 * Adornos urbanos: portales sobre la avenida, monumentos en los cruces y detalles a lo largo de las calles.
 * No son edificios: no ocupan solar ni emplean a nadie. Cuestan materiales, alegran a quien vive entre ellos y
 * quedan donde están aunque la ciudad cambie de cultura, así que sus calles cuentan quiénes pasaron por ahí.
 */
export type Size = 'portal' | 'monumento' | 'detalle';
export interface Ornament { id: string; cult: string; size: Size; name: string; /** Material principal. */ of: 'piedra' | 'madera'; desc: string }
const o = (cult: string, size: Size, id: string, name: string, of: Ornament['of'], desc: string): Ornament => ({ id, cult, size, name, of, desc });
export const ORNAMENTS: Ornament[] = [
  o('mesopotamia', 'portal', 'puerta_azul', 'Puerta de ladrillo azul', 'piedra', 'Toros y dragones de ladrillo esmaltado sobre azul.'), o('mesopotamia', 'monumento', 'lamassu', 'Toro alado', 'piedra', 'Cuerpo de toro, alas de águila y rostro humano: guarda la calle.'), o('mesopotamia', 'detalle', 'estela', 'Estela de leyes', 'piedra', 'Las normas de la ciudad talladas a la vista de todos.'),
  o('egipto', 'portal', 'pilono', 'Pilono pintado', 'piedra', 'Dos torres en talud con un paso en el medio.'), o('egipto', 'monumento', 'obelisco', 'Obelisco', 'piedra', 'Una aguja de una sola pieza con la punta dorada.'), o('egipto', 'detalle', 'esfinge', 'Esfinge', 'piedra', 'Puestas en fila forman la avenida de los dioses.'),
  o('atenas', 'portal', 'propileo', 'Propileo', 'piedra', 'Cuatro columnas y un frontón para entrar al barrio.'), o('atenas', 'monumento', 'atleta', 'Estatua de mármol', 'piedra', 'Alguien que ganó en los juegos, tallado en su mejor día.'), o('atenas', 'detalle', 'anfora', 'Ánfora sobre columna', 'piedra', 'Premio de un certamen, puesto donde todos pasan.'),
  o('esparta', 'portal', 'puerta_escudos', 'Puerta de los escudos', 'madera', 'Dos postes con los escudos de quienes volvieron.'), o('esparta', 'monumento', 'hoplita', 'Guerrero de bronce', 'piedra', 'Lanza, escudo y ni una palabra al pie.'), o('esparta', 'detalle', 'trofeo', 'Trofeo de armas', 'madera', 'Armas tomadas al enemigo sobre un tronco.'),
  o('roma', 'portal', 'arco_triunfo', 'Arco de triunfo', 'piedra', 'Por acá volvió un ejército victorioso.'), o('roma', 'monumento', 'fuente', 'Fuente pública', 'piedra', 'Agua que corre día y noche en medio de la calle.'), o('roma', 'detalle', 'busto', 'Busto', 'piedra', 'Un antepasado ilustre con cara de pocos amigos.'),
  o('india', 'portal', 'torana', 'Torana', 'piedra', 'Portal de tres travesaños tallados que abre el camino a lo sagrado.'), o('india', 'monumento', 'elefante', 'Elefante de piedra', 'piedra', 'Enjaezado para una fiesta que no termina.'), o('india', 'detalle', 'pilar_leon', 'Pilar del león', 'piedra', 'Un edicto a la altura de los ojos y un león en lo alto.'),
  o('china', 'portal', 'paifang', 'Paifang', 'madera', 'Arco de tejados superpuestos con el nombre del barrio.'), o('china', 'monumento', 'leon_guardian', 'León guardián', 'piedra', 'Muestra los dientes a la mala suerte.'), o('china', 'detalle', 'farol_rojo', 'Farol rojo', 'madera', 'Papel, seda y una llama para la buena fortuna.'),
  o('hebrea', 'portal', 'puerta_ciudad', 'Puerta de los ancianos', 'piedra', 'Bajo su sombra se escuchan los pleitos.'), o('hebrea', 'monumento', 'candelabro', 'Candelabro de siete brazos', 'piedra', 'Siete luces que se ven desde toda la calle.'), o('hebrea', 'detalle', 'olivo', 'Olivo con brocal', 'piedra', 'Da sombra hoy y aceite a los nietos.'),
  o('persia', 'portal', 'puerta_naciones', 'Puerta de las naciones', 'piedra', 'Por acá pasan los enviados de cada pueblo.'), o('persia', 'monumento', 'columna_toros', 'Columna de los toros', 'piedra', 'Dos toros espalda con espalda en lo alto.'), o('persia', 'detalle', 'jardin', 'Jardín con estanque', 'piedra', 'Agua quieta, un ciprés y rosas.'),
  o('germania', 'portal', 'portico_tallado', 'Pórtico tallado', 'madera', 'Dos serpientes de roble se muerden en lo alto.'), o('germania', 'monumento', 'piedra_runica', 'Piedra rúnica', 'piedra', 'Recuerda un viaje, una batalla o una deuda.'), o('germania', 'detalle', 'poste', 'Poste de los antepasados', 'madera', 'Caras talladas que miran quién llega.'),
  o('mexica', 'portal', 'portal_serpiente', 'Portal de las serpientes', 'piedra', 'Dos serpientes emplumadas sostienen el dintel.'), o('mexica', 'monumento', 'piedra_sol', 'Piedra del sol', 'piedra', 'Las edades del mundo en un solo círculo.'), o('mexica', 'detalle', 'brasero', 'Brasero de copal', 'piedra', 'El humo sube y se lleva los pedidos.'),
  o('andina', 'portal', 'puerta_sol', 'Puerta del sol', 'piedra', 'Un solo bloque con una figura que sostiene dos bastones.'), o('andina', 'monumento', 'monolito', 'Monolito', 'piedra', 'Una figura de piedra con las manos sobre el pecho.'), o('andina', 'detalle', 'apacheta', 'Apacheta', 'piedra', 'Cada viajero deja una piedra y sigue más liviano.'),
  o('japon', 'portal', 'gran_torii', 'Torii', 'madera', 'Un arco rojo que marca el paso a lo sagrado.'), o('japon', 'monumento', 'cerezo', 'Cerezo en flor', 'madera', 'Dura una semana y se lo espera un año.'), o('japon', 'detalle', 'linterna', 'Linterna de piedra', 'piedra', 'Una luz baja para no perder el camino.'),
  o('otomana', 'portal', 'arco_azulejos', 'Arco de azulejos', 'piedra', 'Un arco apuntado cubierto de flores azules.'), o('otomana', 'monumento', 'fuente_techada', 'Fuente techada', 'piedra', 'Alguien la pagó para que nadie pase sed.'), o('otomana', 'detalle', 'tulipanes', 'Cantero de tulipanes', 'piedra', 'Llegan a valer más que una casa.'),
];
export const ORN: Record<string, Ornament> = Object.fromEntries(ORNAMENTS.map((q) => [q.id, q]));
export const COST: Record<Size, number> = { portal: 16, monumento: 10, detalle: 3 };
const WEIGHT: Record<Size, number> = { portal: 6, monumento: 4, detalle: 1 };
export const ornamentAt = (sim: Sim, i: number) => { const s = sim.sett(sim.w.owner[i]), q = s?.deco.find((d) => d.i === i) ?? sim.livingSetts().flatMap((t) => t.deco).find((d) => d.i === i); return q && { ...q, d: ORN[q.o] }; };

/** Por qué no puede ir un adorno ahí; '' si se puede. */
export function ornamentLock(sim: Sim, s: Settlement | undefined, x: number, y: number): string {
  const w = sim.w; if (!inMap(w, x, y)) return 'Fuera del mapa.'; if (!s) return 'No hay ningún pueblo cerca.'; const i = sim.idx(x, y); if (x === s.x && y === s.y) return `Ahí está la plaza de ${s.name}.`;
  return w.bld[i] ? 'Ahí hay un edificio.' : w.crop[i] ? 'Ahí hay un campo sembrado.' : !walkable(w.biome[i]) ? 'Hace falta tierra firme.' : s.deco.some((q) => q.i === i) ? 'Ahí ya hay un adorno.' : '';
}
export function putOrnament(sim: Sim, s: Settlement, i: number, id: string): void { const w = sim.w; s.deco.push({ i, o: id, t: sim.tick }); w.trees[i] = 0; w.berry[i] = 0; sim.touch(i); }
const mod = (v: number, m: number) => ((v % m) + m) % m;
/** Dónde queda bien: los portales cruzan la avenida mayor, los monumentos van en los cruces y los detalles bordean las calles. */
function spot(sim: Sim, s: Settlement, size: Size): number {
  const max = Math.min(s.radius, 5 + Math.sqrt(s.pop) * 0.7), gap = size === 'portal' ? 7 : size === 'monumento' ? 6 : 5; let best = -1, bd = 1e9;
  const good = (dx: number, dy: number) => (size === 'portal' ? dx === 0 && Math.abs(dy) > 3 : size === 'monumento' ? dx !== 0 && mod(dx, 4) === 0 && mod(dy, 3) === 2 : mod(dx, 4) === 0 && dx !== 0 && mod(dy, 3) === 1);
  for (let dy = -Math.floor(max); dy <= max; dy++) for (let dx = -Math.floor(max); dx <= max; dx++) {
    if (!good(dx, dy)) continue; const x = s.x + dx, y = s.y + dy, d = Math.hypot(dx, dy); if (d >= bd || ornamentLock(sim, s, x, y)) continue; const i = sim.idx(x, y); if (sim.w.owner[i] !== s.id) continue;
    if (s.deco.some((q) => Math.max(Math.abs((q.i % sim.w.w) - x), Math.abs(((q.i / sim.w.w) | 0) - y)) < (ORN[q.o]?.size === size ? gap : 2))) continue; bd = d; best = i;
  } return best;
}
/** Qué falta para que las calles estén a la altura de un pueblo de este tamaño. */
export function nextOrnament(sim: Sim, s: Settlement): Ornament | undefined {
  const c = cosmosOf(sim, s); if (!c || s.pop < 24) return undefined; const n = { portal: 0, monumento: 0, detalle: 0 }; for (const q of s.deco) if (ORN[q.o]) n[ORN[q.o].size]++;
  const size: Size | undefined = s.pop >= 60 && n.portal < 1 + (s.pop > 300 ? 1 : 0) + (s.pop > 1200 ? 1 : 0) && n.detalle > 1 ? 'portal' : s.pop >= 45 && n.monumento < Math.min(8, Math.floor(s.pop / 70) + 1) && n.detalle > n.monumento * 2 ? 'monumento' : n.detalle < Math.min(26, Math.floor(s.pop / 18) + 1) ? 'detalle' : undefined;
  return size && ORNAMENTS.find((q) => q.cult === c.id && q.size === size);
}
/** Cada mes se cuida lo que hay y, si sobran materiales y manos, se suma algo. Vivir entre cosas lindas levanta el ánimo. */
export function ornamentMonth(sim: Sim, s: Settlement): void {
  const w = sim.w; if (s.deco.length) { const was = s.deco.length; s.deco = s.deco.filter((q) => !w.bld[q.i] && !w.crop[q.i] && walkable(w.biome[q.i]) && !w.flood[q.i] && w.owner[q.i] === s.id); if (s.deco.length < was) sim.touch(sim.idx(s.x, s.y)); for (const q of s.deco) w.trees[q.i] = w.berry[q.i] = 0; }
  const charm = Math.min(1, s.deco.reduce((a, q) => a + (ORN[q.o] ? WEIGHT[ORN[q.o].size] : 0), 0) / Math.max(4, s.pop * 0.12)); if (charm > 0) for (const p of sim.mem(s.id)) if (!p.dead && !p.master && p.happy < 80) p.happy = Math.min(80, p.happy + charm * 0.4);
  const k = sim.king(s.kingdom); if (!k || !hasTech(k, 'construccion') || sim.tick - s.alarm < 60 || s.hungry > 12 || !sim.rng.chance(0.5)) return;
  const d = nextOrnament(sim, s); if (!d) return; const r = d.of === 'madera' ? R.WOOD : R.STONE, cost = COST[d.size]; if (free(sim, s, r) < cost + 14 || !sim.mem(s.id).some((p) => !p.dead && (p.job === 'albañil' || p.job === 'artesano' || p.job === 'carpintero'))) return;
  const i = spot(sim, s, d.size); if (i < 0) return; s.stock[r] -= cost; s.cons[r] += cost; const first = d.size !== 'detalle' && !s.deco.some((q) => q.o === d.id); putOrnament(sim, s, i, d.id);
  if (first) sim.log('cultura', `${s.name} levanta en sus calles su primer adorno mayor: ${d.name.toLowerCase()}.`, 1, { set: s.id, x: i % w.w, y: (i / w.w) | 0 });
}
/** Algo violento pasa por ahí: los adornos alcanzados se pierden. */
export function breakOrnaments(sim: Sim, x: number, y: number, r: number, odds = 1): number {
  let n = 0; for (const s of sim.livingSetts()) if (s.deco.length && Math.abs(s.x - x) < s.radius + r + 12 && Math.abs(s.y - y) < s.radius + r + 12) s.deco = s.deco.filter((q) => { if (Math.hypot((q.i % sim.w.w) - x, ((q.i / sim.w.w) | 0) - y) > r || (odds < 1 && !sim.rng.chance(odds))) return true; n++; return false; }); return n;
}
