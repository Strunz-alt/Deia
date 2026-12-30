import { complete, feasible, fortCommand, fortLock, retouch } from '../siege/fortify';
import { KINDS, kindOfLevel } from '../siege/forts';
import { mainKind } from '../siege/walls';
import { ORN, breakOrnaments, ornamentLock, putOrnament } from '../culture/ornaments';
import { COSMO } from '../culture/cosmos';
import { BUILDINGS, costOf, finishBuilding, maxHp, place, working } from '../economy/buildings';
import { foundSettlement } from '../economy/expansion';
import { setJob } from '../economy/labor';
import { refreshStores } from '../economy/storage';
import { maxLife } from '../entities/body';
import { createPerson, fullName } from '../entities/life';
import { CUSTOM, SUITS, chooseArm, suitsOf } from '../entities/gear';
import { familyName } from '../entities/names';
import { SPECIES } from '../entities/species';
import { launch } from '../sea/ships';
import { disc } from '../sim/commands';
import { ageRange, edit } from '../sim/edit';
import type { Sim } from '../sim/sim';
import { NRES, R, S, type Building, type BuildingType, type Person, type Settlement } from '../sim/state';
import { BIOMES, buildable, farmable, walkable } from '../world/biomes';
import { ORE, coastal, inMap } from '../world/world';

/** Tierra de nadie: ningún pueblo puede reclamarla. Ocupa el último número que cabe en la capa de dueños. */
export const NOMAN = 65535;
export type Rework = 'subir' | 'arreglar' | 'terminar' | 'estilo' | 'camino' | 'campo';
export type Folk = 'joven' | 'viejo' | 'armar' | 'entrenar' | 'reclutar';
/** Poderes de mano directa: levantar y rehacer edificios, mover fronteras, fundar, surtir ciudades y cambiar a la gente de a muchos. */
export type WorkCommand =
  | { k: 'alzar'; t: BuildingType; x: number; y: number; /** Terminado en el acto, o como obra que el pueblo abastece y levanta. */ done: boolean; lvl: number; /** Arquitectura impuesta; vacío usa la del pueblo. */ arq: string }
  | { k: 'reformar'; op: Rework; x: number; y: number; r: number; arq?: string }
  /** Da tierras a la ciudad `s`; con 0 quedan libres para siempre. */ | { k: 'lindes'; s: number; x: number; y: number; r: number }
  | { k: 'colonia'; s: number; x: number; y: number } | { k: 'transmitir'; a: number; b: number }
  | { k: 'surtir'; s: number; op: 'llenar' | 'vaciar' | 'barco' | 'hijos' }
  | { k: 'gentes'; op: Folk; x: number; y: number; r: number } | { k: 'copiar'; id: number }
  /** Pone un adorno urbano, o quita los del círculo si `o` va vacío. */ | { k: 'adornar'; o: string; x: number; y: number; r: number };

const cheb = (ax: number, ay: number, bx: number, by: number) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
/** A qué pueblo pertenecería algo construido acá: el dueño del suelo o el más cercano que llegue. */
export function townFor(sim: Sim, x: number, y: number): Settlement | undefined {
  const own = sim.sett(sim.w.owner[sim.idx(x, y)]); if (own) return own; let b: Settlement | undefined, bd = 13; for (const s of sim.livingSetts()) { const d = cheb(s.x, s.y, x, y) - s.radius; if (d < bd) { bd = d; b = s; } } return b;
}
const MINE: Record<number, number> = { [ORE.STONE]: R.STONE, [ORE.IRON]: R.IRON, [ORE.COAL]: R.COAL, [ORE.GOLD]: R.GOLD, [ORE.COPPER]: R.COPPER, [ORE.TIN]: R.TIN, [ORE.CLAY]: R.CLAY };
/** Qué explotaría un campamento puesto acá; -1 si no hay nada cerca. */
export function campRes(sim: Sim, x: number, y: number): number { const w = sim.w; let best = -1, bd = 99; for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) { if (!inMap(w, x + dx, y + dy)) continue; const i = sim.idx(x + dx, y + dy), d = Math.hypot(dx, dy), r = w.oreN[i] > 0 ? MINE[w.ore[i]] ?? -1 : w.trees[i] >= 100 ? R.WOOD : -1, q = d + (r === R.WOOD ? 3 : 0); if (r >= 0 && q < bd) { bd = q; best = r; } } return best; }

/** Por qué no se puede construir ahí; '' si se puede. */
export function raiseLock(sim: Sim, t: BuildingType, x: number, y: number, done = true, lvl = 1): string {
  const w = sim.w; if (!inMap(w, x, y) || !BUILDINGS[t]) return 'Fuera del mapa.'; const i = sim.idx(x, y), s = townFor(sim, x, y), d = BUILDINGS[t];
  if (!s) return 'No hay ningún pueblo cerca que pueda usarlo.'; if (t === 'muralla') return done ? (s.def.st !== 'ninguna' && KINDS[mainKind(s)].lvl >= lvl && !s.breached && s.ring.k.every((k) => k > 0) ? `${s.name} ya tiene una muralla así.` : '') : fortLock(sim, s, s.def.st === 'abandonada' ? 'reconstruir' : 'levantar'); if (x === s.x && y === s.y) return `Ahí está la plaza de ${s.name}.`; if (w.bld[i]) return 'Ahí ya hay un edificio.';
  if (!buildable(w.biome[i])) return `No se puede construir en ${BIOMES[w.biome[i]].name.toLowerCase()}.`; if ((t === 'puerto' || t === 'astillero') && !coastal(w, x, y, 1)) return `${d.name}: tiene que tocar el mar.`;
  if (t === 'campamento' && campRes(sim, x, y) < 0) return 'Un campamento necesita árboles o minerales cerca.'; return '';
}
export function raise(sim: Sim, c: Extract<WorkCommand, { k: 'alzar' }>): void {
  if (raiseLock(sim, c.t, c.x, c.y, c.done, c.lvl)) return; const s = townFor(sim, c.x, c.y)!, w = sim.w;
  if (c.t === 'muralla') { const q = kindOfLevel(Math.max(1, Math.round(c.lvl) || 1)); if (!c.done) { fortCommand(sim, { k: 'muro', s: s.id, op: s.def.st === 'abandonada' ? 'reconstruir' : 'levantar' }); if (s.def.st === 'obra' && feasible(sim, s, q)) s.def.k = q; return; } complete(sim, s, q); sim.fx.push({ k: 'humo', x: s.ring.t[0] % w.w, y: (s.ring.t[0] / w.w) | 0 }); sim.log('milagro', `${s.name} amanece rodeada por ${KINDS[q].one} que nadie levantó.`, 3, { set: s.id }); return; }
  const i = sim.idx(c.x, c.y);
  if (!w.owner[i] || w.owner[i] === NOMAN) land(sim, s, c.x, c.y, 1); if (w.crop[i]) s.fields = s.fields.filter((f) => f !== i);
  const b = place(sim, s, c.t, i, c.done ? [] : costOf(sim, s, c.t), c.t === 'campamento' ? campRes(sim, c.x, c.y) : -1); if (c.arq in COSMO) b.arq = c.arq; if (!c.done) return;
  b.prog = b.need; const top = c.t === 'casa' || c.t === 'puerto' ? Math.max(1, Math.min(3, Math.round(c.lvl) || 1)) : 1; for (let n = 0; n < top; n++) finishBuilding(sim, b); if (c.arq in COSMO) b.arq = c.arq;
  sim.fx.push({ k: 'humo', x: c.x, y: c.y }); refreshStores(sim, s);
}
/** Pone tiles a nombre de una ciudad, también si eran de otra, y recuerda hasta dónde llega. */
function land(sim: Sim, s: Settlement, x: number, y: number, r: number): void { const w = sim.w; disc(sim, x, y, r, (i, _d, a, b) => { const o = sim.sett(w.owner[i]); if (o === s || (o && (w.bld[i] || cheb(o.x, o.y, a, b) < 3))) return; if (o && w.crop[i]) o.fields = o.fields.filter((f) => f !== i); if (o) w.crop[i] = 0; w.owner[i] = s.id; s.reach = Math.max(s.reach ?? 0, cheb(s.x, s.y, a, b)); if (w.oreN[i] && !s.ores.includes(i)) s.ores.push(i); sim.touch(i); }); }
function borders(sim: Sim, c: Extract<WorkCommand, { k: 'lindes' }>): void {
  const w = sim.w, s = sim.sett(c.s); if (c.s && !s) return; if (s) { land(sim, s, c.x, c.y, c.r); return; }
  disc(sim, c.x, c.y, c.r, (i, _d, a, b) => { const o = sim.sett(w.owner[i]); if (w.bld[i] || !w.owner[i] || (o && cheb(o.x, o.y, a, b) < 3)) return; if (o && w.crop[i]) o.fields = o.fields.filter((f) => f !== i); w.crop[i] = 0; w.owner[i] = NOMAN; sim.touch(i); });
}
export const styleOf = (sim: Sim, b: Building, arq?: string): string => (arq && arq in COSMO ? arq : sim.culture(sim.sett(b.set)?.culture ?? 0)?.cosmos ?? '');
function rework(sim: Sim, c: Extract<WorkCommand, { k: 'reformar' }>): void {
  const w = sim.w, seen = new Set<Building>(), town = new Set<Settlement>();
  disc(sim, c.x, c.y, c.r, (i, _d, x, y) => {
    if (c.op === 'camino') { if (walkable(w.biome[i]) && !w.bld[i] && !w.road[i]) { w.road[i] = 1; w.trees[i] = w.berry[i] = 0; if (w.crop[i]) { w.crop[i] = 0; const s = sim.sett(w.owner[i]); if (s) s.fields = s.fields.filter((f) => f !== i); } sim.touch(i); } return; }
    if (c.op === 'campo') { const s = townFor(sim, x, y); if (!s || w.bld[i] || w.crop[i] || w.oreN[i] || !farmable(w.biome[i]) || (x === s.x && y === s.y)) return; if (w.owner[i] !== s.id) land(sim, s, x, y, 0); w.crop[i] = 1; w.road[i] = w.trees[i] = w.grass[i] = w.berry[i] = 0; s.fields.push(i); sim.touch(i); return; }
    const b = w.bld[i] ? sim.buildings.get(w.bld[i]) : undefined; if (b) seen.add(b); const s = sim.sett(w.owner[i]); if (s && (c.op === 'subir' || c.op === 'arreglar' || c.op === 'terminar')) retouch(sim, s, i, c.op);
  });
  for (const b of seen) {
    const s = sim.sett(b.set); if (!s) continue; town.add(s);
    if (c.op === 'estilo') { b.arq = styleOf(sim, b, c.arq); sim.touch(sim.idx(b.x, b.y)); }
    else if (c.op === 'arreglar') { if (b.lvl) b.hp = maxHp(b); }
    else if (working(b)) { for (const [r, n] of b.mat) sim.owe(s.id, r, -n); b.mat = []; b.prog = b.need; finishBuilding(sim, b); }
    else if (c.op === 'subir' && (b.type === 'casa' || b.type === 'puerto') && b.lvl < 3) finishBuilding(sim, b);
  }
  for (const s of town) refreshStores(sim, s);
}

export function colonyLock(sim: Sim, s: Settlement | undefined, x: number, y: number): string {
  const w = sim.w; if (!s) return 'Elegí una ciudad.'; if (!inMap(w, x, y) || !buildable(w.biome[sim.idx(x, y)])) return 'Ahí no se puede vivir: hace falta tierra firme y llana.';
  const near = sim.livingSetts().find((q) => cheb(q.x, q.y, x, y) < 10); if (near) return `Queda demasiado cerca de ${near.name}.`; return w.bld[sim.idx(x, y)] ? 'Ahí ya hay un edificio.' : '';
}
function colony(sim: Sim, from: Settlement, x: number, y: number): void {
  if (colonyLock(sim, from, x, y)) return; const { rng, w } = sim, d = SPECIES[from.sp], spots: [number, number][] = []; disc(sim, x, y, 2, (i, _d, a, b) => { if (walkable(w.biome[i])) spots.push([a, b]); });
  const o = w.owner[sim.idx(x, y)]; if (o && o !== NOMAN) disc(sim, x, y, 5, (i) => { const q = sim.sett(w.owner[i]); if (q && !w.bld[i]) { q.fields = q.fields.filter((f) => f !== i); w.crop[i] = 0; w.owner[i] = 0; } }); else disc(sim, x, y, 5, (i) => { if (w.owner[i] === NOMAN) w.owner[i] = 0; });
  const fams = Array.from({ length: 5 }, () => familyName(rng, from.sp)), folk = Array.from({ length: 14 }, (_, n) => { const [a, b] = rng.pick(spots), p = createPerson(sim, { sp: from.sp, x: a, y: b, sex: (n % 2) as 0 | 1, fam: rng.pick(fams), ageYears: d.adult + 1 + rng.next() * (d.fertEnd - d.adult) * 0.4, culture: from.culture, religion: from.religion }); sim.bio(p, `Llegó para fundar una ciudad hermana de ${from.name}.`); return p; });
  const s = foundSettlement(sim, x, y, folk[0], from.kingdom, from.id); for (const p of folk) { p.set = s.id; p.civ = 1; } s.stock[R.FOOD] = 60; s.stock[R.WOOD] = 60; s.stock[R.STONE] = 15; s.stock[R.TOOLS] = 4; sim.fx.push({ k: 'milagro', x, y, r: 3 });
}
function teach(sim: Sim, a: Settlement, b: Settlement): void {
  if (a.culture === b.culture) return; const c = sim.culture(a.culture); if (!c) return; b.culture = c.id; for (const p of sim.mem(b.id)) if (!p.dead && sim.rng.chance(0.7)) p.culture = c.id;
  sim.log('cultura', `${b.name} adopta las costumbres del ${c.name}, llegadas de ${a.name}. Desde ahora construye a su manera.`, 3, { set: b.id, k: [b.kingdom] });
}
function supply(sim: Sim, s: Settlement, op: Extract<WorkCommand, { k: 'surtir' }>['op']): void {
  if (op === 'barco') { if (!launch(sim, s, 'mercante')) launch(sim, s, 'barca'); return; }
  if (op === 'hijos') { let n = 0; for (const p of sim.mem(s.id)) { const q = p.sex ? undefined : sim.person(p.spouse); if (p.dead || p.preg || !q || q.dead || q.sex === p.sex || sim.age(p) < SPECIES[p.sp].adult || sim.age(p) > SPECIES[p.sp].fertEnd) continue; p.preg = sim.tick + 60 + sim.rng.int(60); p.pregBy = q.id; n++; } sim.log('milagro', n ? `En ${s.name} esperan un hijo ${n} ${n === 1 ? 'familia' : 'familias'} al mismo tiempo.` : `En ${s.name} no hay parejas en edad de tener hijos.`, n ? 2 : 1, { set: s.id }); return; }
  refreshStores(sim, s); for (let r = 0; r < NRES; r++) s.stock[r] = op === 'llenar' ? Math.max(s.stock[r], s.cap[r] * 0.9) : s.stock[r] * 0.1;
  sim.log('milagro', op === 'llenar' ? `Los depósitos de ${s.name} amanecen llenos.` : `Los depósitos de ${s.name} amanecen casi vacíos y nadie vio a los ladrones.`, 2, { set: s.id });
}
/** ¿Le haría algo? Las mismas condiciones que usa `FOLK`, sin tocar a nadie. */
export function canFolk(sim: Sim, op: Folk, p: Person): boolean {
  if (op === 'joven') return sim.age(p) > Math.max(ageRange(sim, p)[0], SPECIES[p.sp].adult + 2); if (op === 'viejo') return sim.age(p) + 0.01 < ageRange(sim, p)[1]; if (!sim.adult(p)) return false; if (op !== 'reclutar') return op === 'armar' || p.skills[S.COMBAT] < 95 || p.skills[S.LEAD] < 95;
  const s = sim.sett(p.set), k = s && sim.king(s.kingdom); return !!s && !!k && p.job !== 'soldado' && p.id !== k.ruler && !p.office && !p.master && !p.army && sim.age(p) <= SPECIES[p.sp].life * 0.75;
}
const FOLK: Record<Folk, (sim: Sim, p: Person) => boolean> = {
  joven: (sim, p) => { const lo = Math.max(ageRange(sim, p)[0], SPECIES[p.sp].adult + 2); if (sim.age(p) <= lo) return false; edit(sim, { k: 'editar', what: 'persona', id: p.id, f: 'age', v: lo }); p.hp = maxLife(p); return true; },
  viejo: (sim, p) => { const was = sim.age(p); edit(sim, { k: 'editar', what: 'persona', id: p.id, f: 'age', v: Math.min(was + 10, ageRange(sim, p)[1]) }); return sim.age(p) > was; },
  armar: (sim, p) => { if (!sim.adult(p)) return false; p.weapon = 2; p.armor = 3; p.wear = undefined; const c = sim.culture(p.culture); p.suit = c && c.ripe >= CUSTOM ? suitsOf(c.cosmos).find((i) => SUITS[i].cls === 3) ?? 0 : 0; if (!p.arm) p.arm = chooseArm(sim, p, sim.kingOf(p)); return true; },
  entrenar: (sim, p) => { if (!sim.adult(p)) return false; p.skills[S.COMBAT] = Math.min(95, p.skills[S.COMBAT] + 12); p.skills[S.LEAD] = Math.min(95, p.skills[S.LEAD] + 4); return true; },
  reclutar: (sim, p) => { const s = sim.sett(p.set); if (!s || !canFolk(sim, 'reclutar', p)) return false; s.quota.soldado = Math.max(s.quota.soldado ?? 0, sim.mem(s.id).filter((q) => !q.dead && q.job === 'soldado').length) + 1; setJob(sim, p, 'soldado'); return true; },
};
const SAID: Record<Folk, string> = { joven: 'recuperan la juventud', viejo: 'envejecen diez años de golpe', armar: 'encuentran a su lado armas y armadura de acero', entrenar: 'aprenden de golpe lo que un soldado tarda años en aprender', reclutar: 'dejan lo que hacían y toman las armas' };
const ONE: Record<Folk, string> = { joven: 'recupera la juventud', viejo: 'envejece diez años de golpe', armar: 'encuentra a su lado armas y armadura de acero', entrenar: 'aprende de golpe lo que un soldado tarda años en aprender', reclutar: 'deja lo que hacía y toma las armas' };
function people(sim: Sim, c: Extract<WorkCommand, { k: 'gentes' }>): void {
  const l: Person[] = []; sim.pgrid.near(c.x, c.y, c.r, (p) => { if (!p.dead) l.push(p); }); const hit = l.filter((p) => FOLK[c.op](sim, p)); if (!hit.length) return; const s = sim.sett(hit[0].set);
  for (const p of hit) sim.bio(p, `Por una voluntad que no entiende, ${ONE[c.op]}.`); sim.fx.push({ k: 'milagro', x: c.x, y: c.y, r: c.r }); sim.log('milagro', hit.length === 1 ? `${fullName(hit[0])} ${ONE[c.op]}.` : `${hit.length} personas${s ? ` de ${s.name}` : ''} ${SAID[c.op]}.`, 2, { x: c.x, y: c.y, set: s?.id, who: hit.length < 4 ? hit.map((p) => p.id) : undefined });
}
function copy(sim: Sim, id: number): void {
  const p = sim.person(id); if (!p || p.dead) return; const q = createPerson(sim, { sp: p.sp, x: p.x, y: p.y, sex: p.sex, fam: p.fam, ageYears: sim.age(p), set: p.set, culture: p.culture, religion: p.religion });
  q.name = p.name; q.pers = [...p.pers]; q.skills = [...p.skills]; q.traits = [...p.traits]; q.gen = p.gen && [...p.gen]; q.sk = p.sk && { ...p.sk }; q.bent = p.bent && structuredClone(p.bent); q.look = p.look ?? p.id >> 2; q.civ = p.civ; q.nick = 'Doble'; q.hp = maxLife(q);
  sim.bio(q, `Apareció un día junto a ${fullName(p)}, con su misma cara y sus mismos modos.`); sim.log('milagro', `De ${fullName(p)} hay ahora dos: ${p.sex ? 'uno' : 'una'} al lado de ${p.sex ? 'otro' : 'otra'}.`, 2, { who: [p.id, q.id], x: p.x, y: p.y, set: p.set });
}
export function workCommand(sim: Sim, c: WorkCommand): void {
  switch (c.k) {
    case 'adornar': { if (!c.o) { breakOrnaments(sim, c.x, c.y, c.r); break; } const s = ORN[c.o] && townFor(sim, c.x, c.y); if (s && !ornamentLock(sim, s, c.x, c.y)) { const i = sim.idx(c.x, c.y); if (sim.w.owner[i] !== s.id) land(sim, s, c.x, c.y, 0); putOrnament(sim, s, i, c.o); } break; }
    case 'alzar': raise(sim, c); break; case 'reformar': rework(sim, c); break; case 'lindes': borders(sim, c); break; case 'gentes': people(sim, c); break; case 'copiar': copy(sim, c.id); break;
    case 'colonia': { const s = sim.sett(c.s); if (s) colony(sim, s, c.x, c.y); break; }
    case 'transmitir': { const a = sim.sett(c.a), b = sim.sett(c.b); if (a && b && a !== b) teach(sim, a, b); break; }
    case 'surtir': { const s = sim.sett(c.s); if (s) supply(sim, s, c.op); break; }
  }
}
