import { dateText } from '../core/calendar';
import { FLEET_GOALS, fleetMen } from '../sea/fleets';
import { growLock, needs } from '../sea/demand';
import { LEVY, PORTS, capOf, countOf, portLevel, portOf } from '../sea/ports';
import { KINDS, SHIPS, blockaded, canPort, freeShips, orderLock, shipsOf } from '../sea/ships';
import { W } from '../economy/jobs';
import { hull } from '../render/renderer';
import { kcol } from '../render/palette';
import { bar } from './html';
import { hero, kingLink, settLink } from './inspector';
import { hostLink } from './legion';
import { hasBuilding, working, type Cost } from '../economy/buildings';
import { fullName } from '../entities/life';
import { MYTHS, can } from '../myth/bestiary';
import { mythName } from '../myth/creatures';
import type { Sim } from '../sim/sim';
import { R, RES, type Fleet, type Person, type Settlement, type Ship } from '../sim/state';
import { esc, link, row, sec } from './html';
import { ico, pic } from './icons';

/** Quién ocupa un barco, con su enlace. */
function who(sim: Sim, id: number): string {
  const p = sim.person(id); if (p) return link('persona', p.id, fullName(p)); const a = sim.st.armies.find((q) => q.id === id); if (a) return 'una hueste';
  const f = sim.st.fleets.find((q) => q.id === id); if (f) return `la flota de ${link('persona', f.lead, fullName(sim.person(f.lead)!))}`; const e = sim.st.expeditions.find((q) => q.id === id); if (e) return 'una expedición'; const g = sim.st.parties.find((q) => q.id === id); return g ? esc(g.name) : 'nadie';
}
export function fleetCard(sim: Sim, f: Fleet): string {
  const l = sim.person(f.lead), t = sim.sett(f.aim), c = sim.st.creatures.find((q) => q.id === f.aim), n = sim.sailing.get(f.id)?.length ?? 0;
  return `<div class="card"><div><b>${ico('pez')} ${l ? link('persona', l.id, fullName(l)) : 'Sin mando'}</b><span>${n} ${n === 1 ? 'barco' : 'barcos'}, ${fleetMen(sim, f).length} tripulantes</span></div><small>${FLEET_GOALS[f.goal]}${f.goal === 'bloqueo' && t ? `: ${esc(t.name)}` : f.goal === 'monstruo' && c ? `: ${esc(mythName(c))}` : ''}. ${Math.round(f.food)} de víveres.</small></div>`;
}
const shipLink = (q: Ship): string => link('barco', q.id, `«${q.name}»`);
const things = (l: [number, number][]): string => l.filter(([, n]) => n >= 1).map(([r, n]) => `${Math.round(n)} de ${RES[r].toLowerCase()}`).join(', ');
/** Quién manda a bordo, si es una persona con su propio viaje. */
const master = (sim: Sim, q: Ship): Person | undefined => (q.use ? sim.person(q.use) : undefined);
/** Estado y qué está haciendo un barco. */
export function doing(sim: Sim, q: Ship): [string, string] {
  const s = sim.sett(q.set), a = q.leg && sim.st.armies.find((o) => o.id === q.use), d = SHIPS[q.kind], n = q.men?.length ?? 0;
  if (q.leg === 'regreso') return ['Navegando', `Vuelve a ${s ? settLink(sim, s.id) : 'su puerto'}.`];
  if (a) { const w = hostLink(sim, a); return q.leg === 'acude' ? ['Navegando', `Va a buscar a ${w}.`] : q.leg === 'carga' ? ['Cargando', `Embarca a ${w}: ${n} de ${d.cap} a bordo.`] : q.leg === 'ida' ? ['Navegando', `Lleva ${n} de ${w} hacia la costa enemiga.`.replace('hacia la costa enemiga', a.state === 'retirada' ? 'de vuelta a su tierra' : 'al desembarco')] : ['Navegando', `Vuelve a buscar al resto de ${w}.`]; }
  const p = master(sim, q); if (p) { const to = p.task?.k === 'comerciar' ? sim.sett(p.task.id) : undefined, me = link('persona', p.id, fullName(p)); if (p.task?.k === 'comerciar') return [q.out ? 'Navegando' : 'Cargando', `${me} comercia${to ? ` con ${settLink(sim, to.id)}` : ''}.`]; if (p.task?.k === 'trabajar' && p.task.a === W.FISH) return p.path ? ['Navegando', p.carryN > 0 && q.out ? `${me} vuelve con la captura.` : `${me} sale a pescar.`] : ['Pescando', `${me} echa las redes.`]; return ['Navegando', p.carryN ? `${me} vuelve con la carga.` : `${me} navega.`]; }
  if (q.use) return [q.out ? 'Navegando' : 'Cargando', `La lleva ${who(sim, q.use)}.`.replace('La lleva', d.fem ? 'La lleva' : 'Lo lleva')];
  return q.hp < d.hp - 4 ? ['En reparación', q.idle > 1 ? 'Falta madera para mantenerlo.' : 'Le cambian tablas en el muelle.'] : ['En puerto', s && blockaded(sim, s) ? 'No puede salir: hay un bloqueo.' : 'Espera tripulación.'];
}
/** Ficha de un barco. */
export function shipSheet(sim: Sim, id: number): string {
  const q = sim.st.ships.find((o) => o.id === id); if (!q) return '<p>Ese barco ya no existe.</p>'; const d = SHIPS[q.kind], s = sim.sett(q.set), k = s && sim.king(s.kingdom), [state, does] = doing(sim, q), p = master(sim, q), exp = sim.st.expeditions.find((o) => o.id === q.use), fl = sim.st.fleets.find((o) => o.id === q.use), party = sim.st.parties.find((o) => o.id === q.use);
  const crew = q.men ?? (p ? [p.id] : exp?.men ?? fl?.men ?? party?.men ?? []), l = crew.map((i) => sim.person(i)).filter((o): o is Person => !!o && !o.dead), hold = p ? things([...(p.carry >= 0 ? [[p.carry, p.carryN] as [number, number]] : []), ...p.bag]) : fl ? `${Math.round(fl.food)} de víveres` : '', gear = sim.st.machines.filter((m) => q.gear?.includes(m.id)).length;
  return `${hero(pic(() => hull(q.kind, kcol(k?.color ?? 7), 0), 'face xl'), d.name, `«${esc(q.name)}»`, does)}${bar('Casco', q.hp, d.hp, q.hp < d.hp * 0.4)}${q.men ? bar('A bordo', l.length, d.cap) : ''}
  <p>${esc(d.desc)}</p><dl>${row('Estado', state)}${row('Civilización', kingLink(k))}${row('Puerto base', s ? settLink(sim, s.id) : 'ninguno')}${row('Capacidad', `${d.cap} personas`)}${row('Carga', [hold, gear ? `${gear} ${gear === 1 ? 'máquina desarmada' : 'máquinas desarmadas'}` : ''].filter(Boolean).join(', ') || 'vacío')}${row('Botado', dateText(q.born))}${row('Viajes', String(q.trips))}${q.kind === 'barca' ? row('Pescado traído', String(Math.round(q.fish))) : ''}${q.kind === 'mercante' ? row('Vendido', `${Math.round(q.gain)} de valor`) : ''}${q.kind === 'galera' ? row('Barcos hundidos', String(q.wins)) : ''}${row('Mantenimiento', `${costText(d.keep)} por mes${q.idle ? `; lleva ${q.idle} ${q.idle === 1 ? 'mes' : 'meses'} sin pagar` : ''}`)}</dl>
  ${sec('Tripulación', l.length ? `<p>${l.slice(0, 24).map((o) => link('persona', o.id, fullName(o))).join(', ')}${l.length > 24 ? ` y ${l.length - 24} más` : ''}</p>` : `<p class="mute">${q.leg ? 'Sólo sus marineros.' : 'Nadie a bordo.'}</p>`)}`;
}
const costText = (c: Cost): string => c.map(([r, n]) => `${String(+n.toFixed(2)).replace('.', ',')} de ${RES[r].toLowerCase()}`).join(', ');
const cap1 = (t: string): string => t[0].toUpperCase() + t.slice(1);
/** Puerto de una ciudad: nivel, topes, barcos y qué hacen, grada, ampliación, bloqueo, encargos y salidas de la flota. */
export function harbour(sim: Sim, s: Settlement): string {
  if (!canPort(sim, s)) return ''; const l = shipsOf(sim, s), yard = s.bld.map((id) => sim.buildings.get(id)).find((b) => b?.type === 'astillero'), fl = sim.st.fleets.filter((f) => f.from === s.id), b = portOf(sim, s), lvl = portLevel(sim, s), k = sim.king(s.kingdom);
  const foes = sim.st.settlements.filter((t) => !t.dead && sim.atWar(t.kingdom, s.kingdom) && hasBuilding(sim, t, 'puerto')).slice(0, 4), beasts = sim.st.creatures.filter((c) => c.hp > 0 && can(c.sp, 'mar') && !MYTHS[c.sp].good && Math.hypot(c.x - s.x, c.y - s.y) < 90).slice(0, 3), g = freeShips(sim, s, 'galera').length;
  if (!lvl && !l.length) return sec('Puerto', '<p class="mute">Hay costa, pero todavía no hay puerto. Pide navegación y más de veinticuatro habitantes.</p>');
  const list = k ? needs(sim, s, k) : [], next = PORTS[lvl + 1], work = !!b && working(b), no = k ? growLock(sim, s, k) : '', slip = yard && s.sea.slip ? `${SHIPS[s.sea.slip].name.toLowerCase()}${working(yard) ? `, ${Math.round((yard.prog / yard.need) * 100)} %` : ''}` : yard ? 'vacía' : 'falta un astillero';
  return sec('Puerto', `${blockaded(sim, s) ? '<p class="warn">Una flota enemiga bloquea el puerto: nadie entra ni sale.</p>' : ''}<p><b>${PORTS[lvl].name}</b>, nivel ${lvl} de 3. ${esc(PORTS[lvl].desc)}</p><table><thead><tr><th>Clase</th><th>Tiene</th><th>Máximo</th><th>Necesita</th></tr></thead><tbody>${KINDS.map((q) => { const n = list.find((o) => o.kind === q); return `<tr><td>${cap1(SHIPS[q].plural)}</td><td>${countOf(sim, s, q)}</td><td>${capOf(sim, s, q)}</td><td>${n?.wish ?? 0}</td></tr>`; }).join('')}</tbody></table>${list.filter((n) => n.wish > n.have).slice(0, 2).map((n) => `<p class="mute">Quiere más ${SHIPS[n.kind].plural}: ${n.why}${n.wish > capOf(sim, s, n.kind) && next ? ', y no le alcanza el puerto' : ''}.</p>`).join('')}
    <dl>${row('En la grada', slip)}${row('Botados', `${s.sea.built}, perdidos ${s.sea.lost}`)}${row('Embarca tropa', lvl >= LEVY ? 'sí' : `no, desde el nivel ${LEVY}`)}${row('En depósito', things([R.WOOD, R.PLANKS, R.STONE, R.IRON, R.GOLD].map((r) => [r, s.stock[r]])) || 'nada para obras navales')}${work ? row('Obra en curso', `${PORTS[Math.min(3, lvl + 1)].name.toLowerCase()}, ${b!.mat.length ? 'esperando materiales' : `${Math.round((b!.prog / b!.need) * 100)} %`}`) : next ? row(`Pasar a nivel ${lvl + 1}`, costText(next.cost)) : ''}</dl>${!work && next && lvl ? `<div class="acts"><button data-act="dock"${no ? ` disabled title="${esc(no)}"` : ''}>${ico('construir')}Ampliar el puerto</button></div>${no ? `<p class="mute">${esc(no)}</p>` : ''}` : ''}`)
    + sec('Barcos', (l.length ? `<table><thead><tr><th>Barco</th><th>Estado</th><th>Casco</th></tr></thead><tbody>${l.slice(0, 18).map((q) => { const [st, does] = doing(sim, q); return `<tr><td>${shipLink(q)}<br><small class="mute">${SHIPS[q.kind].name}</small></td><td>${st}<br><small class="mute">${does}</small></td><td>${Math.round((q.hp / SHIPS[q.kind].hp) * 100)} %</td></tr>`; }).join('')}</tbody></table>` : '<p class="mute">Todavía no tiene barcos.</p>')
    + `<p class="mute">Encargar un barco le da prioridad. Se arma cuando el pueblo junta los materiales y hay amarra libre.</p><div class="acts">${KINDS.map((q) => { const lock = orderLock(sim, s, q); return `<button data-act="ship" data-id="${q}"${lock ? ` disabled title="${esc(lock)}"` : ` title="${esc(`${SHIPS[q].desc} Cuesta ${costText(SHIPS[q].cost)}.`)}"`} aria-pressed="${s.sea.want === q}">${ico('pez')}${SHIPS[q].name}</button>`; }).join('')}</div>`)
    + sec('Flotas', fl.map((f) => fleetCard(sim, f) + (f.goal !== 'volver' ? `<div class="acts"><button data-act="fleet" data-id="volver" data-n="${f.id}">${ico('casa')}Llamar a puerto</button></div>` : '')).join('') + (g && (foes.length || beasts.length) ? `<div class="acts">${foes.map((t) => `<button data-act="fleet" data-id="bloqueo" data-n="${t.id}">${ico('guerras')}Bloquear ${esc(t.name)}</button><button data-act="fleet" data-id="emboscada" data-n="${t.id}" title="Esconderse en la ruta y caer sobre mercantes y flotas más débiles.">${ico('vista')}Acechar la ruta de ${esc(t.name)}</button>`).join('')}${beasts.map((c) => `<button data-act="fleet" data-id="monstruo" data-n="${c.id}">${ico('criaturas')}Cazar a ${esc(mythName(c))}</button>`).join('')}</div>` : fl.length ? '' : `<p class="mute">${g ? `${g} ${g === 1 ? 'galera libre' : 'galeras libres'}. Salen cuando hay guerra o un monstruo en el mar.` : 'Sin galeras libres.'}</p>`));
}
export const crewText = (sim: Sim, exp: number): string => { const f = sim.st.fleets.find((q) => q.id === exp); return f ? `embarcado en una flota que ${FLEET_GOALS[f.goal]}` : 'en una expedición colonizadora'; };
