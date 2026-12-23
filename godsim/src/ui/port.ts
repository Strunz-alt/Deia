import { FLEET_GOALS, fleetMen } from '../sea/fleets';
import { KINDS, SHIPS, blockaded, canPort, freeShips, orderLock, shipsOf } from '../sea/ships';
import { hasBuilding, working } from '../economy/buildings';
import { fullName } from '../entities/life';
import { MYTHS, can } from '../myth/bestiary';
import { mythName } from '../myth/creatures';
import type { Sim } from '../sim/sim';
import type { Fleet, Settlement } from '../sim/state';
import { esc, link, row, sec } from './html';
import { ico } from './icons';

/** Quién ocupa un barco, con su enlace. */
function who(sim: Sim, id: number): string {
  const p = sim.person(id); if (p) return link('persona', p.id, fullName(p)); const a = sim.st.armies.find((q) => q.id === id); if (a) return 'una hueste';
  const f = sim.st.fleets.find((q) => q.id === id); if (f) return `la flota de ${link('persona', f.lead, fullName(sim.person(f.lead)!))}`; const e = sim.st.expeditions.find((q) => q.id === id); if (e) return 'una expedición'; const g = sim.st.parties.find((q) => q.id === id); return g ? esc(g.name) : 'nadie';
}
export function fleetCard(sim: Sim, f: Fleet): string {
  const l = sim.person(f.lead), t = sim.sett(f.aim), c = sim.st.creatures.find((q) => q.id === f.aim), n = sim.sailing.get(f.id)?.length ?? 0;
  return `<div class="card"><div><b>${ico('pez')} ${l ? link('persona', l.id, fullName(l)) : 'Sin mando'}</b><span>${n} ${n === 1 ? 'barco' : 'barcos'}, ${fleetMen(sim, f).length} tripulantes</span></div><small>${FLEET_GOALS[f.goal]}${f.goal === 'bloqueo' && t ? `: ${esc(t.name)}` : f.goal === 'monstruo' && c ? `: ${esc(mythName(c))}` : ''}. ${Math.round(f.food)} de víveres.</small></div>`;
}
/** Puerto de una ciudad: barcos, grada, bloqueo, encargos y salidas de la flota. */
export function harbour(sim: Sim, s: Settlement): string {
  if (!canPort(sim, s)) return ''; const l = shipsOf(sim, s), yard = s.bld.map((id) => sim.buildings.get(id)).find((b) => b?.type === 'astillero'), fl = sim.st.fleets.filter((f) => f.from === s.id), port = hasBuilding(sim, s, 'puerto');
  const foes = sim.st.settlements.filter((t) => !t.dead && sim.atWar(t.kingdom, s.kingdom) && hasBuilding(sim, t, 'puerto')).slice(0, 4), beasts = sim.st.creatures.filter((c) => c.hp > 0 && can(c.sp, 'mar') && !MYTHS[c.sp].good && Math.hypot(c.x - s.x, c.y - s.y) < 90).slice(0, 3), g = freeShips(sim, s, 'galera').length;
  if (!port && !l.length) return sec('Puerto', '<p class="mute">Hay costa, pero todavía no hay puerto. Pide navegación y más de veinticuatro habitantes.</p>');
  return sec('Puerto', `${blockaded(sim, s) ? '<p class="warn">Una flota enemiga bloquea el puerto: nadie entra ni sale.</p>' : ''}<dl>${row('Botados', `${s.sea.built}, perdidos ${s.sea.lost}`)}${row('En la grada', yard ? (s.sea.slip ? `${SHIPS[s.sea.slip].name.toLowerCase()}${working(yard) ? `, ${Math.round((yard.prog / yard.need) * 100)} %` : ''}` : 'vacía') : 'falta un astillero')}</dl>`
    + l.slice(0, 12).map((q) => `<div class="pair"><b>«${esc(q.name)}»</b><span class="mute">${SHIPS[q.kind].name.toLowerCase()}, ${q.use ? `la lleva ${who(sim, q.use)}` : 'amarrada'}, casco ${Math.round((q.hp / SHIPS[q.kind].hp) * 100)} %</span></div>`).join('')
    + `<p class="mute">Encargar un barco le da prioridad. Se arma cuando el pueblo junta madera, tablas y tela.</p><div class="acts">${KINDS.map((k) => { const no = orderLock(sim, s, k); return `<button data-act="ship" data-id="${k}"${no ? ` disabled title="${esc(no)}"` : ` title="${esc(SHIPS[k].desc)}"`} aria-pressed="${s.sea.want === k}">${ico('pez')}${SHIPS[k].name}</button>`; }).join('')}</div>`)
    + sec('Flotas', fl.map((f) => fleetCard(sim, f) + (f.goal !== 'volver' ? `<div class="acts"><button data-act="fleet" data-id="volver" data-n="${f.id}">${ico('casa')}Llamar a puerto</button></div>` : '')).join('') + (g && (foes.length || beasts.length) ? `<div class="acts">${foes.map((t) => `<button data-act="fleet" data-id="bloqueo" data-n="${t.id}">${ico('guerras')}Bloquear ${esc(t.name)}</button>`).join('')}${beasts.map((c) => `<button data-act="fleet" data-id="monstruo" data-n="${c.id}">${ico('criaturas')}Cazar a ${esc(mythName(c))}</button>`).join('')}</div>` : fl.length ? '' : `<p class="mute">${g ? `${g} ${g === 1 ? 'galera libre' : 'galeras libres'}. Salen cuando hay guerra o un monstruo en el mar.` : 'Sin galeras libres.'}</p>`));
}
export const crewText = (sim: Sim, exp: number): string => { const f = sim.st.fleets.find((q) => q.id === exp); return f ? `embarcado en una flota que ${FLEET_GOALS[f.goal]}` : 'en una expedición colonizadora'; };
