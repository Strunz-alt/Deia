import { yearOf } from '../core/calendar';
import { fullName } from '../entities/life';
import { GOLD } from '../law/legal';
import { SIGN, alive, ask, bandOf, crew, refuse } from '../military/bands';
import { known } from '../military/battle';
import { captivesOf, lostBy } from '../military/captives';
import { CORPS, corpsOf, corpsWhy } from '../military/corps';
import { FORMS } from '../military/forms';
import { SOCIETY, SOLDADA, ban, drilled, roll, rollOf, society, type Roll } from '../military/service';
import { POSTS, callLock, postLock, warOf } from '../military/orders';
import { ORDERS, PLANS, ROLE, WAYS, baseRole, type Plan, type Way } from '../military/tables';
import { docOf, present } from '../military/units';
import { AID, aidOf, chestOf, hands, purse, share, surplus } from '../military/chest';
import { extraCost } from '../military/campaign';
import type { Sim } from '../sim/sim';
import type { Army, Band, Kingdom, Person, Settlement, Unit } from '../sim/state';
import { tideOf } from '../military/policy';
import { bar, esc, row, sec } from './html';
import { kingLink, settLink, who } from './inspector';

/** De dónde salen los soldados, quién más pelea por el reino, con qué estrategia y qué aprendió. Todo se lee del mundo; nada se calcula aparte. */
const mute = (t: string) => `<p class="mute">${t}</p>`, dec = (v: number, n = 2) => v.toFixed(n).replace('.', ','), pct = (v: number, of: number) => `${Math.round((v / Math.max(1, of)) * 100)} %`;
const act = (op: string, id: number, text: string, o: { n?: number; v?: string; lock?: string; tip?: string; on?: boolean } = {}) => `<button data-act="tropa" data-id="${id}" data-op="${op}"${o.n !== undefined ? ` data-n="${o.n}"` : ''}${o.v !== undefined ? ` data-v="${o.v}"` : ''}${o.on !== undefined ? ` aria-pressed="${o.on}"` : ''}${o.lock ? ` disabled title="${esc(o.lock)}"` : o.tip ? ` title="${esc(o.tip)}"` : ''}>${esc(text)}</button>`;
const people = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const COLS: [keyof Roll, string, string][] = [['adults', 'Adultos', 'Gente adulta que vive en el pueblo'], ['fit', 'Aptos', 'Sanos, en edad y libres de otra obligación'], ['soldiers', 'De carrera', 'Viven de las armas'], ['reserve', 'Reserva', 'Vecinos que ya saben formar'], ['call', 'Llamables', 'Vecinos que hoy podrían salir sin vaciar los campos'], ['away', 'En campaña', 'Están con una hueste']];

/** Censo militar: del total de la gente a los que están peleando, ciudad por ciudad. */
export function census(sim: Sim, k: Kingdom): string {
  const t = rollOf(sim, k), soc = society(sim, k), S = sim.livingSetts(k.id), line = (name: string, r: Roll, b = false) => `<tr><td>${b ? '<b>' : ''}${name}${b ? '</b>' : ''}</td>${COLS.map(([q]) => `<td>${r[q]}</td>`).join('')}</tr>`;
  return sec('De dónde salen los soldados', `<p><b>${SOCIETY[soc].name}.</b> ${SOCIETY[soc].desc}</p><dl>${row('Población', `${t.pop}, de los que ${t.adults} son adultos`)}${row('Aptos para pelear', `${t.fit}, ${pct(t.fit, t.adults)} de los adultos`)}${row('Viven de las armas', `${t.soldiers}, ${pct(t.soldiers, t.adults)} de los adultos`)}${t.hired ? row('Pelean para otros', String(t.hired)) : ''}</dl>
  <table><thead><tr><th>Ciudad</th>${COLS.map(([, n, tip]) => `<th title="${tip}">${n}</th>`).join('')}</tr></thead><tbody>${S.map((s) => line(settLink(sim, s.id), roll(sim, s))).join('')}${S.length > 1 ? line('Todo el reino', t, true) : ''}</tbody></table>${mute('Quien sale con la milicia deja su trabajo mientras dura la campaña y vuelve a él al terminar.')}`);
}
/** Por qué un pueblo puede llamar a tantos y no a más. */
export function levy(sim: Sim, s: Settlement): string {
  const k = sim.king(s.kingdom); if (!k) return ''; const r = roll(sim, s), b = ban(sim, k, s, sim.tick - s.alarm < 60, hands(sim, k, s));
  return `<dl>${row('Aptos', `${r.fit} de ${r.adults} adultos`)}${row('Reserva instruida', String(r.reserve))}${row('Puede llamar', `${b.n - b.paid.length}, ${Math.round(b.share * 100)} de cada 100 aptos`)}${row('Irían por la soldada', b.paid.length ? `${b.paid.length} más, a ${(SOLDADA.gold * GOLD).toFixed(1).replace('.', ',')} de grano cada uno` : 'nadie: no hay con qué pagar o están en plena cosecha')}</dl><details class="fold" data-key="ban-${s.id}"><summary>De dónde sale ese número<span>${Math.round(b.share * 100)} %</span></summary><dl>${b.parts.map(([t, v]) => row(t, `${v > 0 ? '+' : ''}${Math.round(v * 100)}`)).join('')}</dl></details>`;
}
/** Cómo encara la guerra y cómo cambiarlo. */
export function strategy(sim: Sim, k: Kingdom): string {
  const w = warOf(sim, k), now = k.mil.war; if (!w) return sec('Estrategia de guerra', mute('El reino está en paz. Al empezar una guerra, el alto mando elige una estrategia según lo que cree saber del enemigo, y la cambia si no da resultado.'));
  const d = now && WAYS[now.way], lock = callLock(sim, k), tide = Math.round(tideOf(w, k)), won = Object.entries(k.mil.book).filter(([q]) => q.startsWith('w:'));
  return sec('Estrategia de guerra', `${d && now ? `<p><b>${d.name}.</b> ${d.desc} ${d.cost}</p><dl>${row('Motivo', esc(now.why))}${row('Desde', `año ${yearOf(now.t)}${now.fix ? ', fijada por el gobierno' : ''}`)}${row('Marcador de la guerra', `${tide > 0 ? '+' : ''}${tide}`)}${row('Gente que saca', `${Math.round(d.out * 100)} % de lo común, hasta ${people(d.hosts, 'hueste', 'huestes')} a la vez`)}</dl>` : mute('Todavía no se decidió.')}
  <div class="acts">${(Object.keys(WAYS) as Way[]).map((q) => act('estrategia', k.id, WAYS[q].name, { v: q, on: now?.way === q, tip: `${WAYS[q].desc} ${WAYS[q].cost}` })).join('')}${now?.fix ? act('estrategia', k.id, 'Que decida el alto mando', { v: '' }) : ''}</div>
  <div class="acts">${act('movilizar', k.id, 'Reunir una hueste ahora', { lock, tip: 'Llama a la tropa y a la milicia de cada ciudad. Si no hay seis personas o comida para el camino, no sale nadie.' })}</div>${won.length ? `<dl>${won.map(([q, [n, v]]) => row(`Probó ${WAYS[q.slice(2) as Way].name.toLowerCase()}`, `${people(n, 'vez', 'veces')}, ${v} con ventaja`)).join('')}</dl>` : ''}`);
}
/** El arca de guerra: cuánto cuesta el ejército, con qué se paga y de dónde sale. */
export function chest(sim: Sim, k: Kingdom): string {
  const c = chestOf(sim, k, true), how = AID[aidOf(sim, k)], n0 = (v: number) => (v > 0 && v < 1 ? 'menos de 1' : String(Math.round(v))), S = sim.livingSetts(k.id), rows: [string, number][] = [['Sueldos de la tropa y la guardia', c.up.wages], ['Guardia de quien gobierna', c.up.guard], ['Mercenarios', c.up.bands], ['Sobresueldos en campaña', c.up.extra]], y = k.legal.fy, z = k.legal.last, came = Object.values(AID).map((q) => [q.name, y.paid[q.key] ?? 0, z.paid[q.key] ?? 0] as const).filter(([, a, b]) => a + b > 0.05);
  const give = S.map((s) => [s, surplus(s, c.alert), share(sim, s, k)] as const), sum = give.reduce((n, [, , v]) => n + v, 0), why = sum > 0.05 ? '' : c.gap <= 0 ? 'El arca ya tiene lo que busca: este mes los pueblos no entregan nada.' : 'Hoy no hay pueblo con comida de sobra, leal y sin hambre que pueda aportar.';
  return sec('Arca de guerra', `<dl>${row('Guardado', `${n0(c.have)} de grano${k.treasury > 0.05 ? `, contando ${dec(k.treasury, 1)} de oro del tesoro` : '. En el tesoro no hay oro'}`)}${row('Busca juntar', n0(c.goal))}${row('Alcanza para', c.up.total < 0.05 ? 'no hay gastos militares' : c.months >= 24 ? 'más de dos años' : `${people(Math.floor(c.months), 'mes', 'meses')} de gastos militares`)}${row('Puede contratar por', `${dec(purse(sim, k) * GOLD, 0)} de grano, con el oro y lo que hay libre en la capital`)}</dl>
  <table><thead><tr><th>Gasto por mes</th><th>Grano</th></tr></thead><tbody>${rows.filter(([, v]) => v > 0.005).map(([t, v]) => `<tr><td>${t}</td><td>${dec(v, 1)}</td></tr>`).join('') || '<tr><td>Ninguno</td><td>0</td></tr>'}</tbody></table>
  <p><b>${how.name}.</b> ${how.desc}</p>${why ? mute(why) : `<table><thead><tr><th>Pueblo</th><th title="Comida por encima de la que necesita hasta la próxima cosecha">Le sobra</th><th>Entrega al mes</th></tr></thead><tbody>${give.map(([s, a, b]) => `<tr><td>${settLink(sim, s.id)}</td><td>${n0(a)}</td><td>${dec(b, 1)}</td></tr>`).join('')}</tbody></table>`}
  ${came.length ? `<table><thead><tr><th>Entró al arca</th><th>Este año</th><th>El pasado</th></tr></thead><tbody>${came.map(([t, a, b]) => `<tr><td>${t}</td><td>${dec(a, 1)}</td><td>${dec(b, 1)}</td></tr>`).join('')}</tbody></table>` : ''}${mute('La tropa cobra en oro si hay, y si no en grano de los depósitos públicos. Una de oro vale veinte de grano.')}`);
}
/** Tropa que no paga el fisco: mesnadas, órdenes, guardia y destacamentos. */
export function corps(sim: Sim, k: Kingdom): string {
  const have = new Map(corpsOf(sim, k).map((q) => [q.k, q.n])), N: Record<keyof typeof CORPS, string> = { mesnada: 'Mesnadas de las casas', orden: 'Órdenes de armas', real: 'Guardia de quien gobierna', plaza: 'Destacados en la frontera' };
  return sec('Tropa aparte', `<dl>${(Object.keys(CORPS) as (keyof typeof CORPS)[]).map((q) => row(N[q], have.get(q) ? `${have.get(q)}. Los sostiene ${CORPS[q].pay}` : `no hay: ${corpsWhy(sim, k, q)}`)).join('')}</dl>`);
}
const bandCard = (sim: Sim, b: Band, k?: Kingdom): string => {
  const l = crew(sim, b), boss = sim.king(b.boss), q = k && ask(sim, b, k), no = k ? refuse(sim, b, k) : '', out = l.some((p) => p.army), n = l.length;
  return `<div class="card"><div><b>${esc(b.name[0].toUpperCase() + b.name.slice(1))}</b><span>${people(n, 'persona', 'personas')}</span></div><dl>${row('Al frente', who(sim, b.lead, 'nadie'))}${row('Sirve a', boss ? `${kingLink(boss)} por ${dec(b.fee * GOLD, 1)} de grano al mes cada uno${b.owed ? `. Le deben ${people(b.owed, 'mes', 'meses')}` : ''}` : 'nadie')}${row('Batallas', `${b.fights}, ${b.wins} ganadas`)}${b.shun.length ? row('No trata más con', b.shun.map((id) => kingLink(sim.king(id))).join(', ')) : ''}${q && b.boss !== k!.id ? row('Pide', `${dec(q.fee * GOLD, 1)} de grano al mes y ${dec(SIGN * GOLD, 0)} al firmar por cabeza, o su valor en oro (${q.parts.map(([t, v]) => `${t.toLowerCase()} ${v > 0 ? '+' : '−'}${dec(Math.abs(v) * GOLD, 2)}`).join(', ')})`) : ''}</dl>${bar('Fama', b.rep)}${bar('Experiencia', b.xp)}${k ? `<div class="acts">${b.boss === k.id ? act('despedir', k.id, 'Terminar el contrato', { n: b.id, lock: out ? 'está en campaña' : '' }) : act('contratar', k.id, 'Contratar', { n: b.id, lock: no })}</div>` : ''}<details class="fold" data-key="band-${b.id}"><summary>Historia y gente<span>${b.log.length}</span></summary><ol class="bio">${[...b.log].reverse().map((h) => `<li><time>${yearOf(h.t)}</time>${esc(h.s)}</li>`).join('')}</ol><p>${l.map((p) => who(sim, p.id)).join(', ')}</p></details></div>`;
};
/** Compañías mercenarias al alcance de un reino, o todas las del mundo. */
export function companies(sim: Sim, k?: Kingdom): string {
  const cap = k && sim.sett(k.capital), far = (b: Band) => { const p = sim.person(b.lead); return p && cap ? Math.hypot(p.x - cap.x, p.y - cap.y) : 0; }, l = alive(sim).filter((b) => !k || b.boss === k.id || far(b) < 90).sort((a, b) => (k ? +(b.boss === k.id) - +(a.boss === k.id) || far(a) - far(b) : b.rep - a.rep) || a.id - b.id);
  return sec('Compañías mercenarias', l.length ? `<div class="deck">${l.slice(0, 8).map((b) => bandCard(sim, b, k)).join('')}</div>` : mute(k ? 'No hay ninguna cerca. Se juntan solas donde sobra gente que sabe pelear, o cuando un reino con oro sale a buscarla.' : 'No hay ninguna compañía en pie.'));
}
/** Prisioneros propios y ajenos. */
export function prisoners(sim: Sim, k: Kingdom): string {
  const a = captivesOf(sim, k), b = lostBy(sim, k); if (!a.length && !b.length) return ''; const by = (l: Person[], f: (p: Person) => Kingdom | undefined) => { const m = new Map<Kingdom, Person[]>(); for (const p of l) { const q = f(p); if (q) { const g = m.get(q); if (g) g.push(p); else m.set(q, [p]); } } return [...m]; };
  return sec('Prisioneros de guerra', `<dl>${by(a, (p) => sim.kingOf(p)).map(([o, l]) => row(`Tiene de ${o.name}`, `${l.length}: ${l.slice(0, 8).map((p) => who(sim, p.id)).join(', ')}`)).join('')}${by(b, (p) => sim.king(p.pow ?? 0)).map(([o, l]) => row(`Cautivos en ${o.name}`, `${l.length}: ${l.slice(0, 8).map((p) => who(sim, p.id)).join(', ')}`)).join('')}</dl>${a.length ? `<div class="acts">${act('soltar', k.id, 'Soltarlos a todos')}</div>${mute('Comen de la despensa de la capital. Salen por rescate, canje, fuga o al firmarse la paz.')}` : ''}`);
}
/** Lo que el reino sabe hacer en un campo de batalla y lo que aprendió peleando. */
export function craft(k: Kingdom): string {
  const F = known(k), own = new Set(docOf(k).forms), tried = Object.entries(k.mil.book).filter(([q]) => q in PLANS).sort((a, b) => b[1][0] - a[1][0]), arts = k.mil.arts;
  return sec(`Formaciones que conoce (${F.length})`, F.map((f) => { const d = FORMS[f]; return `<details class="fold" data-key="form-${k.id}-${f}"><summary>${d.name}<span>${own.has(f) || f === 0 || f === 5 ? 'de su doctrina' : 'aprendida'}</span></summary><dl>${row('A favor', d.pro)}${row('En contra', d.con)}${row('Pide', `${d.need ? `instrucción de ${d.need} o más` : 'nada en especial'}${d.ask > 50 ? ' y suelo parejo' : ''}`)}${row('Paso', `${Math.round(d.pace * 100)} % de lo común`)}</dl></details>`; }).join(''))
    + sec('Lo que aprendió', arts.length || tried.length ? `<dl>${arts.map((q) => row(q[0] === 'f' ? 'Formación ajena' : q[0] === 'r' ? 'Tropa ajena' : 'Maniobra ajena', q[0] === 'f' ? FORMS[+q.slice(1)].name : q[0] === 'r' ? ROLE[q.slice(2)]?.name ?? '' : PLANS[q.slice(2) as Plan][0])).join('')}${tried.slice(0, 8).map(([q, [n, v]]) => row(PLANS[q as Plan][0], `${people(n, 'batalla', 'batallas')}, ${v === 1 ? '1 ganada' : `${v} ganadas`}`)).join('')}</dl>${mute('Sus generales prefieren lo que ya les salió bien.')}` : mute('Todavía no sacó lecciones de ninguna batalla.'));
}
/** Atributos de la clase de tropa de una unidad, contra lo común. */
export function trade(u: Unit): string {
  const r = ROLE[u.role]; if (!r || u.kind) return ''; const v = (n: number, up = true) => { const q = Math.round((n - 1) * 100); return q === 0 ? 'lo común' : `${Math.abs(q)} % ${(q > 0) === up ? 'mejor' : 'peor'}`; }, own = u.corps && u.corps !== 'banda' && u.corps !== 'reserva' ? CORPS[u.corps] : undefined;
  return sec('Atributos', `<dl>${row('Ataque', v(r.hit))}${row('Defensa', v(r.keep, false))}${row('Aguante del ánimo', v(r.nerve))}${row('Marcha', v(r.pace))}${row('Comida', r.eat === 1 ? 'lo común' : `${Math.abs(Math.round((r.eat - 1) * 100))} % ${r.eat > 1 ? 'más' : 'menos'}`)}${r.cost ? row('Paga extra en campaña', `${dec(r.cost)} de oro al mes cada uno`) : ''}${row('Alcance', r.unit === 1 ? 'tira de lejos' : 'cuerpo a cuerpo')}${r.like ? row('Ocupa el lugar de', ROLE[baseRole(r.id)].name.toLowerCase()) : ''}${own ? row('La sostiene', own.pay) : ''}</dl>`);
}
/** Elegir general y mandar cada unidad en plena batalla. */
export function hostOrders(sim: Sim, a: Army): string {
  const l = a.men.map((id) => sim.person(id)).filter((p): p is Person => !!p && !p.dead).sort((x, y) => y.rank * 40 + y.skills[1] - x.rank * 40 - x.skills[1] || x.id - y.id).slice(0, 10), g = sim.person(a.general); if (g && !l.includes(g)) l.unshift(g);
  return `<label class="kv"><dt>General</dt><dd><select data-tropa="general" data-id="${a.id}" data-by="n">${l.map((p) => `<option value="${p.id}"${p.id === a.general ? ' selected' : ''}>${esc(fullName(p))}</option>`).join('')}</select></dd></label>`;
}
export const unitOrders = (u: Unit): string => (u.cmd?.k === 'huir' ? '' : `<label class="kv"><dt>Mandarle que</dt><dd><select data-tropa="puesto" data-id="${u.id}" data-by="v"><option value="">elegir</option>${POSTS.map((o) => `<option value="${o}">${ORDERS[o]}</option>`).join('')}</select></dd></label>`);
/** Lo que esta hueste cuesta al tesoro por mes, además del sueldo común. */
export function payWords(sim: Sim, a: Army): string { const U = sim.st.units.filter((u) => u.army === a.id && !u.kind && !u.dead), x = extraCost(sim, U), l = U.filter((u) => u.corps === 'banda').map((u) => [u, bandOf(sim, u.own)] as const), m = l.reduce((n, [u, b]) => n + (b ? b.fee * present(sim, u).length : 0), 0), owed = l.reduce((n, [, b]) => Math.max(n, b?.owed ?? 0), 0); return x + m < 0.005 ? 'sólo el sueldo de quienes son de carrera' : `${[x >= 0.005 ? `${dec(x * GOLD, 1)} de grano al mes para la tropa escogida` : '', m >= 0.005 ? `${dec(m * GOLD, 1)} para los mercenarios${owed ? `, a quienes se les ${owed === 1 ? 'debe un mes' : `deben ${owed} meses`}` : ''}` : ''].filter(Boolean).join(' y ')}`; }
/** Pasar una unidad de guarnición a otra plaza. */
export function station(sim: Sim, u: Unit): string { const l = sim.livingSetts(u.kingdom).filter((s) => s.id !== u.set); if (u.kind || u.levy || !l.length) return ''; return `<div class="acts">${l.slice(0, 6).map((s) => act('guarnicion', u.id, `Pasarla a ${s.name}`, { n: s.id, lock: postLock(sim, u, s.id) })).join('')}</div>`; }
/** Renglones de instrucción y servicio para la ficha de una persona. */
export function bearing(sim: Sim, p: Person): string {
  const b = bandOf(sim, p.band), o = p.oath, d = Math.round(drilled(p)), by = p.pow ? sim.king(p.pow) : undefined, h = o?.k === 'mesnada' ? sim.st.houses.find((q) => q.id === o.to) : undefined;
  return `${d >= 5 ? row('Instrucción militar', `${d} de 100`) : ''}${b && !b.dead ? row('Mercenario en', esc(b.name)) : ''}${o ? row('Sirve con las armas a', o.k === 'mesnada' ? `la casa ${esc(h?.name ?? 'de su señor')}` : o.k === 'orden' ? 'una orden de su fe' : o.k === 'real' ? 'quien gobierna' : 'una plaza de frontera') : ''}${by ? row('Prisionero de guerra', kingLink(by)) : ''}`;
}
