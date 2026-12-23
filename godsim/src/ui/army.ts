import { ARMS, ENGINES, FORMS } from '../entities/gear';
import { yearOf } from '../core/calendar';
import { fullName } from '../entities/life';
import { distrust, fealty, fealtyParts, garrison, general, milLock, odds, rankName, superior, troops, type MilOp } from '../politics/command';
import { UNITS, armyRank } from '../politics/war';
import type { Sim } from '../sim/sim';
import type { Army, Kingdom, Person } from '../sim/state';
import { bar, esc, link, row, sec } from './html';
import { settLink, who } from './inspector';

const STATE: Record<Army['state'], string> = { reunion: 'se reúne', marcha: 'marcha', asedio: 'sitia', retirada: 'vuelve a casa', golpe: 'desobedece y marcha' };
const mute = (t: string) => `<p class="mute">${t}</p>`, cap = (t: string) => t[0].toUpperCase() + t.slice(1);
/** Ejércitos en campaña con su cadena de mando: general, escuadras y quién dirige cada una. */
const armsOf = (men: Person[]): string => { const n = new Map<string, number>(); for (const p of men) { const a = ARMS[p.arm].name.toLowerCase(); n.set(a, (n.get(a) ?? 0) + 1); } return [...n].sort((a, b) => b[1] - a[1]).map(([a, c]) => `${a} ${c}`).join(', '); };
export function armies(sim: Sim, k: Kingdom, from = 0): string {
  const L = sim.st.armies.filter((a) => a.kingdom === k.id && (!from || a.from === from)); if (!L.length) return '';
  return sec('En campaña', L.map((a) => {
    const men = a.men.map((id) => sim.person(id)).filter((p) => !!p && !p.dead).map((p) => p!), units = UNITS.map((u, i) => [u, men.filter((p) => p.unit === i).length] as const).filter(([, n]) => n), squads = Array.from({ length: Math.ceil(men.length / 10) }, (_, i) => men.slice(i * 10, i * 10 + 10)), arms = men.filter((p) => p.weapon).length, g = sim.person(a.general);
    const foes = sim.livingSetts().filter((s) => sim.atWar(s.kingdom, k.id)).sort((x, y) => (g ? Math.hypot(x.x - g.x, x.y - g.y) - Math.hypot(y.x - g.x, y.y - g.y) : 0)).slice(0, 4), lead = (q: Person[]) => { const h = q.find((p) => q.every((o) => o === p || superior(sim, a, o.id) === p.id)) ?? q[0]; return `${link('persona', h.id, fullName(h))}, ${h.rank ? rankName(h) : 'jefe de escuadra'}${h.id === a.general ? '' : `, a las órdenes de ${who(sim, superior(sim, a, h.id))}`}`; };
    return `<div class="card"><div><b>${armyRank(men.length)} de ${settLink(sim, a.from)}</b><span>${men.length} de ${a.size0}</span></div><dl>${row('Manda', who(sim, a.general, 'nadie'))}${row('Orden', `${STATE[a.state]}${a.state === 'retirada' ? '' : a.state === 'golpe' ? ` sobre ${settLink(sim, a.target)}` : ` hacia ${settLink(sim, a.target)}`}`)}${row('Tropas', units.map(([u, n]) => `${u.toLowerCase()} ${n}`).join(', '))}${row('Pertrechos', `${arms} con arma, ${men.filter((p) => p.armor).length} con armadura, ${men.filter((p) => p.shield).length} con escudo`)}${row('Armas', armsOf(men))}${row('Formación', `${FORMS[a.form].name}. ${FORMS[a.form].desc}`)}${a.engine ? row('Máquinas', `${ENGINES[a.engine].name}. ${ENGINES[a.engine].desc}`) : ''}${row('Víveres', `${Math.floor(a.food)}, unos ${Math.round((a.food / Math.max(1, men.length)) * 48)} días`)}</dl>${bar('Moral', Math.max(0, a.morale), 100, a.morale < 35)}
    <details data-key="esc-${a.id}"><summary>Escuadras (${squads.length})</summary>${squads.map((q, i) => row(`${i + 1}.ª, ${q.length}`, lead(q))).join('')}</details>
    ${a.state === 'retirada' ? '' : a.state === 'golpe' ? '<p class="warn">Ya no obedece órdenes del reino.</p>' : `<div class="acts"><button data-act="army" data-id="${a.id}" data-n="0">Ordenar retirada</button>${foes.filter((s) => s.id !== a.target).map((s) => `<button data-act="army" data-id="${a.id}" data-n="${s.id}">Atacar ${esc(s.name)}</button>`).join('')}</div>`}</div>`;
  }).join(''));
}

const btn = (op: MilOp, t: string, id = 0) => `<button data-act="mil" data-id="${op}" data-n="${id}">${t}</button>`;
/** Pestaña Ejército del reino: quién manda a quién, qué tan leal es cada mando y qué pasaría si se alzara. */
export function chain(sim: Sim, k: Kingdom): string {
  const all = troops(sim, k), g = general(sim, k), o = k.mil.plot, r = sim.person(k.ruler), kids = new Map<number, Person[]>(); for (const p of all) if (p !== g) { const l = kids.get(p.boss); if (l) l.push(p); else kids.set(p.boss, [p]); }
  const under = (p: Person): number => (kids.get(p.id) ?? []).reduce((a, q) => a + 1 + under(q), 0), sworn = (p: Person) => !!o && (o.head === p.id || o.in.includes(p.id));
  const node = (p: Person, depth: number): string => {
    const f = Math.round(fealty(sim, k, p)), l = kids.get(p.id) ?? [], off = l.filter((q) => q.rank).sort((a, b) => b.rank - a.rank || a.id - b.id), men = l.filter((q) => !q.rank), w = p.rank >= 2 ? odds(sim, k, p, o?.head === p.id ? o.in : []) : null, acts = ([['golpe', 'Que se alce'], ['ascender', 'Ascender'], ['degradar', 'Degradar']] as [MilOp, string][]).filter(([op]) => !milLock(sim, k, op, p) && (op !== 'golpe' || p.rank >= 2));
    return `<details class="fold" data-key="mil-${p.id}"${depth < 1 ? ' open' : ''}><summary>${cap(rankName(p))} ${esc(p.name)} ${esc(p.fam)}<span${f < 30 ? ' class="warn"' : ''}>${sworn(p) ? 'conspira, ' : ''}lealtad ${f}</span></summary><dl>${row('Persona', who(sim, p.id))}${row('Plaza', settLink(sim, p.set) + (p.army ? ', en campaña' : ''))}${row('Manda a', `${under(p)} ${under(p) === 1 ? 'persona' : 'personas'}`)}${w ? row('Si se alzara', `lo seguirían ${w.reb.length - 1}, ${w.def.length} defenderían al gobierno y ${w.idle} no harían nada`.replace('lo seguirían', p.sex ? 'lo seguirían' : 'la seguirían')) : ''}</dl>
    <details data-key="fe-${p.id}"><summary>De dónde sale su lealtad</summary><dl>${fealtyParts(sim, k, p).map(([t, n]) => row(t, `${n > 0 ? '+' : ''}${n}`)).join('')}</dl></details>${acts.length ? `<div class="acts">${acts.map(([op, t]) => btn(op, t, p.id)).join('')}</div>` : ''}${off.map((q) => node(q, depth + 1)).join('')}${men.length ? `<p><span class="mute">Tropa: </span>${men.slice(0, 12).map((q) => who(sim, q.id)).join(', ')}${men.length > 12 ? ` y ${men.length - 12} más` : ''}</p>` : ''}</details>`;
  };
  // Quien no tiene superior con vida cuelga directamente del gobierno.
  const ids = new Set(all.map((p) => p.id)), roots = all.filter((p) => p !== g && !ids.has(p.boss)).sort((a, b) => b.rank - a.rank || a.id - b.id), loose = roots.filter((p) => !p.rank), off = all.filter((p) => p.rank), mean = off.length ? off.reduce((a, p) => a + fealty(sim, k, p) * p.rank, 0) / off.reduce((a, p) => a + p.rank, 0) : 0, head = o && sim.person(o.head), wo = head ? odds(sim, k, head, o!.in) : null, owed = all.filter((p) => p.unpaid > 2).length, d = distrust(sim, k);
  return `<dl>${row('Mando supremo', who(sim, k.ruler, 'nadie'))}${row('General', g ? who(sim, g.id) : all.length < 6 ? 'no hace falta con tan poca tropa' : 'vacante')}${row('Tropa', `${all.length} de carrera en ${sim.livingSetts(k.id).filter((s) => garrison(sim, k, s).length).length || 'ninguna'} ${sim.livingSetts(k.id).filter((s) => garrison(sim, k, s).length).length === 1 ? 'plaza' : 'plazas'}`)}${row('Los mandos se dan', d > 0.45 ? 'por confianza: el gobierno se siente débil' : d > 0.15 ? 'por mérito, con un ojo en la lealtad' : 'por mérito')}${owed ? row('Sin cobrar', `${owed} hace más de dos meses`) : ''}</dl>${off.length ? bar('Lealtad de los mandos', mean, 100, mean < 35) : ''}
  ${head && wo ? sec('Conjura en marcha', `<p>${who(sim, head.id)}, ${rankName(head)}, prepara un golpe${r ? ` contra ${who(sim, r.id)}` : ''}. El motivo: ${o!.why}. El gobierno no lo sabe.</p>${bar('Fuerza que tendría', wo.share * 100)}<dl>${row('Comprometidos', o!.in.map((id) => who(sim, id)).join(', ') || 'nadie todavía')}${row('Desde', `año ${yearOf(o!.t)}`)}</dl><div class="acts">${milLock(sim, k, 'golpe', head) ? '' : btn('golpe', 'Que actúe ya', head.id)}${btn('desbaratar', 'Desbaratarla')}</div>`) : ''}
  ${armies(sim, k)}
  ${sec('Cadena de mando', all.length ? (g ? node(g, 0) : '') + roots.filter((p) => p.rank).map((p) => node(p, 0)).join('') + (loose.length ? `<p><span class="mute">Responden directo ${g ? 'al general' : 'al gobierno'}: </span>${loose.slice(0, 12).map((p) => who(sim, p.id)).join(', ')}${loose.length > 12 ? ` y ${loose.length - 12} más` : ''}</p>` : '') : mute('El reino no tiene soldados de carrera. Se fijan en la pestaña Trabajo de cada ciudad.'))}
  ${milLock(sim, k, 'paga') ? '' : `<div class="acts">${btn('paga', 'Dar una paga extraordinaria')}</div>`}
  ${sec('Hechos de armas y de cuartel', k.mil.hist.length ? `<ol class="bio">${[...k.mil.hist].reverse().slice(0, 40).map((h) => `<li><time>${yearOf(h.t)}</time>${esc(h.s)}</li>`).join('')}</ol>` : mute('Nada registrado todavía.'))}`;
}
/** Renglones del escalafón para la ficha de una persona. */
export function serviceRows(sim: Sim, p: Person): string { const k = sim.kingOf(p); if (!k || p.dead || p.job !== 'soldado') return ''; return row('Grado', cap(rankName(p))) + (p.boss ? row('Responde a', who(sim, p.boss)) : '') + row('Lealtad al mando', `${Math.round(fealty(sim, k, p))} de 100`); }
