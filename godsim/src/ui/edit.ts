import { WAYS } from '../culture/defense';
import type { Sheet } from './inspector';
import { CURRENTS } from '../law/thought';
import { lawSchool } from '../law/tiers';
import { MAGIC, SCHOOL } from '../magic/spells';
import { THOUGHTS } from '../law/schools';
import { ATTRS, PSY, PSY_BASE, attr, autoGenes, psy } from '../entities/body';
import { SKS, cap as roof, sk } from '../entities/practice';
import { living } from '../orgs/orgs';
import { COAT, HAIRS, SKINS, lookOf } from './person';
import { ARMORS, ARMS, SUITS, suitOf } from '../entities/gear';
import { armText, suitText } from '../entities/kit';
import { SPECIES } from '../entities/species';
import { fullName } from '../entities/life';
import { chiefFit, clerkFit, fullTime, gradeOf } from '../law/city';
import { COSMO } from '../culture/cosmos';
import { fits } from './race';
import { civName } from '../law/legal';
import { GOVS, charisma } from '../politics/kingdom';
import { TECHS } from '../politics/tech';
import { CITY_POSTS, FIXABLE, KING_BARS, LAND_FIELDS, ORES, PERSON_BARS, PERSON_GOODS, POST_NAMES, REALM_POSTS, TOWN_FIELDS, TOWN_FUNDS, TRAITS, ageRange, holders, orgLock, speciesLock, landLock, postLock, publicStock, techLock, type EditTarget, type Field, type Post } from '../sim/edit';
import type { Sim } from '../sim/sim';
import { PERS, RES, S, SKILLS, type Government, type Kingdom, type Person, type Settlement } from '../sim/state';
import type { Pick } from '../render/renderer';
import { BIOMES } from '../world/biomes';
import { FIGURES, INKS, INK_NAMES, PATTERNS, flagOf } from '../politics/flag';
import { KCOL, kcol } from '../render/palette';
import { crest, designPic, flagPic, good } from './icons';
import { esc, link, sec } from './html';

/**
 * Formularios del modo edición. Cada control lleva en `data-ed` el campo y en `data-i` su índice;
 * la aplicación los traduce a una orden. Los límites salen de sim/edit.ts.
 */
const key = (f: string, i?: number | string) => `data-ed="${f}"${i === undefined ? '' : ` data-i="${esc(i)}"`}`;
const val = (n: number, step = 1) => (step < 1 ? Math.round(n * 10) / 10 : Math.round(n));
export const slider = (f: string, name: string, v: number, min = 0, max = 100, i?: number | string) => `<label class="ed"><span>${esc(name)}</span><input type="range" ${key(f, i)} min="${min}" max="${max}" step="1" value="${Math.round(v)}"><output>${Math.round(v)}</output></label>`;
const number = (f: string, name: string, v: number, min: number, max: number, step = 1, i?: number | string, head = '') => `<label class="ed n"><span>${head}${esc(name)}</span><input type="number" inputmode="decimal" ${key(f, i)} min="${min}" max="${max}" step="${step < 1 ? 'any' : step}" value="${val(v, step)}"></label>`;
const text = (f: string, name: string, v: string) => `<label class="ed n"><span>${esc(name)}</span><input type="text" ${key(f)} maxlength="28" value="${esc(v)}" autocomplete="off"></label>`;
const choice = (f: string, name: string, v: string | number, l: [string | number, string][]) => `<label class="ed n"><span>${esc(name)}</span><select ${key(f)}>${l.map(([q, t]) => `<option value="${esc(q)}"${String(q) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const bars = (sim: Sim, o: unknown, l: Record<string, Field>) => Object.entries(l).map(([f, d]) => slider(f, d.name, d.get(sim, o as never), d.min, d.max)).join('');
const nums = (sim: Sim, o: unknown, l: Record<string, Field>) => Object.entries(l).map(([f, d]) => number(f, d.name, d.get(sim, o as never), d.min, d.max, d.step)).join('');
const mute = (t: string) => `<p class="mute">${t}</p>`;
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const faiths = (sim: Sim): [number, string][] => [[0, 'Sin credo'], ...sim.st.religions.filter((r) => !r.dead).map((r) => [r.id, r.name] as [number, string])];

// ------------------------------------------------------------------ cargos
const FIT: Partial<Record<Post, (p: Person) => number>> = { tesorero: clerkFit, alguacil: chiefFit, juez: (p) => p.skills[S.LORE] + p.fame * 0.5, anciano: (p) => -p.born / 100 };
/** Un cargo: quién lo ocupa, cómo quitarlo y a quién poner. Se ofrecen las cuarenta personas más aptas. */
function post(sim: Sim, q: Post, at: number, pool: Person[]): string {
  const now = holders(sim, q, at).map((id) => sim.person(id)).filter((p): p is Person => !!p), fit = FIT[q] ?? charisma, l = pool.filter((p) => !postLock(sim, q, at, p)).map((p) => [fit(p), p] as [number, Person]).sort((a, b) => b[0] - a[0] || a[1].id - b[1].id).slice(0, 40).map((e) => e[1]), many = q === 'concejal' || q === 'juez' || q === 'senador' || q === 'magistrado' || q === 'tribuno' || q === 'anciano';
  const why = !l.length && pool[0] ? postLock(sim, q, at, pool.find((p) => sim.adult(p)) ?? pool[0]) : '';
  return `<div class="post"><b>${POST_NAMES[q]}</b><div>${now.slice(0, 24).map((p) => `<span class="chip">${link('persona', p.id, fullName(p))}<button data-act="unpost" data-id="${q}" data-n="${p.id}" data-at="${at}" aria-label="Quitar a ${esc(fullName(p))}">×</button></span>`).join('') || '<span class="mute">vacante</span>'}${now.length > 24 ? ` y ${now.length - 24} más` : ''}</div>${l.length ? `<select data-post="${q}" data-at="${at}" aria-label="Nombrar en ${POST_NAMES[q].toLowerCase()}"><option value="">${many ? 'Sumar a…' : now.length ? 'Reemplazar por…' : 'Nombrar a…'}</option>${l.map((p) => `<option value="${p.id}">${esc(fullName(p))}, ${Math.floor(sim.age(p))} años, mando ${Math.round(p.skills[S.LEAD])}</option>`).join('')}</select>` : why ? mute(cap(why) + '.') : ''}</div>`;
}

// ------------------------------------------------------------------ persona
function person(sim: Sim, p: Person): string {
  const s = sim.sett(p.set), k = sim.kingOf(p), [lo, hi] = ageRange(sim, p), ruler = k?.ruler === p.id;
  const posts = ([...(k ? REALM_POSTS.map((q) => [q, k.id] as [Post, number]) : []), ...(s ? CITY_POSTS.map((q) => [q, s.id] as [Post, number]) : [])]).map(([q, at]) => { const on = holders(sim, q, at).includes(p.id), no = on ? '' : postLock(sim, q, at, p); return { q, at, on, no }; }), open = posts.filter((o) => !o.no), shut = posts.filter((o) => o.no);
  return `<header><small>Modo edición · ${esc(SPECIES[p.sp].name)}</small><h2>${esc(fullName(p))}</h2><p>Cada cambio vale al soltar el control. La vida sigue: el hambre, la edad y el trato mueven estos valores.</p></header>
  ${sec('Identidad', text('name', 'Nombre', p.name) + text('fam', 'Familia', p.fam) + text('nick', 'Apodo', p.nick ?? '') + (speciesLock(sim, p) ? mute(`Especie: ${SPECIES[p.sp].name}. No se puede cambiar porque ${speciesLock(sim, p)}.`) : choice('sp', 'Especie', p.sp, SPECIES.map((d, i) => [i, cap(d.name)] as [number, string]))) + (lo < hi ? number('age', `Edad (de ${lo} a ${hi})`, Math.floor(sim.age(p)), lo, hi) : '') + choice('civ', 'Condición', p.master ? '' : p.civ, [...(p.master ? [['', civName(p)] as [string, string]] : []), [0, 'Forastero'], [1, 'Ciudadano'], [2, 'Noble'], [3, 'Liberto']]) + choice('religion', 'Religión', p.religion, faiths(sim)) + (!sim.adult(p) ? mute('Es menor: todavía no tiene oficio.') : ruler || (s?.mayor === p.id && fullTime(sim, s)) ? mute('Gobernar es su oficio.') : p.army ? mute('Está en campaña: el oficio se cambia cuando vuelva.') : choice('job', 'Oficio', p.fix, [['', `Lo decide el pueblo (hoy: ${p.job})`], ...FIXABLE.map((j) => [j, cap(j)] as [string, string])])) + (p.sick ? `<div class="acts"><button data-act="ed" data-id="sick" data-n="0">Curar la enfermedad</button></div>` : ''))}
  ${sec('Aspecto', choice('look', 'Piel y cabello', lookOf(p), (SKINS[p.sp] ?? COAT).map((q, i) => [i, SKINS[p.sp] ? `Piel ${q}, cabello ${HAIRS[p.sp][i]}` : cap(q)] as [number, string])) + ((p.ink?.length ?? 0) < 6 ? text('ink', 'Sumar un tatuaje', '') : '') + (p.ink?.length ? `<div class="acts">${p.ink.map((t, i) => `<button data-act="ed" data-id="ink" data-i="${i}" data-n="0">Quitar «${esc(t)}»</button>`).join('')}</div>` : '') + mute('La ropa sale del oficio y del reino: se cambia cambiando esos dos.'))}
  ${sec('Atributos de nacimiento', ATTRS.map((a, i) => slider('gen', a.name, autoGenes(p)[i], 5, 95, i)).join('') + mute(`Sobre esto pesan la especie, los rasgos, la edad y las heridas. Hoy valen: ${ATTRS.map((a, i) => `${a.name.toLowerCase()} ${Math.round(attr(sim, p, i))}`).join(', ')}.`))}
  ${sec('Aptitudes', SKILLS.map((n, i) => slider('skills', n, p.skills[i], 0, 100, i)).join(''))}
  ${sec('Personalidad', PERS.map((n, i) => slider('pers', n, p.pers[i], 0, 100, i)).join(''))}
  ${sec('Carácter', PSY.filter((d) => !PSY_BASE.has(d.id)).map((d) => slider('bent', d.name, psy(p, d.id), 0, 100, d.id)).join(''))}
  ${sec('Habilidades', `<details class="fold" data-key="sks"><summary>Ajustar una por una<span>${SKS.length}</span></summary>${SKS.map((d) => slider('sk', d.name, sk(p, d.id), 0, 100, d.id)).join('')}</details>` + mute(`Practicando no pasaría de su techo, entre ${Math.round(Math.min(...SKS.map((d) => roof(p, d.id))))} y ${Math.round(Math.max(...SKS.map((d) => roof(p, d.id))))}. Editando, sí.`))}
  ${sec('Rasgos', `<div class="acts">${Object.entries(TRAITS).map(([t, d]) => `<button data-act="ed" data-id="trait" data-i="${t}" data-n="${p.traits.includes(t) ? 0 : 1}" aria-pressed="${p.traits.includes(t)}" title="${esc(cap(d.d))}">${cap(t)}</button>`).join('')}</div>` + mute(Object.entries(TRAITS).filter(([t]) => p.traits.includes(t)).map(([t, d]) => `${cap(t)}: ${d.d}.`).join(' ') || 'Tocá uno para dárselo.'))}
  ${sec('Vínculos', [...p.rel].sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).map((r) => [r, sim.person(r.id)] as const).filter(([, q]) => q && !q.dead).slice(0, 10).map(([r, q]) => slider('bond', fullName(q!), r.v, -100, 100, r.id)).join('') + (s ? choice('bond', 'Presentarle a', '', [['', 'Elegí a alguien'], ...sim.mem(s.id).filter((q) => !q.dead && q.id !== p.id && !p.rel.some((r) => r.id === q.id)).sort((a, b) => b.fame - a.fame || a.id - b.id).slice(0, 40).map((q) => [q.id, fullName(q)] as [number, string])]) : '') + mute('El cambio vale para los dos.'))}
  ${sec('Gremio', orgLock(sim, p) ? mute(`No se puede cambiar: ${orgLock(sim, p)}.`) : living(sim, 'aventureros').length ? choice('org', 'Pertenece a', p.adv?.org ?? 0, [[0, 'Ninguno'], ...living(sim, 'aventureros').map((o) => [o.id, o.name] as [number, string])]) : mute('Todavía no hay gremios de aventureros en el mundo.'))}
  ${sec('Cargos', `<div class="acts">${open.map((o) => `<button data-act="${o.on ? 'unpost' : 'post'}" data-id="${o.q}" data-at="${o.at}" data-n="${p.id}" aria-pressed="${o.on}">${POST_NAMES[o.q]}</button>`).join('')}</div>` + (shut.length ? `<details class="fold" data-key="noposts"><summary>No puede ocupar<span>${shut.length}</span></summary>${shut.map((o) => `<div class="kv"><dt>${POST_NAMES[o.q]}</dt><dd>${cap(o.no)}.</dd></div>`).join('')}</details>` : ''))}
  ${sec('Estado', bars(sim, p, PERSON_BARS) + (p.body?.w.length || p.bleed ? '<div class="acts"><button data-act="ed" data-id="heal" data-n="1">Borrar heridas y cicatrices</button></div>' : ''))}
  ${sim.adult(p) ? sec('Magia', choice('magic', 'Escuela', p.magic, [['', 'Ninguna'], ...MAGIC.map((m) => [m.id, m.name] as [string, string])]) + mute(p.magic ? `En la guerra: ${SCHOOL[p.magic].war} En la ciudad: ${SCHOOL[p.magic].peace}` : 'Elegí una escuela y despierta su don.')) : ''}
  ${sec('Bienes', choice('arm', 'Tipo de arma', p.arm, ARMS.map((a, i) => [i, a.name] as [number, string])) + choice('alt', 'Segunda arma', p.alt?.arm ?? 0, ARMS.map((a, i) => [i, i ? a.name : 'Ninguna'] as [number, string])) + choice('suit', 'Armadura', p.suit || -p.armor, [[0, 'Ninguna'], ...[1, 2, 3].map((i) => [-i, `${ARMORS[i].name} (común)`] as [number, string]), ...SUITS.map((u, i) => [i, `${u.name} (${u.race ? SPECIES.find((d) => d.key === u.race)!.adj : COSMO[u.cult!]?.adj ?? ''}, ${['', 'ligera', 'intermedia', 'pesada'][u.cls]})`] as [number, string]).slice(1)]) + nums(sim, p, PERSON_GOODS) + mute(`${ARMS[p.arm].desc} ${armText(ARMS[p.arm])}.`) + (p.armor ? mute(suitText(suitOf(p))) : ''))}`;
}

// ------------------------------------------------------------------ ciudad
function town(sim: Sim, s: Settlement): string {
  const pool = sim.mem(s.id).filter((p) => !p.dead), c = s.city;
  return `<header><small>Modo edición · ciudad</small><h2>${esc(s.name)}</h2><p>Los nombramientos valen en el acto. Los vecinos pueden cambiarlos en la próxima elección.</p></header>
  ${sec('Ciudad', text('name', 'Nombre', s.name) + bars(sim, s, TOWN_FIELDS) + choice('thought', 'Escuela filosófica', s.thought, [['', 'Ninguna'], ...THOUGHTS.map((t) => [t.id, t.name] as [string, string])]) + (lawSchool(sim, s) ? choice('juris', 'Escuela de derecho', s.juris, [['', 'Ninguna'], ...CURRENTS.map((t) => [t.id, t.name] as [string, string])]) : '') + mute(`Autonomía ${gradeOf(c.auto)}. ${c.charter >= 0 ? 'La fijaste vos: el reino no la mueve.' : 'Hoy sale del régimen y las leyes del reino.'}`) + (c.charter >= 0 ? '<div class="acts"><button data-act="ed" data-id="auto" data-n="-1">Que la decida el reino</button></div>' : ''))}
  ${sec('Autoridades', CITY_POSTS.map((q) => post(sim, q, s.id, pool)).join(''))}
  ${sec('Leyes propias', '<div class="acts"><button data-act="tab" data-id="gobierno">Ordenanzas y fuero de la ciudad</button></div>')}
  ${sec('Arcas y templo', nums(sim, s, TOWN_FUNDS))}
  ${sec('Recursos', mute('Despensa es lo que usa el pueblo; Estado, lo que el reino guarda acá. Lo que pase la capacidad se echa a perder.') + `<table class="grid"><thead><tr><th>Recurso</th><th>Despensa</th><th>Estado</th></tr></thead><tbody>${RES.map((n, r) => `<tr><td>${good(r)}${n}<small>entran ${Math.round(s.cap[r])}</small></td><td><input type="number" inputmode="decimal" ${key('stock', r)} min="0" max="99999" step="any" value="${Math.round(s.stock[r])}" aria-label="${n} en la despensa"></td><td><input type="number" inputmode="decimal" ${key('fisc', r)} min="0" max="99999" step="any" value="${Math.round(s.fisc[r])}" aria-label="${n} del Estado"></td></tr>`).join('')}</tbody></table>`)}`;
}

// ------------------------------------------------------------------ reino
/** Taller de banderas: fondo, diseño, segundo color y figura, con la muestra de cada opción sobre la bandera actual. */
function heraldry(sim: Sim, k: Kingdom): string {
  const f = flagOf(k), col = kcol(k.color), same = sim.livingKings().find((o) => o !== k && kcol(o.color) === col), b = (i: 'p' | 'c' | 'e', n: number, name: string, body: string, cls = '') => `<button class="${cls}" data-act="ed" data-id="flag" data-i="${i}" data-n="${n}" aria-pressed="${f[i] === n}" title="${esc(name)}" aria-label="${esc(name)}">${body}</button>`, dot = (c: string) => `<i class="dot" style="background:${c}"></i>`;
  return `<div class="flagtop">${flagPic(k, 'flag big')}${crest(k, 'xl')}</div>
  <h4>Color del reino</h4><div class="picks">${KCOL.map((c, n) => `<button data-act="ed" data-id="color" data-n="${n}" aria-pressed="${col === c}" aria-label="Color ${n + 1}">${dot(c)}</button>`).join('')}</div><label class="ed n"><span>Otro color</span><input type="color" ${key('color')} value="${col}"></label>${same ? mute(`${esc(same.name)} usa el mismo color: en el mapa se van a confundir.`) : ''}
  <h4>Diseño</h4><div class="picks">${PATTERNS.map((n, p) => b('p', p, n, designPic(col, { ...f, p, e: 0 }))).join('')}</div>
  <h4>Segundo color</h4><div class="picks">${INKS.map((c, n) => b('c', n, INK_NAMES[n], dot(c))).join('')}</div>
  <h4>Figura</h4><div class="picks">${FIGURES.map((n, e) => b('e', e, n, designPic(col, { ...f, e }))).join('')}</div>`;
}
function realm(sim: Sim, k: Kingdom): string {
  const setts = sim.livingSetts(k.id), pool = setts.flatMap((s) => sim.mem(s.id)).filter((p) => !p.dead), bodies = REALM_POSTS.filter((q) => q === 'gobernante' || q === 'heredero' || q === 'general' || k.legal.inst.some((i) => i.k === { senador: 'senado', magistrado: 'magistrados', tribuno: 'tribunado', anciano: 'ancianos' }[q as 'senador']));
  return `<header><small>Modo edición · reino</small><h2>${esc(k.name)}</h2><p>Los cambios valen en el acto. Después, las instituciones siguen su curso.</p></header>
  ${sec('Reino', text('name', 'Nombre', k.base) + (setts.length > 1 ? choice('capital', 'Capital', k.capital, setts.map((s) => [s.id, `${s.name} (${s.pop})`])) : '') + (sim.st.religions.some((r) => !r.dead) ? choice('religion', 'Culto oficial', k.religion, faiths(sim).filter(([id]) => id || !k.religion)) : ''))}
  ${sec('Bandera y color', heraldry(sim, k))}
  ${sec('Mandatarios y funcionarios', bodies.map((q) => post(sim, q, k.id, pool)).join('') + mute('Alcaldes, concejales y jueces se nombran en cada ciudad.') + `<div class="acts">${setts.slice(0, 12).map((s) => link('asentamiento', s.id, s.name)).join('')}</div>`)}
  ${sec('Régimen', `<div class="acts">${(Object.keys(GOVS) as Government[]).map((g) => `<button data-act="regime" data-id="${g}" aria-pressed="${g === k.gov}">${GOVS[g].label}</button>`).join('')}</div>` + mute('Instala las leyes fundamentales de esa forma de gobierno y quita las que no tolera.'))}
  ${sec('Leyes', '<div class="acts"><button data-act="to-laws" data-id="imponer">Sancionar, reformar o derogar leyes</button></div>')}
  ${sec('Situación', bars(sim, k, KING_BARS))}
  ${sec('Recursos del Estado', number('treasury', 'Oro del tesoro', k.treasury, 0, 99999, 0.1) + mute('Bienes públicos de todo el reino. Lo que agregues aparece en la capital; lo que quites sale de todos los depósitos.') + RES.map((n, r) => number('fisc', n, publicStock(sim, k, r), 0, 99999, 1, r, good(r))).join(''))}
  ${sec('Saberes', `<div class="acts">${TECHS.map((t) => { const on = k.techs[t.id] !== undefined, no = techLock(k, t.id); return `<button data-act="ed" data-id="tech" data-i="${t.id}" data-n="${on ? 0 : 1}" aria-pressed="${on}"${no ? ` disabled title="${esc(cap(no))}"` : ` title="${esc(t.effect)}"`}>${t.name}</button>`; }).join('')}</div>` + mute('Los apagados dependen de otro saber.'))}`;
}

// ------------------------------------------------------------------ terreno
function land(sim: Sim, i: number): string {
  const w = sim.w, rows = Object.entries(LAND_FIELDS).filter(([f]) => f !== 'oreN' || w.ore[i]), can = rows.filter(([f]) => !landLock(sim, i, f)), ore = landLock(sim, i, 'oreN');
  return `<header><small>Modo edición · terreno ${i % w.w}, ${(i / w.w) | 0}</small><h2>${BIOMES[w.biome[i]].name}</h2><p>Para zonas enteras están las herramientas de Terreno.</p></header>
  ${sec('Recursos de esta casilla', (ore ? mute(`No se puede poner un yacimiento: ${ore}.`) : choice('ore', 'Yacimiento', w.ore[i], ORES.map(([o, n]) => [o, n] as [number, string]).concat(ORES.some((o) => o[0] === w.ore[i]) ? [] : [[w.ore[i], 'Mina agotada']]))) + can.map(([f, d]) => slider(f, d.name, d.get(sim, i as never), d.min, d.max)).join(''))}`;
}

function culture(sim: Sim, id: number): string {
  const c = sim.culture(id)!; return `<header><small>Modo edición · cultura</small><h2>${esc(c.name)}</h2><p>La cosmovisión decide su arma, sus leyes y los oficios que honra.</p></header>
  ${sec('Identidad', text('name', 'Nombre', c.name) + choice('cosmos', 'Cosmovisión', c.cosmos, fits(c.sp).map((q) => [q.id, q.name] as [string, string])) + slider('ripe', 'Madurez', c.ripe) + mute('Con 30 forja su arma, con 55 dicta su primera ley y con 80 la segunda.'))}
  ${sec('Cómo se defiende', choice('way', 'Costumbre', c.fort.way, Object.entries(WAYS).map(([id, d]) => [id, d.name] as [string, string])) + slider('fort', 'Aprecio por los muros', c.fort.v) + mute(WAYS[c.fort.way].desc))}`;
}
/** Qué se puede editar de lo que está a la vista; null si no se edita. */
export function editable(sim: Sim, t: Pick | Sheet): EditTarget | null {
  if (t.kind === 'persona') return sim.person(t.id) ? 'persona' : null; if (t.kind === 'asentamiento') return sim.sett(t.id) ? 'pueblo' : null; if (t.kind === 'reino') { const k = sim.king(t.id); return k && !k.dead ? 'reino' : null; } if (t.kind === 'cultura') return sim.culture(t.id) ? 'cultura' : null; return t.kind === 'tile' ? 'tierra' : null;
}
export function editView(sim: Sim, what: EditTarget, id: number): string { return what === 'persona' ? person(sim, sim.person(id)!) : what === 'pueblo' ? town(sim, sim.sett(id)!) : what === 'reino' ? realm(sim, sim.king(id)!) : what === 'cultura' ? culture(sim, id) : land(sim, id); }
