import { TPY, yearOf } from '../core/calendar';
import { Rng, hashSeed } from '../core/rng';
import { ANIMALS, SPECIES } from '../entities/species';
import { computeRegions, settleTile } from '../world/world';
import { generateWorld, type GenOptions } from '../world/worldgen';
import { updateAnimals, seedWildlife, censusWildlife } from '../ai/animals';
import { updatePerson } from '../ai/people';
import { monthlyPerson } from '../entities/life';
import { settlementMonth } from '../economy/settlement';
import { updateExpeditions } from '../economy/expansion';
import { kingdomMonth, kingdomYear } from '../politics/kingdom';
import { updateArmies, warMonth } from '../politics/war';
import { beliefsYear } from '../politics/beliefs';
import { environmentTick } from '../world/environment';
import { runCommand, type Command } from './commands';
import { prose } from '../history/prose';
import { Grid } from './spatial';
import type { Animal, Building, Culture, EventType, HistEvent, Kingdom, Person, Religion, Settlement, State } from './state';

/** Efecto visual efímero: sale de la simulación hacia el render y nunca vuelve a entrar. */
export interface Fx { k: 'rayo' | 'explosion' | 'golpe' | 'milagro' | 'humo' | 'temblor' | 'flecha' | 'ola'; x: number; y: number; x2?: number; y2?: number; r?: number }

export const VERSION = 1;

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
  pgrid: Grid<Person>; agrid: Grid<Animal>;
  wars = new Set<number>();
  /** Habitantes vivos por especie. */
  spCount: number[] = SPECIES.map(() => 0);
  private regionCache: Int32Array | null = null;
  // ---- Canales hacia afuera. ----
  dirty = new Set<number>();
  allDirty = true;
  fx: Fx[] = [];
  queue: Command[] = [];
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
    this.refreshWars(); this.reindex();
  }

  static create(opts: GenOptions & { name?: string; popCap?: number }): Sim {
    const w = generateWorld(opts);
    const st: State = {
      version: VERSION, opts: { seed: opts.seed, w: opts.w, h: opts.h, shape: opts.shape, land: opts.land, warmth: opts.warmth }, name: opts.name ?? 'Mundo sin nombre',
      tick: 0, rng: hashSeed('godsim:' + opts.seed), nextId: 1, popCap: opts.popCap ?? 2200, w,
      people: [], graves: [], animals: [], buildings: [], settlements: [], kingdoms: [], cultures: [], religions: [],
      armies: [], battles: [], wars: [], expeditions: [], diseases: [], storms: [], droughts: [], fires: [], lava: [], events: [], routes: [],
      climate: 0, climateGoal: 0, wildlife: ANIMALS.map(() => 0), extinct: ANIMALS.map(() => 0), stats: [],
      counters: { births: 0, deaths: 0, byCause: {} },
    };
    const sim = new Sim(st);
    seedWildlife(sim); sim.reindex(); censusWildlife(sim);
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
  setBiome(i: number, b: number): void {
    const w = this.st.w; if (w.biome[i] === b) return;
    w.biome[i] = b; settleTile(w, i); this.regionCache = null; this.touch(i);
  }
  invalidateRegions(): void { this.regionCache = null; }

  // ---------------------------------------------------------------- historia
  log(type: EventType, s: string, imp: number, o: { x?: number; y?: number; who?: number[]; k?: number[]; set?: number } = {}): HistEvent {
    const st = o.set ? this.setts.get(o.set) : undefined;
    const e: HistEvent = { id: this.id(), t: this.st.tick, type, s: prose(s), imp, x: o.x ?? st?.x ?? -1, y: o.y ?? st?.y ?? -1, who: o.who ?? [], k: o.k ?? (st ? [st.kingdom] : []), set: o.set ?? 0 };
    this.st.events.push(e);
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
  }

  send(c: Command): void { this.queue.push(c); }
  /** Aplica las órdenes pendientes aunque el tiempo esté detenido. */
  flush(): void {
    if (!this.queue.length) return;
    this.rng.s = this.st.rng; this.reindex();
    const q = this.queue; this.queue = [];
    for (const c of q) { this.journal.push({ t: this.st.tick, c }); runCommand(this, c); }
    this.bury(); this.reindex(); this.st.rng = this.rng.s;
  }

  /** Avanza un día. Único punto de entrada del tiempo. */
  step(): void {
    this.flush();
    const st = this.st; st.tick++; this.rng.s = st.rng;
    this.reindex();
    environmentTick(this);
    updateAnimals(this);
    // Se itera por longitud inicial: los nacidos hoy actúan mañana.
    for (let i = 0, n = st.people.length; i < n; i++) {
      const p = st.people[i]; if (p.dead) continue;
      updatePerson(this, p);
      if (!p.dead && (st.tick + p.id) % 10 === 0) monthlyPerson(this, p);
    }
    updateExpeditions(this);
    updateArmies(this);
    for (let i = 0, n = st.settlements.length; i < n; i++) { const s = st.settlements[i]; if (!s.dead && (st.tick + s.id) % 10 === 0) settlementMonth(this, s); }
    for (let i = 0, n = st.kingdoms.length; i < n; i++) {
      const k = st.kingdoms[i]; if (k.dead) continue;
      if ((st.tick + k.id) % 10 === 0) kingdomMonth(this, k);
      if (!k.dead && (st.tick + k.id * 7) % TPY === 0) kingdomYear(this, k);
    }
    if (st.tick % 10 === 5) warMonth(this);
    if (st.tick % TPY === 0) this.yearEnd();
    this.bury();
    st.rng = this.rng.s;
  }

  private yearEnd(): void {
    const st = this.st;
    beliefsYear(this); censusWildlife(this);
    st.stats.push([yearOf(st.tick) - 1, st.people.length, st.animals.length, this.livingSetts().length, this.livingKings().length, st.wars.filter((w) => !w.end).length]);
    for (const k of this.livingKings()) k.stats.push([yearOf(st.tick) - 1, k.pop, this.livingSetts(k.id).length, Math.round(k.treasury)]);
    st.routes = st.routes.filter((r) => st.tick - r.last < TPY * 6);
    this.pruneArchive();
  }

  /** Pasa los muertos del día al cementerio (archivo consultable). */
  private bury(): void {
    const st = this.st;
    if (st.people.some((p) => p.dead)) {
      for (const p of st.people) if (p.dead) { this.people.delete(p.id); this.graves.set(p.id, p); st.graves.push(p); }
      st.people = st.people.filter((p) => !p.dead);
    }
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
      st.graves = st.graves.filter((p) => { if (drop > 0 && p.fame < 20 && st.tick - p.dead > 60 * TPY) { drop--; this.graves.delete(p.id); return false; } return true; });
    }
    if (st.events.length > MAX_EVENTS) { let drop = st.events.length - MAX_EVENTS + 500; st.events = st.events.filter((e) => !(drop > 0 && e.imp <= 2 && drop--)); }
  }
}
