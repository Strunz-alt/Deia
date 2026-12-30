import { agree } from '../history/prose';
import { townRow } from './faith';
import { townLore } from './lore';
import { upkeepBox } from './troops';
import { levy } from './forces';
import { raceBox } from './race';
import { townEconomy } from './econ';
import { loreBox } from './mind';
import { COST, ORN, nextOrnament } from '../culture/ornaments';
import { ornamentSprite } from '../render/art/ornaments';
import { eyeOf, knows } from '../news/index';
import { cultLink } from './culture';
import { labourBox } from './juris';
import { TPY, seasonOf, yearOf } from '../core/calendar';
import { buildingName, maxHp, supplied, working } from '../economy/buildings';
import { onDuty, levelOf, shortage } from '../economy/jobs';
import { ASSIGNABLE, WAGE, census, demand, foodYears } from '../economy/labor';
import { ORE_RES, cheb } from '../economy/sources';
import { CRISES, STAGES, stateOf } from '../economy/status';
import { PUBLIC } from '../law/taxes';
import { routesOf } from '../economy/trade';
import { cityComfort, fullName } from '../entities/life';
import { SPECIES } from '../entities/species';
import { TECHS } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { R, RES, type Building, type Settlement } from '../sim/state';
import { fishCap } from '../world/deposits';
import { cityTab } from './city';
import { bare, more, placeIn, sheetBody, tabHead, toPart, type Part, type Places } from './fold';
import { cityArmy, institutionsTab } from './institutions';
import type { OrgArea } from './orgchart';
import { cityRanks } from './ranks';
import { revoltTab, riotLine } from './revolt';
import { publicGoods } from './law';
import { harbour } from './port';
import { townGuild } from './guilds';
import { bar, esc, link, row, sec, tile, tiles } from './html';
import { pic, portrait, townPic, good } from './icons';
import { COSMO } from '../culture/cosmos';
import { hero, kingLink, relg, settLink, who } from './inspector';

/** Ficha de una ciudad en cinco solapas con secciones plegables. Sólo lee el estado. */
export type TownTab = 'resumen' | 'trabajo' | 'economia' | 'gobierno' | 'defensa';
export const TTABS: [TownTab, string, string][] = [['resumen', 'Resumen', 'ciudades'], ['trabajo', 'Gente y trabajo', 'familia'], ['economia', 'Economía y obras', 'oro'], ['gobierno', 'Gobierno', 'normas'], ['defensa', 'Defensa', 'escudo']];
/** Secciones de cada solapa, en el orden en que se leen. La que no tiene nada que decir no aparece. */
export const TPARTS: Record<TownTab, readonly string[]> = {
  resumen: ['falta', 'proximo', 'vecinos', 'datos', 'leyendas', 'anales'], trabajo: ['poblacion', 'malestar', 'cupos', 'condiciones', 'encender', 'revueltas', 'razas'],
  economia: ['reservas', 'obras', 'comercio', 'edificios', 'cuentas', 'puerto', 'tierra', 'adornos'], gobierno: ['autoridades', 'ordenanzas', 'propias', 'costumbres', 'escuelas', 'saberes', 'organigrama', 'escalones', 'arcas', 'actas'],
  defensa: ['guarnicion', 'campana', 'murallas', 'mandos', 'hazanas', 'gremio'],
};
/** Las once solapas de antes y dónde quedó cada una. */
export const TPLACES: Places<TownTab> = {
  resumen: ['resumen', 'falta'], saberes: ['gobierno', 'saberes'], trabajo: ['trabajo', 'cupos'], economia: ['economia', 'reservas'], obras: ['economia', 'obras'], gente: ['resumen', 'vecinos'],
  gobierno: ['gobierno', 'autoridades'], instituciones: ['gobierno', 'organigrama'], jerarquia: ['gobierno', 'escalones'], pueblo: ['trabajo', 'malestar'], ejercito: ['defensa', 'guarnicion'],
};
export const placeTown = (id: string): readonly [TownTab, string] => placeIn(TPLACES, TPARTS, id, 'resumen');
const n1 = (v: number) => (Math.abs(v) < 0.005 ? '0' : Math.abs(v) < 1 ? v.toFixed(2).replace('.', ',') : Math.abs(v) < 10 ? v.toFixed(1).replace('.', ',') : String(Math.round(v)));
const costText = (l: [number, number][]) => l.map(([r, n]) => `${good(r)}${n1(Math.ceil(n * 10) / 10)} de ${RES[r].toLowerCase()}`).join(', ');
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** Días de comida que quedan al ritmo de consumo de hoy. */
export const foodDays = (s: Settlement) => Math.round(foodYears(s) * TPY);

export function town(sim: Sim, id: number, tab: TownTab, area: OrgArea = 'todo', brief = false): string {
  const s = sim.setts.get(id)!, k = sim.king(s.kingdom), ev = () => `<div class="acts"><button data-act="nw" data-id="book:s:${id}">Libros de su historia</button></div><ol class="bio">${sim.st.events.filter((e) => e.set === id && knows(sim, eyeOf(sim), e)).slice(-14).reverse().map((e) => `<li><time>${yearOf(e.t)}</time><button class="lk" data-ev="${e.id}">${esc(e.s)}</button></li>`).join('')}</ol>`;
  if (s.dead) return `${hero(townPic(sim, s, 'face xl'), `Ruinas, fundadas en el año ${yearOf(s.founded)}`, esc(s.name), `Deshabitada desde el año ${yearOf(s.dead)}. Llegó a tener ${s.peak} habitantes.`)}<dl>${row('Fundó', who(sim, s.founder))}${row('Perteneció a', kingLink(k))}</dl>${sec('Anales', ev())}`;
  const days = foodDays(s), head = `${hero(townPic(sim, s, 'face xl'), `${k?.capital === id ? 'Capital, ' : ''}${STAGES[s.stage].toLowerCase()} ${agree(STAGES[s.stage], 'fundado')} en el año ${yearOf(s.founded)}`, esc(s.name), `${kingLink(k)}${s.crises.length ? ` <span class="warn">${s.crises.map((c) => CRISES[c.k].name).join(', ')}.</span>` : ''}`)}${tiles(tile('poblacion', 'Habitantes', s.pop), tile('pan', 'Días de comida', days, days < 20), tile('casa', 'Lugar en viviendas', s.housing, s.housing < s.pop * 0.8), tile('escudo', 'Lealtad', Math.round(s.loyalty), s.loyalty < 30), tile('oro', 'Oro', Math.round(s.stock[R.GOLD])), tile('general', 'Soldados', sim.mem(id).filter((p) => !p.dead && p.job === 'soldado').length))}${riotLine(sim, s)}${tabHead(TTABS, tab, 'Secciones de la ciudad')}`;
  const l: Record<TownTab, () => Part[]> = { resumen: () => summary(sim, s, ev()), trabajo: () => folk(sim, s), economia: () => trade(sim, s), gobierno: () => rule(sim, s, area), defensa: () => guard(sim, s) };
  return head + sheetBody(l[tab](), TPARTS[tab][0], brief);
}

/** Lectura corta de cómo anda la economía. */
export function mood(s: Settlement): string {
  const d = foodDays(s); if (d < 20 || s.hungry > 25) return '<span class="warn">en crisis de subsistencia</span>'; if (s.crises.length) return '<span class="warn">bajo presión</span>';
  const lack = [R.WOOD, R.STONE, R.TOOLS].filter((r) => shortage(s, r) > 0.7).length; return lack > 1 ? 'con carencias' : d > 90 && !lack ? 'próspera' : 'estable';
}
const mute = (t: string) => `<p class="mute">${t}</p>`, many = (n: number, a: string, b: string) => `${n} ${n === 1 ? a : b}`;
const alive = (sim: Sim, s: Settlement, job: string) => sim.mem(s.id).filter((p) => !p.dead && p.job === job).length;

// ----------------------------------------------------------------- resumen
function summary(sim: Sim, s: Settlement, annals: string): Part[] {
  const k = sim.king(s.kingdom); let land = 0; for (let y = Math.max(0, s.y - s.radius - 4); y < Math.min(sim.w.h, s.y + s.radius + 5); y++) for (let x = Math.max(0, s.x - s.radius - 4); x < Math.min(sim.w.w, s.x + s.radius + 5); x++) if (sim.w.owner[sim.idx(x, y)] === s.id) land++;
  const births = sim.mem(s.id).filter((p) => !p.dead && sim.tick - p.born < TPY).length, deaths = sim.st.graves.filter((p) => p.set === s.id && sim.tick - p.dead < TPY).length;
  return [
    { id: 'falta', title: 'Qué le falta', icon: 'pan', open: true, body: s.crises.map((c) => `<p class="warn">${CRISES[c.k].name}, desde el año ${yearOf(c.t)}.</p>`).join('') + (s.needs.map(([t, v]) => bar(t, v, 100, v > 60)).join('') || mute('Nada urgente.')) },
    { id: 'proximo', title: 'Lo próximo que hará', icon: 'martillo', open: true, body: s.next.map((p) => `<div class="kv"><dt>${esc(p.t)}</dt><dd>${p.lack.length ? `falta ${costText(p.lack)}` : 'espera albañiles libres'}</dd></div>`).join('') || mute('El consejo no tiene planes pendientes.') },
    { id: 'vecinos', title: 'Vecinos ilustres', icon: 'corona', open: true, body: people(sim, s) },
    { id: 'datos', title: 'La ciudad', icon: 'ciudades', open: true, body: `<dl>${row('Gobierna', who(sim, s.mayor || (k?.capital === s.id ? k.ruler : 0), 'un consejo de vecinos'))}${row('Economía', mood(s))}${row('Agua', s.water >= 0 ? `asegurada, ${Math.round(s.stock[R.WATER])} en los pozos` : '<span class="warn">sin fuente cercana</span>')}${row('Territorio', `${land} casillas, ${s.fields.length} de cultivo`)}${row('Cultura', cultLink(sim, s.culture))}${row('Religión', relg(sim, s.religion))}${townRow(sim, s)}${row('Fundó', who(sim, s.founder))}${row('Este año', `${many(births, 'nacimiento', 'nacimientos')} y ${many(deaths, 'muerte', 'muertes')}`)}${row('Máximo', `${s.peak} habitantes`)}</dl>` },
    { id: 'leyendas', title: 'Lo que cuentan los mayores', icon: 'libro', note: String(s.lore.length || ''), body: bare(loreBox(sim, s)) },
    { id: 'anales', title: 'Anales', icon: 'cronica', body: annals },
  ];
}
function people(sim: Sim, s: Settlement): string {
  const m = sim.mem(s.id).filter((p) => !p.dead), card = (l: typeof m, f: (p: (typeof m)[0]) => string) => l.map((p) => `<div class="card who">${portrait(sim, p, 'face sm')}<div>${link('persona', p.id, fullName(p))}<span>${Math.floor(sim.age(p))} años</span></div><small>${f(p)}</small></div>`).join('');
  const best = m.filter((p) => p.job !== 'ninguno').sort((a, b) => (b.xp[b.job] ?? 0) - (a.xp[a.job] ?? 0)).slice(0, 8);
  return card([...m].sort((x, y) => y.fame - x.fame).slice(0, 8), (p) => `${esc(p.title || p.job)} · ${esc(stateOf(sim, p).toLowerCase())}`) + more('diestros', 'Los más diestros en su oficio', card(best, (p) => `${esc(p.job)}, ${levelOf(p)} · ${esc(stateOf(sim, p).toLowerCase())}`));
}

// --------------------------------------------------------- gente y trabajo
function folk(sim: Sim, s: Settlement): Part[] {
  const c = census(sim, s), comfort = cityComfort(sim, s), riot = revoltTab(sim, s), fixed = Object.keys(s.quota).length, races = Object.keys(s.fit); const doing = new Map<string, number>(); for (const p of sim.mem(s.id)) if (!p.dead && sim.adult(p)) { const t = stateOf(sim, p); doing.set(t, (doing.get(t) ?? 0) + 1); }
  return [
    { id: 'poblacion', title: 'Población y vivienda', icon: 'poblacion', open: true, body: `<dl>${row('Adultos', `${c.adults}, ${c.elders} de ellos ancianos`)}${row('Niños', String(c.children))}${row('Trabajan', String(c.active + c.military))}${row('Disponibles', String(c.idle))}${row('Dependientes', String(c.children + c.elders))}</dl>${bar('Vivienda', Math.min(s.pop, s.housing), Math.max(1, s.pop), s.housing < s.pop * 0.8)}${bar('Densidad', Math.round((s.pop / comfort) * 100), 200, s.pop > comfort * 1.3)}${more('hacen', 'Qué hacen ahora', [...doing].sort((a, b) => b[1] - a[1]).map(([t, n]) => bar(t, n, c.adults)).join(''))}` },
    { id: 'malestar', title: 'Malestar y qué se pide', icon: 'golpe', open: true, note: s.riot ? '<b class="warn">hay una revuelta</b>' : `${Math.round(s.unrest)} de 100`, body: riot?.malestar ?? '' },
    { id: 'cupos', title: 'Cupos de oficios', icon: 'martillo', open: true, note: fixed ? many(fixed, 'cupo fijado', 'cupos fijados') : 'todo automático', body: labour(sim, s) },
    { id: 'condiciones', title: 'Condiciones de trabajo', icon: 'animo', note: s.work.strike > sim.tick ? '<b class="warn">en huelga</b>' : `${Math.round(s.work.cond)} de 100`, body: bare(labourBox(sim, s)) },
    { id: 'encender', title: 'Encender una revuelta', icon: 'fuego', body: bare(riot?.encender ?? '') },
    { id: 'revueltas', title: 'Revueltas pasadas', icon: 'cronica', note: s.riots.length ? String(s.riots.length) : 'ninguna', body: bare(riot?.revueltas ?? '') },
    { id: 'razas', title: races.length === 1 ? 'La raza que vive acá' : 'Las razas que viven acá', icon: 'cara', body: races.map((q) => raceBox(sim, +q, s)).join('') },
  ];
}
function labour(sim: Sim, s: Settlement): string {
  const c = census(sim, s), have = new Map<string, number>(), pro = new Map<string, number>(); for (const p of sim.mem(s.id)) if (!p.dead && sim.adult(p) && !p.army && !p.exp) { have.set(p.job, (have.get(p.job) ?? 0) + 1); const l = levelOf(p); if (l === 'maestro' || l === 'oficial') pro.set(p.job, (pro.get(p.job) ?? 0) + 1); }
  const pool = Math.max(1, c.active + c.military + c.idle), want = demand(sim, s, pool), step = Math.max(1, Math.round(pool / 60)), miss = ASSIGNABLE.map((j) => [j, (s.quota[j] ?? want[j] ?? 0) - (have.get(j) ?? 0)] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 5), fixed = Object.keys(s.quota).length;
  return `<p>${pool} personas pueden trabajar y ${c.idle} están disponibles. El pueblo reparte los oficios según lo que falta; podés fijar un cupo y lo respeta hasta que vuelvas a Auto.</p>
  <table class="jobs"><thead><tr><th>Oficio</th><th>Hay</th><th>Pide</th><th>Cupo</th></tr></thead><tbody>${ASSIGNABLE.map((j) => { const n = have.get(j) ?? 0, q = s.quota[j], w = want[j] ?? 0, e = pro.get(j) ?? 0; return `<tr${n || w || q !== undefined ? '' : ' class="off"'}><td>${cap(j)}${e ? `<small>${e} con experiencia</small>` : ''}</td><td>${n}</td><td>${w}</td><td><span class="step"><button data-act="quota" data-id="${j}" data-n="${Math.max(0, (q ?? n) - step)}" aria-label="Menos ${j}">−</button><output>${q ?? 'auto'}</output><button data-act="quota" data-id="${j}" data-n="${(q ?? n) + step}" aria-label="Más ${j}">+</button><button data-act="quota" data-id="${j}" data-n="-1"${q === undefined ? ' disabled' : ''} aria-label="${j}: volver a automático">Auto</button></span></td></tr>`; }).join('')}</tbody></table>
  ${fixed ? '<div class="acts"><button data-act="quota-all">Volver todos a automático</button></div>' : ''}
  ${sec('Mano de obra que falta', miss.map(([j, n]) => row(cap(j), `${n} ${n === 1 ? 'puesto' : 'puestos'} sin cubrir`)).join('') || mute('Todos los puestos están cubiertos.'))}`;
}

// -------------------------------------------------------- economía y obras
function trade(sim: Sim, s: Settlement): Part[] {
  const b = built(sim, s), routes = routesOf(sim, s), port = harbour(sim, s);
  return [
    { id: 'reservas', title: 'Reservas y precios', icon: 'recursos', open: true, body: stocks(sim, s) },
    { id: 'obras', title: 'Obras', icon: 'construir', open: true, note: b.open ? `${b.open} en marcha` : 'ninguna abierta', body: b.works },
    { id: 'comercio', title: 'Comercio', icon: 'comercio', open: true, body: `<dl>${row('Vendió', `${Math.round(s.sold)} unidades en el último año`)}${row('Compró', `${Math.round(s.bought)} unidades`)}${row('Rutas', routes.map((r) => settLink(sim, r.a === s.id ? r.b : r.a)).join(', ') || 'ninguna activa')}</dl>` },
    { id: 'edificios', title: 'Edificios', icon: 'casa', note: String(b.done), body: b.list },
    { id: 'cuentas', title: 'Producto, empleo y jornales', icon: 'datos', body: townEconomy(sim, s) },
    { id: 'puerto', title: 'Puerto y barcos', icon: 'pez', body: bare(port) },
    { id: 'tierra', title: 'Tierra y Estado', icon: 'normas', body: bare(publicGoods(sim, s)) },
    { id: 'adornos', title: 'Adornos de las calles', icon: 'cultura', note: String(s.deco.length || ''), body: ornaments(sim, s) },
  ];
}
/** Lo que hay, lo que entra y sale, y de dónde se saca. */
function stocks(sim: Sim, s: Settlement): string {
  const w = sim.w, rows = RES.map((r, i) => { const pd = s.prod[i] / TPY, cd = s.cons[i] / TPY, low = s.goal[i] > 0 && s.stock[i] < s.goal[i] * 0.3; return { i, h: `<tr${low ? ' class="low"' : ''}><td>${good(i)}${r}</td><td>${Math.floor(s.stock[i])}<small>/${Math.round(s.cap[i])}</small></td><td>${n1(pd)}</td><td>${n1(cd)}</td><td>${s.price[i].toFixed(1).replace('.', ',')}</td></tr>` }; });
  const over = RES.map((r, i) => [r, s.stock[i] / Math.max(1, s.goal[i])] as const).filter(([, v], i) => v > 1.8 && s.stock[i] > 8).map(([r]) => r), lack = RES.map((r, i) => [r, s.goal[i] ? s.stock[i] / s.goal[i] : 1] as const).filter(([, v]) => v < 0.3).map(([r]) => r);
  const veins = new Map<number, [number, number, number]>(); for (const i of s.ores) { const r = ORE_RES[w.ore[i]]; if (r === undefined || !w.oreN[i]) continue; const v = veins.get(r) ?? [0, 0, 999]; v[0]++; v[1] += w.oreN[i]; v[2] = Math.min(v[2], cheb(w.w, i, s.x, s.y)); veins.set(r, v); }
  let fish = 0, room = 0; for (const i of s.near.fish) { fish += w.fish[i]; room += fishCap(w.biome[i]); } const ripe = s.fields.filter((i) => w.crop[i] >= 200).length, sown = s.fields.filter((i) => w.crop[i] > 1 && w.crop[i] < 200).length, herd = sim.herd(s.id).filter((a) => a.hp > 0).length;
  return `<table><thead><tr><th>Recurso</th><th>Reserva</th><th>Entra/día</th><th>Sale/día</th><th>Precio</th></tr></thead><tbody>${rows.map((q) => q.h).join('')}</tbody></table>
  <dl class="gap">${row('Sobra', over.join(', ') || 'nada')}${row('Escasea', lack.length ? `<span class="warn">${lack.join(', ')}</span>` : 'nada')}</dl>
  ${sec('De dónde sale', `<dl>${[...veins].sort((a, b) => b[1][1] - a[1][1]).map(([r, v]) => row(RES[r], `${v[1]} en ${v[0]} ${v[0] === 1 ? 'veta' : 'vetas'}, la más cercana a ${v[2]} pasos`)).join('')}${row('Bosque', s.near.trees.length ? `${s.near.trees.length} árboles talables a mano` : '<span class="warn">sin árboles cerca</span>')}${row('Campos', `${s.fields.length}: ${sown} creciendo, ${ripe} maduros${seasonOf(sim.tick) === 3 ? ', en reposo por el invierno' : ''}`)}${row('Pesca', room ? `bancos al ${Math.round((fish / room) * 100)} %` : 'no hay agua con peces')}${row('Arbustos', String(s.near.berries.length))}${row('Animales', `${herd} propios`)}</dl>`)}`;
}


/** Lo que adorna las calles, agrupado por la cultura que lo hizo. */
function ornaments(sim: Sim, s: Settlement): string {
  const by = new Map<string, Map<string, number>>(), next = nextOrnament(sim, s); for (const q of s.deco) { const d = ORN[q.o]; if (!d) continue; const m = by.get(d.cult) ?? new Map<string, number>(); m.set(q.o, (m.get(q.o) ?? 0) + 1); by.set(d.cult, m); }
  return ([...by].map(([c, m]) => `<div class="card"><b>Estilo ${esc(COSMO[c].adj)}</b>${[...m].map(([id, n]) => `<div class="kv"><dt>${pic(() => ornamentSprite(id, c), 'face sm')} ${esc(ORN[id].name)}</dt><dd>${n}</dd></div>`).join('')}</div>`).join('') || '<p class="mute">Todavía no hay ninguno. Aparecen cuando el pueblo sabe construir y le sobran materiales.</p>')
    + (next ? `<p class="mute">Lo próximo: ${esc(next.name.toLowerCase())}, ${COST[next.size]} de ${next.of}.</p>` : '');
}
/** Lo que se levanta y lo que ya está en pie. */
function built(sim: Sim, s: Settlement): { open: number; done: number; works: string; list: string } {
  const all = s.bld.map((id) => sim.buildings.get(id)).filter((b): b is Building => !!b), open = all.filter(working), up = all.filter((b) => b.lvl), g = new Map<string, Building[]>(); for (const b of up) { const l = g.get(buildingName(b)) ?? []; l.push(b); g.set(buildingName(b), l); } const wear = up.reduce((a, b) => a + b.hp / maxHp(b), 0) / Math.max(1, up.length);
  return { open: open.length, done: up.length,
    works: `${open.slice(0, 14).map((b) => { const left = b.mat.filter((m) => m[1] > 0.01); return `<div class="card"><div>${link('edificio', b.id, buildingName(b))}<span>${Math.round((b.prog / b.need) * 100)} %</span></div><i class="mini"><b style="width:${(b.prog / b.need) * 100}%"></b></i><small>${left.length ? `Falta acercar ${costText(left)}. Con lo que hay se llega al ${Math.round(supplied(b) * 100)} %.` : 'Tiene todos los materiales en el lugar.'}</small></div>`; }).join('') || mute('No hay obras abiertas.')}${s.next.length ? `<p>Después: ${toPart('proximo', many(s.next.length, 'proyecto pensado', 'proyectos pensados'))}.</p>` : ''}`,
    list: `${bar('Conservación', wear * 100, 100, wear < 0.5)}<dl>${[...g].sort((a, b) => b[1].length - a[1].length).map(([n, l]) => row(n, l.length > 1 ? String(l.length) : link('edificio', l[0].id, 'ver'))).join('')}</dl>${sec('Cuánto entra', `<dl>${row('Viviendas', `lugar para ${s.housing} personas`)}${row('Depósitos', `${Math.round(s.cap[R.FOOD])} de comida, ${Math.round(s.cap[R.WOOD])} de cada material`)}</dl>`)}` };
}

// ---------------------------------------------------------------- gobierno
function rule(sim: Sim, s: Settlement, area: OrgArea): Part[] {
  const c = cityTab(sim, s), k = sim.king(s.kingdom), res = TECHS.find((t) => t.id === k?.research); if (!c) return [];
  return [
    { id: 'autoridades', title: 'Quién gobierna y cuánta autonomía tiene', icon: 'corona', open: true, body: c.autoridades },
    { id: 'ordenanzas', title: 'Ordenanzas', icon: 'normas', open: true, note: many(s.city.ord.length, 'vigente', 'vigentes'), body: c.ordenanzas },
    { id: 'propias', title: 'Leyes propias', icon: 'carta', note: Object.keys(s.city.fuero).length ? String(Object.keys(s.city.fuero).length) : 'rige la ley del reino', body: bare(c.propias) },
    { id: 'costumbres', title: 'Costumbres y pensamiento jurídico', icon: 'cultura', note: s.city.rooted.length ? `${s.city.rooted.length} que obligan` : '', body: c.costumbres },
    { id: 'escuelas', title: 'Escuelas de derecho y filosofía', icon: 'libro', body: bare(c.escuelas) },
    { id: 'saberes', title: 'Enseñanza y saberes', icon: 'tecnica', body: `<dl>${row('En el reino', `${Object.keys(k?.techs ?? {}).length} de ${TECHS.length} saberes${res ? `, investiga ${res.name.toLowerCase()}` : ''}`)}</dl>${townLore(sim, s)}` },
    { id: 'organigrama', title: 'Instituciones y quién responde a quién', icon: 'instituciones', wide: true, body: institutionsTab(sim, s, area) },
    { id: 'escalones', title: 'Qué norma manda sobre cuál', icon: 'escudo', wide: true, body: cityRanks(sim, s) },
    { id: 'arcas', title: 'Cuentas de la ciudad', icon: 'oro', body: bare(c.arcas) }, { id: 'actas', title: 'Libro de actas', icon: 'cronica', note: s.city.hist.length ? '' : 'sin sesiones', body: bare(c.actas) },
  ];
}

// ----------------------------------------------------------------- defensa
function guard(sim: Sim, s: Settlement): Part[] {
  const a = cityArmy(sim, s), men = alive(sim, s, 'soldado'), d = s.def; if (!a) return [];
  return [
    { id: 'guarnicion', title: 'Guarnición', icon: 'general', open: true, body: a.guarnicion + upkeepBox(sim, s) + levy(sim, s) }, { id: 'campana', title: 'En campaña', icon: 'guerras', open: true, body: bare(a.campana) },
    { id: 'murallas', title: 'Murallas y defensa de la plaza', icon: 'escudo', open: true, note: d.st === 'ninguna' ? 'sin murallas' : '', body: bare(a.murallas) },
    { id: 'mandos', title: 'Cadena de mando', icon: 'reinos', wide: true, note: many(men, 'soldado', 'soldados'), body: bare(a.mandos) },
    { id: 'hazanas', title: 'Hechos de armas', icon: 'cronica', body: bare(a.hazanas) }, { id: 'gremio', title: 'Gremio de aventureros', icon: 'aventura', body: bare(townGuild(sim, s)) },
  ];
}

/** Horario, paga y lugar de trabajo de una persona, tal como los usa la simulación. */
export function workLife(sim: Sim, p: import('../sim/state').Person): string {
  const s = sim.sett(p.set); if (!s || p.dead || !sim.adult(p)) return ''; const j = p.job, xp = Object.entries(p.xp).filter(([k, v]) => k !== 'ninguno' && v! > 5).sort((a, b) => b[1]! - a[1]!);
  const t = p.task, near = t && ['trabajar', 'construir'].includes(t.k) ? sim.w.bld[sim.idx(t.x, t.y)] : 0, b = near ? sim.buildings.get(near) : undefined;
  const shift = j === 'guardia' ? (onDuty(sim, p) ? 'de guardia esta quincena' : 'descansa esta quincena') : p.army ? 'en campaña, sin descanso fijo' : ['agricultor'].includes(j) ? 'según la estación: siembra, cosecha y tareas de invierno' : 'de una entrega a la otra; para cuando lo piden el hambre, la sed o el sueño';
  return `<dl>${row('Oficio', esc(j === 'ninguno' ? 'sin oficio fijo' : `${j}, ${levelOf(p)}`))}${row('Estado', esc(stateOf(sim, p)))}${row('Lugar', b ? link('edificio', b.id, buildingName(b)) : t ? `${t.x}, ${t.y}` : 'ninguno ahora')}${row('Horario', shift)}${row('Paga', WAGE[j] ? (p.pay > 0.01 ? `${n1(p.pay)} de oro al año${PUBLIC[j] ? ', más lo que el Estado le da en grano' : ''}` : PUBLIC[j] ? 'en grano, de los depósitos del Estado' : 'el pueblo no tuvo con qué pagarle') : 'en especie: vive de la despensa común')}${row('Antes fue', p.past.map((q) => `${esc(q.j)} hasta ${yearOf(q.t)}`).join(', ') || 'nada más')}</dl>` + xp.slice(0, 5).map(([n, v]) => bar(cap(n), Math.min(1500, v!), 1500)).join('') + (SPECIES[p.sp].life * 0.82 < sim.age(p) ? '<p class="mute">Es una persona mayor: rinde menos y ya no la mandan a tareas pesadas.</p>' : '');
}
