import { TPY, dateText, yearOf } from '../core/calendar';
import { BUILDINGS, HOUSE_CAP, working } from '../economy/buildings';
import { WORK_NAMES } from '../economy/jobs';
import { fullName, relLabel } from '../entities/life';
import { ANIMALS, SPECIES } from '../entities/species';
import { GOVS, LAWS } from '../politics/kingdom';
import { TECH_BY_ID } from '../politics/tech';
import { TABOOS, VIRTUES } from '../politics/beliefs';
import { UNITS } from '../politics/war';
import { MONTH_NAMES } from '../core/calendar';
import type { Pick } from '../render/renderer';
import { kcol, rcol } from '../render/palette';
import type { Sim } from '../sim/sim';
import { PERS, RES, SKILLS, type Kingdom, type Person } from '../sim/state';
import { BIOMES } from '../world/biomes';
import { ORE_NAMES, habitability } from '../world/world';
import { droughtAt, tempNow } from '../world/environment';
import { bar, esc, lineChart, link, row, sec, sw } from './html';

const TASKS: Record<string, string> = { comer: 'va a comer', beber: 'busca agua', descansar: 'descansa', socializar: 'conversa', pasear: 'pasea', forrajear: 'busca alimento silvestre', rezar: 'reza', huir: 'se refugia', comerciar: 'viaja con una caravana', explorar: 'explora en busca de un hogar', migrar: 'emigra', defender: 'defiende su pueblo', cazar: 'caza', construir: 'construye' };
const who = (sim: Sim, id: number, none = '—') => { const p = id ? sim.anyone(id) : undefined; return p ? link('persona', id, fullName(p) + (p.dead ? ' †' : '')) : id ? '<span class="mute">olvidado por la historia</span>' : none; };
export const kingLink = (k?: Kingdom) => (k ? `${sw(kcol(k.color))}${link('reino', k.id, k.name)}${k.dead ? ' †' : ''}` : '—');
const settLink = (sim: Sim, id: number) => { const s = sim.setts.get(id); return s ? link('asentamiento', id, s.name + (s.dead ? ' †' : '')) : 'Sin asentamiento'; };
const relg = (sim: Sim, id: number) => { const r = sim.religion(id); return r ? `${sw(rcol(r.color))}${link('religion', id, r.name)}` : 'Sin credo'; };

export function doing(sim: Sim, p: Person): string {
  if (p.dead) return ''; if (p.army) return `en campaña (${UNITS[p.unit].toLowerCase()})`; if (p.exp) return 'en una expedición colonizadora';
  if (!p.task) return 'decide qué hacer'; return p.task.k === 'trabajar' ? (p.task.ph === 2 ? 'acarrea lo obtenido' : WORK_NAMES[p.task.a]) : TASKS[p.task.k];
}

function person(sim: Sim, p: Person): string {
  const d = SPECIES[p.sp], age = Math.floor(sim.age(p)), k = sim.kingOf(p), kin = new Set([p.mother, p.father].flatMap((id) => sim.anyone(id)?.children ?? [])); kin.delete(p.id);
  const rel = [...p.rel].sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).filter((r) => sim.anyone(r.id));
  const goods = [p.weapon ? (p.weapon > 1 ? 'arma de acero' : 'arma') : '', p.tool > 0 ? 'herramienta' : '', p.gold > 0.05 ? `${p.gold.toFixed(1)} de oro` : '', p.carry >= 0 && p.carryN > 0.1 ? `${p.carryN.toFixed(1)} de ${RES[p.carry].toLowerCase()}` : ''].filter(Boolean);
  return `<header><small>${p.title ? esc(p.title) + ' · ' : ''}${esc(d.name)} · ${p.sex ? 'varón' : 'mujer'}</small><h2>${esc(fullName(p))}</h2><p>${p.dead ? `Murió en el año ${yearOf(p.dead)}, a los ${age} años: ${esc(p.cause)}.` : `${age} años. Ahora ${esc(doing(sim, p))}.`}</p></header>
  ${p.dead ? '' : `<div class="acts"><button data-act="follow">Seguir</button><button data-act="heal">Curar</button><button data-act="immortal">Volver inmortal</button><button data-act="curse">Maldecir</button></div>`}
  ${p.dead ? `<div class="acts"><button data-act="revive">Resucitar</button></div>` : sec('Estado', bar('Salud', (p.hp / d.hp) * 100, 100, p.hp < d.hp * 0.4) + bar('Hambre', Math.min(100, p.hunger), 100, p.hunger > 70) + bar('Sed', Math.min(100, p.thirst), 100, p.thirst > 80) + bar('Energía', p.energy) + bar('Ánimo', p.happy, 100, p.happy < 30) + bar('Lealtad', p.loyal, 100, p.loyal < 30) + (p.sick ? `<p class="warn">Enfermedad: ${esc(sim.st.diseases.find((q) => q.id === p.sick)?.name)}</p>` : ''))}
  ${sec('Vida', `<dl>${row('Oficio', esc(k?.ruler === p.id ? 'gobierna' : p.dead && p.title ? p.title.toLowerCase() : p.job))}${row('Hogar', settLink(sim, p.set))}${row('Reino', kingLink(k))}${row('Cultura', esc(sim.culture(p.culture)?.name ?? '—'))}${row('Religión', relg(sim, p.religion))}${row('Posee', goods.join(', ') || 'nada')}${row('Ubicación', `${p.x}, ${p.y}`)}</dl>`)}
  ${sec('Familia', `<dl>${row('Madre', who(sim, p.mother, 'desconocida'))}${row('Padre', who(sim, p.father, 'desconocido'))}${row('Pareja', who(sim, p.spouse, 'ninguna'))}${row(`Hijos (${p.children.length})`, p.children.map((c) => who(sim, c)).join(', ') || 'ninguno')}${row(`Hermanos (${kin.size})`, [...kin].map((c) => who(sim, c)).join(', ') || 'ninguno')}</dl>`)}
  ${sec('Personalidad', (p.traits.length ? `<p class="tags">${p.traits.map((t) => `<b>${esc(t)}</b>`).join('')}</p>` : '') + PERS.map((n, i) => bar(n, p.pers[i])).join(''))}
  ${sec('Habilidades', SKILLS.map((n, i) => bar(n, p.skills[i])).join(''))}
  ${sec('Vínculos', rel.map((r) => `<div class="kv"><dt>${relLabel(r.v)}</dt><dd>${who(sim, r.id)} <span class="mute">${r.v > 0 ? '+' : ''}${r.v}</span></dd></div>`).join(''))}
  ${sec('Biografía', `<ol class="bio">${p.bio.map((b) => `<li><time title="${dateText(b.t)}">${yearOf(b.t)}</time>${esc(b.s)}</li>`).join('')}</ol>`)}`;
}

function settlement(sim: Sim, id: number): string {
  const s = sim.setts.get(id)!; const m = sim.mem(id).filter((p) => !p.dead), jobs = new Map<string, number>(); for (const p of m) if (sim.adult(p)) jobs.set(p.job, (jobs.get(p.job) ?? 0) + 1);
  const b = new Map<string, number>(); for (const x of s.bld) { const q = sim.buildings.get(x); if (q) b.set(q.type, (b.get(q.type) ?? 0) + 1); }
  const notable = [...m].sort((x, y) => y.fame - x.fame).slice(0, 6), herd = sim.st.animals.filter((a) => a.owner === id).length, ev = sim.st.events.filter((e) => e.set === id).slice(-14).reverse();
  return `<header><small>${s.dead ? 'Ruinas' : sim.king(s.kingdom)?.capital === id ? 'Capital' : 'Asentamiento'} · fundado en el año ${yearOf(s.founded)}</small><h2>${esc(s.name)}</h2><p>${s.dead ? `Deshabitado desde el año ${yearOf(s.dead)}.` : `${m.length} habitantes, ${m.length - [...jobs.values()].reduce((a, n) => a + n, 0)} de ellos menores.`}</p></header>
  <dl>${row('Reino', kingLink(sim.king(s.kingdom)))}${row('Fundó', who(sim, s.founder))}${row('Cultura', esc(sim.culture(s.culture)?.name ?? '—'))}${row('Religión', relg(sim, s.religion))}${row('Agua', s.water >= 0 ? 'asegurada' : '<span class="warn">sin fuente cercana</span>')}${row('Ganado', String(herd))}</dl>
  ${s.dead ? '' : sec('Situación', bar('Lealtad', s.loyalty, 100, s.loyalty < 30) + bar('Vivienda', Math.min(s.pop, s.housing), Math.max(1, s.pop), s.housing < s.pop * 0.8) + bar('Hambre', s.hungry, 100, s.hungry > 25) + (s.wallsMax ? bar('Murallas', s.walls, s.wallsMax, s.walls < s.wallsMax * 0.4) : ''))}
  ${s.dead ? '' : sec('Economía', `<table><thead><tr><th>Recurso</th><th>Depósito</th><th>Precio</th><th>Prod./año</th></tr></thead><tbody>${RES.map((r, i) => `<tr><td>${r}</td><td>${Math.round(s.stock[i])}</td><td>${s.price[i].toFixed(1)}</td><td>${Math.round(s.prod[i])}</td></tr>`).join('')}</tbody></table>`)}
  ${sec('Oficios', `<p class="tags">${[...jobs].sort((a, c) => c[1] - a[1]).map(([j, n]) => `<b>${esc(j)} ${n}</b>`).join('')}</p>`)}
  ${sec('Edificios', `<p class="tags">${[...b].map(([t, n]) => `<b>${esc(BUILDINGS[t as keyof typeof BUILDINGS].name)} ${n}</b>`).join('')}${s.fields.length ? `<b>Campos ${s.fields.length}</b>` : ''}</p>`)}
  ${sec('Vecinos ilustres', notable.map((p) => `<div class="kv"><dt>${esc(p.title || p.job)}</dt><dd>${who(sim, p.id)}</dd></div>`).join(''))}
  ${sec('Anales', `<ol class="bio">${ev.map((e) => `<li><time>${yearOf(e.t)}</time>${esc(e.s)}</li>`).join('')}</ol>`)}`;
}

export function kingdom(sim: Sim, k: Kingdom): string {
  const setts = sim.livingSetts(k.id).sort((a, b) => b.pop - a.pop), rels = Object.entries(k.rel).map(([id, r]) => ({ o: sim.king(+id), r })).filter((q) => q.o && !q.o.dead && q.r.met), wars = sim.st.wars.filter((w) => w.a.includes(k.id) || w.d.includes(k.id)).reverse();
  const heir = sim.person(k.ruler)?.children.map((c) => sim.person(c)).filter((p): p is Person => !!p).sort((a, b) => a.born - b.born)[0], dyn = k.gov === 'monarquia' || k.gov === 'imperio' || k.gov === 'tribu';
  return `<header><small>${sw(kcol(k.color))} ${GOVS[k.gov].label} · desde el año ${yearOf(k.founded)}</small><h2>${esc(k.name)}</h2><p>${k.dead ? `Desapareció en el año ${yearOf(k.dead)}. Llegó a tener ${k.peak} habitantes.` : `${k.pop} habitantes en ${setts.length} ${setts.length === 1 ? 'asentamiento' : 'asentamientos'}.`}</p></header>
  <dl>${k.dead ? '' : row('Gobierna', who(sim, k.ruler, 'nadie'))}${k.dead || !dyn ? '' : row('Sucesión', heir ? who(sim, heir.id) : 'sin hijos vivos: decidirán los hermanos o los jefes')}${dyn ? row('Dinastía', esc(k.dynasty)) : ''}${row('Capital', settLink(sim, k.capital))}${row('Cultura', esc(sim.culture(k.culture)?.name ?? '—'))}${row('Culto oficial', relg(sim, k.religion))}${row('Especie', SPECIES[k.sp].plural)}${row('Tesoro', `${Math.round(k.treasury)}`)}${row('Impuestos', `${Math.round(k.tax * 100)} %`)}${row('En armas', String(k.army))}${k.overlord ? row('Vasallo de', kingLink(sim.king(k.overlord))) : ''}${k.tributeTo ? row('Tributa a', kingLink(sim.king(k.tributeTo))) : ''}</dl>
  ${k.dead ? '' : sec('Estado', bar('Legitimidad', k.legit, 100, k.legit < 35) + bar('Hartazgo bélico', Math.min(100, k.exhaustion), 100, k.exhaustion > 50))}
  ${sec('Población', lineChart(k.stats.map((s) => [s[0], s[1]]), 'Población'))}
  ${sec('Leyes', k.laws.map((l) => `<div class="kv"><dt>${esc(l)}</dt><dd>${esc(LAWS[l] ?? '')}</dd></div>`).join(''))}
  ${sec('Asentamientos', setts.map((s) => `<div class="kv"><dt>${settLink(sim, s.id)}</dt><dd>${s.pop} hab. · lealtad ${Math.round(s.loyalty)}</dd></div>`).join(''))}
  ${k.dead ? '' : sec('Relaciones', rels.map(({ o, r }) => `<div class="rel"><div>${kingLink(o)}</div><span>${sim.atWar(k.id, o!.id) ? '<b class="warn">en guerra</b>' : k.overlord === o!.id ? 'señor' : o!.overlord === k.id ? 'vasallo' : r.ally ? 'alianza' : r.trade ? 'pacto comercial' : r.op < -25 ? 'hostilidad' : 'trato distante'} · ${r.op > 0 ? '+' : ''}${Math.round(r.op)}</span><button data-act="${sim.atWar(k.id, o!.id) ? 'peace' : 'war'}" data-a="${k.id}" data-b="${o!.id}">${sim.atWar(k.id, o!.id) ? 'Imponer la paz' : 'Sembrar guerra'}</button></div>`).join('') || '<p class="mute">Todavía no conoce a otros reinos.</p>')}
  ${sec('Guerras', wars.slice(0, 12).map((w) => `<div class="kv"><dt>${yearOf(w.start)}–${w.end ? yearOf(w.end) : 'hoy'}</dt><dd>${esc(w.name)}. ${esc(w.result || `Causa: ${w.cause}.`)} ${w.lossA + w.lossD} caídos.</dd></div>`).join(''))}
  ${sec('Saberes', `<p class="tags">${Object.keys(k.techs).map((t) => `<b title="${esc(TECH_BY_ID[t]?.effect)}">${esc(TECH_BY_ID[t]?.name)}</b>`).join('')}</p>`)}
  ${sec('Quienes gobernaron', `<ol class="bio">${[...k.rulers].reverse().map((r) => `<li><time>${yearOf(r.from)}</time>${who(sim, r.id)}${r.to ? ` hasta ${yearOf(r.to)}` : ''}</li>`).join('')}</ol>`)}`;
}

export function religion(sim: Sim, id: number): string {
  const r = sim.religion(id); if (!r) return ''; let now = 0; for (const p of sim.st.people) if (p.religion === id) now++;
  return `<header><small>${sw(rcol(r.color))} Credo · nació en el año ${yearOf(r.born)}</small><h2>${esc(r.name)}</h2><p>${r.dead ? `Sin fieles desde el año ${yearOf(r.dead)}.` : `${now} fieles.`}</p></header><blockquote>${esc(r.myth)}</blockquote>
  <dl>${row('Fundó', who(sim, r.founder))}${r.parent ? row('Se separó de', relg(sim, r.parent)) : ''}${row('Dioses', r.gods.map((g) => `${esc(g.name)}, de ${esc(g.domain)}`.replace(', de el ', ', del ')).join('; '))}${row('Virtud', `${esc(r.virtue)}. ${esc(VIRTUES[r.virtue] ?? '')}`)}${row('Tabú', esc(TABOOS[r.taboo]))}${row('Rito', `Sus fieles ${esc(r.rite)}.`)}${row('Festividad', `mes de ${MONTH_NAMES[r.festival]}`)}</dl>`;
}

export function inspect(sim: Sim, s: Pick | { kind: 'reino' | 'religion'; id: number }): string {
  if (s.kind === 'persona') { const p = sim.anyone(s.id); return p ? person(sim, p) : '<p>La historia ya olvidó a esta persona.</p>'; }
  if (s.kind === 'asentamiento') return sim.setts.has(s.id) ? settlement(sim, s.id) : '';
  if (s.kind === 'reino') { const k = sim.king(s.id); return k ? kingdom(sim, k) : ''; }
  if (s.kind === 'religion') return religion(sim, s.id);
  if (s.kind === 'animal') {
    const a = sim.animals.get(s.id); if (!a) return '<p>El animal murió.</p>'; const d = ANIMALS[a.sp];
    return `<header><small>${{ h: 'Herbívoro', c: 'Carnívoro', o: 'Omnívoro' }[d.diet]} · ${a.sex ? 'macho' : 'hembra'}</small><h2>${d.name}</h2><p>${((sim.tick - a.born) / TPY).toFixed(1)} años. ${a.owner ? `Pertenece a ${settLink(sim, a.owner)}.` : 'Vive en libertad.'}</p></header>${bar('Salud', (a.hp / d.hp) * 100)}${bar('Hambre', Math.min(100, a.hunger), 100, a.hunger > 75)}<dl>${row('Quedan', `${sim.st.wildlife[a.sp]} en el mundo`)}${row('Temperatura', `tolera de ${d.tmin} a ${d.tmax} °C`)}${row('Biomas', d.biomes.map((b) => BIOMES[b].name.toLowerCase()).join(', '))}${row('Uso', { '': 'no se domestica', ganado: 'ganado', montura: 'montura', guardian: 'guardián' }[d.tame])}</dl>`;
  }
  if (s.kind === 'edificio') {
    const b = sim.buildings.get(s.id); if (!b) return '<p>El edificio ya no existe.</p>'; const d = BUILDINGS[b.type], live = b.type === 'casa' ? sim.mem(b.set).filter((p) => p.home === b.id && !p.dead) : [];
    return `<header><small>Edificio · nivel ${b.lvl}</small><h2>${d.name}</h2><p>${esc(d.desc)}</p></header>${working(b) ? bar('Obra', b.prog, b.need) : ''}${bar('Solidez', b.hp, d.hp * Math.max(1, b.lvl))}<dl>${row('Pertenece a', settLink(sim, b.set))}${row('Desde', `año ${yearOf(b.born)}`)}</dl>${b.type === 'casa' ? sec(`Habitantes (${live.length} de ${HOUSE_CAP[Math.min(3, b.lvl)]})`, live.map((p) => `<div class="kv"><dt>${Math.floor(sim.age(p))} años</dt><dd>${who(sim, p.id)}</dd></div>`).join('') || '<p class="mute">Vacía.</p>') : ''}`;
  }
  const w = sim.w, i = s.id, own = sim.setts.get(w.owner[i]);
  return `<header><small>Terreno · ${i % w.w}, ${(i / w.w) | 0}</small><h2>${BIOMES[w.biome[i]].name}</h2><p>${own ? `Territorio de ${settLink(sim, own.id)}.` : 'Tierra de nadie.'}</p></header>${bar('Fertilidad', w.fert[i])}${bar('Humedad', w.moist[i] / 2.55)}${bar('Pasto', w.grass[i] / 2.55)}${bar('Arbolado', w.trees[i] / 2.55)}${bar('Habitabilidad', habitability(w, i))}<dl>${row('Elevación', `${w.elev[i] - 100} m sobre el mar`.replace(/^-(\d+) m sobre/, '$1 m bajo'))}${row('Temperatura', `${Math.round(tempNow(sim, i))} °C ahora, ${w.temp[i]} °C de media`)}${row('Yacimiento', w.oreN[i] ? `${ORE_NAMES[w.ore[i]].toLowerCase()} (${w.oreN[i]} extracciones)` : 'ninguno')}${w.crop[i] ? row('Cultivo', w.crop[i] >= 200 ? 'listo para cosechar' : w.crop[i] === 1 ? 'en barbecho' : `crece (${Math.round(w.crop[i] / 2)} %)`) : ''}${w.road[i] ? row('Camino', 'transitado') : ''}${droughtAt(sim, i) ? row('Clima', '<span class="warn">sequía</span>') : ''}${w.rad[i] ? row('Radiación', String(w.rad[i])) : ''}${w.corr[i] ? row('Corrupción', String(w.corr[i])) : ''}${w.flood[i] ? row('Inundación', `${w.flood[i]} días más`) : ''}</dl>`;
}
