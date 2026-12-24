import { CURRENT } from '../law/thought';
import { lawSchoolSheet } from './legalhist';
import { yearOf } from '../core/calendar';
import { QUALITY, rarity } from '../entities/items';
import { fullName } from '../entities/life';
import { MYTHS, type Harm } from '../myth/bestiary';
import { mythName } from '../myth/creatures';
import { HARMS, KIND, danger, dwellers, lairName } from '../myth/lairs';
import { JOBS, openAt, target } from '../orgs/contracts';
import { RANKS, RULES, foundLock, guildAt, guildParties, rankOf, score } from '../orgs/guilds';
import { folk, living, orgById } from '../orgs/orgs';
import { CREEDS, influence, strongest, townsOf, wish } from '../orgs/thinkers';
import { LAW } from '../law/catalog';
import { THOUGHT } from '../law/schools';
import { GOVS } from '../politics/kingdom';
import type { Sim } from '../sim/sim';
import type { Contract, Creature, Item, Kingdom, Lair, Org, Person, Settlement } from '../sim/state';
import { bar, esc, link, row, sec, tile, tiles } from './html';
import { ico, lairPic } from './icons';
import { hero, kingLink, partyCard, settLink, who } from './inspector';

/** Paneles y fichas de gremios, encargos, guaridas, escuelas filosóficas y objetos. */
const mute = (t: string) => `<p class="mute">${t}</p>`, n1 = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ','), cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const annals = (l: { t: number; s: string }[], n = 16) => `<ol class="bio">${l.slice(-n).reverse().map((e) => `<li><time>${yearOf(e.t)}</time>${esc(e.s)}</li>`).join('')}</ol>`;
export const orgLink = (o: Org | undefined): string => (o ? link('org', o.id, o.name) : '—');
export const lairLink = (l: Lair): string => link('guarida', l.id, lairName(l));

// ------------------------------------------------------------------ objetos
const EFF: Record<string, (v: number) => string> = { atk: (v) => `pega un ${Math.round(v * 100)} % más`, def: (v) => `recibe un ${Math.round(v * 100)} % menos`, arc: (v) => `${Math.round(v)} de poder arcano`, vida: (v) => `${Math.round(v)} de vida`, saber: (v) => `${Math.round(v)} de saber para su reino` };
export function itemRow(i: Item): string {
  const e = i.eff ? Object.entries(i.eff).map(([k, v]) => EFF[k](v as number)).join(', ') : ''; return `<details class="item r-${rarity(i).replace(' ', '')}"><summary><b>${esc(i.n)}</b> <span class="mute">${rarity(i)}, ${n1(i.val)} de oro</span></summary><p>${cap(i.mat)}, factura ${QUALITY[i.q]}, pesa ${n1(i.w)}${i.slot ? `. ${cap(i.slot)}` : ''}${e ? `: ${e}` : ''}${i.slot === 'amuleto' || i.slot === 'anillo' ? `. Conservación ${Math.round(i.dur)} %` : ''}.</p><p class="mute">${esc(i.from)}, año ${yearOf(i.t)}. ${esc(i.hist.join('. '))}${i.hist.length ? '.' : ''}</p></details>`;
}
export const itemsBox = (l: Item[] | undefined, title: string): string => (l?.length ? sec(title, [...l].sort((a, b) => b.val - a.val).map(itemRow).join('')) : '');
/** Trayectoria de aventurero, objetos y escuela de una persona. */
export function careerBox(sim: Sim, p: Person): string {
  const a = p.adv, o = orgById(sim, a?.org), c = orgById(sim, p.creed); return (a ? sec('Trayectoria de aventurero', `<dl>${row('Rango', cap(RANKS[rankOf(p)]))}${row('Gremio', o && !o.dead ? orgLink(o) : 'ninguno')}${row('Encargos', `${a.done} cumplidos, ${a.failed} fallidos`)}${row('Criaturas vencidas', String(a.slain))}</dl>` + bar('Prestigio', Math.min(420, score(p)), 420)) : '') + (c && !c.dead ? sec('Ideas', `<p>Sigue a la ${orgLink(c)}. <span class="mute">${esc(CREEDS[c.idea].says)}</span></p>`) : '') + itemsBox(p.items, 'Objetos');
}

// ------------------------------------------------------------------ encargos
const STATE: Record<Contract['state'], string> = { abierto: 'sin tomar', tomado: 'en marcha', cumplido: 'cumplido', fallido: 'fallido', vencido: 'vencido' };
export function contractCard(sim: Sim, c: Contract): string {
  const a = sim.st.parties.find((q) => q.id === c.party), o = orgById(sim, c.org), what = c.kind === 'guarida' ? sim.st.lairs.find((l) => l.id === c.aim) : undefined, b = c.kind === 'bestia' ? sim.st.creatures.find((q) => q.id === c.aim) : undefined;
  return `<div class="card"><div><b>${JOBS[c.kind]}</b><span>${STATE[c.state]}</span></div><p>${what ? lairLink(what) : b ? link('criatura', b.id, cap(mythName(b))) : esc(cap(target(sim, c)))}. ${esc(c.why)}</p><small>Paga ${esc(c.who)} de ${settLink(sim, c.set)}: ${n1(c.pay)} de oro. Peligro ${n1(c.risk)} de 10.${a ? ` La tomaron ${esc(a.name)}${o ? `, de la ${orgLink(o)}` : ''}.` : ''}</small></div>`;
}
export function plan(sim: Sim, a: import('../sim/state').Party): string { const p = a.plan; if (!p) return ''; const k = sim.st.contracts.find((c) => c.id === a.job); return `${row('Encargo', k ? esc(cap(target(sim, k))) : '—')}${row('Víveres', n1(a.food))}${row('Preparación', `+${Math.round(p.prep * 100)} % al pelear`)}${row('Riesgo calculado', p.risk > 1 ? 'alto' : p.risk > 0.6 ? 'medio' : 'bajo')}${p.potions ? row('Pociones', String(p.potions)) : ''}${a.stash?.length ? row('En la mochila', a.stash.map((i) => esc(i.n)).join(', ')) : ''}`; }
/** Gremio y tablón de una ciudad. */
export function townGuild(sim: Sim, s: Settlement): string {
  const o = guildAt(sim, s.id), no = foundLock(sim, s), l = sim.st.contracts.filter((c) => c.set === s.id && (c.state === 'abierto' || c.state === 'tomado')), near = sim.st.lairs.filter((q) => q.state === 'habitada' && Math.max(Math.abs(q.x - s.x), Math.abs(q.y - s.y)) < 46 && !l.some((c) => c.kind === 'guarida' && c.aim === q.id)).slice(0, 3);
  return sec('Gremio de aventureros', o ? `<p>${orgLink(o)}, con ${o.men.length} ${o.men.length === 1 ? 'miembro' : 'miembros'}.</p>` : `<p class="mute">${esc(no || 'Hay con quién fundarlo.')}</p><div class="acts"><button data-act="guild"${no ? ' disabled' : ''}>${ico('aventura')}Fundar gremio</button></div>`)
    + sec('Tablón de encargos', l.map((c) => contractCard(sim, c)).join('') + (near.length && openAt(sim, s.id).length < 4 ? `<div class="acts">${near.map((q) => `<button data-act="hire" data-n="${q.id}">${ico('nuevo')}Pagar por ${esc(lairName(q))}</button>`).join('')}</div>` : l.length ? '' : mute('Nadie ofrece nada por ahora.')));
}

// ------------------------------------------------------------------ guaridas
export const lordBox = (c: Creature): string => (c.lord ? sec('Jefe de zona', `<p><b>${esc(c.lord.title)}</b>, desde el año ${yearOf(c.lord.since)}. En pelea ${esc(c.lord.trait)}. Su punto débil es ${HARMS[c.lord.flaw]}.</p>`) : '');
export function lairSheet(sim: Sim, id: number): string {
  const l = sim.st.lairs.find((q) => q.id === id); if (!l) return '<p>De ese lugar ya no queda nada.</p>'; const own = dwellers(sim, l), boss = own.find((c) => c.id === l.lord), d = danger(sim, l);
  return `${hero(lairPic(l, 'face xl'), `${KIND[l.kind]}, desde el año ${yearOf(l.born)}`, esc(lairName(l)), l.state === 'habitada' ? `Peligro ${n1(d)} de 10.` : l.state === 'limpia' ? `La saquearon en el año ${yearOf(l.cleared)}.` : 'No vive nadie adentro.')}
  ${tiles(tile('criatura', 'Habitantes', own.length), tile('oro', 'Oro guardado', Math.round(l.gold)), tile('mundo', 'Vidas que costó', l.victims, l.victims > 5))}
  <dl>${row('Manda', boss ? link('criatura', boss.id, boss.name) : 'nadie')}${row('Adentro', [...new Set(own.map((c) => c.sp))].map((sp) => { const n = own.filter((c) => c.sp === sp).length; return `${n} ${esc(n > 1 ? MYTHS[sp].plural.toLowerCase() : MYTHS[sp].name.toLowerCase())}`; }).join(', ') || 'nadie')}${row('La conocen', l.known.map((k) => kingLink(sim.king(k))).join(', ') || 'nadie todavía')}${l.tribute.length ? row('Le pagan tributo', l.tribute.map((t) => settLink(sim, t)).join(', ')) : ''}</dl>
  ${itemsBox(l.items, 'Tesoro')}${sec('Lo que pasó acá', annals(l.log, 24))}`;
}
export const lairList = (sim: Sim): string => { const l = [...sim.st.lairs].sort((a, b) => Number(b.state === 'habitada') - Number(a.state === 'habitada') || danger(sim, b) - danger(sim, a) || a.id - b.id).slice(0, 24); return sec('Guaridas', l.map((q) => { const c = sim.st.creatures.find((x) => x.id === q.lord && x.hp > 0); return `<div class="card myth">${lairPic(q)}<div>${lairLink(q)} <span class="mute">${q.state === 'habitada' ? `peligro ${n1(danger(sim, q))}` : q.state}</span><p>${q.state === 'habitada' ? `${dwellers(sim, q).length} ${esc(MYTHS[q.sp].plural.toLowerCase())}${c ? `. Manda ${esc(c.name)}, ${esc(c.lord!.title)}` : ''}.` : 'Vacía.'}</p></div></div>`; }).join('') || mute('Ninguna criatura se instaló todavía.')); };
export const resist = (sp: number): string => { const v = Object.entries(MYTHS[sp].vs ?? {}) as [Harm, number][], w = v.filter(([, n]) => n > 1).map(([k]) => HARMS[k]), r = v.filter(([, n]) => n < 1).map(([k]) => HARMS[k]); return (w.length ? row('La lastima más', w.join(', ')) : '') + (r.length ? row('Resiste', r.join(', ')) : ''); };

// ------------------------------------------------------------------ organizaciones
export function orgSheet(sim: Sim, id: number): string { const o = orgById(sim, id); return !o ? '<p>Nadie recuerda esa organización.</p>' : o.kind === 'aventureros' ? guildSheet(sim, o) : o.kind === 'derecho' ? lawSchoolSheet(sim, o) : schoolSheet(sim, o); }
const rivals = (sim: Sim, o: Org) => Object.entries(o.rel).filter(([, v]) => Math.abs(v) > 5).map(([i, v]) => `${orgLink(orgById(sim, +i))} <span class="mute">${v > 0 ? '+' : ''}${Math.round(v)}</span>`).join(', ');
function guildSheet(sim: Sim, o: Org): string {
  const men = folk(sim, o).sort((a, b) => score(b) - score(a)), r = RULES[o.idea];
  return `${hero(ico('aventura', 'xl'), `Gremio de aventureros, fundado en el año ${yearOf(o.born)}`, esc(o.name), o.dead ? `Cerró en el año ${yearOf(o.dead)}.` : `Sede en ${settLink(sim, o.set)}.`)}${tiles(tile('personas', 'Miembros', men.length), tile('oro', 'Tesoro', n1(o.gold), o.gold < 0), tile('aventura', 'Cumplidos', o.done), tile('conflictos', 'Fallidos', o.failed), tile('guerra', 'Bajas', o.lost))}
  ${bar('Reputación', o.rep)}<dl>${row('Fundó', who(sim, o.founder))}${o.dead ? '' : row('Encabeza', who(sim, o.head, 'nadie'))}${row('Regla', `${r.name}. ${r.desc}`)}${row('Cuentas', `entraron ${n1(o.inc)} y salieron ${n1(o.out)} de oro`)}${o.branches.length ? row('Otras casas', o.branches.map((b) => settLink(sim, b)).join(', ')) : ''}${rivals(sim, o) ? row('Trato con otros', rivals(sim, o)) : ''}</dl>
  ${sec('Grupos', guildParties(sim, o).map((a) => partyCard(sim, a)).join('') || mute('Nadie en el camino.'))}${sec('Miembros', men.slice(0, 20).map((p) => row(cap(RANKS[rankOf(p)]), `${who(sim, p.id)} <span class="mute">${p.adv?.done ?? 0} encargos</span>`)).join(''))}${itemsBox(o.items, 'Depósito')}${sec('Registro', annals(o.log, 30))}`;
}
function schoolSheet(sim: Sim, o: Org): string {
  const c = CREEDS[o.idea], towns = townsOf(sim, o), ks = sim.livingKings().map((k) => [k, influence(sim, k, o)] as const).filter(([, v]) => v > 0.02), laws = Object.entries(c.law).sort((a, b) => b[1] - a[1]), men = folk(sim, o);
  return `${hero(ico('mundo', 'xl'), `Escuela filosófica, desde el año ${yearOf(o.born)}`, esc(o.name), o.dead ? `Nadie la enseña desde el año ${yearOf(o.dead)}. Sus libros pueden revivirla.` : `«${esc(c.says)}»`)}<p>${esc(THOUGHT[o.idea].desc)}</p>
  <dl>${row('Fundó', who(sim, o.founder))}${o.dead ? '' : row('A la cabeza', who(sim, o.head, 'nadie'))}${row('Discípulos', String(men.length))}${row('Enseña en', towns.map((s) => settLink(sim, s.id)).join(', ') || 'ninguna academia')}${o.patron ? row('La protege', kingLink(sim.king(o.patron))) : ''}${o.foe ? row('La persigue', kingLink(sim.king(o.foe))) : ''}${rivals(sim, o) ? row('Polémicas', rivals(sim, o)) : ''}</dl>
  ${sec('Peso en los reinos', ks.map(([k, v]) => bar(k.name, v * 100)).join('') || mute('No influye en ningún gobierno.'))}${sec('Qué gobierno prefiere', Object.entries(c.gov).sort((a, b) => b[1] - a[1]).map(([g, v]) => row(GOVS[g as keyof typeof GOVS].label, v > 1 ? 'el mejor' : v > 0 ? 'aceptable' : v < -1 ? 'lo combate' : 'no le gusta')).join(''))}
  ${sec('Qué leyes apoya', `<dl>${row('A favor', laws.filter(([, v]) => v > 0).map(([l]) => esc(LAW[l].name)).join(', '))}${row('En contra', laws.filter(([, v]) => v < 0).map(([l]) => esc(LAW[l].name)).join(', ') || 'ninguna')}</dl>`)}${sec('Obras', o.works.map((w) => row(String(yearOf(w.y)), `«${esc(w.t)}», de ${who(sim, w.by)}`)).join(''))}${sec('Historia', annals(o.log, 30))}`;
}
/** Quién aconseja al gobierno de un reino y hacia dónde lo empuja. */
export function advisers(sim: Sim, k: Kingdom): string {
  const l = living(sim, 'escuela').map((o) => [o, influence(sim, k, o)] as const).filter(([, v]) => v > 0.02).sort((a, b) => b[1] - a[1]); if (!l.length) return ''; const [o] = strongest(sim, k) ?? [l[0][0]], [g, gain] = wish(sim, k, o), r = sim.person(k.ruler);
  return sec('Escuelas filosóficas', l.map(([q, v]) => `<div class="pair">${orgLink(q)}<span class="mute">pesa ${Math.round(v * 100)} de 100${q.patron === k.id ? ', protegida' : q.foe === k.id ? ', perseguida' : ''}</span></div>`).join('') + `<p>${r?.creed === o.id ? `${esc(fullName(r))} sigue sus ideas. ` : ''}${gain > 1 ? `La ${esc(o.name)} preferiría ${GOVS[g].label === 'Ciudad-Estado' ? 'una ciudad-estado' : `una forma de gobierno distinta: ${GOVS[g].label.toLowerCase()}`}.${k.legit < 46 ? ' Con la legitimidad tan baja, puede conseguirla.' : ' Mientras el gobierno conserve legitimidad, sólo puede insistir.'}` : `La ${esc(o.name)} está conforme con el régimen.`}</p>`);
}
export function guildsPanel(sim: Sim): string {
  const g = living(sim, 'aventureros'), e = living(sim, 'escuela'), open = sim.st.contracts.filter((c) => c.state === 'abierto' || c.state === 'tomado'), old = sim.st.orgs.filter((o) => o.dead).slice(-12).reverse();
  return tiles(tile('aventura', 'Gremios', g.length), tile('nuevo', 'Encargos en pie', open.length), tile('personas', 'Grupos en el camino', sim.st.parties.filter((a) => a.goal !== 'descanso').length), tile('mundo', 'Escuelas', e.length))
    + sec('Gremios de aventureros', g.sort((a, b) => b.rep - a.rep).map((o) => `<div class="card"><div>${orgLink(o)}<span>${n1(o.gold)} de oro</span></div><small>${settLink(sim, o.set)}. ${o.men.length} miembros, ${o.done} encargos cumplidos, reputación ${Math.round(o.rep)}.</small></div>`).join('') || mute('Nacen en ciudades de más de 55 habitantes donde alguien con fama, mando y oro se anima.')) + sec('Encargos', open.map((c) => contractCard(sim, c)).join('') || mute('Ningún pueblo ofrece trabajo ahora.'))
    + sec('Partidas', sim.st.parties.map((a) => partyCard(sim, a)).join('') || mute('Nadie salió al camino.')) + sec('Escuelas filosóficas', e.sort((a, b) => b.rep - a.rep).map((o) => `<div class="card"><div>${orgLink(o)}<span>${o.men.length} discípulos</span></div><small>${esc(CREEDS[o.idea].says)}</small></div>`).join('') || mute('Aparecen cuando una ciudad tiene academia y filósofos.')) + sec('Escuelas de juristas', living(sim, 'derecho').sort((a, b) => b.rep - a.rep).map((o) => `<div class="card"><div>${orgLink(o)}<span>${o.men.length} juristas</span></div><small>${esc(CURRENT[o.idea].name)}. ${settLink(sim, o.set)}.</small></div>`).join('') || mute('Aparecen donde hay escuela de derecho y alguien con una idea propia.')) + sec('Las que ya no están', old.map((o) => row(`${yearOf(o.born)}–${yearOf(o.dead)}`, orgLink(o))).join(''));
}
