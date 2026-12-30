import { yearOf } from '../core/calendar';
import { fullName } from '../entities/life';
import { heirsOf } from '../law/family';
import { ruleOf } from '../law/constitution';
import { LAW } from '../law/catalog';
import { FACTION_NAMES } from '../law/catalog';
import { BANDS, STRATA, called, classTie, flows, portraits, rightsOf, tierOf } from '../society/classes';
import { dynastyYears, pretenders } from '../society/dynasty';
import { bloodOf, houseOf, living, realmOf, standing, tieWord } from '../society/houses';
import { kidsOf, kindred, type Tie } from '../society/kin';
import type { HouseOp } from '../society/orders';
import type { Sim } from '../sim/sim';
import type { House, Kingdom, Person } from '../sim/state';
import { bar, esc, lineChart, link, row, sec, tile, tiles } from './html';
import { ico } from './icons';
import { hero, kingLink, settLink, who } from './inspector';

/** Casas, árboles familiares, clases sociales y sucesión. Sólo lee el estado: los cambios salen como órdenes `casa`. */
const fcap = (s: string) => s[0].toUpperCase() + s.slice(1);
const mute = (s: string) => `<p class="mute">${s}</p>`, n1 = (v: number) => (Math.abs(v) >= 10 ? Math.round(v).toLocaleString('es-AR') : v.toFixed(1).replace('.', ',')), pct = (v: number) => `${Math.round(v * 100)}%`;
export const houseLink = (sim: Sim, id: number | undefined, none = 'ninguna') => { const h = houseOf(sim, id); return h ? link('casa', h.id, h.name + (h.dead ? ' †' : '')) : none; };
const act = (op: HouseOp, id: number, text: string, icon = '', n?: number) => `<button data-act="casa" data-id="${id}" data-op="${op}"${n === undefined ? '' : ` data-n="${n}"`}>${icon ? ico(icon) : ''}${esc(text)}</button>`;
const pick = (op: HouseOp, id: number, label: string, l: [number, string][]) => (l.length ? `<label class="kv"><dt>${esc(label)}</dt><dd><select data-casa="${op}" data-id="${id}"><option value="">Elegir</option>${l.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></dd></label>` : '');
const some = (l: string[], max = 8) => l.slice(0, max).join(', ') + (l.length > max ? ` y ${l.length - max} más` : '');

/** Árbol de una casa, de quien la fundó hacia abajo. Quien ya no figura en los registros corta la rama: lo que sigue se muestra como rama suelta. */
function tree(sim: Sim, h: House): string {
  const all = new Map<number, Person>(); for (const p of sim.st.people) if (p.house === h.id) all.set(p.id, p); for (const p of sim.graves.values()) if (p.house === h.id) all.set(p.id, p);
  const seen = new Set<number>(); let left = 160;
  const node = (p: Person, deep: number): string => {
    if (seen.has(p.id) || left-- <= 0) return ''; seen.add(p.id); const mate = sim.anyone(p.spouse || p.wives[0]), kids = kidsOf(sim, p).filter((q) => q.house === h.id).sort((a, b) => a.born - b.born), sub = kids.map((q) => node(q, deep + 1)).join(''), line = `${h.head === p.id ? ico('coronar') : ''}<span class="${p.dead ? 'mute' : ''}">${who(sim, p.id)}</span> <small>${yearOf(p.born) > 0 ? yearOf(p.born) : 'antes del año 1'}${p.dead ? `–${yearOf(p.dead)}` : ''}${p.traits.includes('adoptado') ? ', por adopción' : ''}${mate ? `, con ${who(sim, mate.id)}` : ''}</small>`;
    return `<li>${sub ? `<details data-key="ar-${p.id}"${deep < 3 ? ' open' : ''}><summary>${line}</summary><ul>${sub}</ul></details>` : `<div class="leaf">${line}</div>`}</li>`;
  };
  const first = all.get(h.founder), roots = [...all.values()].filter((p) => p !== first && !all.has(p.mother) && !all.has(p.father)).sort((a, b) => a.born - b.born); let html = first ? node(first, 0) : ''; for (const p of roots) html += node(p, 1);
  return `<ul class="org tree"><li><ul>${html}</ul></li></ul>${left <= 0 ? mute(`El árbol completo tiene ${all.size} personas; se muestran las primeras ramas.`) : ''}`;
}
export function houseSheet(sim: Sim, id: number): string {
  const h = houseOf(sim, id); if (!h) return '<p>Nadie recuerda esa casa.</p>'; const l = bloodOf(sim, h), k = realmOf(sim, h), adults = l.filter((p) => sim.adult(p)), rel = Object.entries(h.rel).map(([i, v]) => [houseOf(sim, +i), v] as const).filter(([o]) => o && !o.dead).sort((a, b) => b[1] - a[1]), others = living(sim).filter((o) => o !== h && o.sp === h.sp).sort((a, b) => b.prest - a.prest).slice(0, 30).map((o) => [o.id, o.name] as [number, string]);
  const reigns = sim.st.kingdoms.flatMap((q) => q.rulers.filter((r) => r.h === h.id).map((r) => [q, r] as const)), claims = sim.livingKings().flatMap((q) => q.claims.filter((c) => c.h === h.id).map((c) => [q, c] as const)), branches = sim.st.houses.filter((o) => o.parent === h.id), noble = l.filter((p) => p.civ === 2).length;
  return `${hero(ico('familia', 'xl'), `${fcap(standing(h))}, desde el año ${yearOf(h.born)}`, esc(fcap(h.name)), h.dead ? `Se extinguió en el año ${yearOf(h.dead)}.` : `${k ? `En ${kingLink(k)}` : 'Sin reino'}${k?.house === h.id ? `. <b>Reina desde hace ${dynastyYears(sim, k)} años.</b>` : '.'}`)}
  ${tiles(tile('personas', 'Miembros vivos', l.length), tile('reinos', 'Prestigio', Math.round(h.prest)), tile('oro', 'Arcas, en oro', n1(h.gold)), tile('comercio', 'Bienes, en grano', n1(h.wealth)), tile('fertilidad', 'Parcelas', h.land))}
  ${bar('Prestigio', h.prest)}<dl>${row('Fundó', who(sim, h.founder))}${h.dead ? '' : row('Encabeza', who(sim, h.head, 'nadie'))}${h.dead ? '' : row('Residencia', settLink(sim, h.seat))}${h.parent ? row('Rama de', houseLink(sim, h.parent, 'una casa olvidada')) : ''}${branches.length ? row('Sus ramas', some(branches.map((o) => houseLink(sim, o.id)))) : ''}${noble ? row('Con rango noble', String(noble)) : ''}${row('Mayor prestigio', String(Math.round(h.peak)))}${h.low && !h.dead ? row('Hoy', '<span class="warn">en decadencia</span>') : ''}</dl>
  ${sec('Árbol familiar', tree(sim, h))}
  ${sec('Trato con otras casas', rel.map(([o, v]) => `<div class="kv"><dt>${fcap(tieWord(v))}</dt><dd>${houseLink(sim, o!.id)} <span class="mute">${v > 0 ? '+' : ''}${Math.round(v)}</span></dd></div>`).join('') || (h.dead ? '' : mute('Todavía no tiene lazos ni rencores con otras casas.')))}
  ${sec('Derechos al trono', claims.map(([q, c]) => `<div class="kv"><dt>${who(sim, c.p)}</dt><dd>${kingLink(q)}: ${esc(c.why)}. Fuerza ${Math.round(c.v)}.</dd></div>`).join(''))}
  ${sec('Quienes reinaron', reigns.length ? `<ol class="bio">${reigns.reverse().map(([q, r]) => `<li><time>${yearOf(r.from)}</time>${who(sim, r.id)}, ${kingLink(q)}</li>`).join('')}</ol>` : '')}
  ${h.dead ? '' : sec('Intervenir', `${pick('jefe', h.id, 'Poner al frente', adults.filter((p) => p.id !== h.head).slice(0, 40).map((p) => [p.id, fullName(p)]))}${pick('acercar', h.id, 'Acercar a', others)}${pick('enfrentar', h.id, 'Enfrentar con', others)}<label class="kv"><dt>Nombre</dt><dd><input type="text" maxlength="40" value="${esc(h.name)}" data-casa="nombre" data-id="${h.id}" aria-label="Nombre de la casa"></dd></label>`)}
  ${sec('Historia de la casa', `<ol class="bio">${[...h.log].reverse().map((e) => `<li><time>${yearOf(e.t)}</time>${esc(e.s)}</li>`).join('')}</ol>`)}`;
}
export function housesPanel(sim: Sim): string {
  const l = living(sim).sort((a, b) => b.prest - a.prest), gone = sim.st.houses.filter((h) => h.dead).sort((a, b) => b.reigns - a.reigns || b.peak - a.peak), pairs = l.flatMap((a) => Object.entries(a.rel).filter(([i, v]) => +i > a.id && Math.abs(v) >= 45).map(([i, v]) => [a, houseOf(sim, +i), v] as const)).filter(([, b]) => b && !b.dead), feuds = pairs.filter(([, , v]) => v < 0);
  const card = (h: House) => `<div class="card"><div>${houseLink(sim, h.id)}<span>${Math.round(h.prest)}</span></div><small>${fcap(standing(h))}. ${h.n} ${h.n === 1 ? 'miembro' : 'miembros'}, encabeza ${who(sim, h.head, 'nadie')}${realmOf(sim, h)?.house === h.id ? ', <b>casa reinante</b>' : ''}${h.low ? ', <span class="warn">en decadencia</span>' : ''}.</small></div>`;
  return tiles(tile('familia', 'Casas vivas', l.length), tile('reinos', 'Reinan', l.filter((h) => realmOf(sim, h)?.house === h.id).length), tile('alianza', 'Alianzas', pairs.length - feuds.length), tile('conflictos', 'Enemistades', feuds.length), tile('cronica', 'Extinguidas', gone.length))
    + (l.length ? sim.livingKings().map((k) => { const m = l.filter((h) => realmOf(sim, h) === k); return sec(k.name, m.length ? `<div class="deck">${m.map(card).join('')}</div>` : ''); }).join('') : sec('Casas', mute('Todavía ninguna familia se distingue del resto. Las casas nacen con la fortuna, los cargos, la fama o la sangre de quien gobierna.')))
    + sec('Lazos y rencores', pairs.map(([a, b, v]) => `<div class="kv"><dt>${fcap(tieWord(v))}</dt><dd>${houseLink(sim, a.id)} y ${houseLink(sim, b!.id)}</dd></div>`).join('')) + sec('Casas extinguidas', gone.length ? `<ul class="plain">${gone.slice(0, 24).map((h) => `<li>${houseLink(sim, h.id)} <span class="mute">${yearOf(h.born)}–${yearOf(h.dead)}${h.reigns ? ', llegó a reinar' : ''}</span></li>`).join('')}</ul>` : '');
}

/** Quién seguiría si el trono quedara vacante hoy, y quiénes lo reclaman. */
export function succession(sim: Sim, k: Kingdom): string {
  const h = houseOf(sim, k.house), r = sim.person(k.ruler), l = r ? pretenders(sim, k, r, []).slice(0, 5) : [], hered = ruleOf(k) === 'hered';
  return sec('Sucesión y dinastía', `<dl>${row('Casa reinante', h ? `${houseLink(sim, h.id)}, desde hace ${dynastyYears(sim, k)} años` : 'ninguna: el mando no es de una familia')}</dl>${hered && l.length ? `<h4>Quienes tendrían más derecho si el trono quedara vacante</h4>${l.map((c) => `<div class="kv"><dt>Derecho ${Math.round(c.v)}</dt><dd>${who(sim, c.p.id)}: ${esc(c.why)}.</dd></div>`).join('')}` : ''}${k.claims.length ? `<h4>Reclaman el trono</h4>${[...k.claims].sort((a, b) => b.v - a.v).map((c) => `<div class="kv"><dt>Fuerza ${Math.round(c.v)}</dt><dd>${who(sim, c.p)}${c.h ? `, ${houseLink(sim, c.h)}` : ''}: ${esc(c.why)}.</dd></div>`).join('')}` : hered ? mute('Nadie discute hoy el trono.') : ''}`);
}
/** La sociedad de un reino, por secciones. */
export function societyTab(sim: Sim, k: Kingdom): Record<'clases' | 'ascenso' | 'casas', string> {
  const c = k.soc, P = portraits(sim, k).sort((a, b) => tierOf(b.c) - tierOf(a.c) || b.n - a.n), F = flows(sim, k), total = F.flat().reduce((a, b) => a + b, 0), houses = living(sim).filter((h) => realmOf(sim, h) === k).sort((a, b) => b.prest - a.prest);
  const fold = (q: (typeof P)[number]) => { const s = STRATA[q.c], f = k.legal.fac.find((o) => o.k === s.fac), r = rightsOf(k, q.c), ties = k.legal.fac.filter((o) => o.n && o.k !== s.fac).map((o) => [o.k, classTie(k, s.fac, o.k)] as const).filter(([, v]) => Math.abs(v) >= 25).sort((a, b) => b[1] - a[1]), good = ties.filter(([, v]) => v > 0), bad = ties.filter(([, v]) => v < 0).reverse();
    return `<details class="fold" data-key="es-${q.c}"><summary>${esc(called(sim, k, q.c))}<span>${q.n} · ${pct(q.share)}</span></summary><p>${s.what}</p>${bar('Ánimo', q.happy, 100, q.happy < 35)}${bar('Lealtad', q.loyal, 100, q.loyal < 35)}${bar('Instrucción', q.lore)}<dl>${row('Bienes de cada quien', `${n1(q.wealth)} de grano`)}${row('Ingreso', `${n1(q.pay)} de grano`)}${row('Tierra', `${pct(q.land)} de las parcelas con dueño`)}${row('Techo y comida', `${pct(q.homes)} tiene casa, ${pct(q.hungry)} pasa hambre`)}${q.jobs.length ? row('Oficios', q.jobs.map(([j, n]) => `${j} (${n})`).join(', ')) : ''}${row('Fama media', String(Math.round(q.fame)))}${r.can.length ? row('Puede', fcap(r.can.join(', '))) : ''}${r.must.length ? row('Debe', fcap(r.must.join(', '))) : ''}${f ? row('Influencia', `${pct(f.infl)} como parte de «${FACTION_NAMES[s.fac]}»`) : ''}${f && LAW[f.want] ? row('Le interesa', esc(LAW[f.want].name)) : ''}${good.length ? row('Se entiende con', good.map(([o]) => FACTION_NAMES[o]).join(', ')) : ''}${bad.length ? row('Choca con', bad.map(([o]) => FACTION_NAMES[o]).join(', ')) : ''}${q.top ? row('Quien más se destaca', who(sim, q.top)) : ''}</dl></details>`; };
  const cell = (n: number, i: number, j: number, all: number) => `<td class="${n ? (i === j ? 'self' : j > i ? 'good' : 'bad') : ''}">${n ? pct(n / all) : '–'}</td>`;
  return { clases: `${tiles(tile('reinos', 'Subieron más que su familia', pct(c.up)), tile('conflictos', 'Bajaron', pct(c.down)), tile('datos', 'Desigualdad', Math.round(k.legal.gini * 100), k.legal.gini > 0.6), tile('fuego', 'Tensión social', Math.round(c.heat), c.heat > 45), tile('familia', 'Casas', houses.length))}
  ${c.shut > sim.tick ? `<p class="warn">El comercio está cerrado en protesta por ${c.shut - sim.tick} días más.</p>` : ''}
  ${sec('Clases sociales', P.map(fold).join('') || mute('El primer censo se hace al terminar el año.'))}`,
  ascenso: `${sec('De qué familia vino cada quien', total > 5 ? `<table class="matrix"><thead><tr><th>Su familia estaba</th>${BANDS.map(([n]) => `<th>${n}</th>`).join('')}</tr></thead><tbody>${F.map((r, i) => { const s = r.reduce((a, b) => a + b, 0); return `<tr><th>${BANDS[i][0]} <small>${s}</small></th>${r.map((n, j) => cell(n, i, j, s || 1)).join('')}</tr>`; }).join('')}</tbody></table>${mute('Cada fila reparte a quienes nacieron en ese nivel según dónde están hoy.')}` : mute('Hace falta que crezca una generación para poder comparar.'))}
  ${c.hist.length > 1 ? sec('Subieron de nivel, en %', lineChart(c.hist.map((q) => [q[0], q[1]]), 'Subieron de nivel')) + sec('Desigualdad a lo largo del tiempo', lineChart(c.hist.map((q) => [q[0], q[3]]), 'Desigualdad')) : ''}
  ${sec('Últimos cambios de fortuna', [...c.moves].reverse().slice(0, 14).map((m) => `<div class="kv"><dt>Año ${yearOf(m.t)}</dt><dd>${who(sim, m.p)}: de ${esc(called(sim, k, m.a).toLowerCase())} a ${esc(called(sim, k, m.b).toLowerCase())}; ${esc(m.why)}.</dd></div>`).join(''))}`,
  casas: `${succession(sim, k)}${sec('Casas del reino', houses.map((h) => `<div class="kv"><dt>Prestigio ${Math.round(h.prest)}</dt><dd>${houseLink(sim, h.id)}</dd></div>`).join('') || mute('Ninguna familia se distingue todavía.'))}` };
}

const TIES: [Tie, string][] = [['abuelos', 'Abuelos'], ['nietos', 'Nietos'], ['tios', 'Tíos'], ['sobrinos', 'Sobrinos'], ['primos', 'Primos'], ['suegros', 'Suegros'], ['cunados', 'Cuñados'], ['yernos', 'Yernos y nueras']];
/** Linaje, clase y parentela en la ficha de una persona. */
export function kinBox(sim: Sim, p: Person): string {
  const h = houseOf(sim, p.house), k = sim.kingOf(p), K = kindred(sim, p), s = sim.sett(p.set), heirs = p.dead || p.master ? [] : heirsOf(sim, p, s), claims = sim.livingKings().filter((q) => q.claims.some((c) => c.p === p.id)), adult = !p.dead && sim.adult(p) && !p.master;
  return `<dl>${row('Casa', `${houseLink(sim, p.house)}${h?.head === p.id ? ', la encabeza' : ''}`)}${p.cls >= 0 ? row('Clase', esc(called(sim, k, p.cls))) : ''}${p.orig >= 0 ? row('Su familia era', `${esc(called(sim, k, p.orig))}${p.cls >= 0 ? (tierOf(p.cls) > tierOf(p.orig) ? ': subió' : tierOf(p.cls) < tierOf(p.orig) ? ': bajó' : '') : ''}`) : ''}${p.tutor ? row('Tutor', who(sim, p.tutor)) : ''}${claims.length ? row('Reclama', claims.map((q) => kingLink(q)).join(', ')) : ''}${heirs.length ? row('Heredarían', some(heirs.map(([q, v]) => `${who(sim, q.id)} (${pct(v)})`))) : ''}</dl>${adult ? `<div class="acts">${h?.head === p.id ? '' : act('fundar', p.id, h ? 'Fundar una rama' : 'Fundar una casa', 'familia')}${k && k.ruler !== p.id && k.house ? act('reclamar', p.id, 'Reclamar el trono', 'coronar') : ''}</div>` : ''}${sec('Parentela', TIES.filter(([t]) => K[t].length).map(([t, n]) => row(`${n} (${K[t].length})`, some(K[t].map((q) => who(sim, q.id))))).join(''))}`;
}
