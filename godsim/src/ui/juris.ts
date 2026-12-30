import { yearOf } from '../core/calendar';
import { BRANCHES, CATALOG, LAW } from '../law/catalog';
import { CODE_LAWS, CODE_MIN, codePace, looseLaws } from '../law/codes';
import { CRIMES } from '../law/crime';
import { lean } from '../law/justice';
import { reach } from '../law/labour';
import { codeOf, hasIn, shown, under } from '../law/legal';
import { POLICY_FACTS, gauge } from '../law/policy';
import { PRINCIPLE, PRINCIPLES, holds, principleRoom, taught } from '../law/principles';
import { DELEGABLE, REGIME, SEAT_NAMES, SEAT_NOTES, localLaws, seatOf } from '../law/seats';
import { CURRENT, CURRENTS, leans } from '../law/thought';
import { lawSchool } from '../law/tiers';
import type { Branch, Seat } from '../law/types';
import { ROOTED, spread, usable } from '../law/usage';
import { GOVS } from '../politics/kingdom';
import type { Sim } from '../sim/sim';
import type { Kingdom, Settlement } from '../sim/state';
import { realmEconomy, sheet } from './econ';
import { bar, esc, row, sec } from './html';
import { settLink, who } from './inspector';
import { badge, type LawUi } from './law';

const mute = (t: string) => `<p class="mute">${t}</p>`, fold = (key: string, title: string, note: string, body: string) => `<details class="fold" data-key="${key}"><summary>${title}<span>${note}</span></summary>${body}</details>`;
const n1 = (v: number) => (Math.round(v * 10) / 10).toLocaleString('es-AR'), n2 = (v: number) => (Math.round(v * 100) / 100).toLocaleString('es-AR'), pct = (v: number) => `${Math.round(v * 100)} %`, low = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const btn = (act: string, data: Record<string, string | number>, text: string, on?: boolean) => `<button data-act="${act}"${Object.entries(data).map(([k, v]) => ` data-${k}="${v}"`).join('')}${on === undefined ? '' : ` aria-pressed="${on}"`}>${text}</button>`;
const table = (head: string[], rows: string[][]) => `<table class="jobs"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

// ---------------------------------------------------------------- doctrina
/** Leyes que una corriente quiere más y menos, por nombre. */
const pulls = (c: string, sign: 1 | -1): string => CATALOG.map((d) => [d.name, leans(c, d.id) * sign] as const).filter((q) => q[1] > 4).sort((a, b) => b[1] - a[1]).slice(0, 6).map((q) => low(q[0])).join(', ');
const currentBody = (id: string) => { const c = CURRENT[id]; return `<p>${esc(c.desc)}</p><dl>${row('Empuja', esc(pulls(id, 1)))}${pulls(id, -1) ? row('Rechaza', esc(pulls(id, -1))) : ''}${row('Enseña', esc(c.prin.map((p) => low(PRINCIPLE[p].name)).join(', ')))}</dl>`; };
export function doctrineTab(sim: Sim, k: Kingdom): string {
  const lg = k.legal, jur = Object.entries(lg.jur).sort((a, b) => b[1] - a[1]), setts = sim.livingSetts(k.id), room = principleRoom(sim, k), hold = PRINCIPLES.filter((p) => holds(k, p.id)), rest = PRINCIPLES.filter((p) => !holds(k, p.id)), prec = Object.entries(lg.prec).filter(([, q]) => q.n >= 3).sort((a, b) => b[1].n - a[1].n);
  const custom = [...new Set(setts.flatMap((s) => s.city.rooted))].map((id) => [id, spread(sim, k, id)] as const).sort((a, b) => b[1] - a[1]);
  return `${sec('Corrientes que pesan', jur.length ? jur.map(([id, v]) => fold('d-' + id, CURRENT[id].name, pct(v), currentBody(id))).join('') + mute('Cuanto más pesa una corriente, más se proponen las leyes que quiere y más votos juntan.') : mute('El reino no tiene escuelas de derecho con juristas: sus leyes salen de los bandos y de la necesidad, sin doctrina.'))}
  ${sec('Escuelas de derecho', setts.filter((s) => s.juris).map((s) => row('En ' + s.name, `${CURRENT[s.juris].name}, peso ${lawSchool(sim, s)}. ${settLink(sim, s.id)}`)).join('') ? `<dl>${setts.filter((s) => s.juris).map((s) => `<div class="kv"><dt>${settLink(sim, s.id)}</dt><dd>${CURRENT[s.juris].name}, nivel ${lawSchool(sim, s)}</dd></div>`).join('')}</dl>` : mute('Ninguna ciudad tiene una todavía. Se construyen al conocer la escritura.'))}
  ${sec(`Principios jurídicos (${hold.length})`, (hold.map((p) => fold('pr-' + p.id, p.name, BRANCHES[p.branch].toLowerCase(), `<p>${esc(p.desc)}</p><dl>${row('Rige desde', `año ${yearOf(lg.prin.find((q) => q.id === p.id)!.t)}, ${lg.prin.find((q) => q.id === p.id)!.how === 'divina' ? 'por tu voluntad' : 'por la enseñanza de sus escuelas'}`)}</dl><div class="acts">${btn('prin', { id: p.id, n: 0 }, 'Que deje de aplicarse')}</div>`)).join('') || mute('Los jueces no invocan ninguno.')) + mute(`Los principios no se votan: se afirman cuando las escuelas los enseñan. Las de este reino sostienen hasta ${room}.`)
    + fold('pr-mas', 'Otros principios', String(rest.length), rest.map((p) => `<div class="card"><b>${p.name}</b><small>${esc(p.desc)}${taught(k, p.id) > 0.02 ? ` Lo enseñan escuelas con ${pct(taught(k, p.id))} del peso.` : ''}</small><div class="acts">${btn('prin', { id: p.id, n: 1 }, 'Imponer')}</div></div>`).join('')))}
  ${sec('Costumbres con fuerza de ley', custom.length ? `<dl>${custom.map(([id, v]) => row(LAW[id].name, `rige en ciudades con el ${pct(v)} de la gente`)).join('')}</dl>` : mute('Ninguna práctica arraigó lo suficiente. Una costumbre rige donde la ley escrita calla.'))}
  ${sec('Precedentes', prec.length ? table(['Causa', 'Fallos', 'Condenas', 'Condenar es'], prec.slice(0, 10).map(([id, q]) => { const v = lean(k, id); return [CRIMES[id]?.name ?? esc(id), String(Math.round(q.n)), pct(q.g / q.n), v > 1 ? 'más fácil' : v < -1 ? 'más difícil' : 'igual']; })) + mute('Lo ya fallado inclina los juicios nuevos, más donde la doctrina respeta el precedente.') : mute('Todavía hay muy pocos fallos para marcar una línea.'))}
  ${sec('Todas las corrientes', CURRENTS.map((c) => fold('c-' + c.id, c.name, lg.jur[c.id] ? pct(lg.jur[c.id]) : '', currentBody(c.id))).join(''))}`;
}

// ------------------------------------------------- códigos y competencias
export function codesTab(sim: Sim, k: Kingdom): string {
  const lg = k.legal, setts = sim.livingSetts(k.id), months = Math.ceil(1 / codePace(sim, k)), lack = (b: Branch) => lg.laws.filter((l) => LAW[l.id].branch === b && l.id !== CODE_LAWS[b]).length;
  const code = (b: Branch) => {
    const c = lg.codes.find((q) => q.b === b), id = CODE_LAWS[b]!, loose = looseLaws(k, b), n = lack(b), tech = LAW[id].tech, no = seatOf(k, b) === 'ciudad' ? 'La rama la dicta cada ciudad: no hay código del reino.' : n < CODE_MIN ? `Hacen falta al menos ${CODE_MIN} leyes de la rama; hay ${n}.` : tech && !(tech in k.techs) ? 'El reino todavía no conoce lo necesario para redactarlo.' : '';
    if (!c) return fold('k-' + b, BRANCHES[b], n ? `${n} ${n === 1 ? 'ley suelta' : 'leyes sueltas'}` : 'sin leyes', no ? mute(no) : `<p>${esc(LAW[id].desc)}</p>${mute(`Redactarlo llevaría unos ${months} meses con los juristas de hoy.`)}<div class="acts">${btn('law', { op: 'sancion', id }, 'Codificar la rama')}</div>`);
    return fold('k-' + b, esc(c.name), c.done < 1 ? `se redacta, ${pct(c.done)}` : `coherencia ${Math.round(c.coh)}`, `${c.done < 1 ? bar('Redacción', c.done * 100) : bar('Coherencia', c.coh, 100, c.coh < 45)}<dl>${row('Rama', BRANCHES[b])}${row(c.done < 1 ? 'Se abrió' : 'Rige desde', `año ${yearOf(c.t)}${c.ed > 1 ? `, ${c.ed}.ª edición` : ''}`)}${c.by ? row('Dirige', who(sim, c.by)) : ''}${c.arts.length ? row('Reúne', esc(c.arts.map((a) => low(LAW[a].name)).join(', '))) : ''}${c.done >= 1 && loose.length ? row('Quedan fuera', esc(loose.map((a) => low(LAW[a].name)).join(', '))) : ''}</dl><div class="acts">${btn('code', { id: b }, c.done < 1 ? 'Terminarlo ahora' : 'Rehacerlo ahora')}${btn('law', { op: 'derogacion', id }, 'Volver a leyes sueltas')}</div>`);
  };
  const seat = (b: Branch) => { const now = seatOf(k, b), own = setts.filter((s) => localLaws(b).some((id) => s.city.fuero[id])).length; return `<div class="seat"><b>${BRANCHES[b]}</b><small>${lg.compFix.includes(b) ? 'La fijaste vos. ' : now !== REGIME[k.gov][b] ? 'Se apartó de lo propio del régimen. ' : ''}${own ? `${own} ${own === 1 ? 'ciudad tiene' : 'ciudades tienen'} normas propias.` : 'Ninguna ciudad tiene normas propias.'}</small><div class="sub">${(['reino', 'compartida', 'ciudad'] as Seat[]).map((v) => btn('seat', { id: b, n: v }, SEAT_NAMES[v], v === now)).join('')}</div></div>`; };
  return `${sec('Quién dicta las normas', `<p>Cada forma de gobierno reparte las ramas a su manera. Este reparto parte del que trae el régimen de ${GOVS[k.gov].label.toLowerCase()}. Con los años el reino puede ceder ramas o reclamarlas.</p>${(['reino', 'compartida', 'ciudad'] as Seat[]).map((v) => `<p class="mute"><b>${SEAT_NAMES[v]}.</b> ${SEAT_NOTES[v]}</p>`).join('')}${DELEGABLE.map(seat).join('')}${mute('El derecho constitucional, el administrativo y el de guerra son siempre del reino.')}`)}
  ${sec('Códigos', `<p>Un código reúne las leyes de una rama: pesan casi la mitad, los juicios son más rápidos y parejos, y cuesta más derogarlas. Cada reforma lo desgasta.</p>${(Object.keys(CODE_LAWS) as Branch[]).map(code).join('')}`)}`;
}

// ------------------------------------------------------ economía y trabajo
const fact = (id: string, v: number): string => (id === 'owe' ? `${Math.round(v)} %` : ['wage', 'un', 'gini'].includes(id) ? pct(v) : ['stock', 'price', 'pc', 'cap'].includes(id) ? n2(v) : Math.round(v).toLocaleString('es-AR'));
export function economyTab(sim: Sim, k: Kingdom, ui: LawUi): Record<'indicadores' | 'rumbo' | 'jornales', string> {
  const lg = k.legal, now = gauge(sim, k), all = CATALOG.filter((d) => d.slot === 'rumbo' || d.id.startsWith('ec_')), cur = all.find((d) => lg.laws.some((l) => l.id === d.id && !l.off)), p = lg.plan, setts = sim.livingSetts(k.id), rules = lg.laws.filter((l) => !l.off && LAW[l.id].branch === 'laboral');
  return { indicadores: realmEconomy(sim, k),
  rumbo: `${sec('Rumbo económico', (cur ? `<p><b>${cur.name}.</b> ${esc(cur.desc)}</p>` : '<p>El reino no sigue ninguna política económica: cada pueblo se arregla con lo suyo.</p>')
    + (p ? table(['', `Al empezar, año ${yearOf(p.t)}`, 'Hoy'], POLICY_FACTS.map(([id, n]) => [n, id in p.base ? fact(id, p.base[id]) : '—', fact(id, now[id])])) : table(['', 'Hoy'], POLICY_FACTS.map(([id, n]) => [n, fact(id, now[id])]))) + mute('El salario real dice cuánto de lo que cuesta vivir un año paga un jornal. El precio normal es 1.'))}
  ${sec('Cambiar el rumbo', `<div class="sub" role="group" aria-label="Cómo intervenir">${btn('lui', { id: 'mode:impulsar' }, 'Impulsar', ui.mode === 'impulsar')}${btn('lui', { id: 'mode:imponer' }, 'Imponer', ui.mode === 'imponer')}</div>${mute(ui.mode === 'impulsar' ? 'Entra como proyecto y se vota.' : 'Rige en el acto, sin votación.')}` + all.map((d) => { const on = d === cur, tech = d.tech && !(d.tech in k.techs); return fold('e-' + d.id, d.name, on ? 'vigente' : tech ? 'falta saber' : '', `<p>${esc(d.desc)}</p>${sheet(d.id)}<div class="acts">${on ? btn('law', { op: 'derogacion', id: d.id }, 'Abandonarla') : tech ? '' : btn('law', { op: 'sancion', id: d.id }, 'Adoptarla')}</div>${tech ? mute('El reino todavía no tiene los conocimientos que pide.') : ''}`); }).join(''))}`,
  jornales: `${sec('Trabajo en cada pueblo', table(['Pueblo', 'Jornada', 'Cansancio', 'Salario real', 'Deben', 'Descontento'], setts.map((s) => [settLink(sim, s.id), `${n1(s.work.hours)} h`, String(Math.round(s.work.tired)), pct(s.work.wage), pct(s.work.owe), s.work.strike > sim.tick ? '<span class="warn">en huelga</span>' : String(Math.round(s.work.anger))])))}
  ${sec('Leyes del trabajo', (rules.length ? `<dl>${rules.map((l) => row(LAW[l.id].name, `${shown(LAW[l.id], l.p)}`)).join('')}</dl>` : mute('El reino no dictó ninguna.')) + mute(`Lo que dice la ley del trabajo se cumple en un ${pct(reach(k))}.`) + `<div class="acts">${btn('part', { id: 'normas' }, 'Ver y cambiar leyes')}</div>`)}` };
}

// ----------------------------------------------------------------- ciudad
/** Condiciones de trabajo de un pueblo, con lo que cada una le hace a la producción. */
export function labourBox(sim: Sim, s: Settlement): string {
  const w = s.work, k = sim.king(s.kingdom); if (!k) return ''; const m = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p)), effect = m.length ? m.reduce((a, p) => a + (1 + (w.hours - 10) * 0.03) * 1.03 * (1 - Math.max(0, p.tire - 30) / 150) * (1 - Math.min(0.12, Math.max(0, p.tab) * 0.025)), 0) / m.length : 1;
  return sec('Condiciones de trabajo', (w.strike > sim.tick ? `<p class="warn">Los oficios están en huelga por ${w.strike - sim.tick} días más.</p>` : '') + bar('Condiciones', w.cond, 100, w.cond < 40) + bar('Cansancio', w.tired, 100, w.tired > 45) + bar('Seguridad', w.safe, 100, w.safe < 30) + bar('Descontento', w.anger, 100, w.anger > 55)
    + `<dl>${row('Jornada', `${n1(w.hours)} horas`)}${row('Rinde', `${pct(effect)} de lo normal por jornada, cansancio y deudas`)}${row('Salario real', `${pct(w.wage)} de lo que cuesta vivir`)}${row('Deben comida', w.fiado ? `${pct(w.owe)} de los adultos, ${Math.round(w.tab)} de grano en total` : 'nadie: la despensa es de todos')}${row('Compran', `${pct(w.spend)} de lo normal en ropa, pan y herramientas`)}${row('Accidentes', `${w.hurt} este año, ${w.hurt0} el anterior`)}${w.strikes ? row('Huelgas', `${w.strikes}; la última, en el año ${yearOf(w.last)}`) : ''}</dl>`);
}
/** Derecho propio de la ciudad: corriente, costumbres y qué ramas puede dictar. */
export function cityJuris(sim: Sim, s: Settlement, k: Kingdom): string {
  const c = CURRENT[s.juris], use = [...s.usage].sort((a, b) => b.v - a.v), more = usable().filter((id) => !s.city.rooted.includes(id) && !hasIn(sim, s, id));
  return sec('Pensamiento jurídico', c ? `<p><b>${c.name}.</b> ${esc(c.desc)}</p><dl>${row('Empuja', esc(pulls(c.id, 1)))}</dl>` : mute('Sin escuela de derecho con juristas, la ciudad no sigue ninguna corriente.'))
    + sec('Costumbres', (use.map((u) => { const on = s.city.rooted.includes(u.id); return fold('h-' + u.id, LAW[u.id].name + badge(u.id), on ? 'rige' : `${Math.round(u.v)} de ${ROOTED}`, `<p>${esc(LAW[u.id].desc)}</p>${bar('Arraigo', u.v)}<dl>${row('Se practica', `desde el año ${yearOf(u.t)}`)}${row('Efecto', on ? (under(sim, s)?.legal.laws.some((l) => l.id === u.id) ? 'vale como ley en la ciudad' : 'una norma escrita dice otra cosa y manda esa') : 'todavía no obliga a nadie')}</dl><div class="acts">${on ? '' : btn('usage', { id: u.id, n: 100 }, 'Arraigarla')}${btn('usage', { id: u.id, n: 0 }, 'Borrarla')}</div>`); }).join('') || mute('Nada se repite lo bastante como para ser costumbre.')) + fold('h-mas', 'Dar una costumbre', String(more.length), `<div class="acts">${more.map((id) => btn('usage', { id, n: 100 }, LAW[id].name)).join('')}</div>`))
    + sec('Qué puede legislar', `<dl>${DELEGABLE.map((b) => row(BRANCHES[b], { reino: 'sólo el reino', compartida: s.city.auto >= 45 ? 'el reino, y la ciudad puede apartarse' : 'el reino; con autonomía 45 podría apartarse', ciudad: 'la ciudad' }[seatOf(k, b)] + (codeOf(k, b) ? ', con código del reino' : ''))).join('')}</dl>`);
}
