import { armSprite, suitSprite } from '../render/art/arms';
import { yearOf } from '../core/calendar';
import { COSMO, COSMOS, DEEDS, RITES, RITE_FX, RIPE, stageOf, type Deed } from '../culture/cosmos';
import { deeds, needRipe, pull, speciesOf, townsOf } from '../culture/culture';
import { PEOPLE, WAYS_OF_LIFE } from '../culture/peoples';
import { GOVS } from '../politics/kingdom';
import { A, ARMS, armsOf, SUITS, suitsOf } from '../entities/gear';
import { armText, costText, suitText } from '../entities/kit';
import { LAW } from '../law/catalog';
import type { Sim } from '../sim/sim';
import type { Culture } from '../sim/state';
import { bar, esc, link, row, sec } from './html';
import { buildingTypePic, ico, pic } from './icons';
import { BUILDINGS } from '../economy/buildings';
import { WAYS, leansTo } from '../culture/defense';
import { CLANS, SPECIES, type Clan } from '../entities/races';
import { raceCard } from './race';
import { HERITAGE, heritageOf } from '../economy/heritage';

const n1 = (n: number) => n.toFixed(1).replace('.', ',');
export const armPic = (id: string, cls = 'face') => pic(() => armSprite(id), cls);
export const cultLink = (sim: Sim, id: number): string => { const c = sim.culture(id); return c ? `${link('cultura', id, c.name)}, ${COSMO[c.cosmos].adj}` : '—'; };
export const suitPic = (i: number, cls = 'face') => pic(() => suitSprite(i), cls);
const armCard = (i: number, extra = '') => `<div class="card who">${armPic(ARMS[i].id)}<div><b>${ARMS[i].name}</b></div><small>${esc(ARMS[i].desc)} ${armText(ARMS[i])}. Cuesta ${costText(ARMS[i].cost)}.${extra}</small></div>`;
const suitCard = (i: number) => `<div class="card who">${suitPic(i)}<div><b>${SUITS[i].name}</b></div><small>${esc(SUITS[i].desc)} ${suitText(SUITS[i])} Cuesta ${costText(SUITS[i].cost)}.</small></div>`;
const lawsOf = (sim: Sim, id: string): string => { const l = sim.livingKings().filter((k) => k.legal.laws.some((q) => q.id === id && !q.off)); return l.length ? `Rige en ${l.map((k) => link('reino', k.id, k.name)).join(', ')}.` : 'Hoy no rige en ningún reino.'; };
const armStats = (id: string): string => { const a = ARMS[A[id]], l = [a.reach > 2 ? `alcanza ${a.reach} casillas` : a.reach === 2 ? 'pega desde la segunda fila' : '', a.slow < 0 ? 'rápida' : a.slow > 0 ? 'lenta' : '', a.pierce > 0.2 ? `ignora ${Math.round(a.pierce * 100)} % de la armadura` : a.pierce < 0 ? 'mala contra armadura' : '', a.split > 0.1 ? `rompe el escudo ${Math.round(a.split * 100)} de cada 100 veces` : '', a.cav > 0.2 ? `${Math.round(a.cav * 100)} % más de daño a jinetes` : '', a.two ? 'a dos manos' : ''].filter(Boolean); return `Daño ${n1(a.dmg)}${l.length ? ', ' + l.join(', ') : ''}.`; };

/** Ficha de una cultura. */
export function cultureSheet(sim: Sim, id: number): string {
  const c = sim.culture(id), q = c && COSMO[c.cosmos]; if (!c || !q) return '<p>Esa cultura no existe.</p>'; const towns = townsOf(sim, c), d = deeds(sim, c), kids = sim.st.cultures.filter((o) => o.parent === c.id); let n = 0; for (const p of sim.st.people) if (p.culture === c.id && !p.dead) n++;
  const next = [RIPE.arma, RIPE.ley, RIPE.apogeo].find((v) => c.ripe < v), gain = d ? pull(c, d) : 0;
  const law = (l: string) => { const min = LAW[l].cult ? needRipe(l) : 0; return `<div class="card"><b>${esc(LAW[l].name)}</b><small>${esc(LAW[l].desc)} ${c.ripe >= min ? lawsOf(sim, l) : `Hace falta madurez ${min}.`}</small></div>`; };
  return `<div class="hero">${ico(q.icon, 'xl')}<div><small>Cultura ${q.adj}, nació en el año ${yearOf(c.born)}</small><h2>${esc(c.name)}</h2><p>${stageOf(c.ripe)}. ${n} ${n === 1 ? 'persona' : 'personas'}.</p></div></div>
  <blockquote>${esc(q.view)}</blockquote>
  ${sec('Madurez', bar('Madurez', c.ripe) + `<p class="mute">${!d ? 'Nadie vive hoy según esta cultura: no madura.' : c.ripe >= 100 ? 'Llegó a su plenitud.' : `Gana ${n1(gain)} por año${next ? ` y en unos ${Math.ceil((next - c.ripe) / gain)} años ${next === RIPE.arma ? 'forjará su arma' : next === RIPE.ley ? 'tendrá su primera ley' : 'alcanzará su apogeo'}` : ''}. Crece con lo que valora:`}</p>` + (d ? Object.keys(q.grows).map((g) => bar(DEEDS[g as Deed], d[g as Deed] * 100)).join('') : ''))}
  ${sec('Arma propia', `<div class="card who">${armPic(q.arm)}<div><b>${ARMS[A[q.arm]].name}</b></div><small>${esc(ARMS[A[q.arm]].desc)} ${armStats(q.arm)} ${c.ripe >= RIPE.arma ? 'La llevan sus soldados.' : `La forjará con madurez ${RIPE.arma}.`}</small></div>`)}
  ${sec('Arsenal', armsOf(q.id).slice(1).map((i) => armCard(i)).join('') + (c.know.length ? '<h4>Aprendidas de otros pueblos</h4>' + c.know.map((i) => armCard(i)).join('') : ''))}
  ${sec('Cómo se defiende', `<p><b>${WAYS[c.fort.way].name}.</b> ${esc(WAYS[c.fort.way].desc)}</p>${bar('Aprecio por los muros', c.fort.v)}<p class="mute">Hoy ${leansTo(c.fort.v)}. Los ataques y las conquistas lo suben; los años de paz lo bajan.</p>`)}
  ${sec('Armaduras', suitsOf(q.id).map(suitCard).join(''))}
  ${PEOPLE[q.id] ? sec('Modo de vida', `<p>${SPECIES[c.sp].plural}: ${WAYS_OF_LIFE[PEOPLE[q.id].way]}. Con el tiempo tienden a esta forma de gobierno: ${GOVS[PEOPLE[q.id].gov].label.toLowerCase()}.</p>`) : ''}
  ${sec(PEOPLE[q.id] ? 'Leyes que prefiere' : 'Derecho propio', `<p>${esc(q.court)}</p>${q.laws.map(law).join('')}`)}
  ${heritageOf(q.id).length ? sec('Edificios propios', heritageOf(q.id).map((h) => { const n = towns.filter((s) => sim.ofType(s, h).length); return `<div class="card who">${buildingTypePic(h, 0, 'face', q.id)}<div><b>${HERITAGE[h].name}</b></div><small>${esc(BUILDINGS[h].desc)} ${n.length ? `Hay en ${n.map((s) => link('asentamiento', s.id, s.name)).join(', ')}.` : `Todavía no se levantó: hace falta madurez ${HERITAGE[h].great ? RIPE.ley : 15}.`}</small></div>`; }).join('')) : sec('Arquitectura', `<div class="arq">${buildingTypePic('casa', c.sp, 'face', q.id)}${buildingTypePic('templo', c.sp, 'face', q.id)}${buildingTypePic('palacio', c.sp, 'face', q.id)}</div><p class="mute">Casa, templo y palacio a su manera. También levantan a su modo el granero, el cuartel, la torre y el ayuntamiento.</p>`)}
  ${sec('Rasgos', `<dl>${row('Rinden más', Object.entries(q.gift).map(([j, v]) => `${j} (+${n1((v! * c.ripe))} %)`).join(', '))}${row('Tradición', c.values.map(esc).join(', '))}${row('Celebran', `${RITES[q.id][1]}: ${RITES[q.id][2]} Una vez por año ${RITE_FX[RITES[q.id][3]]}.`)}${row('Acostumbran', c.customs.map(esc).join(' y '))}${row('Origen', esc(c.myth))}${row('Especie', speciesOf(c))}${c.parent ? row('Viene de', cultLink(sim, c.parent)) : ''}${kids.length ? row('Dio origen a', kids.map((o) => link('cultura', o.id, o.name)).join(', ')) : ''}</dl>`)}
  ${sec('Dónde vive', towns.map((s) => `<div class="kv"><dt>${s.pop} habitantes</dt><dd>${link('asentamiento', s.id, s.name)}</dd></div>`).join('') || '<p class="mute">Ya no quedan ciudades suyas.</p>')}`;
}
/** Panel: culturas del mundo y las cosmovisiones posibles. */
export function culturesPanel(sim: Sim): string {
  const cu = new Map<number, number>(); for (const p of sim.st.people) if (!p.dead) cu.set(p.culture, (cu.get(p.culture) ?? 0) + 1); const by = (a: Culture, b: Culture) => cu.get(b.id)! - cu.get(a.id)! || a.id - b.id, live = sim.st.cultures.filter((c) => cu.get(c.id)).sort(by);
  return sec('Culturas vivas', live.map((c) => `<div class="card who">${armPic(COSMO[c.cosmos].arm)}<div>${cultLink(sim, c.id)}</div><small>${cu.get(c.id)} ${cu.get(c.id) === 1 ? 'persona' : 'personas'}. ${stageOf(c.ripe)}, madurez ${Math.round(c.ripe)}.</small></div>`).join('') || '<p class="mute">Todavía no hay pueblos.</p>')
    + sec('Cosmovisiones', COSMOS.map((q) => `<details class="fold" data-key="cos-${q.id}"><summary>${q.name}<span>${live.filter((c) => c.cosmos === q.id).length || 'sin pueblos'}</span></summary><p>${esc(q.view)}</p><dl>${row('Madura con', Object.keys(q.grows).map((g) => DEEDS[g as Deed].toLowerCase()).join(', '))}${row('Arma', `${ARMS[A[q.arm]].name}. ${armStats(q.arm)}`)}${row('Cómo juzga', esc(q.court))}${row('Costumbre', `${RITES[q.id][1]}. ${RITES[q.id][2]}`)}${row('Edificios', heritageOf(q.id).map((h) => HERITAGE[h].name).join(' y '))}${row('Leyes', q.laws.map((l) => LAW[l].name).join(' y '))}</dl></details>`).join(''))
    + (Object.keys(CLANS) as Clan[]).map((c) => sec(`Razas: ${CLANS[c].toLowerCase()}`, SPECIES.map((d, sp) => (d.clan === c ? `<details class="fold" data-key="race-${d.key}"><summary>${d.plural}<span>${live.filter((o) => o.sp === sp).length || 'sin pueblos'}</span></summary>${raceCard(sp)}</details>` : '')).join(''))).join('');
}
