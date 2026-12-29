import { GOALS } from '../src/military/tables';
import { describe, expect, it, vi } from 'vitest';
import { ACTIONS, FAV, RECENT, bindKey, defaults, keyOf, moveTo, ordered, owner, prefs, read, star, used } from '../src/ui/prefs';
import { BEHIND, CATEGORIES, FRONT, RUINOUS, hiddenIn, homeOf, isBasic, toolsOf, windows } from '../src/ui/catalog';
import { GROUPS, toolById } from '../src/ui/tools';
import { hasIcon } from '../src/ui/icons';
import { PANELS } from '../src/ui/panels';
import { LAYERS, LAYER_SETS, legend } from '../src/render/overlay';
import { configHtml, setPref } from '../src/ui/settings';
import { dwell, place, rest } from '../src/ui/hover';
import { diplomacy, glance, glanceHtml, landOf, refAt, type Glance } from '../src/ui/glance';
import { fit, search } from '../src/ui/find';
import { forecast, grave, reach, targets } from '../src/ui/aim';
import { CITY_COLS, REALM_COLS, comparePanel, newCompareUi, ranked, setCompare } from '../src/ui/compare';
import { freeDock } from '../src/ui/window';
import { OPEN, optsHtml, systemHtml, trayHtml, tabsHtml, worksOf } from '../src/ui/bar';
import { SPECIES } from '../src/entities/races';
import { fullName } from '../src/entities/life';
import { legalCase } from '../src/sim/cases';
import { S, type Army } from '../src/sim/state';
import { TPY } from '../src/core/calendar';
import { CATS, catOf } from '../src/news/events';
import { run } from './helpers';

const val = (g: Glance | null, k: string) => [...(g?.rows ?? []), ...(g?.more ?? [])].find(([n]) => n === k)?.[1];
const n0 = (v: number) => Math.round(v).toLocaleString('es-AR');

describe('barra de herramientas', () => {
  const all = GROUPS.flatMap((g) => g.sets.flat()).map((t) => t.id), placed = CATEGORIES.flatMap((c) => c.subs.flatMap((s) => s.tools));
  it('no perdió ninguna herramienta y ninguna está dos veces', () => { expect([...placed].sort()).toEqual([...new Set(all)].sort()); });
  it('usa íconos, ventanas y categorías que existen', () => {
    expect(CATEGORIES.map((c) => c.name)).toEqual(['Creación', 'Vida', 'Civilizaciones', 'Naturaleza', 'Militar', 'Magia', 'Destrucción', 'Administración']);
    const ids = new Set<string>(PANELS.map((p) => p[0])); for (const c of CATEGORIES) { expect(hasIcon(c.icon), c.icon).toBe(true); for (const s of c.subs) for (const p of s.panels ?? []) expect(ids.has(p), p).toBe(true); }
    for (const id of RUINOUS) { expect(toolById(id), id).toBeTruthy(); expect(toolById(id)!.drag, id).toBe(false); }
  });
  it('en básico oculta algo, dice cuánto, y con «ver todo» no falta nada', () => {
    const p = { ...defaults(), mode: 'basico' as const }; let few = 0, hid = 0; for (const c of CATEGORIES) for (const s of c.subs) { few += toolsOf(s, p).length; hid += hiddenIn(s, p); expect(toolsOf(s, p, true).length).toBe(s.tools.length); } expect(few + hid).toBe(placed.length); expect(hid).toBeGreaterThan(50); expect(few).toBeGreaterThan(50); for (const id of placed) if (isBasic(id)) expect(homeOf(id)).toBeTruthy();
  });
  it('cada ventana está una sola vez: a la vista o en «Más», en todos los modos', () => {
    const ids = PANELS.map((p) => p[0]).sort(); expect(FRONT).toEqual(['cronica', 'favoritos', 'historias', 'reinos', 'ciudades', 'personas', 'guerras']); expect(BEHIND.map(([n]) => n)).toEqual(['Poder', 'Saber y fe', 'Fantasía', 'Análisis']);
    for (const m of ['basico', 'avanzado', 'admin'] as const) { const w = windows(m); expect([...w.front, ...w.behind.flatMap(([, l]) => l)].sort(), m).toEqual(ids); for (const [n, l] of w.behind) expect(l.length, n).toBeGreaterThan(0); } expect(windows('admin').front.slice(0, 2)).toEqual(['comparar', 'datos']);
    const shut = trayHtml('mundo'); for (const p of FRONT) expect(shut).toContain(`data-panel="${p}"`); for (const [, l] of BEHIND) for (const p of l) expect(shut).not.toContain(`data-panel="${p}"`); expect(shut).toContain('aria-expanded="false"');
    prefs.world = true; const all = trayHtml('mundo'); prefs.world = false; for (const p of ids) expect(all.split(`data-panel="${p}"`).length, p).toBe(2); expect(all).toContain('aria-expanded="true"');
  });
  it('lo del programa vive en el menú de arriba y no en la barra', () => { for (const a of ['new', 'saves', 'config', 'help']) { expect(systemHtml()).toContain(`data-act="${a}"`); expect(trayHtml('mundo') + tabsHtml()).not.toContain(`data-act="${a}"`); } });
  it('hay una sola fila de herramientas y, con más de tres subcategorías, una fila fina', () => {
    for (const id of placed) { const t = toolById(id)!; if (!t.swatch) vi.spyOn(t, 'icon').mockReturnValue('x'); }
    for (const c of CATEGORIES) for (const s of c.subs) {
      OPEN.sub[c.id] = s.id; const h = trayHtml(c.id); expect(h.split('class="row"').length, s.id).toBe(2); expect(h.split('class="reel"').length).toBe(2); expect(h.includes('class="thin"'), c.id).toBe(c.subs.length > 3); for (const t of toolsOf(s)) expect(h).toContain(`data-tool="${t.id}"`);
      for (const p of s.panels ?? []) expect(h).toContain(s.tools.length ? `class="lk" data-panel="${p}"` : `data-panel="${p}"`); expect(h.includes('data-act="opts"')).toBe(!!s.works); expect(h).not.toContain('data-build'); expect(worksOf(c.id)).toBe(s.works ? s : null);
    } OPEN.sub = {}; vi.restoreAllMocks(); const o = optsHtml(worksOf('mundo', 'e-casa')!); for (const k of ['done:1', 'done:0', 'lvl:1', 'lvl:2', 'lvl:3']) expect(o).toContain(`data-build="${k}"`); expect(o).toContain('data-arq'); expect(worksOf('mundo', 'rayo')).toBeNull();
  });
  it('las 45 razas siguen en la barra y en el buscador, con su nombre entero', () => { expect(SPECIES.length).toBe(45); const s = legalCase('liga', 2); SPECIES.forEach((d, i) => { const t = toolById('s' + i)!; expect(homeOf(t.id)?.[0].id, d.plural).toBe('vida'); expect(search(s, t.name).tools.map((q) => q.id)).toContain(t.id); }); });
  it('cada pestaña dibuja su bandeja', () => { for (const id of CATEGORIES.map((c) => c.id)) expect(tabsHtml()).toContain(`data-group="${id}"`); for (const id of ['mano', 'mundo', 'vista']) { expect(tabsHtml()).toContain(`data-group="${id}"`); expect(trayHtml(id).length, id).toBeGreaterThan(40); } });
});

describe('preferencias', () => {
  it('leen sólo lo que entienden', () => {
    expect(read(null)).toEqual(defaults()); expect(read('{roto')).toEqual(defaults()); expect(read('null')).toEqual(defaults()); const p = read(JSON.stringify({ mode: 'raro', scale: 99, delay: 'x', fav: [1, 'rayo'], keys: { rayo: 'z', a: 3 }, order: { ruina: ['bomba'] } }));
    expect(p.mode).toBe('avanzado'); expect(p.scale).toBe(1.6); expect(p.delay).toBe(defaults().delay); expect(p.fav).toEqual(['rayo']); expect(p.keys).toEqual({ rayo: 'z' });
  });
  it('las de una versión anterior conservan lo propio y descartan lo que ya no existe', () => {
    const p = read(JSON.stringify({ mode: 'basico', scale: 1.15, fold: true, open: false, fav: ['s6', 'rayo'], recent: ['purificar'], order: { guerra: ['t-paz', 't-guerra'] }, keys: { acido: 'z', barra: 'h' } })); expect(p).toEqual({ ...defaults(), mode: 'basico', scale: 1.15, open: false, fav: ['s6', 'rayo'], recent: ['purificar'], order: { guerra: ['t-paz', 't-guerra'] }, keys: { acido: 'z', barra: 'h' } });
    expect('fold' in p).toBe(false); expect(p.shrink).toBe(true); expect(read('{"shrink":false,"world":true}')).toEqual({ ...defaults(), shrink: false, world: true }); for (const id of [...p.fav, ...p.recent, 'acido']) expect(homeOf(id), id).toBeTruthy(); expect(configHtml({ st: { press: { note: {} }, off: [] } } as never, {} as never)).toContain('data-pref="shrink:');
  });
  it('recuerdan recientes, favoritas y orden', () => {
    const p = defaults(); for (let i = 0; i < 12; i++) used(p, `t${i}`); used(p, 't8'); expect(p.recent.length).toBe(RECENT); expect(p.recent[0]).toBe('t8'); expect(new Set(p.recent).size).toBe(RECENT);
    expect(star(p, 'rayo')).toBe(true); star(p, 'bomba'); moveTo(p, FAV, p.fav, 'bomba', 0); expect(p.fav).toEqual(['bomba', 'rayo']); expect(star(p, 'rayo')).toBe(false);
    moveTo(p, 'g', ['a', 'b', 'c'], 'c', 0); expect(ordered(p, 'g', ['a', 'b', 'c', 'nueva'])).toEqual(['c', 'a', 'b', 'nueva']);
  });
  it('una tecla tiene un solo dueño y las fijas no se tocan', () => {
    const p = defaults(); expect(new Set(ACTIONS.map((a) => a[2])).size).toBe(ACTIONS.length); expect(bindKey(p, 'rayo', 'w')).not.toBe(''); expect(bindKey(p, 'rayo', '3')).not.toBe(''); expect(bindKey(p, 'rayo', 'b')).toBe(''); expect(owner(p, 'b')).toBe('rayo'); expect(keyOf(p, 'buscar')).toBe('');
    bindKey(p, 'buscar', 'b'); expect(owner(p, 'b')).toBe('buscar'); expect(p.keys.rayo).toBeUndefined();
  });
  it('se cambian por texto y se reponen sin perder las favoritas', () => { const p = defaults(); p.fav = ['rayo']; setPref(p, 'mode:admin', defaults()); setPref(p, 'scale:1.15', defaults()); setPref(p, 'ask:0', defaults()); expect([p.mode, p.scale, p.ask]).toEqual(['admin', 1.15, false]); setPref(p, 'reset:1', defaults()); expect(p).toEqual({ ...defaults(), fav: ['rayo'] }); });
});

describe('ficha al pasar el cursor', () => {
  it('espera, se amplía al quedarse quieto y no parpadea', () => {
    let d = dwell(rest(), 'a:1', 1000, true, 350, 1500); expect(d.shown).toBe(false); d = dwell(d, 'a:1', 1200, false, 350, 1500); expect(d.shown).toBe(false); d = dwell(d, 'a:1', 1360, false, 350, 1500); expect([d.shown, d.deep]).toEqual([true, false]);
    d = dwell(d, 'a:1', 2000, true, 350, 1500); expect(d.deep).toBe(false); d = dwell(d, 'a:1', 3600, false, 350, 1500); expect(d.deep).toBe(true);
    d = dwell(d, 'b:2', 3650, true, 350, 1500); expect(d.shown).toBe(false); d = dwell(d, 'b:2', 3750, false, 350, 1500); expect([d.shown, d.deep]).toEqual([true, false]); expect(dwell(d, '', 3800, true, 350, 1500).shown).toBe(false); expect(dwell(dwell(rest(), 'a', 0, true, 350, 1500), 'a', 400, false, 350, 1500, true).deep).toBe(true);
  });
  it('nunca se sale de la pantalla ni tapa el cursor', () => { const box = { l: 0, t: 60, r: 1366, b: 560 }; for (let x = 0; x <= 1366; x += 61) for (let y = 60; y <= 560; y += 25) { const [a, b] = place(x, y, 330, 300, box); expect(a >= 0 && a + 330 <= 1366 && b >= 60 && b + 300 <= 560, `${x},${y}`).toBe(true); expect(x > a && x < a + 330 && y > b && y < b + 300, `${x},${y}`).toBe(false); } });

  const sim = legalCase('militar', 3); run(sim, TPY); const s = sim.livingSetts().sort((a, b) => b.pop - a.pop)[0], k = sim.king(s.kingdom)!;
  it('de una ciudad y un reino dice lo mismo que el estado', () => {
    const g = glance(sim, { kind: 'asentamiento', id: s.id }); expect(g!.title).toBe(s.name); expect(val(g, 'Habitantes')).toBe(n0(s.pop)); expect(val(g, 'Reino')).toBe(k.name); expect(val(g, 'Cultura')).toContain(sim.culture(s.culture)!.name); expect(val(g, 'Viviendas')).toContain(n0(s.housing)); expect(g!.rows.length).toBeLessThanOrEqual(8);
    const r = glance(sim, { kind: 'reino', id: k.id }); expect(val(r, 'Habitantes')).toBe(n0(k.pop)); expect(val(r, 'Ciudades')).toBe(n0(sim.livingSetts(k.id).length)); expect(val(r, 'Gobierna')).toContain(fullName(sim.person(k.ruler)!)); expect(val(r, 'En armas')).toBe(n0(k.army)); expect(val(r, 'Estabilidad')).toBe(`${n0(k.legal.stab)} de 100`); expect(val(r, 'Diplomacia')).toBe(diplomacy(sim, k)[0]); expect(r!.rows.length).toBeLessThanOrEqual(8);
    let own = 0; for (const o of sim.w.owner) if (o && sim.sett(o)?.kingdom === k.id) own++; expect(landOf(sim, k.id)).toBe(own);
  });
  it('de cualquier persona, edificio, animal o casillero, sin huecos ni errores', () => {
    for (const p of sim.st.people.slice(0, 300)) { const g = glance(sim, { kind: 'persona', id: p.id })!; expect(g.title).toBe(fullName(p)); expect(g.rows.length).toBeGreaterThanOrEqual(4); expect(g.rows.length).toBeLessThanOrEqual(8); for (const [, v] of [...g.rows, ...g.more]) expect(v).not.toMatch(/undefined|NaN|null|<|&\w+;/); }
    for (const b of sim.st.buildings) { const g = glance(sim, { kind: 'edificio', id: b.id })!; expect(g.rows.length).toBeLessThanOrEqual(8); for (const [, v] of [...g.rows, ...g.more]) expect(v).not.toMatch(/undefined|NaN|</); }
    for (const a of sim.st.animals.slice(0, 40)) expect(glance(sim, { kind: 'animal', id: a.id })!.rows.length).toBe(4); for (let i = 0; i < sim.w.biome.length; i += 97) expect(glance(sim, { kind: 'tile', id: i })).toBeTruthy(); expect(glance(sim, { kind: 'persona', id: 99999999 })).toBeNull(); expect(glance(sim, { kind: 'barco', id: 99999999 })).toBeNull();
  });
  it('de una hueste, un barco, una guarida, una criatura, un muro y un puerto', () => {
    const men = sim.mem(s.id).filter((p) => sim.adult(p)).slice(0, 6), foe = sim.livingSetts().find((t) => t !== s) ?? s, a = { id: 777001, kingdom: k.id, men: men.map((p) => p.id), size0: 9, general: men[0].id, target: foe.id, from: s.id, state: 'marcha', goal: 'campal', food: 40, morale: 70, war: 0, sea: 0 } as unknown as Army; sim.st.armies.push(a);
    const g = glance(sim, { kind: 'hueste', id: a.id }); expect(val(g, 'Soldados')).toBe('6, de 9 que salieron'); expect(val(g, 'Manda')).toContain(fullName(men[0])); expect(val(g, 'Reino')).toBe(k.name); expect(val(g, 'Objetivo')).toBe(GOALS.campal[0].toLowerCase()); expect(val(g, 'Fuerza')).toContain(n0(men.reduce((n, p) => n + p.skills[S.COMBAT], 0) / 6)); men[1].army = a.id; expect(refAt(sim, { kind: 'persona', id: men[1].id }, 1, false)).toEqual({ kind: 'hueste', id: a.id }); expect(refAt(sim, { kind: 'persona', id: men[1].id }, 3, false)?.kind).toBe('persona'); men[1].army = 0; sim.st.armies.pop();
    const sea = legalCase('estrecho', 2); run(sea, TPY * 2); expect(sea.st.ships.length).toBeGreaterThan(0); for (const q of sea.st.ships) { const v = glance(sea, { kind: 'barco', id: q.id }); expect(v!.title).toContain(q.name); expect(val(v, 'Puerto')).toBe(sea.sett(q.set)?.name); } const port = sea.st.buildings.find((b) => b.type === 'puerto')!; expect(val(glance(sea, { kind: 'edificio', id: port.id }), 'Barcos')).toBeTruthy();
    for (const l of sim.st.lairs) expect(glance(sim, { kind: 'guarida', id: l.id })).toBeTruthy(); const wall = sim.livingSetts().find((t) => t.wallsMax && t.ring.t.length); if (wall) { const w = glance(sim, { kind: 'muro', id: wall.ring.t[0] }); expect(val(w, 'Defiende')).toBe(wall.name); expect(refAt(sim, { kind: 'tile', id: wall.ring.t[0] }, 2, false)?.kind).toBe('muro'); }
  });
  it('elige reino o ciudad según dónde y desde qué altura se mira', () => { const i = sim.idx(s.x, s.y), o = [...sim.w.owner.keys()].find((q) => sim.w.owner[q] === s.id && !s.ring.t.includes(q) && Math.max(Math.abs((q % sim.w.w) - s.x), Math.abs(((q / sim.w.w) | 0) - s.y)) > 10)!; expect(refAt(sim, { kind: 'tile', id: i }, 2, false)).toEqual({ kind: 'asentamiento', id: s.id }); expect(refAt(sim, { kind: 'tile', id: o }, 2, false)).toEqual({ kind: 'reino', id: k.id }); expect(refAt(sim, { kind: 'tile', id: o }, 2, true)?.kind).toBe('tile'); expect(refAt(sim, { kind: 'edificio', id: sim.st.buildings[0].id }, 0.8, false)?.kind).toBe('asentamiento'); });
  it('escapa lo que muestra y marca lo malo con algo más que color', () => { const h = glanceHtml({ pic: '', title: '<b>x', tag: '', rows: [['a', '<i>', true]], more: [['m', 'n']] }, false); expect(h).not.toContain('<b>x'); expect(h).toContain('&lt;i&gt;'); expect(h).toContain('!</b>'); expect(h).not.toContain('<dt>m'); });

  it('mirar no cambia el mundo ni su azar', () => {
    const was = JSON.stringify(sim.st), rng = sim.rng.s; glance(sim, { kind: 'asentamiento', id: s.id }); glance(sim, { kind: 'reino', id: k.id }); search(sim, 'ma'); comparePanel(sim, newCompareUi()); for (const l of LAYERS) legend(sim, l.id);
    for (const t of GROUPS.flatMap((g) => g.sets.flat())) { forecast(sim, t, [], s.x, s.y, t.radius, { kind: 'asentamiento', id: s.id }); targets(sim, t, []); } expect(JSON.stringify(sim.st)).toBe(was); expect(sim.rng.s).toBe(rng);
  });
});

describe('antes de actuar', () => {
  const sim = legalCase('antiguo', 4), s = sim.livingSetts()[0], hit = { kind: 'asentamiento', id: s.id } as const;
  it('avisa por qué no y cuenta a quién alcanza', () => {
    const war = toolById('t-guerra')!, a = s.kingdom; expect(forecast(sim, war, [a], s.x, s.y, 0, hit).no).not.toBe(''); const ok = targets(sim, war, [a]); expect(ok.length).toBeGreaterThan(0); expect(ok.length).toBeLessThan(sim.livingKings().length);
    const bomb = toolById('bomba')!, f = forecast(sim, bomb, [], s.x, s.y, 4, hit); expect(f.people).toBe(sim.st.people.filter((p) => !p.dead && Math.hypot(p.x - s.x, p.y - s.y) <= 4.5).length); expect(f.houses).toBeGreaterThan(0); expect(grave(bomb, f)).toBe(true); expect(grave(bomb, { no: '', on: '', people: 0, houses: 0 })).toBe(false); expect(grave(toolById('lluvia')!, f)).toBe(false); expect(forecast(sim, bomb, [], -3, 0, 4, hit).no).toBe('Fuera del mapa.'); expect(reach(sim, 0, 0, 0).houses).toBe(0);
  });
});

describe('buscar y comparar', () => {
  const sim = legalCase('liga', 4); run(sim, 130);
  it('encuentra poderes, lugares, gente y ventanas sin importar tildes', () => {
    const s = sim.livingSetts()[0], p = sim.st.people[5]; expect(search(sim, s.name).towns).toContain(s.id); expect(search(sim, fullName(p)).people).toContain(p.id); expect(search(sim, 'cronica').panels[0]).toBe('cronica'); expect(search(sim, 'atomica').tools[0].id).toBe('atomica'); expect(search(sim, 'economia').layers).toContain('economia'); expect(search(sim, 'destruccion').tools.map((t) => t.id)).toContain('meteorito'); expect(search(sim, '', 'magia').tools.length).toBeGreaterThan(20); expect(search(sim, 'zzzz').tools.length).toBe(0); expect(fit('Los Olmos', 'olm')).toBe(2);
  });
  it('ordena con datos reales y deja al final lo que no se midió', () => {
    const l = sim.livingSetts(), pop = CITY_COLS.find((c) => c.id === 'pop')!, r = ranked(sim, l, pop, false); for (let i = 1; i < r.length; i++) expect(r[i - 1].pop).toBeGreaterThanOrEqual(r[i].pop); expect(ranked(sim, l, { ...pop, val: (_, q) => (q === l[0] ? null : q.pop) }, true).at(-1)).toBe(l[0]);
    for (const c of REALM_COLS) for (const k of sim.livingKings()) { const v = c.val(sim, k); expect(v === null || Number.isFinite(v), c.id).toBe(true); } const u = newCompareUi(); setCompare(u, 'sort:pop'); expect(u.up).toBe(true); setCompare(u, 'what:reinos'); expect([u.what, u.sort, u.up]).toEqual(['reinos', 'pop', false]); expect(comparePanel(sim, u)).toContain(sim.livingKings()[0].name); expect(comparePanel(sim, newCompareUi())).not.toMatch(/undefined|NaN/);
  });
  it('todas las capas están en un grupo y tienen leyenda; todos los hechos, un tema', () => { expect(LAYER_SETS.flatMap(([, l]) => l).sort()).toEqual(LAYERS.map((l) => l.id).sort()); for (const l of LAYERS) if (l.id !== 'ninguna') { const g = legend(sim, l.id)!; expect(g.items.length + (g.ramp ? 1 : 0), l.id).toBeGreaterThan(0); } for (const e of sim.st.events) expect(CATS[catOf(e)]).toBeTruthy(); for (const [n, i] of Object.values(CATS)) { expect(n).toBeTruthy(); expect(hasIcon(i), i).toBe(true); } });
  it('el detalle del dibujo se elige, se guarda y no acepta cualquier cosa', () => {
    const p = defaults(); expect(p.detail).toBe('auto'); setPref(p, 'detail:liviano', defaults()); expect(read(JSON.stringify(p)).detail).toBe('liviano'); expect(read('{"detail":"raro"}').detail).toBe('auto'); expect(configHtml(sim, {} as never)).toContain('data-pref="detail:completo"');
  });
  it('las ventanas no se pisan y no tapan lo que se tocó', () => { expect(freeDock('derecha', null)).toBe('derecha'); expect(freeDock('derecha', null, 0.9)).toBe('izquierda'); expect(freeDock('derecha', 'izquierda', 0.9)).toBe('centro'); expect(freeDock('centro', 'centro')).toBe('derecha'); });
});
