import { sweep } from './refs';
import { aweYear, blankGod } from '../faith/awe';
import { blankTales, talesMonth } from '../tales/index';
import { godMonth } from '../faith/read';
import { blankStars } from '../society/renown';
import { favDay } from '../news/favs';
import { findsYear } from '../lore/finds';
import { housesYear } from '../society/houses';
import { enrich, type Extra } from '../news/events';
import { blankPress, pressMonth } from '../news/press';
import { lairMonth } from '../myth/lairs';
import { orgMonth } from '../orgs/orgs';
import { fleetsDay, navyMonth } from '../sea/fleets';
import { shipsDay } from '../sea/ships';
import { mythMonth, updateCreatures } from '../myth/creatures';
import { updateParties } from '../myth/parties';
import { TPY, yearOf } from '../core/calendar';
import { Rng, hashSeed } from '../core/rng';
import { ANIMALS, SPECIES } from '../entities/species';
import { computeRegions, settleTile, type WorldData } from '../world/world';
import { generateWorld, type GenOptions } from '../world/worldgen';
import { updateAnimals, seedWildlife, censusWildlife } from '../ai/animals';
import { placeRegions } from '../regions/place';
import { abyssDay, regionsMonth } from '../regions/life';
import { gameYear, herdsMonth } from '../ai/migrate';
import { isDeepWater } from '../world/biomes';
import { updatePerson } from '../ai/people';
import { monthlyPerson } from '../entities/life';
import { settlementMonth } from '../economy/settlement';
import { updateExpeditions } from '../economy/expansion';
import { kingdomMonth, kingdomYear } from '../politics/kingdom';
import { updateArmies, warMonth } from '../politics/war';
import { culturesYear } from '../culture/culture';
import { beliefsYear } from '../politics/beliefs';
import { environmentTick } from '../world/environment';
import { runCommand, type Command } from './commands';
import { prose } from '../history/prose';
import { Grid } from './spatial';
import type { Case, Parcel } from '../law/types';
import { carryCap } from '../economy/storage';
import type { Animal, Building, BuildingType, Culture, Drop, EventType, HistEvent, Kingdom, Machine, Person, Religion, Settlement, Ship, State, Unit } from './state';

/** Efecto visual efímero: sale de la simulación hacia el render y nunca vuelve a entrar. */
export interface Fx { k: 'rayo' | 'explosion' | 'golpe' | 'milagro' | 'humo' | 'temblor' | 'flecha' | 'ola' | 'roca' | 'fuego' | 'hielo' | 'arcano' | 'cura' | 'dano'; x: number; y: number; x2?: number; y2?: number; r?: number; /** Cifra de daño o palabra que flota sobre quien la recibe. */ n?: number; c?: 'mal' | 'bien' | 'critico' | 'nada'; t?: string }

/** 2: economía física (nuevos recursos, capas de frutos y peces, obras con materiales). 3: orden jurídico, propiedad y hacienda. 4: gobierno de las ciudades y edición. Ver persistence/migrate.ts. */
export const VERSION = 34;
const NONE: Building[] = [], NO_CASES: Case[] = [];

export class Sim {
  rng: Rng;
  // ---- Índices derivados: se reconstruyen desde `st`, jamás se guardan. ----
  people = new Map<number, Person>();
  graves = new Map<number, Person>();
  animals = new Map<number, Animal>();
  buildings = new Map<number, Building>();
  setts = new Map<number, Settlement>();
  kings = new Map<number, Kingdom>();
  members = new Map<number, Person[]>();
  /** Unidad de cada soldado y unidades por id. */ squad = new Map<number, Unit>(); units = new Map<number, Unit>();
  /** Quién sirve cada máquina de guerra. */ readonly crews = new Map<number, Machine>();
  pgrid: Grid<Person>; agrid: Grid<Animal>;
  wars = new Set<number>();
  /** Animales por pueblo dueño, montones en el suelo por tile y objetivos de trabajo ya tomados. */
  herds = new Map<number, Animal[]>();
  private piles = new Map<number, Drop[]>();
  claims = new Map<number, number>();
  /** Edificios de cada pueblo por tipo, material comprometido en obras y material que ya viene en camino. */
  private types = new Map<number, Map<BuildingType, Building[]>>();
  private owed = new Map<number, number>();
  private coming = new Map<number, number>();
  /** Parcelas por pueblo y bloque, parcelas por dueño, causas abiertas y vigilancia por pueblo. */
  plots = new Map<number, Parcel>();
  landed = new Map<number, number>();
  private dockets = new Map<number, Case[]>();
  watched = new Map<number, number>();
  /** Barcos ocupados, por quien los lleva. */
  sailing = new Map<number, Ship[]>();
  /** ¿Hay alguien de ese grupo en el agua? Lo usa el dibujo. */
  afloat(use: number): boolean { const p = this.person(use) ?? this.person(this.st.armies.find((a) => a.id === use)?.general ?? this.st.fleets.find((f) => f.id === use)?.lead ?? this.st.expeditions.find((e) => e.id === use)?.leader ?? this.st.parties.find((a) => a.id === use)?.leader ?? 0); return !!p && !p.dead && isDeepWater(this.w.biome[this.idx(p.x, p.y)]); }
  /** Habitantes vivos por especie. */
  spCount: number[] = SPECIES.map(() => 0);
  private regionCache: Int32Array | null = null;
  // ---- Canales hacia afuera. ----
  dirty = new Set<number>();
  allDirty = true;
  fx: Fx[] = [];
  queue: Command[] = [];
  /** Quien quiera medir los asaltos (scripts/balance.ts). No es parte del estado ni cambia nada. */
  watch?: (a: { city: string; rebels: number; guards: number; dead: number; hurt: number; win: boolean }) => void;
  /** Bitácora de órdenes del jugador: misma semilla + misma bitácora = misma historia. */
  journal: { t: number; c: Command }[] = [];

  constructor(public st: State) {
    this.rng = new Rng(st.rng);
    this.pgrid = new Grid(st.w.w, st.w.h); this.agrid = new Grid(st.w.w, st.w.h);
    for (const p of st.people) this.people.set(p.id, p);
    for (const p of st.graves) this.graves.set(p.id, p);
    for (const a of st.animals) this.animals.set(a.id, a);
    for (const b of st.buildings) this.buildings.set(b.id, b);
    for (const s of st.settlements) this.setts.set(s.id, s);
    for (const k of st.kingdoms) this.kings.set(k.id, k);
    for (const d of st.drops) this.pile(d);
    this.refreshWars(); this.reindex();
  }

  static create(opts: GenOptions & { name?: string; popCap?: number }, map?: WorldData): Sim {
    const w = map ?? generateWorld(opts);
    const st: State = {
      version: VERSION, opts: { seed: opts.seed, w: opts.w, h: opts.h, shape: opts.shape, land: opts.land, warmth: opts.warmth, ...(opts.variety !== undefined && { variety: opts.variety }), ...(opts.mix && { mix: opts.mix }) }, name: opts.name ?? 'Mundo sin nombre',
      tick: 0, rng: hashSeed('godsim:' + opts.seed), nextId: 1, popCap: opts.popCap ?? 2200, w,
      people: [], graves: [], animals: [], buildings: [], settlements: [], kingdoms: [], cultures: [], religions: [],
      units: [], camps: [], brass: {}, stars: blankStars(), machines: [], armies: [], battles: [], wars: [], expeditions: [], diseases: [], storms: [], droughts: [], fires: [], lava: [], press: blankPress(), events: [], routes: [], drops: [], ruins: [], cases: [], debts: [],
      climate: 0, climateGoal: 0, off: [], creatures: [], bands: [], parties: [], orgs: [], texts: [], finds: [], contracts: [], houses: [], lairs: [], ships: [], fleets: [], wildlife: ANIMALS.map(() => 0), extinct: ANIMALS.map(() => 0), stats: [],
      counters: { births: 0, deaths: 0, byCause: {} }, player: null, favs: [], god: blankGod(opts.seed), tales: blankTales(), regions: [], eco: { near: {}, vents: [], told: {}, game: {} },
    };
    const sim = new Sim(st);
    if (!map) { placeRegions(sim); seedWildlife(sim); } sim.reindex(); censusWildlife(sim);
    st.rng = sim.rng.s;
    return sim;
  }

  // ---------------------------------------------------------------- accesos
  get w() { return this.st.w; }
  get tick() { return this.st.tick; }
  get year() { return yearOf(this.st.tick); }
  id(): number { return this.st.nextId++; }
  idx(x: number, y: number): number { return y * this.st.w.w + x; }
  person(id: number): Person | undefined { return this.people.get(id); }
  /** Vivo o muerto. */
  anyone(id: number): Person | undefined { return this.people.get(id) ?? this.graves.get(id); }
  sett(id: number): Settlement | undefined { const s = this.setts.get(id); return s && !s.dead ? s : undefined; }
  king(id: number): Kingdom | undefined { return this.kings.get(id); }
  kingOf(p: Person): Kingdom | undefined { const s = this.sett(p.set); return s && this.kings.get(s.kingdom); }
  culture(id: number): Culture | undefined { return this.st.cultures.find((c) => c.id === id); }
  religion(id: number): Religion | undefined { return this.st.religions.find((r) => r.id === id); }
  mem(set: number): Person[] { return this.members.get(set) ?? []; }
  livingSetts(k?: number): Settlement[] { return this.st.settlements.filter((s) => !s.dead && (k === undefined || s.kingdom === k)); }
  livingKings(): Kingdom[] { return this.st.kingdoms.filter((k) => !k.dead); }
  age(p: Person): number { return ((p.dead || this.st.tick) - p.born) / TPY; }
  adult(p: Person): boolean { return this.age(p) >= SPECIES[p.sp].adult; }
  regions(): Int32Array { return (this.regionCache ??= computeRegions(this.st.w)); }

  // ---------------------------------------------------------------- mundo
  touch(i: number): void { this.dirty.add(i); }
  /** Cambia el bioma de un tile manteniendo coherentes sus demás capas. */
  /** Cambia el suelo. `worn`: es desgaste o recuperación, y el lugar recuerda qué era por naturaleza. */
  setBiome(i: number, b: number, worn = false): void {
    const w = this.st.w; if (!worn) { w.base[i] = b; w.wear[i] = 0; } if (w.biome[i] === b) return;
    w.biome[i] = b; settleTile(w, i); this.regionCache = null; this.touch(i);
  }
  invalidateRegions(): void { this.regionCache = null; }

  // ---------------------------------------------------------------- historia
  log(type: EventType, s: string, imp: number, o: Extra = {}): HistEvent {
    const st = o.set ? this.setts.get(o.set) : undefined;
    const e: HistEvent = { id: this.id(), t: this.st.tick, type, s: prose(s), imp, x: o.x ?? st?.x ?? -1, y: o.y ?? st?.y ?? -1, who: o.who ?? [], k: o.k ?? (st ? [st.kingdom] : []), set: o.set ?? 0 };
    enrich(this, e, o); this.st.events.push(e);
    return e;
  }
  bio(p: Person, s: string): void { p.bio.push({ t: this.st.tick, s: prose(s) }); if (p.bio.length > 60) p.bio.splice(8, 1); }

  // ---------------------------------------------------------------- política (consulta rápida)
  refreshWars(): void {
    this.wars.clear();
    for (const w of this.st.wars) if (!w.end) for (const a of w.a) for (const d of w.d) { this.wars.add(a * 65536 + d); this.wars.add(d * 65536 + a); }
  }
  atWar(a: number, b: number): boolean { return this.wars.has(a * 65536 + b); }

  reindex(): void {
    this.pgrid.rebuild(this.st.people); this.agrid.rebuild(this.st.animals);
    for (const m of this.members.values()) m.length = 0;
    this.spCount.fill(0);
    for (const p of this.st.people) { this.spCount[p.sp]++; let m = this.members.get(p.set); if (!m) this.members.set(p.set, (m = [])); m.push(p); }
    for (const h of this.herds.values()) h.length = 0;
    for (const a of this.st.animals) if (a.owner && a.hp > 0) { let h = this.herds.get(a.owner); if (!h) this.herds.set(a.owner, (h = [])); h.push(a); }
    this.squad.clear(); this.units.clear(); for (const u of this.st.units) { this.units.set(u.id, u); for (const id of u.men) this.squad.set(id, u); }
    this.crews.clear(); for (const m of this.st.machines) for (const id of m.crew) this.crews.set(id, m);
    this.sailing.clear(); for (const q of this.st.ships) if (q.use) { const l = this.sailing.get(q.use); if (l) l.push(q); else this.sailing.set(q.use, [q]); }
    this.claims.clear(); this.owed.clear(); this.coming.clear(); this.types.clear();
    this.plots.clear(); this.landed.clear(); this.dockets.clear(); this.watched.clear();
    for (const s of this.st.settlements) if (!s.dead) for (const q of s.parcels) { this.plots.set(s.id * 100000 + q.b, q); if (q.o > 0) this.landed.set(q.o, (this.landed.get(q.o) ?? 0) + 1); }
    for (const c of this.st.cases) if (c.stage !== 'cerrado' && c.stage !== 'impune') { const l = this.dockets.get(c.set); if (l) l.push(c); else this.dockets.set(c.set, [c]); }
    for (const b of this.st.buildings) for (const [r, n] of b.mat) this.owe(b.set, r, n); for (const s of this.st.settlements) if (!s.dead) for (const g of s.def.works) for (const [r, n] of g.mat) this.owe(s.id, r, n);
    for (const p of this.st.people) {
      const t = p.task; if (!t) continue;
      if (t.k === 'trabajar' && t.ph < 2) this.claim(this.idx(t.x, t.y));
      else if (t.k === 'construir' && t.id !== 0 && t.id !== -1 && !t.b) { if (t.ph === 5) this.bring(t.id, t.a, Math.floor(carryCap(p, t.a))); else if (t.ph === 6 && p.carry >= 0) this.bring(t.id, p.carry, p.carryN); }
    }
  }
  /** Causas abiertas de un pueblo al empezar el día. */
  docket(set: number): Case[] { return this.dockets.get(set) ?? NO_CASES; }
  /** Reserva un objetivo: así no va todo el mundo al mismo árbol. */
  claim(i: number): void { this.claims.set(i, (this.claims.get(i) ?? 0) + 1); }
  claimed(i: number): number { return this.claims.get(i) ?? 0; }
  owe(set: number, r: number, n: number): void { const k = set * 64 + r; this.owed.set(k, (this.owed.get(k) ?? 0) + n); }
  owes(set: number, r: number): number { return this.owed.get(set * 64 + r) ?? 0; }
  bring(id: number, r: number, n: number): void { const k = id * 64 + r; this.coming.set(k, (this.coming.get(k) ?? 0) + n); }
  brought(id: number, r: number): number { return this.coming.get(id * 64 + r) ?? 0; }
  /** Edificios de un tipo, en el orden en que se levantaron. */
  ofType(s: Settlement, t: BuildingType): Building[] {
    let m = this.types.get(s.id); if (!m) { m = new Map(); for (const id of s.bld) { const b = this.buildings.get(id); if (!b) continue; const l = m.get(b.type); if (l) l.push(b); else m.set(b.type, [b]); } this.types.set(s.id, m); }
    return m.get(t) ?? NONE;
  }
  /** Avisar cuando cambia la lista de edificios de un pueblo. */
  rebuilt(set: number): void { this.types.delete(set); }
  herd(set: number): Animal[] { return this.herds.get(set) ?? []; }

  private pile(d: Drop): void { const i = this.idx(d.x, d.y), l = this.piles.get(i); if (l) l.push(d); else this.piles.set(i, [d]); }
  addDrop(d: Drop): void { this.st.drops.push(d); this.pile(d); }
  dropAt(x: number, y: number, r?: number): Drop | undefined { const l = this.piles.get(this.idx(x, y)); return r === undefined ? l?.find((d) => d.n > 0) : l?.find((d) => d.r === r); }
  /** Lo vaciado se limpia a diario; lo olvidado se arruina: la comida en meses, el resto en un par de años. */
  private rot(): void {
    const st = this.st; if (!st.drops.length) return;
    const ok = (d: Drop) => d.n > 0.05 && st.tick - d.t < (d.r === 0 || d.r === 19 ? 60 : 260); if (st.drops.every(ok)) return;
    st.drops = st.drops.filter(ok); this.piles.clear(); for (const d of st.drops) this.pile(d);
  }

  send(c: Command): void { this.queue.push(c); }
  /** Aplica las órdenes pendientes aunque el tiempo esté detenido. */
  flush(): void {
    if (!this.queue.length) return;
    this.finish(); // Las órdenes entran entre un día y otro, nunca a mitad de uno.
    this.rng.s = this.st.rng; this.reindex();
    const q = this.queue; this.queue = [];
    // Si una orden falla, las que venían detrás no se pierden y el estado queda ordenado igual.
    try { while (q.length) { const c = q.shift()!; this.journal.push({ t: this.st.tick, c }); runCommand(this, c); } }
    finally { this.queue = [...q, ...this.queue]; this.bury(); this.reindex(); this.st.rng = this.rng.s; }
  }

  // ---- Un día puede repartirse en varias tandas: el orden, el azar y el resultado son los mismos.
  private today: Generator<void, void> | null = null;
  /** Avanza un día entero (o termina el que estaba a medias y corre el siguiente). */
  step(): void { this.finish(); this.flush(); this.today = this.day(); this.finish(); }
  /** Trabaja hasta `ms` milisegundos en el día en curso. Devuelve `true` si lo terminó. */
  advance(ms: number): boolean {
    if (!this.today) { this.flush(); this.today = this.day(); }
    const end = performance.now() + ms; do { if (this.today.next().done) { this.today = null; return true; } } while (performance.now() < end); return false;
  }
  /** Último día completo, para quien dibuja: a mitad de un día unos ya se movieron y otros no. */
  get whole(): number { return this.today ? this.st.tick - 1 : this.st.tick; }
  get halfway(): boolean { return !!this.today; }
  /** Completa el día a medias. Obligatorio antes de guardar o de aplicar órdenes. */
  finish(): void { if (!this.today) return; while (!this.today.next().done); this.today = null; }

  private *day(): Generator<void, void> {
    const st = this.st; st.tick++; this.rng.s = st.rng;
    this.reindex();
    environmentTick(this);
    updateAnimals(this); yield;
    // Se itera por longitud inicial: los nacidos hoy actúan mañana.
    for (let i = 0, n = st.people.length; i < n; i++) {
      const p = st.people[i]; if (p.dead) continue;
      updatePerson(this, p);
      if (!p.dead && (st.tick + p.id) % 10 === 0) monthlyPerson(this, p);
      if (i % 64 === 63) yield;
    }
    updateExpeditions(this);
    fleetsDay(this); updateArmies(this); shipsDay(this); updateCreatures(this); updateParties(this); yield;
    for (let i = 0, n = st.settlements.length; i < n; i++) { const s = st.settlements[i]; if (!s.dead && (st.tick + s.id) % 10 === 0) { settlementMonth(this, s); yield; } }
    for (let i = 0, n = st.kingdoms.length; i < n; i++) {
      const k = st.kingdoms[i]; if (k.dead) continue;
      if ((st.tick + k.id) % 10 === 0) { kingdomMonth(this, k); if (!k.dead) navyMonth(this, k); }
      if (!k.dead && (st.tick + k.id * 7) % TPY === 0) kingdomYear(this, k);
    }
    if (st.tick % 10 === 5) warMonth(this); if (st.tick % 10 === 2) godMonth(this); if (st.tick % 10 === 7) { pressMonth(this); talesMonth(this); } abyssDay(this); if (st.tick % 10 === 8) { herdsMonth(this); regionsMonth(this); } if (st.tick % 10 === 3) { mythMonth(this); lairMonth(this); orgMonth(this); }
    if (st.favs.length) favDay(this); if (st.tick % TPY === 0) this.yearEnd();
    this.rot(); this.bury();
    st.rng = this.rng.s;
  }

  private yearEnd(): void {
    const st = this.st;
    aweYear(this); beliefsYear(this); culturesYear(this); findsYear(this); housesYear(this); censusWildlife(this); gameYear(this);
    st.stats.push([yearOf(st.tick) - 1, st.people.length, st.animals.length, this.livingSetts().length, this.livingKings().length, st.wars.filter((w) => !w.end).length]);
    for (const k of this.livingKings()) k.stats.push([yearOf(st.tick) - 1, k.pop, this.livingSetts(k.id).length, Math.round(k.treasury)]);
    st.routes = st.routes.filter((r) => st.tick - r.last < TPY * 6);
    this.pruneArchive();
  }

  /** Pasa los muertos del día al cementerio (archivo consultable). */
  private bury(): void {
    const st = this.st, died = st.people.some((p) => p.dead), fell = st.settlements.some((s) => s.dead === st.tick);
    if (died) {
      for (const p of st.people) if (p.dead) { this.people.delete(p.id); this.graves.set(p.id, p); st.graves.push(p); }
      st.people = st.people.filter((p) => !p.dead);
    }
    if (died || fell) sweep(this, true); // Nadie queda nombrado en un puesto después de muerto.
    if (st.animals.some((a) => a.hp <= 0)) {
      for (const a of st.animals) if (a.hp <= 0) this.animals.delete(a.id);
      st.animals = st.animals.filter((a) => a.hp > 0);
    }
  }

  /** Límite de memoria: olvida primero a los muertos antiguos y anónimos, y los hechos menores remotos. */
  private pruneArchive(): void {
    const st = this.st, MAX_GRAVES = 9000, MAX_EVENTS = 9000;
    if (st.graves.length > MAX_GRAVES) {
      let drop = st.graves.length - MAX_GRAVES + 500;
      st.graves = st.graves.filter((p) => { if (drop > 0 && !st.favs.some((f) => f.id === p.id) && p.fame < 20 && st.tick - p.dead > 60 * TPY) { drop--; this.graves.delete(p.id); return false; } return true; });
    }
    if (st.events.length > MAX_EVENTS) { let drop = st.events.length - MAX_EVENTS + 500; st.events = st.events.filter((e) => !(drop > 0 && e.imp <= 2 && !e.fav && drop--)); const live = new Set(st.events.map((e) => e.id)); st.press.news = st.press.news.filter((n) => live.has(n.ev)); }
  }
}
