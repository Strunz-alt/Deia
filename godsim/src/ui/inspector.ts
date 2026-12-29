import { creedRows, kingRow } from './faith';
import { reserveOf } from '../law/reserves';
import { ornamentAt } from '../culture/ornaments';
import { ornamentSprite } from '../render/art/ornaments';
import { the } from '../siege/engines';
import { machineSheet } from './siege';
import { COSMO } from '../culture/cosmos';
import { maxLife } from '../entities/body';
import { personSheet, type PersonTab, type SheetView } from './person';
import { houseLink, houseSheet } from './society';
import { cultLink, cultureSheet } from './culture';
import { GOALS, partyOf } from '../myth/parties';
import { MYTHS } from '../myth/bestiary';
import { crewText } from './port';
import { lairLink, lairSheet, lordBox, orgLink, orgSheet, plan, resist } from './guilds';
import { lairOf } from '../myth/lairs';
import { maxHpOf } from '../myth/creatures';
import { orgById } from '../orgs/orgs';
import { mythName } from '../myth/creatures';
import { myth, pic } from './icons';
import { TPY, yearOf } from '../core/calendar';
import { BUILDINGS, HOUSE_CAP, buildingName, maxHp, supplied, working } from '../economy/buildings';
import { PH, WORK_NAMES } from '../economy/jobs';
import { stateOf } from '../economy/status';
import { armies } from './army';
import { shipSheet } from './port';
import { hostSheet, unitSheet } from './legion';
import { eventSheet, mediumSheet } from './news';
import { town, type TownTab } from './town';
import { fullName } from '../entities/life';
import { survey, web } from '../world/survey';
import { ANIMALS, SPECIES } from '../entities/species';
import { GOVS } from '../politics/kingdom';
import { TECH_BY_ID } from '../politics/tech';
import { TABOOS, VIRTUES } from '../politics/beliefs';
import { UNITS } from '../politics/war';
import { MONTH_NAMES } from '../core/calendar';
import type { Pick } from '../render/renderer';
import { GROUND, kcol, rcol } from '../render/palette';
import type { Sim } from '../sim/sim';
import { RES, type Kingdom, type Party, type Person } from '../sim/state';
import { foodOf } from './glance';
import { regionSheet, sagaBox } from './wilds';
import { BIOMES } from '../world/biomes';
import { PER_BERRY, PER_WOOD, bushCap, fishCap } from '../world/deposits';
import { ORE, ORE_NAMES, habitability } from '../world/world';
import { roomOf } from '../economy/storage';
import { droughtAt, tempNow } from '../world/environment';
import { kingTabs, kingdomTab, newLawUi, type LawUi } from './law';
import { treatyLock, type Treaty } from '../divine/realm';
import { beast, buildingPic, crest, ico } from './icons';
import { bar, esc, lineChart, link, row, sec, sw, tile, tiles } from './html';

/** Encabezado de una ficha: figura, nombre y lo esencial. */
export const hero = (img: string, small: string, name: string, text: string) => `<header class="hero">${img ? `<div class="frame">${img}</div>` : ''}<div><small>${small}</small><h2>${name}</h2><p>${text}</p></div></header>`;

const TASKS: Record<string, string> = { comer: 'va a comer', beber: 'busca agua', descansar: 'descansa', socializar: 'conversa', pasear: 'pasea', forrajear: 'busca alimento silvestre', rezar: 'reza', huir: 'se refugia', comerciar: 'viaja con una caravana', explorar: 'explora en busca de un hogar', migrar: 'emigra', defender: 'defiende su pueblo', cazar: 'caza', construir: 'construye', preso: 'cumple condena en la cárcel', retenido: 'está bajo secuestro' };
export const who = (sim: Sim, id: number, none = '—') => { const p = id ? sim.anyone(id) : undefined; return p ? link('persona', id, fullName(p) + (p.dead ? ' †' : '')) : id ? '<span class="mute">olvidado por la historia</span>' : none; };
export const kingLink = (k?: Kingdom) => (k ? `${sw(kcol(k.color))}${link('reino', k.id, k.name)}${k.dead ? ' †' : ''}` : '—');
export const settLink = (sim: Sim, id: number) => { const s = sim.setts.get(id); return s ? link('asentamiento', id, s.name + (s.dead ? ' †' : '')) : 'Sin asentamiento'; };
export const relg = (sim: Sim, id: number) => { const r = sim.religion(id); return r ? `${sw(rcol(r.color))}${link('religion', id, r.name)}` : 'Sin credo'; };

export function doing(sim: Sim, p: Person): string {
  if (p.dead) return ''; const m = sim.crews.get(p.id); if (m && m.army === p.army) return m.work > 0 ? `arma ${the(m)}` : `sirve ${the(m)}`; if (sim.sett(p.set)?.sally?.men.includes(p.id)) return 'sale a quemar una máquina enemiga'; if (p.army) return `en campaña (${UNITS[p.unit].toLowerCase()})`; if (p.exp) return crewText(sim, p.exp);
  const pt = partyOf(sim, p); if (pt && pt.goal !== 'descanso') return GOALS[pt.goal]; if (p.party < 0) return 'se esconde en tierras salvajes';
  if (!p.task) return 'decide qué hacer'; if (p.task.k !== 'trabajar') return p.task.k === 'construir' && p.task.ph !== PH.GO ? 'lleva materiales a una obra' : TASKS[p.task.k];
  const { ph, a } = p.task; return ph === PH.HAUL ? 'acarrea lo obtenido' : ph === PH.UNLOAD ? 'descarga en el depósito' : ph === PH.PICK ? 'recoge lo que obtuvo' : ph === PH.FETCH ? 'busca insumos' : ph === PH.GO ? `va camino a su tarea (${WORK_NAMES[a]})` : WORK_NAMES[a];
}

export function kingdom(sim: Sim, k: Kingdom, ui: LawUi): string {
  const setts = sim.livingSetts(k.id).sort((a, b) => b.pop - a.pop), rels = Object.entries(k.rel).map(([id, r]) => ({ o: sim.king(+id), r })).filter((q) => q.o && !q.o.dead && q.r.met), wars = sim.st.wars.filter((w) => w.a.includes(k.id) || w.d.includes(k.id)).reverse();
  const heir = sim.person(k.ruler)?.children.map((c) => sim.person(c)).filter((p): p is Person => !!p).sort((a, b) => a.born - b.born)[0], dyn = k.gov === 'monarquia' || k.gov === 'imperio' || k.gov === 'tribu';
  const r0 = sim.person(k.ruler), head = hero(crest(k, 'xl'), `${GOVS[k.gov].label}, desde el año ${yearOf(k.founded)}`, esc(k.name), k.dead ? `Desapareció en el año ${yearOf(k.dead)}. Llegó a tener ${k.peak} habitantes.` : r0 ? `${esc(r0.title || 'Gobierna')}: ${who(sim, r0.id)}` : 'Nadie lo gobierna.') + (k.dead ? '' : tiles(tile('poblacion', 'Habitantes', k.pop), tile('ciudades', setts.length === 1 ? 'Ciudad' : 'Ciudades', setts.length), tile('general', 'Soldados', setts.reduce((a, s) => a + sim.mem(s.id).filter((p) => !p.dead && p.job === 'soldado').length, 0)), ((q) => tile('oro', 'Reservas en grano', Math.round(q.all), q.months >= 0 && q.months < 2))(reserveOf(sim, k)), tile('tecnica', 'Saberes', Object.keys(k.techs).length), tile('reinos', 'Legitimidad', Math.round(k.legit), k.legit < 35)));
  const own = k.dead ? '' : `<div class="acts"><button data-act="flag">Cambiar bandera y color</button><button data-act="nw" data-id="book:r:${k.id}">Libros de su historia</button></div>`; if (!k.dead && ui.tab !== 'resumen') return head + own + kingTabs(ui) + kingdomTab(sim, k, ui);
  return `${head}${own}${k.dead ? '' : kingTabs(ui)}
  <dl>${k.dead ? '' : row('Gobierna', who(sim, k.ruler, 'nadie'))}${k.dead || !dyn ? '' : row('Sucesión', heir ? who(sim, heir.id) : 'sin hijos vivos: decidirán los hermanos o los jefes')}${dyn ? row('Casa reinante', k.house ? houseLink(sim, k.house) : esc(k.dynasty)) : ''}${row('Capital', settLink(sim, k.capital))}${row('Cultura', cultLink(sim, k.culture))}${row('Culto oficial', relg(sim, k.religion))}${k.dead ? '' : kingRow(sim, k)}${row('Especie', SPECIES[k.sp].plural)}${row('En armas', String(k.army))}${k.overlord ? row('Vasallo de', kingLink(sim.king(k.overlord))) : ''}${k.tributeTo ? row('Tributa a', kingLink(sim.king(k.tributeTo))) : ''}</dl>
  ${k.dead ? '' : sec('Estado', bar('Legitimidad', k.legit, 100, k.legit < 35) + bar('Hartazgo bélico', Math.min(100, k.exhaustion), 100, k.exhaustion > 50))}
  ${sec('Población', lineChart(k.stats.map((s) => [s[0], s[1]]), 'Población'))}
  ${sec('Asentamientos', setts.map((s) => `<div class="kv"><dt>${settLink(sim, s.id)}</dt><dd>${s.pop} hab. · lealtad ${Math.round(s.loyalty)}</dd></div>`).join(''))}
  ${k.dead ? '' : sec('Relaciones', rels.map(({ o, r }) => { const war = sim.atWar(k.id, o!.id), acts = ([[war ? 'paz' : 'guerra', war ? 'Paz' : 'Guerra'], [r.ally ? 'romper' : 'alianza', r.ally ? 'Romper' : 'Aliar'], [o!.overlord === k.id ? 'liberar' : 'vasallo', o!.overlord === k.id ? 'Liberar' : 'Vasallo'], ['comercio', 'Comercio'], ['amistad', 'Acercar'], ['rencor', 'Enemistar']] as [Treaty, string][]).map(([op, t]) => (op === 'liberar' ? [op, t, o!.id, 0] : [op, t, k.id, o!.id]) as [Treaty, string, number, number]).filter(([op, , a, b]) => !treatyLock(sim, op, sim.king(a), sim.king(b))); return `<div class="rel"><div>${crest(o!, 'sm')}${link('reino', o!.id, o!.name)}<small>${war ? '<b class="warn">en guerra</b>' : k.overlord === o!.id ? 'es su señor' : o!.overlord === k.id ? 'es su vasallo' : r.ally ? 'alianza' : r.trade ? 'pacto comercial' : r.op < -25 ? 'hostilidad' : 'trato distante'}</small></div><i class="opinion" title="Opinión: ${Math.round(r.op)}"><b style="${r.op < 0 ? `right:50%;width:${-r.op / 2}%;background:var(--bad)` : `left:50%;width:${r.op / 2}%`}"></b></i><div class="icons">${acts.map(([op, t, a, b]) => `<button data-act="pact" data-id="${op}" data-a="${a}" data-b="${b}" >${ico(op)}${t}</button>`).join('')}</div></div>`; }).join('') || '<p class="mute">Todavía no conoce a otros reinos.</p>')}
  ${k.dead ? '' : armies(sim, k)}
  ${sec('Guerras', wars.slice(0, 12).map((w) => `<div class="kv"><dt>${yearOf(w.start)}–${w.end ? yearOf(w.end) : 'hoy'}</dt><dd>${esc(w.name)}. ${esc(w.result || `Causa: ${w.cause}.`)} ${w.lossA + w.lossD} ${w.lossA + w.lossD === 1 ? 'caído' : 'caídos'}.</dd></div>`).join(''))}
  ${sec('Saberes', `<p class="tags">${Object.keys(k.techs).map((t) => `<b title="${esc(TECH_BY_ID[t]?.effect)}">${esc(TECH_BY_ID[t]?.name)}</b>`).join('')}</p>`)}
  ${sec('Quienes gobernaron', `<ol class="bio">${[...k.rulers].reverse().map((r) => `<li><time>${yearOf(r.from)}</time>${who(sim, r.id)}${r.to ? ` hasta ${yearOf(r.to)}` : ''}</li>`).join('')}</ol>`)}`;
}

export function religion(sim: Sim, id: number): string {
  const r = sim.religion(id); if (!r) return ''; let now = 0; for (const p of sim.st.people) if (p.religion === id) now++;
  return `${hero(ico('credos', 'xl'), `${sw(rcol(r.color))} Credo, nació en el año ${yearOf(r.born)}`, esc(r.name), r.dead ? `Sin fieles desde el año ${yearOf(r.dead)}.` : `${now} fieles.`)}<blockquote>${esc(r.myth)}</blockquote>
  <dl>${row('Fundó', who(sim, r.founder))}${r.parent ? row('Se separó de', relg(sim, r.parent)) : ''}${row('Dioses', r.gods.map((g) => `${esc(g.name)}, de ${esc(g.domain)}`.replace(', de el ', ', del ')).join('; '))}${row('Virtud', `${esc(r.virtue)}. ${esc(VIRTUES[r.virtue] ?? '')}`)}${row('Tabú', esc(TABOOS[r.taboo]))}${row('Rito', `Sus fieles ${esc(r.rite)}.`)}${row('Festividad', `mes de ${MONTH_NAMES[r.festival]}`)}</dl>${creedRows(sim, r)}`;
}

const ground = (sim: Sim, i: number) => { const l = sim.st.drops.filter((d) => sim.idx(d.x, d.y) === i); return l.length ? row('En el suelo', l.map((d) => `${d.n.toFixed(1)} de ${RES[d.r].toLowerCase()}`).join(', ')) : ''; };
/** Un depósito guarda la parte de las reservas que le toca por su tamaño: es lo que se pierde si cae. */
function storeRows(sim: Sim, b: import('../sim/state').Building): string {
  const s = sim.sett(b.set); if (!s || !b.lvl) return ''; const l = RES.map((n, r) => [n, s.cap[r] ? (s.stock[r] * roomOf(b.type, r)) / s.cap[r] : 0] as const).filter(([, v]) => v >= 0.5); return l.length ? row('Guarda', l.map(([n, v]) => `${Math.round(v)} de ${n.toLowerCase()}`).join(', ')) : '';
}
const here = (sim: Sim, b: import('../sim/state').Building) => sim.mem(b.set).filter((p) => !p.dead && p.x === b.x && p.y === b.y).slice(0, 12).map((p) => `<div class="kv"><dt>${esc(p.job)}</dt><dd>${who(sim, p.id)}: ${esc(stateOf(sim, p).toLowerCase())}</dd></div>`).join('') || '<p class="mute">Nadie en este momento.</p>';

const n1 = (n: number) => n.toFixed(1).replace('.', ',');
/** Ficha de una partida de aventureros. */
export function partyCard(sim: Sim, a: Party | undefined): string {
  if (!a) return ''; const c = a.goal === 'cazar' ? sim.st.creatures.find((q) => q.id === a.aim) : undefined;
  const men = a.men.map((i) => sim.person(i)).filter((p): p is Person => !!p && !p.dead), well = men.reduce((n, p) => n + p.hp / maxLife(p), 0) / Math.max(1, men.length), foes = sim.st.creatures.filter((q) => q.hp > 0 && !MYTHS[q.sp].good && Math.max(Math.abs(q.x - a.x), Math.abs(q.y - a.y)) <= 14), at = sim.sett(sim.w.owner[sim.idx(a.x, a.y)]), left = c ? Math.round(Math.hypot(c.x - a.x, c.y - a.y)) : 0;
  return `<div class="card"><div><b>${ico('aventura')} ${esc(a.name)}</b><span>${a.men.length} ${a.men.length === 1 ? 'persona' : 'personas'}</span></div><dl>${row('Al frente', who(sim, a.leader, 'nadie'))}${row('Ahora', `${GOALS[a.goal]}${c ? `: ${link('criatura', c.id, mythName(c))}` : a.goal === 'brujo' ? `: ${who(sim, a.aim)}` : ''}`)}${a.org ? row('Gremio', orgLink(orgById(sim, a.org))) : ''}${plan(sim, a)}${row('Salen de', settLink(sim, a.from))}${row('Están en', `${at ? `tierras de ${settLink(sim, at.id)}` : BIOMES[sim.w.biome[sim.idx(a.x, a.y)]].name.toLowerCase()}, ${a.x}, ${a.y}`)}${c ? row('Les faltan', `${left} casillas`) : ''}${row('En camino hace', `${sim.tick - a.since} días`)}${row('Salud del grupo', `${Math.round(well * 100)} %`)}${row('Enemigos cerca', foes.length ? foes.slice(0, 4).map((q) => link('criatura', q.id, mythName(q))).join(', ') : 'ninguno a la vista')}${row('Vencidas', `${a.slain} ${a.slain === 1 ? 'criatura' : 'criaturas'}`)}${a.dug ? row('Ruinas exploradas', String(a.dug)) : ''}${a.gold > 0.5 ? row('Botín', `${n1(a.gold)} de oro`) : ''}${row('Integran', a.men.filter((i) => i !== a.leader).map((i) => who(sim, i)).join(', '))}</dl><div class="acts"><button data-act="track" data-n="${a.leader}">${ico('seguir')}Seguir en el mapa</button></div></div>`;
}
/** Fichas de cosas que no están en un punto del mapa. */
export type Sheet = { kind: 'reino' | 'religion' | 'cultura' | 'org' | 'unidad' | 'hueste' | 'hecho' | 'medio' | 'casa' | 'region'; id: number };
export function inspect(sim: Sim, s: Pick | Sheet, tab: TownTab = 'resumen', law: LawUi = newLawUi(), ptab: PersonTab = 'resumen', view: SheetView = {}): string {
  if (s.kind === 'persona') { const p = sim.anyone(s.id); return p ? personSheet(sim, p, ptab, view) : '<p>La historia ya olvidó a esta persona.</p>'; }
  if (s.kind === 'asentamiento') return sim.setts.has(s.id) ? town(sim, s.id, tab, law.area) : '';
  if (s.kind === 'reino') { const k = sim.king(s.id); return k ? kingdom(sim, k, law) : ''; }
  if (s.kind === 'casa') return houseSheet(sim, s.id); if (s.kind === 'hecho') return eventSheet(sim, s.id); if (s.kind === 'medio') return mediumSheet(sim, s.id);
  if (s.kind === 'religion') return religion(sim, s.id); if (s.kind === 'cultura') return cultureSheet(sim, s.id);
  if (s.kind === 'unidad') return unitSheet(sim, s.id); if (s.kind === 'hueste') return hostSheet(sim, s.id); if (s.kind === 'maquina') return machineSheet(sim, s.id); if (s.kind === 'barco') return shipSheet(sim, s.id);
  if (s.kind === 'org') return orgSheet(sim, s.id); if (s.kind === 'guarida') return lairSheet(sim, s.id); if (s.kind === 'region') return regionSheet(sim, s.id);
  if (s.kind === 'criatura') {
    const c = sim.st.creatures.find((q) => q.id === s.id); if (!c) return '<p>La criatura ya no está en este mundo.</p>'; const d = MYTHS[c.sp], t = c.goal === 'ataque' ? sim.sett(c.aim) : undefined, b = c.boss ? sim.person(c.boss) : undefined, hunters = sim.st.parties.filter((q) => q.goal === 'cazar' && q.aim === c.id), op = (o: string, n: string, i: string) => `<button data-act="beast" data-id="${o}">${ico(i)}${n}</button>`;
    return `${hero(myth(d.id, 'face xl'), `${d.good ? 'Criatura bondadosa' : 'Criatura maligna'}, peligro ${d.rank} de 5`, c.name || d.name, `${c.name ? `${d.name}. ` : ''}${t ? `Va hacia ${settLink(sim, t.id)}.` : c.goal === 'huida' ? 'Vuelve herida o saciada a su guarida.' : c.goal === 'visita' ? 'Se acerca a la gente en paz.' : c.set ? `Cuida ${settLink(sim, c.set)}.` : c.saga && !c.saga.awake ? 'Duerme en su tierra.' : 'Ronda su guarida.'}`)}
    <div class="acts">${op('curar', 'Curar', 'curacion')}${d.good ? '' : op('azuzar', 'Azuzar', 'locura')}${op('calmar', 'Calmar', 'paz')}${op('abatir', 'Fulminar', 'rayo')}</div>
    ${bar('Salud', (c.hp / maxHpOf(c)) * 100)}${c.lair ? bar('Hambre', c.hunger ?? 0, 100, (c.hunger ?? 0) > 70) : ''}<p>${esc(d.does)} ${esc(d.desc)}</p>${lordBox(c)}${sagaBox(sim, c)}<dl>${lairOf(sim, c) ? row('Vive en', lairLink(lairOf(sim, c)!)) : ''}${resist(c.sp)}${d.life ? row('Edad', `${Math.floor((sim.tick - c.born) / TPY)} años en estas tierras; su especie vive unos ${d.life}`) : ''}${row('Apareció', `año ${yearOf(c.born)}`)}${c.kills ? row('Vidas que se llevó', String(c.kills)) : ''}${c.gold > 0.5 ? row('Tesoro', `${n1(c.gold)} de oro`) : ''}${b ? row('La levantó', who(sim, b.id)) : ''}${row('Piel', d.hide > 0.4 ? 'dura como roca' : d.hide > 0.15 ? 'gruesa' : 'blanda')}${hunters.length ? row('La persiguen', hunters.map((q) => esc(q.name)).join(', ')) : ''}</dl>`;
  }
  if (s.kind === 'animal') {
    const a = sim.animals.get(s.id); if (!a) return '<p>El animal murió.</p>'; const d = ANIMALS[a.sp];
    return `${hero(beast(a.sp, 'face xl'), `${{ h: 'Herbívoro', c: 'Carnívoro', o: 'Omnívoro' }[d.diet]}, ${a.sex ? 'macho' : 'hembra'}`, d.name, `${((sim.tick - a.born) / TPY).toFixed(1).replace('.', ',')} años. ${a.owner ? `Pertenece a ${settLink(sim, a.owner)}.` : 'Vive en libertad.'}`)}${bar('Salud', (a.hp / d.hp) * 100)}${bar('Hambre', Math.min(100, a.hunger), 100, a.hunger > 75)}<dl>${row('Quedan', `${sim.st.wildlife[a.sp]} en el mundo`)}${row('Ahora', a.way !== undefined ? 'migra en busca de comida' : a.owner ? 'pasta con el rebaño' : 'ronda su territorio')}${row('Come', foodOf(sim, a.sp))}${row('Lo cazan', web(sim, a.sp).foes.join(', ') || 'nadie')}${row('Tamaño', ['', 'muy chico', 'chico', 'mediano', 'grande', 'muy grande', 'enorme'][Math.round(d.size)])}${row('Velocidad', d.speed >= 1.45 ? 'muy rápida' : d.speed >= 1.15 ? 'rápida' : d.speed >= 0.9 ? 'media' : 'lenta')}${row('Vive hasta', `${d.life} años; cría desde los ${n1(d.adult)}`)}${row('Anda en', d.herd > 1 ? `grupos de hasta ${d.herd}` : 'soledad')}${row('Ante la gente', d.dmg > 10 ? 'ataca si tiene hambre' : d.dmg > 5 ? 'se defiende' : 'huye')}${row('Da', d.env === 'mar' ? 'nada: nadie lo caza' : `${Math.round(d.meat)} de carne`)}${row('Temperatura', `tolera de ${d.tmin} a ${d.tmax} °C`)}${row('Biomas', d.biomes.map((b) => BIOMES[b].name.toLowerCase()).join(', '))}${row('Uso', { '': 'no se domestica', ganado: 'ganado', montura: 'montura', guardian: 'guardián' }[d.tame])}</dl>`;
  }
  if (s.kind === 'edificio') {
    const b = sim.buildings.get(s.id); if (!b) return '<p>El edificio ya no existe.</p>'; const d = BUILDINGS[b.type], live = b.type === 'casa' ? sim.mem(b.set).filter((p) => p.home === b.id && !p.dead) : [];
    return `${hero(buildingPic(sim, b, 'face xl'), `Edificio, nivel ${b.lvl}`, buildingName(b), esc(d.desc))}${working(b) ? bar('Obra', b.prog, b.need) + bar('Abastecida', supplied(b) * 100) : ''}${bar('Solidez', b.hp, maxHp(b), b.hp < maxHp(b) * 0.4)}<dl>${working(b) ? row('Falta llevar', b.mat.filter((m) => m[1] > 0.01).map(([r, n]) => `${Math.ceil(n)} de ${RES[r].toLowerCase()}`).join(', ') || 'nada') : ''}${b.res >= 0 && b.lvl ? row('Acopiado', `${Math.floor(b.inv[b.res])} de ${RES[b.res].toLowerCase()}, a la espera de carretillas`) : ''}${storeRows(sim, b)}${b.arq ? row('Estilo', COSMO[b.arq].adj) : ''}${row('Pertenece a', settLink(sim, b.set))}${row('Desde', `año ${yearOf(b.born)}`)}</dl>${b.type === 'casa' ? sec(`Habitantes (${live.length} de ${HOUSE_CAP[Math.min(3, b.lvl)]})`, live.map((p) => `<div class="kv"><dt>${Math.floor(sim.age(p))} años</dt><dd>${who(sim, p.id)}</dd></div>`).join('') || '<p class="mute">Vacía.</p>') : ''}${b.type === 'casa' ? '' : sec('Quiénes están acá', here(sim, b))}`;
  }
  const w = sim.w, i = s.id, own = sim.setts.get(w.owner[i]), v = survey(sim, i), art = ornamentAt(sim, i);
  return `${hero(`<i class="ground xl" style="--c:${GROUND[w.biome[i]][0]}"></i>`, `Terreno en ${i % w.w}, ${(i / w.w) | 0}`, BIOMES[w.biome[i]].name, own ? `Territorio de ${settLink(sim, own.id)}.` : 'Tierra de nadie.')}${art ? `<div class="card who">${pic(() => ornamentSprite(art.d.id, art.d.cult), 'face sm')}<div><b>${esc(art.d.name)}</b><span>${esc(COSMO[art.d.cult].adj)}, año ${yearOf(art.t)}</span></div><small>${esc(art.d.desc)}</small></div>` : ''}${bar('Fertilidad', w.fert[i])}${bar('Humedad', w.moist[i] / 2.55)}${bar('Pasto', w.grass[i] / 2.55)}${bar('Arbolado', w.trees[i] / 2.55)}${bar('Habitabilidad', habitability(w, i))}<dl>${row('Suelo', v.soil)}${row('Clima', v.air)}${row('Estado', v.state)}${row('Recursos cerca', v.res.join(', ') || 'ninguno')}${row('Animales cerca', v.fauna.join(', ') || 'ninguno a la vista')}${row('Peligros cerca', v.peril.join(', ') || 'ninguno conocido')}${row('Elevación', `${w.elev[i] - 100} m sobre el mar`.replace(/^-(\d+) m sobre/, '$1 m bajo'))}${row('Temperatura', `${Math.round(tempNow(sim, i))} °C ahora, ${w.temp[i]} °C de media`)}${row('Yacimiento', w.oreN[i] ? `${ORE_NAMES[w.ore[i]].toLowerCase()}, quedan ${w.oreN[i]}` : w.ore[i] === ORE.PIT ? 'mina agotada' : 'ninguno')}${w.fish[i] ? row('Peces', `${Math.round((w.fish[i] / Math.max(1, fishCap(w.biome[i]))) * 100)} % del banco`) : ''}${bushCap(w, i) ? row('Arbusto', w.berry[i] > 20 ? `con frutos para ${Math.floor(w.berry[i] / PER_BERRY)}` : 'sin frutos por ahora') : ''}${w.trees[i] >= 66 ? row('Madera', `${Math.floor(w.trees[i] / PER_WOOD)} en pie`) : ''}${ground(sim, i)}${w.crop[i] ? row('Cultivo', w.crop[i] >= 200 ? 'listo para cosechar' : w.crop[i] === 1 ? 'en barbecho' : `crece (${Math.round(w.crop[i] / 2)} %)`) : ''}${w.road[i] ? row('Camino', 'transitado') : ''}${droughtAt(sim, i) ? row('Clima', '<span class="warn">sequía</span>') : ''}${w.rad[i] ? row('Radiación', String(w.rad[i])) : ''}${w.corr[i] ? row('Corrupción', String(w.corr[i])) : ''}${w.flood[i] ? row('Inundación', `${w.flood[i]} días más`) : ''}</dl>`;
}
