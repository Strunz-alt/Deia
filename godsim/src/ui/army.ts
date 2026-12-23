import { fullName } from '../entities/life';
import { UNITS, armyRank } from '../politics/war';
import type { Sim } from '../sim/sim';
import type { Army, Kingdom } from '../sim/state';
import { bar, esc, link, row, sec } from './html';
import { settLink, who } from './inspector';

const STATE: Record<Army['state'], string> = { reunion: 'se reúne', marcha: 'marcha', asedio: 'sitia', retirada: 'vuelve a casa' };
/** Ejércitos de un reino con su cadena de mando: general, escuadras y quién dirige cada una. */
export function armies(sim: Sim, k: Kingdom): string {
  const L = sim.st.armies.filter((a) => a.kingdom === k.id); if (!L.length) return '';
  return sec('En campaña', L.map((a) => {
    const men = a.men.map((id) => sim.person(id)).filter((p) => !!p && !p.dead).map((p) => p!), units = UNITS.map((u, i) => [u, men.filter((p) => p.unit === i).length] as const).filter(([, n]) => n), squads = Array.from({ length: Math.ceil(men.length / 10) }, (_, i) => men.slice(i * 10, i * 10 + 10)), arms = men.filter((p) => p.weapon).length, g = sim.person(a.general);
    const foes = sim.livingSetts().filter((s) => sim.atWar(s.kingdom, k.id)).sort((x, y) => (g ? Math.hypot(x.x - g.x, x.y - g.y) - Math.hypot(y.x - g.x, y.y - g.y) : 0)).slice(0, 4);
    return `<div class="card"><div><b>${armyRank(men.length)} de ${settLink(sim, a.from)}</b><span>${men.length} de ${a.size0}</span></div><dl>${row('Manda', who(sim, a.general, 'nadie'))}${row('Orden', `${STATE[a.state]}${a.state === 'retirada' ? '' : ` hacia ${settLink(sim, a.target)}`}`)}${row('Tropas', units.map(([u, n]) => `${u.toLowerCase()} ${n}`).join(', '))}${row('Pertrechos', `${arms} con arma, ${men.filter((p) => p.armor).length} con armadura${a.siege ? ', máquinas de asedio' : ''}`)}${row('Víveres', `${Math.floor(a.food)}, unos ${Math.round((a.food / Math.max(1, men.length)) * 48)} días`)}</dl>${bar('Moral', Math.max(0, a.morale), 100, a.morale < 35)}
    <details><summary>Escuadras (${squads.length})</summary>${squads.map((q, i) => row(`${i + 1}.ª, ${q.length}`, link('persona', q[0].id, fullName(q[0])))).join('')}</details>
    ${a.state === 'retirada' ? '' : `<div class="acts"><button data-act="army" data-id="${a.id}" data-n="0">Ordenar retirada</button>${foes.filter((s) => s.id !== a.target).map((s) => `<button data-act="army" data-id="${a.id}" data-n="${s.id}">Atacar ${esc(s.name)}</button>`).join('')}</div>`}</div>`;
  }).join(''));
}
