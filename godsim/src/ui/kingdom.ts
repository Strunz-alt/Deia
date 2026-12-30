import { reserveOf } from '../law/reserves';
import { yearOf } from '../core/calendar';
import { treatyLock, type Treaty } from '../divine/realm';
import { SPECIES } from '../entities/species';
import { GOVS } from '../politics/kingdom';
import { TECH_BY_ID } from '../politics/tech';
import type { Sim } from '../sim/sim';
import type { Kingdom } from '../sim/state';
import { chain } from './army';
import { cultLink } from './culture';
import { kingRow } from './faith';
import { bare, placeIn, sheetBody, tabHead, toPart, type Part, type Places } from './fold';
import { advisers } from './guilds';
import { bar, esc, lineChart, link, row, tile, tiles } from './html';
import { crest, ico } from './icons';
import { hero, kingLink, relg, settLink, who } from './inspector';
import { economyTab } from './juris';
import { government, history, justice, lawTab, taxes, type LawUi } from './law';
import { realmChart } from './orgchart';
import { realmRanks } from './ranks';
import { societyTab } from './society';

/** Ficha de un reino en seis solapas con secciones plegables. Sólo lee el estado. */
export type KingTab = 'resumen' | 'gobierno' | 'leyes' | 'sociedad' | 'economia' | 'ejercito';
export const KTABS: [KingTab, string, string][] = [['resumen', 'Resumen', 'reinos'], ['gobierno', 'Gobierno', 'normas'], ['leyes', 'Leyes', 'carta'], ['sociedad', 'Sociedad y justicia', 'familia'], ['economia', 'Economía', 'oro'], ['ejercito', 'Ejército', 'general']];
/** Secciones de cada solapa, en el orden en que se leen. En Leyes no se pliegan: se elige una con el selector de adentro. */
export const KPARTS: Record<KingTab, readonly string[]> = {
  resumen: ['estado', 'ciudades', 'relaciones', 'guerras', 'historia', 'gobernantes', 'habitantes', 'tecnicas'], gobierno: ['regimen', 'bandos', 'consejeros', 'provincias', 'cuerpos', 'rangos', 'cambiar'], leyes: ['normas', 'codigos', 'doctrina', 'pensamiento'],
  sociedad: ['clases', 'casas', 'ascenso', 'juicios', 'delitos'], economia: ['indicadores', 'rumbo', 'presupuesto', 'impuestos', 'deuda', 'jornales', 'morosos'], ejercito: ['tropa', 'huestes', 'cadena', 'estadomayor', 'cuartel'],
};
/** Las catorce solapas de antes y dónde quedó cada una. */
export const KPLACES: Places<KingTab> = {
  resumen: ['resumen', 'estado'], instituciones: ['gobierno', 'cuerpos'], jerarquia: ['gobierno', 'rangos'], gobierno: ['gobierno', 'regimen'], leyes: ['leyes', 'normas'], doctrina: ['leyes', 'doctrina'], codigos: ['leyes', 'codigos'], economia: ['economia', 'indicadores'],
  justicia: ['sociedad', 'juicios'], ejercito: ['ejercito', 'tropa'], tributos: ['economia', 'impuestos'], historia: ['resumen', 'historia'], pensamiento: ['leyes', 'pensamiento'], sociedad: ['sociedad', 'clases'],
};
export const placeKing = (id: string): readonly [KingTab, string] => placeIn(KPLACES, KPARTS, id, 'resumen');
const many = (n: number, a: string, b: string) => `${n} ${n === 1 ? a : b}`;

export function kingdom(sim: Sim, k: Kingdom, ui: LawUi, brief = false): string {
  const setts = sim.livingSetts(k.id).sort((a, b) => b.pop - a.pop);
  const r0 = sim.person(k.ruler), head = hero(crest(k, 'xl'), `${GOVS[k.gov].label}, desde el año ${yearOf(k.founded)}`, esc(k.name), k.dead ? `Desapareció en el año ${yearOf(k.dead)}. Llegó a tener ${k.peak} habitantes.` : r0 ? `${esc(r0.title || 'Gobierna')}: ${who(sim, r0.id)}` : 'Nadie lo gobierna.') + (k.dead ? '' : tiles(tile('poblacion', 'Habitantes', k.pop), tile('ciudades', setts.length === 1 ? 'Ciudad' : 'Ciudades', setts.length), tile('general', 'Soldados', setts.reduce((a, s) => a + sim.mem(s.id).filter((p) => !p.dead && p.job === 'soldado').length, 0)), ((q) => tile('oro', 'Reservas en grano', Math.round(q.all), q.months >= 0 && q.months < 2))(reserveOf(sim, k)), tile('tecnica', 'Saberes', Object.keys(k.techs).length), tile('reinos', 'Legitimidad', Math.round(k.legit), k.legit < 35)));
  if (k.dead) return `${head}${sheetBody(summary(sim, k, ui), '')}`;
  const top = `${head}${tabHead(KTABS, ui.tab, 'Secciones del reino')}`; if (ui.tab === 'leyes') return top + lawTab(sim, k, ui);
  const l: Record<Exclude<KingTab, 'leyes'>, () => Part[]> = { resumen: () => summary(sim, k, ui), gobierno: () => rule(sim, k, ui), sociedad: () => society(sim, k, ui), economia: () => economy(sim, k, ui), ejercito: () => army(sim, k) };
  return top + sheetBody(l[ui.tab](), KPARTS[ui.tab][0], brief);
}

function summary(sim: Sim, k: Kingdom, ui: LawUi): Part[] {
  const setts = sim.livingSetts(k.id).sort((a, b) => b.pop - a.pop), rels = Object.entries(k.rel).map(([id, r]) => ({ o: sim.king(+id), r })).filter((q) => q.o && !q.o.dead && q.r.met), wars = sim.st.wars.filter((w) => w.a.includes(k.id) || w.d.includes(k.id)).reverse(), open = wars.filter((w) => !w.end).length, out = sim.st.armies.filter((a) => a.kingdom === k.id).length;
  return [
    { id: 'estado', title: 'Cómo está', icon: 'animo', open: true, body: `<dl>${row('Capital', settLink(sim, k.capital))}${row('Cultura', cultLink(sim, k.culture))}${row('Culto oficial', relg(sim, k.religion))}${k.dead ? '' : kingRow(sim, k)}${row('Especie', SPECIES[k.sp].plural)}${k.army ? row('En campaña', many(k.army, 'persona', 'personas')) : ''}${k.overlord ? row('Vasallo de', kingLink(sim.king(k.overlord))) : ''}${k.tributeTo ? row('Tributa a', kingLink(sim.king(k.tributeTo))) : ''}</dl>${k.dead ? '' : government(sim, k).marcha + bar('Hartazgo bélico', Math.min(100, k.exhaustion), 100, k.exhaustion > 50)}<div class="acts">${k.dead ? '' : '<button data-act="flag">Cambiar bandera y color</button>'}<button data-act="nw" data-id="book:r:${k.id}">Libros de su historia</button></div>` },
    { id: 'ciudades', title: 'Ciudades', icon: 'ciudades', open: true, note: String(setts.length), body: setts.map((s) => `<div class="kv"><dt>${settLink(sim, s.id)}</dt><dd>${s.pop} hab. · lealtad ${Math.round(s.loyalty)}</dd></div>`).join('') },
    { id: 'relaciones', title: 'Relaciones', icon: 'alianza', open: true, note: many(rels.length, 'reino', 'reinos'), body: k.dead ? '' : rels.map(({ o, r }) => { const war = sim.atWar(k.id, o!.id), acts = ([[war ? 'paz' : 'guerra', war ? 'Paz' : 'Guerra'], [r.ally ? 'romper' : 'alianza', r.ally ? 'Romper' : 'Aliar'], [o!.overlord === k.id ? 'liberar' : 'vasallo', o!.overlord === k.id ? 'Liberar' : 'Vasallo'], ['comercio', 'Comercio'], ['amistad', 'Acercar'], ['rencor', 'Enemistar']] as [Treaty, string][]).map(([op, t]) => (op === 'liberar' ? [op, t, o!.id, 0] : [op, t, k.id, o!.id]) as [Treaty, string, number, number]).filter(([op, , a, b]) => !treatyLock(sim, op, sim.king(a), sim.king(b))); return `<div class="rel"><div>${crest(o!, 'sm')}${link('reino', o!.id, o!.name)}<small>${war ? '<b class="warn">en guerra</b>' : k.overlord === o!.id ? 'es su señor' : o!.overlord === k.id ? 'es su vasallo' : r.ally ? 'alianza' : r.trade ? 'pacto comercial' : r.op < -25 ? 'hostilidad' : 'trato distante'}</small></div><i class="opinion" title="Opinión: ${Math.round(r.op)}"><b style="${r.op < 0 ? `right:50%;width:${-r.op / 2}%;background:var(--bad)` : `left:50%;width:${r.op / 2}%`}"></b></i><div class="icons">${acts.map(([op, t, a, b]) => `<button data-act="pact" data-id="${op}" data-a="${a}" data-b="${b}" >${ico(op)}${t}</button>`).join('')}</div></div>`; }).join('') || '<p class="mute">Todavía no conoce a otros reinos.</p>' },
    { id: 'guerras', title: 'Guerras', icon: 'guerras', open: !!open, note: open ? '<b class="warn">en guerra</b>' : many(wars.length, 'guerra pasada', 'guerras pasadas'), body: (out && !k.dead ? `<p>${toPart('huestes', many(out, 'hueste en campaña', 'huestes en campaña'))}.</p>` : '') + wars.slice(0, 12).map((w) => `<div class="kv"><dt>${yearOf(w.start)}–${w.end ? yearOf(w.end) : 'hoy'}</dt><dd>${esc(w.name)}. ${esc(w.result || `Causa: ${w.cause}.`)} ${w.lossA + w.lossD} ${w.lossA + w.lossD === 1 ? 'caído' : 'caídos'}.</dd></div>`).join('') },
    { id: 'historia', title: 'Historia del reino', icon: 'cronica', body: history(k, ui) }, { id: 'gobernantes', title: 'Quienes gobernaron', icon: 'corona', note: String(k.rulers.length), body: `<ol class="bio">${[...k.rulers].reverse().map((r) => `<li><time>${yearOf(r.from)}</time>${who(sim, r.id)}${r.to ? ` hasta ${yearOf(r.to)}` : ''}</li>`).join('')}</ol>` },
    { id: 'habitantes', title: 'Población a lo largo del tiempo', icon: 'poblacion', body: lineChart(k.stats.map((s) => [s[0], s[1]]), 'Población') }, { id: 'tecnicas', title: 'Saberes', icon: 'tecnica', body: `<p class="tags">${Object.keys(k.techs).map((t) => `<b title="${esc(TECH_BY_ID[t]?.effect)}">${esc(TECH_BY_ID[t]?.name)}</b>`).join('')}</p>` },
  ];
}
function rule(sim: Sim, k: Kingdom, ui: LawUi): Part[] {
  const g = government(sim, k);
  return [
    { id: 'regimen', title: `Régimen: ${GOVS[k.gov].label.toLowerCase()}`, icon: 'normas', open: true, body: g.regimen }, { id: 'bandos', title: 'Bandos', icon: 'familia', open: true, body: g.bandos }, { id: 'consejeros', title: 'Escuelas que aconsejan', icon: 'cultura', open: true, body: bare(advisers(sim, k)) },
    { id: 'provincias', title: 'Provincias', icon: 'ciudades', body: g.provincias }, { id: 'cuerpos', title: 'Instituciones y quién responde a quién', icon: 'instituciones', wide: true, body: realmChart(sim, k, ui.area) },
    { id: 'rangos', title: 'Qué norma manda sobre cuál', icon: 'escudo', wide: true, body: realmRanks(sim, k) }, { id: 'cambiar', title: 'Cambiar el régimen', icon: 'coronar', body: g.cambiar },
  ];
}
function society(sim: Sim, k: Kingdom, ui: LawUi): Part[] {
  const s = societyTab(sim, k), j = justice(sim, k, ui), open = sim.st.cases.filter((c) => c.k === k.id && c.stage !== 'cerrado' && c.stage !== 'impune' && c.stage !== 'oculto').length;
  return [
    { id: 'clases', title: 'Clases sociales', icon: 'familia', open: true, body: s.clases.replace(/<section><h3>(?:(?!<\/h3>).)*Clases sociales<\/h3>/, '<section>') }, { id: 'casas', title: 'Casas y sucesión', icon: 'corona', open: true, body: s.casas }, { id: 'ascenso', title: 'Quién sube y quién baja', icon: 'datos', body: s.ascenso },
    { id: 'juicios', title: 'Juicios', icon: 'conflictos', open: true, note: open ? many(open, 'causa abierta', 'causas abiertas') : 'sin causas abiertas', body: j.juicios }, { id: 'delitos', title: 'Delitos', icon: 'normas', body: j.delitos },
  ];
}
function economy(sim: Sim, k: Kingdom, ui: LawUi): Part[] {
  const e = economyTab(sim, k, ui), t = taxes(sim, k);
  return [
    { id: 'indicadores', title: 'Indicadores', icon: 'datos', open: true, body: e.indicadores }, { id: 'rumbo', title: 'Rumbo económico', icon: 'comercio', body: bare(e.rumbo) }, { id: 'presupuesto', title: 'Presupuesto y gastos', icon: 'oro', open: true, body: bare(t.presupuesto) },
    { id: 'impuestos', title: 'Impuestos y recaudación', icon: 'tributo', open: true, body: t.impuestos }, { id: 'deuda', title: 'Deuda pública', icon: 'carta', body: bare(t.deuda) }, { id: 'jornales', title: 'Trabajo y jornales', icon: 'martillo', body: e.jornales }, { id: 'morosos', title: 'Deben impuestos', icon: 'conflictos', body: bare(t.morosos) },
  ];
}
function army(sim: Sim, k: Kingdom): Part[] {
  const c = chain(sim, k);
  return [
    { id: 'tropa', title: 'Tropa y mando', icon: 'general', open: true, body: c.tropa }, { id: 'huestes', title: 'En campaña', icon: 'guerras', open: true, body: bare(c.huestes) }, { id: 'cadena', title: 'Cadena de mando', icon: 'reinos', body: bare(c.cadena) },
    { id: 'estadomayor', title: 'Organización, estrategia y recursos', icon: 'escudo', body: c.estadomayor }, { id: 'cuartel', title: 'Hechos de armas y de cuartel', icon: 'cronica', body: bare(c.cuartel) },
  ];
}
