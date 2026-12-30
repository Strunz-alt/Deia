import { blankGod } from '../faith/awe';
import { blankTales } from '../tales/types';
import { blankStars } from '../society/renown';
import { fullName } from '../entities/life';
import { blankEdu, blankWis } from '../lore/types';
import { blankRealm, blankTown } from '../econ/types';
import { ENGINES } from '../siege/engines';
import { blankPress } from '../news/press';
import { fullHp, tally } from '../siege/walls';
import { wallHp, wallLevel } from '../politics/defense';
import { kindOfLevel } from '../siege/forts';
import { doctrineOf } from '../culture/defense';
import { homeOf, runs } from '../politics/ring';
import { blankGear } from '../entities/gear';
import { blankEconomy } from '../economy/storage';
import { blankMil } from '../politics/command';
import { TPY } from '../core/calendar';
import { COSMOS } from '../culture/cosmos';
import { VERSION } from '../sim/sim';
import { PORTS } from '../sea/ports';
import { ANIMALS } from '../entities/species';
import { NRES, R, type State, blankSocial } from '../sim/state';
import { isDeepWater } from '../world/biomes';
import { enrich } from '../world/deposits';
import { computeRegions } from '../world/world';
import { LAW } from '../law/catalog';
import { GOV_LAWS } from '../law/legal';
import { blankMind } from '../juris/types';
import { blankCity, blankCivic, blankCivil, blankDef, blankLegal, blankRing, blankWork } from '../law/types';

/** Las cinco leyes que existían antes del sistema jurídico. */
const OLD_LAWS: Record<string, string> = { 'Ley del talión': 'talion', 'Tolerancia de cultos': 'tolerancia', 'Leva general': 'leva_extra', 'Tierras comunales': 'prop_comunal', 'Mecenazgo del saber': 'mecenazgo' };

/** Capas que no existían en la versión 1: un archivo viejo puede no traerlas. */
export const LATE_LAYERS: string[] = ['berry', 'fish', 'base', 'wear'];
const pad = (a: number[], n: number, v = 0) => { while (a.length < n) a.push(v); };

/** Lleva una partida guardada con una versión anterior al formato actual, sin tocar su historia. */
export function migrate(st: State): State {
  if (st.version === VERSION) return st;
  if (st.version === 1) {
    const w = st.w; w.berry ??= new Uint8Array(w.w * w.h); w.fish ??= new Uint8Array(w.w * w.h); enrich(w, st.opts.seed);
    st.drops ??= []; st.ruins ??= [];
    for (const p of [...st.people, ...st.graves]) { p.bag ??= []; p.armor ??= 0; p.cloth ??= 20; p.xp ??= {}; p.past ??= []; p.pay ??= 0; if (p.task && (p.task.k === 'trabajar' || p.task.k === 'construir' || p.task.k === 'comerciar')) { p.task = null; p.path = null; } }
    for (const a of st.animals) { a.ripe ??= 0; a.rider ??= 0; }
    for (const b of st.buildings) { b.mat ??= []; b.res ??= -1; b.inv ??= []; }
    for (const s of st.settlements) { pad(s.stock, NRES); pad(s.price, NRES, 1); pad(s.prod, NRES); pad(s.cons, NRES); const e = blankEconomy(); for (const k of Object.keys(e) as (keyof typeof e)[]) (s as never as Record<string, unknown>)[k] ??= e[k]; }
    pad(st.wildlife, ANIMALS.length); pad(st.extinct, ANIMALS.length); st.version = 2;
  }
  if (st.version === 2) {
    // La versión 3 trae el orden jurídico: cada reino arranca con las leyes que ya tenía y las de su régimen.
    st.cases ??= []; st.debts ??= []; const fill = (o: object, d: object) => { for (const [k, v] of Object.entries(d)) (o as Record<string, unknown>)[k] ??= v; };
    for (const p of [...st.people, ...st.graves]) fill(p, blankCivic());
    for (const s of st.settlements) fill(s, blankCivil(NRES));
    for (const k of st.kingdoms) {
      const o = k as unknown as { tax?: number; laws?: string[] }, ids = [...GOV_LAWS[k.gov].filter(([id]) => !LAW[id].tech || k.techs[LAW[id].tech!] !== undefined), ...(o.laws ?? []).flatMap((n) => (OLD_LAWS[n] ? [[OLD_LAWS[n]] as [string]] : []))];
      k.legal = blankLegal(); for (const [id, p] of ids) { const d = LAW[id]; if (k.legal.laws.some((l) => l.id === id || (d.slot && LAW[l.id].slot === d.slot) || d.vs?.includes(l.id))) continue; k.legal.laws.push({ id, t: st.tick, by: 0, auth: 'costumbre', p: p ?? d.p?.[1] ?? 0, ex: [], amended: 0, off: 0 }); }
      delete o.tax; delete o.laws;
    }
    st.version = 3;
  }
  if (st.version === 3) {
    // La versión 4 da gobierno propio a cada ciudad. El primer concejo se vota al mes siguiente de abrir la partida.
    for (const s of st.settlements) s.city ??= blankCity(); for (const p of [...st.people, ...st.graves]) p.fix ??= ''; for (const k of st.kingdoms) k.legal.heirFix ??= 0;
    st.version = 4;
  }
  if (st.version === 4) {
    // La versión 5 trae el escalafón militar: los grados se reparten al mes siguiente.
    for (const p of [...st.people, ...st.graves]) { p.rank ??= 0; p.boss ??= 0; p.rankFix ??= 0; } for (const k of st.kingdoms) k.mil ??= blankMil(); st.version = 5;
  }
  // La versión 6 permite apagar reglas del mundo.
  if (st.version === 5) { st.off ??= []; st.version = 6; }
  if (st.version === 6) {
    // La versión 7 trae tipos de arma, formaciones y máquinas, escuelas, magia, criaturas y partidas de aventureros.
    for (const p of [...st.people, ...st.graves]) { const o = blankGear(); for (const [k, v] of Object.entries(o)) (p as unknown as Record<string, unknown>)[k] ??= v; if (p.weapon && !p.arm) p.arm = 1 + (p.id % 4); if (p.armor === 1) p.armor = 2; }
    for (const a of st.armies) { const o = a as unknown as { siege?: boolean }; a.engine ??= o.siege ? 1 : 0; a.form ??= 0; a.duel ??= 0; delete o.siege; }
    for (const s of st.settlements) s.thought ??= '';
    st.creatures ??= []; st.parties ??= [];
    st.version = 7;
  }
  // 8: personaje en juego.
  if (st.version === 7) { st.player ??= null; st.version = 8; }
  if (st.version === 8) {
    // La versión 9 trae corrientes jurídicas, códigos, principios, costumbres, competencias y condiciones de trabajo.
    for (const p of [...st.people, ...st.graves]) { p.tire ??= 20; p.tab ??= 0; }
    for (const s of st.settlements) { s.juris ??= ''; s.work ??= blankWork(); s.usage ??= []; s.city.rooted ??= []; }
    for (const k of st.kingdoms) { const o = blankLegal() as unknown as Record<string, unknown>, l = k.legal as unknown as Record<string, unknown>; for (const f of ['codes', 'prin', 'jur', 'prec', 'comp', 'compFix', 'compT', 'plan', 'infl']) l[f] ??= o[f]; }
    st.version = 9;
  }
  if (st.version === 9) {
    // La versión 10 da a cada cultura su cosmovisión. Las que ya existían conservan parte de su historia.
    for (const c of st.cultures) { const fit = COSMOS.filter((q) => q.sp[c.sp] > 0.1 || c.values.includes(q.value)); c.cosmos ??= fit[(c.id * 7 + st.opts.seed) % fit.length].id; c.ripe ??= Math.min(60, Math.round(((st.tick - c.born) / TPY) * 1.5)); }
    st.version = 10;
  }
  if (st.version === 10) {
    // La versión 11 trae la jerarquía de normas y las revueltas de ciudad.
    for (const k of st.kingdoms) { k.legal.consti ??= []; k.legal.struck ??= []; } for (const s of st.settlements) { s.riot ??= null; s.riots ??= []; s.unrest ??= 0; s.breached ??= false; s.fort ??= false; if (s.wallsMax > 0) { const f = s.walls / s.wallsMax; s.wallsMax = wallHp(s.wallsMax > 220 ? 3 : 2); s.walls = s.wallsMax * f; } }
    for (const b of st.buildings) if (b.type === 'muralla' && b.lvl) b.lvl++; // La etapa 1 es ahora la empalizada.
    st.version = 11;
  }
  if (st.version === 11) {
    // La versión 12 trae barcos de verdad: cada puerto que ya existía conserva los suyos, y quien estaba cruzando el mar sigue a bordo.
    st.orgs ??= []; st.contracts ??= []; st.lairs ??= []; st.ships ??= []; st.fleets ??= []; const id = () => st.nextId++; const add = (s: { id: number; x: number; y: number }, kind: 'barca' | 'mercante', use = 0) => st.ships.push({ id: id(), kind, name: kind === 'barca' ? 'Gaviota' : 'Fortuna', set: s.id, x: s.x, y: s.y, lx: s.x, ly: s.y, hp: kind === 'barca' ? 40 : 90, born: st.tick, use, out: false, since: st.tick, trips: 0, gain: 0, fish: 0, wins: 0, idle: 0 });
    for (const s of st.settlements) { s.sea ??= blankEconomy().sea; if (!s.dead && st.buildings.some((b) => b.set === s.id && b.type === 'puerto' && b.lvl)) { add(s, 'barca'); add(s, 'barca'); add(s, 'mercante'); } }
    const reg = computeRegions(st.w), at = (x: number, y: number) => reg[y * st.w.w + x], home = (sid: number) => st.settlements.find((s) => s.id === sid);
    for (const a of st.armies) { const s = home(a.from); if (s && a.men.some((m) => { const p = st.people.find((q) => q.id === m); return p && at(p.x, p.y) !== at(s.x, s.y); })) for (let n = 0; n < a.men.length; n += 24) add(s, 'mercante', a.id); }
    for (const e of st.expeditions) { const s = home(e.from); if (s && at(e.x, e.y) !== at(s.x, s.y)) for (let n = 0; n < e.men.length; n += 24) add(s, 'mercante', e.id); }
    for (const p of st.people) if (!p.dead && !p.army && !p.exp && !at(p.x, p.y)) { const s = home(p.set); if (s) add(s, 'barca', p.party > 0 ? p.party : p.id); }
    st.version = 12;
  }
  if (st.version === 12) {
    // La versión 13 trae la arquitectura de cada cultura: lo ya construido toma la de su pueblo.
    for (const b of st.buildings) { const c = st.settlements.find((s) => s.id === b.set)?.culture; b.arq ??= st.cultures.find((q) => q.id === c)?.cosmos ?? ''; }
    st.version = 13;
  }
  if (st.version === 13) {
    // La versión 14 trae unidades permanentes, doctrinas y campañas. Los soldados se encuadran solos en el primer mes.
    st.units ??= []; st.camps ??= []; st.brass ??= {}; for (const k of st.kingdoms) k.mil = { ...blankMil(), ...k.mil }; for (const b of st.battles) { b.units ??= []; b.acts ??= []; }
    st.armies = st.armies.map((a) => ({ ...a, goal: a.aid ? 'socorro' as const : 'asalto' as const, why: 'así salieron de casa', eyes: null, ammo: a.men.length * 2, med: 6, dry: 0, camp: 0, bat: null, orderly: false, log: [] }));
    st.version = 14;
  }
  if (st.version === 14) {
    // La versión 15 trae medios y noticias. Los hechos viejos quedan sin causas: no se inventan.
    st.press ??= blankPress(); st.press.read = st.tick;
    st.version = 15;
  }
  if (st.version === 15) {
    // La versión 16 trae la historia del pensamiento jurídico. Empieza en blanco: lo que no se registró no se inventa.
    st.texts ??= []; for (const k of st.kingdoms) k.legal.mind ??= blankMind();
    st.version = 16;
  }
  if (st.version === 16) {
    // La versión 17 trae puertas, brechas y máquinas de guerra. Las huestes que llevaban máquinas las tienen ahora de verdad.
    st.machines ??= []; for (const s of st.settlements) { s.ring ??= blankRing(); s.holes ??= []; s.sally ??= null; }
    for (const a of st.armies) if (a.engine > 0) { const g = st.people.find((p) => p.id === a.general), e = Math.min(3, a.engine); if (g) st.machines.push({ id: st.nextId++, e, k: a.kingdom, army: a.id, set: 0, x: g.x, y: g.y, hp: ENGINES[e].hp, work: 0, crew: [], cd: 0, aim: -1, dock: -1, born: st.tick, left: 0, hits: 0 }); }
    st.version = 17;
  }
  if (st.version === 17) {
    // La versión 18 trae casas y estratos. Las casas reinantes nacen de quien gobierna hoy; el resto se funda con los años. La cuna de los adultos se deduce de sus padres si se los recuerda.
    for (const s of st.settlements) s.deco ??= []; st.houses ??= []; for (const p of [...st.people, ...st.graves]) { p.house ??= 0; p.cls ??= -1; p.orig ??= -1; } for (const k of st.kingdoms) { k.house ??= 0; k.claims ??= []; k.soc ??= blankSocial(); }
    st.version = 18;
  }
  if (st.version === 18) {
    // La versión 19 trae recuerdos y metas. Nadie recuerda lo que no quedó registrado: la memoria empieza vacía y se llena viviendo.
    for (const s of st.settlements) s.lore ??= []; for (const p of [...st.people, ...st.graves]) { p.mem ??= []; p.goal ??= null; p.aims ??= []; }
    st.version = 19;
  }
  if (st.version === 19) {
    // La versión 20 trae hechuras de armadura, armas aprendidas, máquinas en depósito y murallas que se dañan sólo por tramos: el daño general de antes se reparte entre todos.
    for (const p of [...st.people, ...st.graves]) p.suit ??= 0; for (const c of st.cultures) c.know ??= []; st.press.hush ??= false; for (const m of st.press.media) m.told ??= []; for (const a of st.armies) a.mark ??= -1;
    for (const s of st.settlements) { s.yard ??= []; s.ring.k ??= s.ring.t.map(() => kindOfLevel(wallLevel(s))); s.ring.y ??= s.ring.t.map(() => st.tick); s.ring.a ??= []; const f = s.wallsMax > 0 ? s.walls / s.wallsMax : 1; if (f > 0 && f < 0.95 && s.ring.t.length) { const by = new Map(s.holes.map((h) => [h.i, h.hp])); s.holes = s.ring.t.map((i) => ({ i, hp: Math.min(by.get(i) ?? 1e9, fullHp(s, i) * f) })); } else if (f > 0) tally(s); }
    st.version = 20;
  }
  if (st.version === 20) {
    // La versión 21 trae niveles de puerto con tope de barcos: cada puerto sube al nivel que pide la flota que ya tenía y lo que sobra se desguaza.
    for (const q of st.ships) { q.trips ??= 0; q.gain ??= 0; q.fish ??= 0; q.wins ??= 0; q.idle ??= 0; }
    for (const s of st.settlements) { const l = st.ships.filter((q) => q.set === s.id), n = (k: string) => l.filter((q) => q.kind === k).length, b = st.buildings.find((q) => q.set === s.id && q.type === 'puerto' && q.lvl > 0); if (b) while (b.lvl < 3 && (['galera', 'mercante', 'barca'] as const).some((k) => n(k) > PORTS[b.lvl].cap[k])) b.lvl++; const cap = PORTS[b ? b.lvl : 0].cap; for (const k of ['galera', 'mercante', 'barca'] as const) { let over = n(k) - cap[k]; for (const q of l) if (over > 0 && q.kind === k && !q.use) { st.ships = st.ships.filter((o) => o !== q); over--; } } }
    // Una hueste que iba por el agua vuelve a su pueblo y sus barcos quedan en puerto: el cruce ahora se hace por tandas.
    for (const a of st.armies) { const l = st.ships.filter((q) => q.use === a.id); a.sea = null; if (!l.length) continue; for (const q of l) { q.use = 0; q.out = true; q.leg = 'regreso'; q.way = []; q.wi = 0; } const h = st.settlements.find((s) => s.id === a.from); if (h) for (const p of st.people) if (p.army === a.id && isDeepWater(st.w.biome[p.y * st.w.w + p.x])) { p.x = h.x; p.y = h.y; p.path = null; } }
    st.version = 21;
  }
  if (st.version === 21) {
    // La versión 22 trae la economía de econ/. El capital se mide el primer mes; los precios que ya venían altos por moneda aguada quedan explicados por metal bajo en la moneda.
    for (const q of st.settlements) q.eco ??= blankTown(NRES);
    for (const k of st.kingdoms) { k.eco ??= blankRealm(); if (k.legal.infl > 1.02) { const gold = st.people.reduce((a, p) => a + (st.settlements.find((q) => q.id === p.set)?.kingdom === k.id ? p.gold : 0), 0) + st.settlements.reduce((a, q) => a + (q.kingdom === k.id && !q.dead ? q.stock[R.GOLD] + q.fisc[R.GOLD] : 0), 0) + k.treasury; k.eco.base = gold * (1 - 1 / k.legal.infl); } }
    st.version = 22;
  }
  if (st.version === 22) {
    // La versión 23 trae murallas por tramos. Las que había quedan levantadas por entero y cuidadas; la puerta que se construía como un edificio desaparece, porque ahora el muro es la obra. Una obra a medio hacer devuelve lo que ya le habían llevado.
    for (const c of st.cultures) c.fort ??= doctrineOf(c); const gone = new Set<number>();
    for (const b of st.buildings) if (b.type === 'muralla') { gone.add(b.id); const i = b.y * st.w.w + b.x; if (st.w.bld[i] === b.id) st.w.bld[i] = 0; const s = st.settlements.find((q) => q.id === b.set); if (s) { s.bld = s.bld.filter((q) => q !== b.id); if (!b.lvl) { s.stock[R.WOOD] += Math.max(0, 34 - (b.mat.find((m) => m[0] === R.WOOD)?.[1] ?? 0)); s.stock[R.STONE] += Math.max(0, 4 - (b.mat.find((m) => m[0] === R.STONE)?.[1] ?? 0)); } } }
    st.buildings = st.buildings.filter((b) => !gone.has(b.id));
    for (const s of st.settlements) {
      s.def ??= blankDef(); if (s.dead || !s.wallsMax || !s.ring.t.length) { s.ring = blankRing(); s.holes = []; if (s.dead) s.walls = s.wallsMax = 0; if (s.wallsMax) { s.def.st = 'sostenida'; s.def.k = kindOfLevel(wallLevel(s)); } continue; }
      const k = kindOfLevel(wallLevel(s)); s.ring.k ??= []; s.ring.y ??= []; if (s.ring.k.length !== s.ring.t.length) { s.ring.k = s.ring.t.map(() => k); s.ring.y = s.ring.t.map(() => st.tick); } if (!s.ring.a?.length) s.ring.a = runs(homeOf(st.w, s)); Object.assign(s.def, { st: 'sostenida', k, since: st.tick, why: 'cierra toda la ciudad', done: st.tick }); tally(s);
    }
    st.version = 23;
  }
  if (st.version === 23) {
    // La versión 24 trae las razas: cuán apto es cada lugar para quienes viven en él y cuánto comen. Las cuatro de antes siguen siendo las mismas.
    for (const s of st.settlements) { s.fit ??= {}; s.mouths ??= 1; } st.version = 24;
  }
  if (st.version === 24) {
    // La versión 25 trae el servicio de armas, las compañías mercenarias, las mesnadas, los prisioneros y la estrategia de cada guerra.
    st.bands ??= []; for (const k of st.kingdoms) { k.mil.arts ??= []; k.mil.book ??= {}; k.mil.war ??= null; } for (const u of st.units) { u.corps ??= ''; u.own ??= 0; }
    st.version = 25;
  }
  if (st.version === 25) {
    // La versión 26 pone los saberes en la gente. Lo que un reino ya sabía lo reciben, en su primer mes, quienes trabajan en eso (lore/realm.ts).
    st.finds ??= []; for (const s of st.settlements) s.edu ??= blankEdu(); for (const k of st.kingdoms) k.wis ??= blankWis(); st.version = 26;
  }
  if (st.version === 26) { st.favs ??= []; st.version = 27; } // La versión 27 trae los favoritos.
  if (st.version === 27) {
    // La versión 28 trae los ecosistemas: lo que hay hoy en cada lugar pasa a ser lo suyo por naturaleza, y las especies nuevas todavía no llegaron.
    st.w.base ??= Uint8Array.from(st.w.biome); st.w.wear ??= new Uint8Array(st.w.w * st.w.h); st.regions ??= []; st.eco ??= { near: {}, vents: [], told: {}, game: {} }; pad(st.wildlife, ANIMALS.length); pad(st.extinct, ANIMALS.length); st.version = 28;
  }
  if (st.version === 28) {
    // La versión 29 trae el registro de los más destacados. De los generales ya se sabía cuánto habían peleado; de abogados y legisladores se empieza a contar ahora.
    st.stars ??= blankStars(); for (const p of st.people) { const b = st.brass[p.id]; if (b?.[0] && p.rank === 4) st.stars.general[p.id] = { name: fullName(p), k: st.settlements.find((s) => s.id === p.set)?.kingdom ?? 0, n: b[0], w: b[1], last: '', t: st.tick, top: 0 }; } st.version = 29;
  }
  if (st.version === 29) {
    // La versión 30 hace que cada ciudad recuerde cómo terminó su última separación. De las que ya pasaron no quedó registro: se empieza a contar ahora.
    for (const s of st.settlements) s.quit ??= null; st.version = 30;
  }
  if (st.version === 30) {
    // La versión 31 le da nombre a quien juega. De lo que hizo antes nadie guardó testigos: la fe empieza a contar desde acá.
    st.god ??= { ...blankGod(st.opts.seed), upto: st.events.at(-1)?.id ?? 0 }; st.version = 31;
  }
  if (st.version === 31) {
    // La versión 32 suma al narrador. Lee desde hoy: no inventa capítulos de lo que nadie siguió.
    st.tales ??= { ...blankTales(), at: st.tick, act: Math.max(0, ...st.god.acts.map((a) => a.id)) }; st.version = 32;
  }
  if (st.version === 32) {
    // La versión 33 anota reservistas y cuánta tropa quiere cada ciudad.
    for (const p of [...st.people, ...st.graves]) p.res ??= 0; for (const s of st.settlements) s.troop ??= 0; st.version = 33;
  }
  if (st.version === 33) {
    // La versión 34 deja que una compañía tenga dos clases de tropa y que se reconvierta con tiempo.
    for (const u of st.units ?? []) { u.sub ??= ''; u.subs ??= []; u.shift ??= null; } st.version = 34;
  }
  return st;
}
