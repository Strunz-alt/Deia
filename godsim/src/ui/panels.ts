import { culturesPanel } from './culture';
import { MYTHS } from '../myth/bestiary';
import { MAGIC, mageName } from '../magic/spells';
import { guildsPanel, lairList } from './guilds';
import { partyCard } from './inspector';
import { myth } from './icons';
import { prose } from '../history/prose';
import { yearOf } from '../core/calendar';
import { fullName } from '../entities/life';
import { ANIMALS, SPECIES } from '../entities/species';
import { chapters } from '../history/chronicle';
import { newNewsUi, newsControls, newsPanel, type NewsUi } from './news';
import { eyeOf, knows, matches } from '../news/index';
import { techCost } from '../politics/kingdom';
import { TECHS, available, type TechBranch } from '../politics/tech';
import { kcol, rcol } from '../render/palette';
import type { Sim } from '../sim/sim';
import { ERAS, HANDS, NORMS, handsRule } from '../divine/realm';
import { GOVS } from '../politics/kingdom';
import { foodDays } from './town';
import { beast, crest, ico, portrait, townPic } from './icons';
import { bar, esc, lineChart, link, row, sec, sw, tile, tiles } from './html';
import { doing, kingLink } from './inspector';
import { housesPanel } from './society';
import { armiesPanel } from './legion';
import { compareControls, comparePanel, newCompareUi, type CompareUi } from './compare';

const mute = (t: string) => `<p class="mute">${t}</p>`;
export type PanelId = 'reinos' | 'ciudades' | 'guerras' | 'personas' | 'cronica' | 'tecnica' | 'datos' | 'credos' | 'culturas' | 'normas' | 'criaturas' | 'gremios' | 'ejercitos' | 'casas' | 'comparar';
export const PANELS: [PanelId, string, string][] = [['cronica', 'Crónica', 'Noticias, rumores, crónicas y toda la historia del mundo.'], ['reinos', 'Reinos', 'Todos los reinos, vivos y desaparecidos.'], ['ciudades', 'Ciudades', 'Todas las ciudades y cómo están.'], ['guerras', 'Diplomacia', 'Guerras, alianzas, vasallajes y qué piensa cada reino de los demás.'], ['ejercitos', 'Ejércitos', 'Huestes en campaña, unidades, generales y doctrinas de cada reino.'], ['personas', 'Gente', 'Buscar gente célebre, rica o longeva.'], ['casas', 'Casas', 'Familias ilustres, dinastías, alianzas y rencores.'], ['tecnica', 'Técnica', 'Qué sabe cada reino y qué investiga.'], ['credos', 'Credos', 'Religiones vivas y olvidadas.'], ['culturas', 'Culturas', 'Cómo entiende el mundo cada pueblo, con sus armas y sus leyes.'], ['criaturas', 'Bestiario', 'Criaturas míticas, guaridas, partidas y hechiceros.'], ['gremios', 'Gremios', 'Gremios de aventureros, encargos y escuelas filosóficas.'], ['comparar', 'Comparar', 'Todas las ciudades o todos los reinos en una tabla que se ordena por cualquier columna.'], ['datos', 'Datos', 'Población, muertes y fauna.'], ['normas', 'Reglas', 'Edades del clima y reglas del mundo que se pueden apagar.']];
export const panelIcon = (p: PanelId): string => (p === 'personas' ? 'poblacion' : p === 'culturas' ? 'cultura' : p === 'casas' ? 'familia' : p === 'gremios' ? 'aventura' : p === 'ejercitos' ? 'espada' : p === 'comparar' ? 'justicia' : p);
export interface PanelState { news: NewsUi; people: { text: string; sort: 'fama' | 'edad' | 'poder' | 'muertos' }; tech: number; limit: number; cmp: CompareUi }
export const newPanelState = (): PanelState => ({ news: newNewsUi(), people: { text: '', sort: 'fama' }, tech: 0, limit: 160, cmp: newCompareUi() });
const opt = (v: string | number, t: string, cur: string | number) => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`;

/** Controles fijos de cada panel (no se redibujan, para no perder el foco al escribir). */
export function controls(sim: Sim, id: PanelId, s: PanelState): string {
  const kings = (cur: number, all: string) => `${all ? opt(0, all, cur) : ''}${sim.livingKings().sort((a, b) => b.pop - a.pop).map((k) => opt(k.id, k.name, cur)).join('')}`;
  if (id === 'comparar') return compareControls(s.cmp);
  if (id === 'cronica') return newsControls(sim, s.news);
  if (id === 'personas') return `<input id="p-text" type="search" placeholder="Nombre, oficio o asentamiento" value="${esc(s.people.text)}" aria-label="Buscar personas"><select id="p-sort" aria-label="Orden">${opt('fama', 'Más célebres', s.people.sort)}${opt('edad', 'Más longevas', s.people.sort)}${opt('poder', 'Más ricas', s.people.sort)}${opt('muertos', 'Difuntas ilustres', s.people.sort)}</select>`;
  if (id === 'tecnica') return `<select id="t-king" aria-label="Reino">${kings(s.tech, '')}</select>`;
  return '';
}

/** El libro de historia, por siglos, con los mismos filtros que el resto de la crónica. */
function bookOf(sim: Sim, u: NewsUi): string {
  const eye = eyeOf(sim), ch = chapters(sim, (e) => matches(sim, u.q, e) && knows(sim, eye, e)); if (!ch.length) return sim.st.events.length ? '<p class="mute">Ningún hecho coincide con esos filtros.</p>' : '<p class="mute">La historia todavía no empezó. Colocá un pueblo en el mapa y dejá correr el tiempo.</p>';
  let left = u.limit * 3, html = ''; for (const c of ch) { if (left <= 0) break; html += `<article class="book"><h2>${c.title}</h2>${c.intro ? `<p class="intro">${esc(c.intro)}</p>` : ''}`; let dec = -1; for (const e of [...c.events].reverse()) { if (left-- <= 0) break; const y = yearOf(e.t), d = Math.floor((y - 1) / 10); if (d !== dec) { dec = d; html += `<h3>Años ${d * 10 + 1} a ${d * 10 + 10}</h3>`; } html += `<p class="ev i${e.imp}"><time>${y}</time><button class="lk" data-ev="${e.id}">${esc(e.s)}</button></p>`; } html += '</article>'; }
  return html + (left <= 0 ? '<button class="wide" data-act="nw" data-id="limit">Leer más atrás</button>' : '');
}
export function panel(sim: Sim, id: PanelId, s: PanelState): string {
  const st = sim.st;
  switch (id) {
    case 'cronica': return newsPanel(sim, s.news, () => bookOf(sim, s.news));
    case 'reinos': {
      const L = sim.livingKings().sort((a, b) => b.pop - a.pop), D = st.kingdoms.filter((k) => k.dead).sort((a, b) => b.peak - a.peak).slice(0, 30), max = Math.max(1, ...L.map((k) => k.pop)); if (!st.kingdoms.length) return '<p class="mute">Todavía no hay reinos.</p>';
      return sec(`Reinos vivos (${L.length})`, `<div class="deck">${L.map((k) => { const r = sim.person(k.ruler), war = sim.st.wars.some((w) => !w.end && (w.a.includes(k.id) || w.d.includes(k.id))); return `<article class="realm" style="--k:${kcol(k.color)}"><div class="top">${crest(k)}<div>${link('reino', k.id, k.name)}<small>${GOVS[k.gov].label}${k.overlord ? `, vasallo de ${esc(sim.king(k.overlord)?.name)}` : ''}</small></div>${r ? portrait(sim, r, 'face sm') : ''}</div><i class="mini"><b style="width:${(k.pop / max) * 100}%"></b></i><p class="facts"><span title="Habitantes">${ico('poblacion')}${k.pop}</span><span title="Ciudades">${ico('ciudades')}${sim.livingSetts(k.id).length}</span><span title="Saberes">${ico('tecnica')}${Object.keys(k.techs).length}</span><span title="Oro del tesoro">${ico('oro')}${Math.round(k.treasury)}</span>${war ? `<span class="warn" title="En guerra">${ico('guerras')}en guerra</span>` : ''}</p><small>${r ? `${esc(r.title)} ${link('persona', r.id, fullName(r))}` : 'Sin gobernante'}</small></article>`; }).join('')}</div>`) + sec('Reinos desaparecidos', D.map((k) => `<div class="kv"><dt>${yearOf(k.founded)}–${yearOf(k.dead)}</dt><dd>${kingLink(k)} <span class="mute">máx. ${k.peak}</span></dd></div>`).join(''));
    }
    case 'personas': {
      const q = s.people.text.trim().toLowerCase(), dead = s.people.sort === 'muertos', src = dead ? st.graves : st.people;
      const L = src.filter((p) => !q || fullName(p).toLowerCase().includes(q) || p.job.includes(q) || p.title.toLowerCase().includes(q) || (sim.setts.get(p.set)?.name.toLowerCase().includes(q) ?? false)), key = s.people.sort; L.sort((a, b) => (key === 'edad' ? a.born - b.born : key === 'poder' ? b.gold - a.gold : b.fame - a.fame) || a.id - b.id);
      return `<p class="mute">${L.length} ${L.length === 1 ? 'persona' : 'personas'}</p>` + '<div class="deck">' + L.slice(0, 80).map((p) => `<div class="card who">${portrait(sim, p, 'face sm')}<div>${link('persona', p.id, fullName(p))}<span>${Math.floor(sim.age(p))} años</span></div><small>${esc(p.title || (sim.adult(p) || p.dead ? p.job : 'niñez'))} · ${SPECIES[p.sp].name}${sim.setts.get(p.set) ? ' · ' + esc(sim.setts.get(p.set)!.name) : ''}${p.dead ? ` · murió en ${yearOf(p.dead)}` : ` · ${esc(doing(sim, p))}`}</small></div>`).join('') + '</div>';
    }
    case 'ciudades': {
      const L = sim.livingSetts().sort((a, b) => b.pop - a.pop); if (!L.length) return '<p class="mute">Todavía no hay ciudades.</p>';
      return `<div class="deck">${L.map((c) => { const k = sim.king(c.kingdom), d = foodDays(c); return `<article class="realm" style="--k:${kcol(k?.color ?? 7)}"><div class="top">${townPic(sim, c, 'face')}<div>${link('asentamiento', c.id, c.name)}<small>${k?.capital === c.id ? 'Capital de ' : ''}${esc(k?.name ?? 'sin reino')}</small></div>${k ? crest(k, 'sm') : ''}</div><p class="facts"><span title="Habitantes">${ico('poblacion')}${c.pop}</span><span title="Días de comida"${d < 20 ? ' class="warn"' : ''}>${ico('pan')}${d} días</span><span title="Lealtad"${c.loyalty < 35 ? ' class="warn"' : ''}>${ico('escudo')}${Math.round(c.loyalty)}</span><span title="Lugar en viviendas">${ico('casa')}${c.housing}</span></p></article>`; }).join('')}</div>`;
    }
    case 'casas': return housesPanel(sim); case 'comparar': return comparePanel(sim, s.cmp);
    case 'gremios': return guildsPanel(sim);
    case 'criaturas': {
      const L = [...st.creatures].filter((c) => c.hp > 0).sort((a, b) => MYTHS[b.sp].rank - MYTHS[a.sp].rank || a.id - b.id), mages = st.people.filter((p) => !p.dead && p.magic), dark = mages.filter((p) => p.party < 0), by = MAGIC.map((m) => [m, mages.filter((p) => p.magic === m.id).length] as const);
      const one = (good: boolean) => MYTHS.map((d, sp) => [d, L.filter((c) => c.sp === sp)] as const).filter(([d, l]) => d.good === good && l.length).map(([d, l]) => `<div class="card myth">${myth(d.id)}<div><b>${esc(l.length > 1 ? d.plural : d.name)}</b> <span class="mute">${l.length > 1 ? `${l.length}, ` : ''}peligro ${d.rank}</span><p>${esc(d.does)}</p><p>${l.slice(0, 8).map((c, i) => `${link('criatura', c.id, c.name || `${d.name.toLowerCase()} ${i + 1}`)}${c.goal === 'ataque' ? ` (va a ${esc(sim.sett(c.aim)?.name ?? '')})` : ''}`).join(', ')}</p></div></div>`).join('');
      return tiles(tile('criaturas', 'Criaturas', L.length), tile('aventura', 'Partidas de aventureros', st.parties.length), tile('magia', 'Hechiceros', mages.length), tile('desastres', 'Nigromantes sueltos', dark.length, dark.length > 0))
        + lairList(sim) + sec('Malignas', one(false) || mute('Ninguna a la vista.')) + sec('Bondadosas', one(true) || mute('Ninguna a la vista.')) + sec('Aventureros', st.parties.map((a) => partyCard(sim, a)).join('') || mute('No hay partidas. Salen de pueblos con gente valiente, o las llamás vos desde Mitos.'))
        + sec('Hechiceros', (mages.length ? `<dl>${by.filter(([, n]) => n).map(([m, n]) => row(m.name, String(n))).join('')}</dl>` : '') + [...mages].sort((a, b) => b.gift - a.gift).slice(0, 12).map((p) => `<div class="pair">${portrait(sim, p)}${link('persona', p.id, fullName(p))}<span class="mute">${mageName(p).toLowerCase()}, don ${Math.round(p.gift)}${p.party < 0 ? ', prófugo' : ''}</span></div>`).join('') || mute('Nadie despertó un don todavía.'));
    }
    case 'ejercitos': return armiesPanel(sim);
    case 'guerras': {
      const L = sim.livingKings().sort((a, b) => b.pop - a.pop), W = st.wars.filter((w) => !w.end), side = (l: number[]) => l.map((i) => sim.king(i)!).map((k) => `<div>${crest(k)}${kingLink(k)}</div>`).join(''), pairs = L.flatMap((a, i) => L.slice(i + 1).filter((b) => a.rel[b.id]?.ally).map((b) => [a, b])), vas = L.filter((k) => k.overlord), M = L.slice(0, 12);
      const mark = (a: (typeof L)[0], b: (typeof L)[0]) => { if (a === b) return '<td class="self"></td>'; const r = a.rel[b.id], war = sim.atWar(a.id, b.id), o = Math.round(r?.op ?? 0), t = war ? ['guerras', 'en guerra'] : b.overlord === a.id ? ['reinos', 'es su señor'] : a.overlord === b.id ? ['escudo', 'es su vasallo'] : r?.ally ? ['alianza', 'alianza'] : r?.trade ? ['oro', 'pacto comercial'] : null; return `<td class="${war ? 'war' : o > 25 ? 'good' : o < -25 ? 'bad' : ''}" title="${esc(a.name)} sobre ${esc(b.name)}: ${t ? t[1] + ', ' : ''}opinión ${o}">${t ? ico(t[0]) : ''}${r?.met ? `<small>${o > 0 ? '+' : ''}${String(o).replace('-', '−')}</small>` : '<small>·</small>'}</td>`; };
      return tiles(tile('guerras', W.length === 1 ? 'Guerra en curso' : 'Guerras en curso', W.length, W.length > 0), tile('alianza', pairs.length === 1 ? 'Alianza' : 'Alianzas', pairs.length), tile('vasallo', vas.length === 1 ? 'Vasallo' : 'Vasallos', vas.length), tile('comercio', 'Pactos comerciales', L.reduce((a, k, i) => a + L.slice(i + 1).filter((o) => k.rel[o.id]?.trade).length, 0)))
        + sec('Guerras en curso', W.map((w) => { const p = Math.max(4, Math.min(96, 50 + w.score / 2)); return `<article class="war"><h4>${esc(w.name)}<small>desde el año ${yearOf(w.start)}</small></h4><div class="foes"><div>${side(w.a)}</div>${ico('guerras', 'big')}<div>${side(w.d)}</div></div><i class="tug" title="Quién la va ganando"><b style="width:${p}%"></b></i><p><span>${w.lossA} caídos</span><span>${w.lossD} caídos</span></p><p class="mute">Causa: ${esc(prose(w.cause))}.</p><div class="acts"><button data-act="pact" data-id="paz" data-a="${w.a[0]}" data-b="${w.d[0]}">${ico('paz')}Imponer la paz</button></div></article>`; }).join('') || '<p class="mute">El mundo está en paz.</p>')
        + (L.length > 1 ? sec('Quién es quién', `<div class="scroll"><table class="matrix"><thead><tr><th></th>${M.map((k) => `<th title="${esc(k.name)}">${crest(k, 'sm')}</th>`).join('')}</tr></thead><tbody>${M.map((a) => `<tr><th>${crest(a, 'sm')}${link('reino', a.id, a.name)}</th>${M.map((b) => mark(a, b)).join('')}</tr>`).join('')}</tbody></table></div><p class="mute">Cada fila es lo que ese reino piensa de los demás, de −100 a +100.${L.length > 12 ? ' Se muestran los doce más poblados.' : ''}</p>`) : '')
        + sec('Alianzas', pairs.map(([a, b]) => `<div class="pair">${crest(a, 'sm')}${kingLink(a)}${ico('alianza')}${crest(b, 'sm')}${kingLink(b)}</div>`).join('')) + sec('Vasallajes', vas.map((k) => `<div class="pair">${crest(k, 'sm')}${kingLink(k)}<span class="mute">sirve a</span>${kingLink(sim.king(k.overlord))}</div>`).join(''))
        + sec('Guerras pasadas', st.wars.filter((w) => w.end).slice(-20).reverse().map((w) => `<div class="kv"><dt>${yearOf(w.start)}–${yearOf(w.end)}</dt><dd><b>${esc(w.name)}</b>. ${esc(w.result)} ${w.lossA + w.lossD} ${w.lossA + w.lossD === 1 ? 'caído' : 'caídos'}.</dd></div>`).join(''));
    }
    case 'normas': {
      const near = ERAS.reduce((a, b) => (Math.abs(b[1] - st.climateGoal) < Math.abs(a[1] - st.climateGoal) ? b : a));
      return sec('Edad del mundo', `<p>El clima global está ${Math.abs(st.climate).toFixed(1).replace('.', ',')} °C ${st.climate < 0 ? 'por debajo' : 'por encima'} de su origen. La tierra cambia de a poco.</p><div class="eras">${ERAS.map((e) => `<button data-act="era" data-id="${e[1]}" aria-pressed="${e === near}">${ico(e[1] < 0 ? 'frio' : e[1] ? 'calor' : 'natural', 'big')}<b>${e[0]}</b><small>${e[2]}</small></button>`).join('')}</div>`)
        + sec('Reglas del mundo', `<div class="deck">${((on) => `<button class="rule" role="switch" aria-checked="${on}" data-act="norm" data-id="${HANDS}" data-n="${on ? 1 : 0}"><span><b>${handsRule()[0]}</b><small>${handsRule()[1]}</small></span><i></i></button>`)(st.off.includes(HANDS))}${Object.entries(NORMS).map(([n, [t, d]]) => { const mine = n === 'guerras' && st.off.includes(HANDS), on = !mine && !st.off.includes(n); return `<button class="rule" role="switch" ${mine ? 'disabled' : ''} aria-checked="${on}" data-act="norm" data-id="${n}" data-n="${on ? 0 : 1}"><span><b>${t}</b><small>${mine ? 'Las declarás vos, por la regla de arriba.' : d}</small></span><i></i></button>`; }).join('')}</div><p class="mute">Tus poderes funcionan igual aunque la regla esté apagada.</p>`);
    }
    case 'tecnica': {
      const k = sim.king(s.tech) && !sim.king(s.tech)!.dead ? sim.king(s.tech)! : sim.livingKings().sort((a, b) => b.pop - a.pop)[0]; if (!k) return '<p class="mute">Sin reinos no hay investigación.</p>'; s.tech = k.id;
      const can = new Set(available(k).map((t) => t.id)), br: TechBranch[] = ['Sustento', 'Oficios', 'Saber', 'Guerra'], sages = sim.livingSetts(k.id).reduce((a, x) => a + sim.mem(x.id).filter((p) => p.job === 'investigador').length, 0);
      return `<p>${kingLink(k)} cuenta con ${sages} ${sages === 1 ? 'investigador' : 'investigadores'} y conoce ${Object.keys(k.techs).length} de ${TECHS.length} técnicas.</p>` + br.map((b) => sec(b, TECHS.filter((t) => t.branch === b).sort((x, y) => x.tier - y.tier).map((t) => { const has = k.techs[t.id] !== undefined, now = k.research === t.id, cost = techCost(sim, k, t.id); return `<div class="tech ${has ? 'has' : now ? 'now' : can.has(t.id) ? 'can' : 'no'}"><div><b>${t.name}</b><span>${has ? `desde ${yearOf(k.techs[t.id])}` : now ? `${Math.min(99, Math.round((k.know / cost) * 100))} %` : can.has(t.id) ? 'a su alcance' : `requiere ${t.req.filter((r) => k.techs[r] === undefined).map((r) => TECHS.find((x) => x.id === r)!.name).join(' y ')}`}</span></div><small>${t.effect}</small>${now ? `<i class="mini"><b style="width:${Math.min(100, (k.know / cost) * 100)}%"></b></i>` : ''}</div>`; }).join(''))).join('');
    }
    case 'culturas': return culturesPanel(sim);
    case 'credos': {
      const f = new Map<number, number>(); for (const p of st.people) f.set(p.religion, (f.get(p.religion) ?? 0) + 1); const L = st.religions.filter((r) => f.get(r.id)).sort((a, b) => f.get(b.id)! - f.get(a.id)!);
      return sec('Religiones', L.map((r) => `<div class="card"><div>${sw(rcol(r.color))}${link('religion', r.id, r.name)}<span>${f.get(r.id)}</span></div><small>${r.gods.map((g) => esc(g.name)).join(', ')} · virtud: ${esc(r.virtue)}</small></div>`).join('') || '<p class="mute">Nadie ha predicado todavía.</p>') + (f.get(0) ? `<p class="mute">${f.get(0)} personas no siguen ningún credo.</p>` : '') + sec('Credos olvidados', st.religions.filter((r) => r.dead).slice(-20).map((r) => row(`${yearOf(r.born)}–${yearOf(r.dead)}`, link('religion', r.id, r.name))).join(''));
    }
    case 'datos': {
      const c = st.counters, causes = Object.entries(c.byCause).sort((a, b) => b[1] - a[1]), mx = causes[0]?.[1] ?? 1, top = st.people.length || 1, wmax = Math.max(1, ...st.wildlife);
      return tiles(tile('poblacion', 'Habitantes', st.people.length), tile('ciudades', 'Ciudades', sim.livingSetts().length), tile('reinos', 'Reinos', sim.livingKings().length), tile('animal', 'Animales', st.animals.length)) + sec('Población del mundo', lineChart(st.stats.map((r) => [r[0], r[1]]), 'Habitantes')) + sec('Pueblos', SPECIES.map((d, k) => bar(d.plural, sim.spCount[k], top)).join('')) + sec('Balance', `<dl>${row('Nacimientos', String(c.births))}${row('Muertes', String(c.deaths))}${row('Rutas comerciales', String(st.routes.length))}${row('Clima global', `${st.climate > 0 ? '+' : ''}${st.climate.toFixed(1)} °C`)}${row('Sequías activas', String(st.droughts.length))}${row('Semilla', String(st.opts.seed))}</dl>`) + sec('De qué muere la gente', causes.map(([n, v]) => bar(n, v, mx)).join('')) + sec('Fauna', ANIMALS.map((a, k) => (st.extinct[k] ? `<div class="kv"><dt>${a.plural}</dt><dd class="warn">extintos en ${yearOf(st.extinct[k])}</dd></div>` : st.wildlife[k] ? bar2(k, a.plural, st.wildlife[k], wmax, st.wildlife[k] < 12) : '')).join(''));
    }
  }
}

/** Barra con la figura del animal. */
const bar2 = (k: number, n: string, v: number, max: number, bad: boolean) => bar(n, v, max, bad).replace('<span>', `<span>${beast(k, 'ico')}`);
