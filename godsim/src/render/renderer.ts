import { stamp } from './stamp';
import { Signs } from './banners';
import { Clock, flow } from './motion';
import { Tracks, shifted, type Track } from './tracks';
import { FEET, facing, pose, tread, type Build, type Feet } from './steps';
import { feetOf, legsOf } from './art/legs';
import type { Slabs } from './slabs';
import { ANIMALS } from '../entities/species';
import { canvas, memo } from './art/base';
import { unseen } from '../ai/inside';
import { manual } from '../player/me';
import { SPECIES } from '../entities/races';
import { crosses } from '../ai/path';
import { ENGINES } from '../siege/engines';
import { fullHp } from '../siege/walls';
import { ORN } from '../culture/ornaments';
import { ornamentSprite } from './art/ornaments';
import { engineSprite } from './art/engines';
import { lairSprite } from './art/lairs';
import { holder } from '../sea/ships';
import type { ShipKind, Settlement } from '../sim/state';
import { KINDS, RISCO, TERRAPLEN, made } from '../siege/forts';
import { M, MYTHS } from '../myth/bestiary';
import { mythScale, mythSprite } from './art/myths';
import { ARMS } from '../entities/gear';
import { drawArms } from './art/arms';
import { bake, layer, BADGE, badge, badgeOf, guise, picked, troopBack, troopFront, troopMount, type Badge, type Kit } from './art/troops';
import { classIn } from '../military/classes';
import { at, cut, once, ready, realm } from './art/atlas';
import { peaks } from './art/houses';
import { hash2 } from '../core/rng';
import { maxHp, working } from '../economy/buildings';
import type { Fx, Sim } from '../sim/sim';
import type { Animal, Building, Person } from '../sim/state';
import { B, isDeepWater, isWater } from '../world/biomes';
import { Camera } from './camera';
import { Overlay, type Layer } from './overlay';
import { R } from '../sim/state';
import { fishCap } from '../world/deposits';
import { PH, W } from '../economy/jobs';
import { carried, dropPile, pile, working as laboring } from './activity';
import { GROUND, kcol } from './palette';
import { Borders, enemies } from './borders';
import { cloth, standard } from './art/flag';
import { span } from '../politics/ring';
import { FINE, FLAG, FLAG_OWN, SMOKE, unit, animalSprite, bannerSprite, boatSprite, galleySprite, skiffSprite, buildingSprite, cloudSprite, flameSprite, personSprite, small, puff, shadowSprite, slashSprite, treeSprite, wallSprite } from './sprites';
import { glint } from './ground';
import { FLAT, LOOK, swell } from './blocks';
import { TS, Terrain, treeV, treeX, treeY } from './terrain';

const favStar = (): HTMLCanvasElement => memo('favorito', () => { const [c, x] = canvas(7, 7); const row = ['...#...', '..#o#..', '###o###', '#ooooo#', '.#ooo#.', '#oo#oo#', '##...##']; row.forEach((r, j) => [...r].forEach((k, i) => { if (k !== '.') { x.fillStyle = k === '#' ? '#4a2f08' : '#ffd23f'; x.fillRect(i, j, 1, 1); } })); return c; });
export interface Pick { kind: 'persona' | 'animal' | 'criatura' | 'guarida' | 'edificio' | 'maquina' | 'barco' | 'asentamiento' | 'tile'; id: number }
export interface Brush { x: number; y: number; r: number; color: string; /** Lo que se va a colocar, a media tinta. */ ghost?: HTMLCanvasElement; /** Acá no se puede usar. */ no?: boolean; /** Color de lo que va a quedar pintado. */ tint?: string }
/** Movimiento (motion.ts), pisadas (steps.ts) y gestos: `go` 0-1 cuánto camina, `ph` pasos dados (media vuelta cada uno), `age` desde que se lo ve, `hit` y `atk` golpes recién recibidos y dados (s). */
interface Pos extends Track { go: number; ph: number; feet: Feet; seen: number; age: number; hp: number; cd: number; hit: number; atk: number; /** Figura ya elegida, para no buscarla en cada cuadro. */ fig?: HTMLCanvasElement; fk?: number; ft?: number; kit?: Kit; /** Lo que se dibuja, para no crear un objeto por cuadro. */ view?: Seen }
/** Alguien que acaba de morir: cae, queda un momento y se desvanece. */
interface Body { s: HTMLCanvasElement; x: number; y: number; face: number; t: number; sc: number }
interface Built { key: number; hp: number; t: number; hit: number; seen: number }
/** Un árbol talado que cae. */
interface Fall { s: HTMLCanvasElement; x: number; y: number; dir: number; t: number }
interface Seen { p: Person; q: Pos; x: number; y: number }
interface Live extends Fx { age: number; life: number }

/** Lo que rueda, navega o se arrastra: no tiene pasos. */
const ROLL: Build = { reach: 4, tall: 8, run: false }, RIDE: Build = { reach: 2.4, tall: 11, run: false }, BUILDS = new Map<number, Build>(), BEASTS: Build[] = [], MYTHIC: Record<string, Build> = {};
const beast = (sp: number): Build => (BEASTS[sp] ??= ((s) => ({ reach: Math.max(0.6, s.width * unit(s) * 0.13), tall: Math.max(3, s.height * unit(s)), run: false }))(animalSprite(sp, 0)));
const myth = (id: string): Build => (MYTHIC[id] ??= ((s) => ({ reach: s.width * unit(s) * mythScale(id) * 0.16, tall: s.height * unit(s) * mythScale(id), run: false }))(mythSprite(id, 0)));
/** Andan a saltos altos: conejo, ciervo, oveja, gallina. */
// Especies que se mueven a saltos.
const HOPPER = new Set([0, 1, 2, 10, 15, 23]);
/** Rebote elástico de 0 a 1 que se pasa un poco y vuelve. */
export const hull = (k: ShipKind, col: string, f: number) => (k === 'galera' ? galleySprite(col, f) : k === 'barca' ? skiffSprite(col, f) : boatSprite(col, f));
const spring = (t: number) => 1 - Math.exp(-t * 9) * Math.cos(t * 17);

/** Dibuja la simulación. Sólo lee estado; sus posiciones suavizadas y partículas son propias. */
/** Por debajo de este acercamiento el mapa se lee como mapa político. */
export const FAR = 1.6;
export class Renderer {
  cam: Camera; terrain: Terrain; overlay: Overlay; layer: Layer = 'ninguna'; night = true; labels = true; weather = true; /** Muestra los vínculos entre capitales. */ bonds = false; /** Dibuja también a quien está puertas adentro o de una puerta a otra (ai/inside.ts). */ everyone = false; /** Nombres de las formaciones sobre la tropa. */ forms = true; private signs = new Signs();
  /** Primer elegido de una herramienta de dos pasos. */ from: { x: number; y: number } | null = null;
  /** Persona con la que se juega, con lo que está señalando. */ mark: { id: number; auto: boolean; range: { r: number; color: string } | null; goal: { x: number; y: number } | null; foe: { on: string; id: number } | null; crowd: number } | null = null;
  private borders: Borders; /** Ciudad bajo el puntero, para resaltar sus guerras de lejos. */ hoverTown = 0;
  /** Lugares donde la herramienta en la mano puede actuar. */ aims: { x: number; y: number }[] = []; /** Hechos recién ocurridos: dónde, hasta cuándo se marcan y con qué color. */ pings: { x: number; y: number; until: number; color: string }[] = [];
  selected: Pick | null = null; brush: Brush | null = null; clock = 20;
  private cx: CanvasRenderingContext2D; private pos = new Map<number, Pos>(); private apos = new Map<number, Pos>(); private mpos = new Map<number, Pos>(); private epos = new Map<number, Pos>(); private live: Live[] = []; private frame = 0; private dpr = 1; private run = true;
  private vis: Seen[] = []; private avis: { a: Animal; q: Pos; x: number; y: number; s: HTMLCanvasElement; sc: number }[] = []; private bodies: Body[] = []; private falls: Fall[] = []; private sprout = new Map<number, number>(); private built = new Map<number, Built>(); private chopped = new Set<number>();
  /** Cada fila: personas, animales y edificios, o el número de tile de un árbol. */
  private rows: (Seen | { y: number; f: () => void } | number)[][] = []; private dt = 0; private now = 0;
  /** Con poca gente a la vista hay inclinaciones, sombras sueltas y más humo; en una multitud nadie los nota y cuestan caro. */
  private rich = true;
  /** Figuras ya dibujadas en cada casilla en este cuadro (cuadro × 8 + cuántas). */
  private heap = new Float64Array(0);
  /** Color de lo que queda fuera del mapa. */ private abyss = (LOOK ? FLAT : GROUND)[0][0];
  private row(y: number) { const i = Math.max(0, Math.round(y)); return (this.rows[i] ??= []); }
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(public canvas: HTMLCanvasElement, public sim: Sim) {
    this.borders = new Borders(sim, TS); this.cx = canvas.getContext('2d')!; this.terrain = new Terrain(sim); this.overlay = new Overlay(sim); this.tracks = new Tracks(sim); this.cam = new Camera(sim.w.w * TS, sim.w.h * TS); this.resize(); this.cam.z = this.cam.tz = Math.max(this.cam.minZ, 1.2);
  }
  resize(): void { this.dpr = Math.min(this.lite ? 1 : 2, devicePixelRatio || 1); const r = this.canvas.getBoundingClientRect(); this.canvas.width = Math.max(1, Math.round(r.width * this.dpr)); this.canvas.height = Math.max(1, Math.round(r.height * this.dpr)); this.cam.resize(r.width, r.height); }

  private tracks: Tracks; private when = new Clock(); private told = -1; private zs = 1;
  /** Se completó un día: cada figura a la vista recibe su próxima cita. Hay que llamarla antes de que empiece el siguiente. */
  sync(): void {
    const { sim, tracks: k, frame } = this, done = sim.whole; if (this.told === done) return; this.told = done; k.day(); this.heads.clear(); const gone = (m: Map<number, Pos>, id: number, q: Pos): boolean => { if (frame - q.seen < 3) return false; m.delete(id); return true; };
    for (const a of sim.st.armies) { const q = this.pos.get(a.general), p = sim.person(a.general); if (q && p && !gone(this.pos, p.id, q)) { this.heads.add(p.id); k.personDay(q, p, done, 0); this.lead.set(a.id, q.v); } else this.lead.delete(a.id); }
    for (const [id, q] of this.pos) { if (gone(this.pos, id, q)) continue; const p = sim.person(id); if (p && !p.dead && !this.heads.has(id)) k.personDay(q, p, done, this.lead.get(p.army) ?? 0); }
    for (const [id, q] of this.apos) { if (gone(this.apos, id, q)) continue; const a = sim.animals.get(id); if (a) k.animalDay(q, a, done); }
    for (const c of sim.st.creatures) { const q = this.mpos.get(c.id); if (q && !gone(this.mpos, c.id, q)) k.mythDay(q, c, done); }
    for (const m of sim.st.machines) { const q = this.epos.get(m.id); if (q && !gone(this.epos, m.id, q)) k.engineDay(q, m, done); }
    for (const s of sim.st.ships) { const q = this.epos.get(s.id); if (q && !gone(this.epos, s.id, q)) k.shipDay(q, s, done); }
  }
  private lead = new Map<number, number>(); private heads = new Set<number>();
  /** Pasa el tiempo: `days`, los que corrieron en este cuadro, y `acc`, los que se deben con su fracción. */
  time(dt: number, days: number, acc: number): void { this.sync(); this.when.tick(dt, days, this.sim.whole, acc); }
  /** Dónde se ve a alguien, para que la cámara lo siga: el mismo punto donde se lo dibuja, en píxeles enteros de pantalla. */
  spot(id: number): { x: number; y: number } | null { const q = this.pos.get(id); if (!q || this.frame - q.seen > 2) return null; flow(q, this.when.t); const z = this.cam.z * this.dpr; return { x: Math.round((q.x * TS + 4) * z) / z, y: (Math.round((q.y * TS + 7) * z) - Math.round(3 * z)) / z }; }
  /** A píxel entero de pantalla: si no, los puntos del dibujo tiemblan al moverse. */
  private snap(v: number): number { return Math.round(v * this.zs) / this.zs; }

  /** Quien se vio hasta recién; si no, hay que presentarlo de nuevo. */
  private got(m: Map<number, Pos>, id: number): Pos | undefined { const q = m.get(id); return q && this.frame - q.seen < 3 ? q : undefined; }
  /** La figura en este momento, con sus gestos. */
  private ease(m: Map<number, Pos>, c: { id: number; x: number; y: number; hp: number }, cd: number, fresh: boolean, b: Build, k: Track): Pos {
    const { dt } = this, q = k as Pos; if (q.seen === undefined) { q.go = q.ph = q.hit = q.atk = 0; q.feet = FEET(); q.age = fresh && !m.has(c.id) ? 0 : 9; q.hp = c.hp; q.cd = cd; m.set(c.id, q); } else if (!this.sim.halfway) shifted(q, c);
    q.seen = this.frame; const { x, y } = q; flow(q, this.when.t);
    if (this.run) {
      const dx = (q.x - x) * TS, dy = (q.y - y) * TS, d = Math.hypot(dx, dy); q.go = d ? Math.min(1, q.go + dt * 9) : Math.max(0, q.go - dt * 5); q.ph += tread(q.feet, q.x * TS, q.y * TS, d > 3 * TS ? 0 : d, d ? dx / d : 0, d ? dy / d : 0, dt, b) * Math.PI;
      q.face = d ? facing(q.feet, q.face, q.nx[q.nx.length - 1] - q.x, dt) : q.face;
    } q.age += dt;
    if (c.hp < q.hp - 2.5) q.hit = 0.28; q.hp = c.hp; if (cd > q.cd) q.atk = 0.26; q.cd = cd; if (q.hit > 0) q.hit -= dt; if (q.atk > 0) q.atk -= dt;
    return q;
  }

  /** Cuánto cuesta dibujar un cuadro, en milisegundos, y si por eso se ahorra detalle. `detail` lo elige quien juega. */
  detail: 'auto' | 'completo' | 'liviano' = 'auto'; lite = false; ms = 0; private fit = false;
  /** El ahorro entra y sale con margen, para que no parpadee. */
  private pace(ms: number): void {
    this.ms += (ms - this.ms) * 0.08; const want = this.detail === 'liviano' || (this.detail === 'auto' && (this.lite ? this.ms > 6 : this.ms > 14)); if (want === this.lite) return;
    this.lite = want; this.terrain.haste = want ? 6 : 4; this.fit = devicePixelRatio > 1;
  }
  draw(dt: number, now: number, rate: number): void { if (this.fit) { this.fit = false; this.resize(); } const t = performance.now(); this.paint(dt, now, rate); this.pace(performance.now() - t); }
  private paint(dt: number, now: number, rate: number): void {
    const { cx, cam, sim } = this, { st, w } = sim; this.frame++; this.dt = dt; this.now = now;
    this.run = rate > 0; if (rate > 0 && !this.calm) this.clock = (this.clock + dt) % 120;
    cam.update(dt); if (!this.lite || this.frame % 3 === 0) this.terrain.update(); this.overlay.update(this.layer, now);
    const sh = cam.shake && !this.calm ? cam.shake : 0, ox = (Math.random() - 0.5) * sh * 3, oy = (Math.random() - 0.5) * sh * 3;
    cx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); cx.imageSmoothingEnabled = cam.z < 0.9; cx.fillStyle = this.abyss; cx.fillRect(0, 0, cam.vw, cam.vh);
    const z = cam.z, D = this.dpr, zs = (this.zs = z * D), X = (Math.round(cam.vw / 2 * D) - Math.round(cam.x * zs) + Math.round(ox * D)) / D, Y = (Math.round(cam.vh / 2 * D) - Math.round(cam.y * zs) + Math.round(oy * D)) / D, T = this.when.t, done = sim.whole;
    this.ex = Math.round(X * D); this.ey = Math.round(Y * D); this.home();
    const flat = (s: Slabs) => s.draw(cx, this.dpr * z, Math.round(X * this.dpr), Math.round(Y * this.dpr)); flat(this.terrain.canvas);
    const [wx0, wy0] = cam.toWorld(0, 0), [wx1, wy1] = cam.toWorld(cam.vw, cam.vh);
    const x0 = Math.max(0, Math.floor(wx0 / TS) - 1), y0 = Math.max(0, Math.floor(wy0 / TS) - 1), x1 = Math.min(w.w - 1, Math.ceil(wx1 / TS) + 1), y1 = Math.min(w.h - 1, Math.ceil(wy1 / TS) + 2);
    const close = z * this.dpr >= 1.7 ? this.terrain.ground : null; close?.draw(cx, x0, y0, x1, y1); cx.imageSmoothingEnabled = cam.z < 0.9;
    if (z > 1.1) this.water(x0, y0, x1, y1, now);
    const near = z > 2 && !this.calm; if (!near) flat(this.terrain.wood);
    if (this.layer === 'politica' || (this.layer === 'ninguna' && z < FAR)) this.borders.draw(cx, z, now, this.calm, this.layer === 'politica', [x0, y0, x1, y1], z < FAR ? this.focused() : 0);
    if (this.layer !== 'ninguna' && this.layer !== 'politica') { cx.imageSmoothingEnabled = false; cx.drawImage(this.overlay.canvas, 0, 0, w.w * TS, w.h * TS); }
    cx.imageSmoothingEnabled = cam.z < 0.9;

    // ---- Cosas y seres, ordenados por profundidad.
    const items: { y: number; f: () => void }[] = [], rows = this.rows, inV = (x: number, y: number) => x >= x0 && y >= y0 && x <= x1 && y <= y1;
    const step = Math.floor(now / 170);
    if (z > 0.35) {
      for (const s of st.settlements) if (!s.dead && x1 > s.x - span(s) && x0 < s.x + span(s) && y1 > s.y - span(s) && y0 < s.y + span(s)) {
        const own = sim.king(s.kingdom); if (own) items.push({ y: s.y * TS + 7, f: () => { const b = standard(own, this.calm ? 0 : Math.floor(now / 150) & 3); cx.drawImage(b, s.x * TS, s.y * TS + 8 - b.height * FINE, b.width * FINE, b.height * FINE); } }); if (s.ring.t.length || s.def.old.length) this.walls(s, inV, items);
        for (const q of s.deco) { const x = q.i % w.w, y = (q.i / w.w) | 0, d = ORN[q.o]; if (!d || !inV(x, y)) continue; const spr = ornamentSprite(q.o, d.cult); items.push({ y: y * TS + 6.5, f: () => { const W = spr.width * FINE, H = spr.height * FINE, px = x * TS + 4, py = y * TS + 8; if (z > 0.9) { cx.fillStyle = 'rgba(20,12,30,.22)'; cx.fillRect(px - W / 2 + 0.6, py - 1.2, W, 1.8); } cx.drawImage(stamp(spr), px - W / 2, py - H, W, H); } }); }
      }
      for (const b of st.buildings) if (inV(b.x, b.y)) {
        const s = sim.setts.get(b.set), col = kcol(sim.king(s?.kingdom ?? 0)?.color ?? 0), spr = buildingSprite(b.type, Math.min(3, b.lvl), s?.sp ?? 0, col, working(b) ? Math.min(0.99, Math.floor(b.prog / b.need * 6) / 6) : 1, b.type === 'casa' ? (b.id * 7 >> 2) & 3 : 0, b.arq);
        items.push({ y: b.y * TS + 7, f: () => this.house(b, spr, col, now) });
      }
    }
    this.hulls.length = 0;
    // Barcos con marineros propios: transportes de tropa y los que vuelven solos a su puerto.
    if (z > 0.35) for (const q of st.ships) if (q.leg && inV(q.x, q.y)) { const e = this.ease(this.epos, q, 0, false, ROLL, this.got(this.epos, q.id) ?? this.tracks.ship(q, done, T)), col = kcol(sim.king(sim.setts.get(q.set)?.kingdom ?? 0)?.color ?? 7), mate = q.id % 5 - 2, px = this.snap(e.x * TS + 4 + mate * 2), py = this.snap(e.y * TS + 6 + mate * 3); this.hulls.push([q.id, px, py]); items.push({ y: py, f: () => this.hullAt(q.kind, col, px, py, e.face, e.go, q.id, q.men?.length ?? 0) }); }
    // Barcos amarrados o a la espera en la costa: los que navegan se dibujan con quien los lleva.
    if (z > 0.6) { const n = new Map<number, number>(); for (const q of st.ships) if (inV(q.x, q.y) && !q.leg && !(q.use && q.out && sim.afloat(q.use))) { const at = q.y * w.w + q.x, m = n.get(at) ?? 0; n.set(at, m + 1); if (m > 5) continue; const col = kcol(sim.king(sim.setts.get(q.set)?.kingdom ?? 0)?.color ?? 7), px = q.x * TS + 4 + ((m % 3) - 1) * 8, py = q.y * TS + 6 + (m > 2 ? 7 : 0); this.hulls.push([q.id, px, py]); items.push({ y: py, f: () => { const b = this.calm ? 0 : Math.sin(now / 700 + q.id); this.sprite(hull(q.kind, col, 0), px, py + b * 0.5, q.id & 1 ? 1 : -1, 1, 0, 1, false, 0); } }); } }
    if (z > 0.5) for (const l of st.lairs) if (inV(l.x, l.y)) { const spr = lairSprite(l.kind, l.state === 'habitada'), px = l.x * TS + 4, py = l.y * TS + 8, big = ready() ? 1 : l.kind === 'fosa' ? 1.7 : 1.5; items.push({ y: l.kind === 'fosa' ? py - 14 : py - 2, f: () => { if (l.kind !== 'fosa') { cx.fillStyle = 'rgba(20,14,34,.25)'; cx.beginPath(); cx.ellipse(px, py, 11, 2.6, 0, 0, 7); cx.fill(); } this.sprite(spr, px, py, 1, big, 0, 1, false, 0); if (l.lord) { cx.fillStyle = '#ffd447'; cx.fillRect(px - 3, py - spr.height * unit(spr) * big - 3, 6, 1.4); for (const o of [-3, -0.6, 1.8]) cx.fillRect(px + o, py - spr.height * unit(spr) * big - 4.6, 1.2, 1.8); } } }); }
    if (z > 0.8) { for (const d of st.drops) if (inV(d.x, d.y)) items.push({ y: d.y * TS + 6, f: () => dropPile(cx, d, TS) }); for (const r of st.ruins) if (r.x > x0 - 12 && r.x < x1 + 12 && r.y > y0 - 12 && r.y < y1 + 12) for (const i of r.at) this.rubble(i, items); }
    if (z > 0.5) this.camps(inV, items);
    for (const m of st.machines) {
      if (m.hp <= 0 || !inV(m.x, m.y) || isDeepWater(w.biome[sim.idx(m.x, m.y)])) continue; const q = this.ease(this.epos, m, m.cd, false, ROLL, this.got(this.epos, m.id) ?? this.tracks.being(m, T)), px = this.snap(q.x * TS + 4), py = this.snap(q.y * TS + 8), d = ENGINES[m.e], col = kcol(sim.king(m.k)?.color ?? 7);
      const army = m.aim >= 0 ? m.aim : -1; if (army >= 0 && !q.go) q.face = army % w.w >= m.x ? 1 : -1;
      items.push({ y: py - 1, f: () => {
        const spr = engineSprite(m.e, m.dock >= 0 || q.atk > 0 ? 1 : 0, col, m.work > 0), top = py - spr.height * unit(spr) - 2; if (z > 0.9) { cx.fillStyle = 'rgba(20,12,30,.26)'; cx.beginPath(); cx.ellipse(px, py - 0.6, spr.width * unit(spr) * 0.46, 2, 0, 0, 7); cx.fill(); }
        this.sprite(spr, px + (q.atk > 0 && m.e === 1 ? Math.sin(q.atk / 0.26 * 3.14) * 1.6 * q.face : 0), py, q.face, 1, 0, 1, q.hit > 0 && !this.calm, 0);
        if (m.hp < d.hp * 0.98 || m.work > 0) { const f = m.work > 0 ? 1 - m.work / d.work : m.hp / d.hp; cx.fillStyle = '#2b1c2c'; cx.fillRect(px - 6.6, top - 0.6, 13.2, 2.4); cx.fillStyle = m.work > 0 ? '#f5c542' : f > 0.4 ? '#7fe08a' : '#ff5a4a'; cx.fillRect(px - 6, top, 12 * Math.max(0, f), 1.2); }
      } });
    }
    for (const v of this.avis) if (v.a.hp <= 0 && this.bodies.length < 90) this.bodies.push({ s: v.s, x: v.x, y: v.y, face: v.q.face, t: 0, sc: v.sc });
    for (const v of this.vis) if (v.p.dead && this.bodies.length < 90 && !isDeepWater(w.biome[sim.idx(v.p.x, v.p.y)])) this.bodies.push({ s: this.figure(v.p, 0), x: v.x, y: v.y, face: v.q.face, t: 0, sc: 1 });
    this.rich = this.vis.length + this.avis.length < 260; this.avis.length = 0; this.chopped.clear();
    if (z > 0.6) for (const a of st.animals) {
      if (a.rider || a.hp <= 0 || !inV(a.x, a.y)) continue; const q = this.ease(this.apos, a, a.cd, sim.tick - a.born < 2, beast(a.sp), this.got(this.apos, a.id) ?? this.tracks.animal(a, T)), baby = sim.tick - a.born < 90 ? 0.62 : 1, g = pose(q.feet, q.x * TS, q.y * TS), gf = g.f, gx = g.dx - g.foot * q.face * beast(a.sp).reach * 0.7, gy = g.dy, gd = g.down, air0 = g.air, spr = animalSprite(a.sp, gf);
      const px = this.snap(q.x * TS + 4), py = this.snap(q.y * TS + 7), sc = baby * (q.age < 0.6 ? spring(q.age) : 1); this.avis.push({ a, q, x: px, y: py, s: spr, sc });
      const env = ANIMALS[a.sp].env, wet = isWater(w.biome[sim.idx(a.x, a.y)]) && env !== 'aire', air = env === 'aire' ? 7 + (this.calm ? 0 : Math.sin(now / 420 + a.id) * 1.4) : 0;
      items.push({ y: py, f: () => { if (wet && env) { cx.globalAlpha = 0.72; this.sprite(spr, px, py + (this.calm ? 0 : Math.sin(now / 500 + a.id) * 0.8), q.face, sc, 0, 1, q.hit > 0 && !this.calm, 0); cx.globalAlpha = 1; cx.fillStyle = 'rgba(255,255,255,.45)'; cx.fillRect(px - 3, py, 6, 0.8); return; } if (air) { cx.fillStyle = 'rgba(20,14,34,.22)'; cx.fillRect(px - 2, py - 0.6, 4, 1.2); this.sprite(spr, px, py - air, q.face, sc, 0, 1, q.hit > 0 && !this.calm, 0); return; } const hop = this.calm ? 0 : air0 * (HOPPER.has(a.sp) ? 2.2 : FINE), graze = !q.go && !this.calm && hash2(a.id, Math.floor(now / 1400)) > 0.7 ? 0.05 * Math.sin(now / 130) : 0; this.sprite(spr, px + (q.atk > 0 ? Math.sin(q.atk / 0.26 * 3.14) * 3 * q.face : 0), py, q.face, sc, hop, 1 + graze, q.hit > 0 && !this.calm, 0, gd && near && q.feet.on ? legsOf(spr, 0.34) : 0, gx, gy); if (a.owner) { cx.fillStyle = kcol(sim.king(sim.setts.get(a.owner)?.kingdom ?? 0)?.color ?? 0); cx.fillRect(px - 1.4, py - spr.height * FINE * baby - 1.6 - hop, 2.8, 1.4); } } });
    }
    for (const c of st.creatures) {
      if (c.hp <= 0 || c.x < x0 - 4 || c.x > x1 + 4 || c.y < y0 - 6 || c.y > y1 + 6) continue; const d = MYTHS[c.sp], q = this.ease(this.mpos, c, c.cd, sim.tick - c.born < 2, myth(d.id), this.got(this.mpos, c.id) ?? this.tracks.being(c, T)), px = this.snap(q.x * TS + 4), py = this.snap(q.y * TS + 7), big = mythScale(d.id) * (z < 0.9 ? 1.5 : 1);
      const beat = this.calm ? 0 : d.fly ? (Math.floor(now / (d.rank > 3 ? 260 : 150) + c.id) & 1) : q.feet.on ? q.feet.leg - 1 : Math.floor(now / 900 + c.id) & 1, lift = d.fly ? (d.rank > 3 ? 9 : 5) + (this.calm ? 0 : Math.sin(now / 340 + c.id) * 1.6) : 0, spr = mythSprite(d.id, beat);
      items.push({ y: py + 0.5, f: () => {
        if (lift) { cx.fillStyle = 'rgba(20,14,34,.25)'; cx.beginPath(); cx.ellipse(px, py, spr.width * unit(spr) * big * 0.3, 2.2, 0, 0, 7); cx.fill(); }
        if (c.sp === M.espectro) cx.globalAlpha = 0.78; this.sprite(spr, px + (q.atk > 0 ? Math.sin(q.atk / 0.26 * 3.14) * 5 * q.face : 0), py - lift, q.face, big, d.fly || this.calm ? 0 : pose(q.feet, q.x * TS, q.y * TS).air * 0.7, 1, q.hit > 0 && !this.calm, 0); cx.globalAlpha = 1;
        const top = py - lift - spr.height * unit(spr) * big - 3; if (c.hp < d.hp * 0.98 || d.rank >= 4) { const W = 8 + d.rank * 3; cx.fillStyle = '#2b1c2c'; cx.fillRect(px - W / 2 - 0.6, top - 0.6, W + 1.2, 2.6); cx.fillStyle = d.good ? '#7fe08a' : '#ff5a4a'; cx.fillRect(px - W / 2, top, W * Math.max(0, c.hp / d.hp), 1.4); }
        if (c.sp === M.hada && !this.calm) for (let n = 0; n < 3; n++) { const a = now / 500 + n * 2.1 + c.id; cx.fillStyle = n ? '#fff6b0' : '#bff4ff'; cx.fillRect(px + Math.cos(a) * 5, py - lift - 5 + Math.sin(a * 1.3) * 5, 0.9, 0.9); }
      } });
    }
    this.starred.clear(); for (const f of st.favs) if (!f.end) this.starred.add(f.id);
    this.vis.length = 0; const crowd = st.people.length > 1500; if (this.heap.length !== w.w * w.h) this.heap = new Float64Array(w.w * w.h);
    for (const p of st.people) {
      if (p.dead || !inV(p.x, p.y) || (!this.everyone && unseen(sim, p) && !this.starred.has(p.id) && !(this.selected?.kind === 'persona' && this.selected.id === p.id) && !manual(sim, p.id))) continue; const run = p.task?.k === 'huir' || p.task?.k === 'cazar', q = this.ease(this.pos, p, p.cd, sim.tick - p.born < 2, this.build(p, run), this.got(this.pos, p.id) ?? this.tracks.person(p, done, T)), px = this.snap(q.x * TS + 4), py = this.snap(q.y * TS + 7); if ((q.row === 1 || q.row === -1) && !q.go) q.face = q.row;
      const v = (q.view ??= { p, q, x: 0, y: 0 }); v.p = p; v.x = px; v.y = py; this.vis.push(v); if (near && p.task?.a === W.CHOP && p.task.ph === PH.WORK) this.chopped.add(p.y * w.w + p.x);
      // En una casilla llena, del quinto en adelante no se distingue a nadie: no se dibuja.
      if (crowd) { const at = p.y * w.w + p.x, n = Math.max(0, this.heap[at] - this.frame * 8); if (n >= (this.lite ? 2 : 4) && !p.army && !this.starred.has(p.id) && !(this.selected?.kind === 'persona' && this.selected.id === p.id)) continue; this.heap[at] = this.frame * 8 + Math.min(4, n + 1); }
      if (z <= 0.6) { cx.fillStyle = kcol(sim.kingOf(p)?.color ?? 7); cx.fillRect(px - 1.5, py - 3, 3, 3); continue; }
      this.row(py).push(v);
    }
    this.nature(near, x0, y0, x1, y1); this.mourn(items);
    for (const it of items) this.row(it.y).push(it); // Orden por filas de un píxel: con miles de figuras, ordenar todo cuesta más que dibujar.
    for (const l of rows) if (l?.length) { for (const it of l) if (typeof it === 'number') this.tree(it); else if ('f' in it) it.f(); else this.person(it.p, it.q, it.x, it.y, step); l.length = 0; }
    if (this.frame % 240 === 0) { for (const [id, b] of this.built) if (this.frame - b.seen > 600) this.built.delete(id); for (const m of [this.pos, this.apos, this.mpos, this.epos]) for (const [id, q] of m) if (this.frame - q.seen > 120) m.delete(id); }

    this.fires(inV, now); this.effects(dt); if (this.weather) { this.storms(now, dt); for (const f of this.sky) f(); this.sky.length = 0; }
    if (this.starred.size) this.drawStars(now); this.selection(now); if (z > 0.3) this.hosts(now); if (this.mark) this.drawMark(now); if (this.bonds) this.drawBonds(now); if (this.aims.length) this.drawAims(now); if (this.pings.length) this.drawPings(now); if (this.brush) this.drawBrush(); if (this.from) this.drawFrom(now);
    cx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.night) this.darkness(X, Y); if (this.forms && this.cam.z > 0.45) this.signposts(now); if (this.labels) this.names();
  }

  /** Un barco que navega: estela, balanceo y, si lleva tropa, las cabezas sobre la borda. */
  private hullAt(kind: ShipKind, col: string, x: number, y: number, face: number, go: number, id: number, men: number): void {
    const { cx } = this, b = this.calm ? 0 : Math.sin(this.now / 420 + id); if (go) { cx.fillStyle = 'rgba(230,246,252,.6)'; cx.fillRect(x - 7 * face, y - 0.6, 3, 0.8); cx.fillRect(x - 9.5 * face, y + 0.6, 2.4, 0.7); }
    this.sprite(hull(kind, col, b > 0 ? 1 : 0), x, y + 1 + b * 0.5, face, 1, 0, 1, false, this.cam.z > 1.5 ? b * 0.05 : 0); if (men && this.cam.z > 1.2) for (let i = 0; i < Math.min(6, Math.ceil(men / 6)); i++) { cx.fillStyle = i & 1 ? '#c9a27a' : '#8a8f98'; cx.fillRect(x - 5 + i * 1.8, y - 3.6 + b * 0.5, 1.2, 1.2); }
  }
  /** Dónde se dibujó cada barco en este cuadro, para poder tocarlo. */
  private hulls: [number, number, number][] = [];
  private ex = 0; private ey = 0;
  /** Vuelve a las coordenadas del mundo. */
  private home(): void { this.cx.setTransform(this.zs, 0, 0, this.zs, this.ex, this.ey); }
  /** Estampa una figura con los pies en (x, y): `hop` la levanta dejando la sombra en el suelo, `sq` la aplasta o estira, `lean` la inclina. Con `legs` (filas de pierna) el pie apoyado se corre (fx, fy) y el cuerpo no: así queda clavado en el suelo. */
  private sprite(s: HTMLCanvasElement, x: number, y: number, face: number, sc = 1, hop = 0, sq = 1, flash = false, lean = 0, legs = 0, fx = 0, fy = 0): void {
    const { cx } = this, u = unit(s) * sc, W = s.width * u * (2 - sq), H = s.height * u * sq;
    if (legs) {
      const n = W * 0.86, L = legs * u * sq, up = s.height - legs, img = stamp(s, face, flash ? 2 : 0), top = H - L; cx.drawImage(shadowSprite(), x - n / 2, y - 1, n, 1.8);
      cx.transform(1, 0, fx / L, (L + fy) / L, x, y - L - hop); cx.drawImage(img, 0, up, s.width, legs, -W / 2, 0, W, L); this.home();
      if (lean) { cx.transform(1, 0, -lean, 1, x, y - L - hop); cx.drawImage(img, 0, 0, s.width, up, -W / 2, -top, W, top); this.home(); } else cx.drawImage(img, 0, 0, s.width, up, x - W / 2, y - H - hop, W, top); return;
    }
    if (!this.rich && flash) { cx.drawImage(stamp(s, face, 2), x - W / 2, y - H - hop, W, H); return; } if (!this.rich || this.cam.z < 1.5 || (!hop && !lean && !flash)) { cx.drawImage(stamp(s, face, 1), x - W / 2, y - H - hop, W, H + u); return; }
    const n = W * (0.86 - hop * 0.08); cx.drawImage(shadowSprite(), x - n / 2, y - 1, n, 1.8); const img = stamp(s, face, flash ? 2 : 0);
    if (!lean) { cx.drawImage(img, x - W / 2, y - H - hop, W, H); return; }
    cx.translate(x, y - hop); cx.rotate(lean); cx.drawImage(img, -W / 2, -H, W, H); cx.rotate(-lean); cx.translate(-x, hop - y);
  }
  /** Cómo camina cada uno: el largo de la pierna sale del dibujo. */
  private build(p: Person, run: boolean): Build { if (p.unit === 2 && p.army) return RIDE; const kid = small(p.sp, this.sim.age(p)), id = p.sp * 4 + (kid ? 2 : 0) + (run ? 1 : 0); let b = BUILDS.get(id); if (!b) { const s = this.figure(p, 1), o = feetOf(s), tall = s.height * unit(s); BUILDS.set(id, (b = { reach: Math.max(tall * 0.17, (o[1] - o[0]) * 0.7), tall, run })); } return b; }
  /** De qué se compone cada hueste, de lo que más tiene a lo que menos. Se vuelve a contar una vez por segundo. */
  private mixOf(a: Sim['st']['armies'][number]): Badge[] {
    let m = this.mixes.get(a.id); if (!m || this.frame - m.at > 60) { const n = new Map<Badge, number>(); for (const id of a.men) { const p = this.sim.person(id); if (!p) continue; const b = BADGE[this.kit(p).g]; n.set(b, (n.get(b) ?? 0) + 1); } if (this.mixes.size > 200) this.mixes.clear(); this.mixes.set(a.id, (m = { at: this.frame, l: [...n].filter((e) => e[1] >= Math.max(2, a.men.length * 0.05)).sort((x, y) => y[1] - x[1]).slice(0, 4).map((e) => e[0]) })); } return m.l;
  }
  private mixes = new Map<number, { at: number; l: Badge[] }>();
  /** Qué aspecto de tropa le toca: sale de su clase y de lo que tiene en la mano. */
  private kit(p: Person): Kit { const u = this.sim.squad.get(p.id), role = u && classIn(u, p.id); const g = guise(role, p), elite = picked(role); return { g, elite, busy: false, helm: !!p.helm, id: `${g}|${elite}|${!!p.helm}|${this.sim.kingOf(p)?.color ?? 7}|${p.arm}|${p.weapon}|${p.shield ? 1 : 0}|${p.sp}` }; }
  private figure(p: Person, f: number): HTMLCanvasElement { const { sim } = this, kid = small(p.sp, sim.age(p)); return personSprite(p.sp, p.job, p.sex, p.look ?? p.id >> 2, f, kid, kcol(sim.kingOf(p)?.color ?? 7), !kid && (!!p.army || p.task?.k === 'defender' || p.job === 'soldado'), kid || !p.armor ? 0 : p.suit, !!p.helm); }
  private person(p: Person, q: Pos, x: number, y: number, step: number): void {
    const { cx, sim, now } = this, col = kcol(sim.kingOf(p)?.color ?? 7), deep = isDeepWater(sim.w.biome[sim.idx(p.x, p.y)]), own = deep && crosses(p), sea = deep && !own, still = this.calm || !this.run;
    if (sea) {
      if (p.army) return; if (p.exp || p.party > 0) if (p.id !== this.leaderOf(p)) return; const l = sim.sailing.get(holder(p)) ?? [], n = Math.max(1, Math.min(5, l.length));
      for (let i = n - 1; i >= 0; i--) { const X = x - ((i + 1) >> 1) * 9 * q.face, Y = y + (i ? (i & 1 ? -6 : 6) : 0); if (l[i]) this.hulls.push([l[i].id, X, Y]); this.hullAt(l[i]?.kind ?? 'barca', col, X, Y, q.face, q.go, l[i]?.id ?? p.id, 0); } return;
    }
    const kid = small(p.sp, sim.age(p)), fighting = !!p.army || p.task?.k === 'defender', run = p.task?.k === 'huir' || p.task?.k === 'cazar', g = pose(q.feet, q.x * TS, q.y * TS), { f, foot: gait, dx: gx, dy: gy, down } = g, up = this.calm ? 0 : g.air, hop = up * (kid ? 1.1 : run ? FINE * 1.8 : FINE);
    const beat = (step + p.id) & 3, busy = !still && !q.go && p.task?.k === (p.task?.k === 'construir' ? 'construir' : 'trabajar') && p.task?.ph === PH.WORK; let sq = q.go ? 1 : still ? 1 : busy ? (beat === 2 ? 0.9 : beat < 2 ? 1.05 : 1) : 1 + Math.sin(now / 380 + p.id) * 0.03; if (q.age < 0.6) sq *= spring(q.age);
    const foot = y, k = q.face, flash = q.hit > 0 && !this.calm, near = this.rich && this.cam.z > 1.9; if (q.atk > 0) x += Math.sin(q.atk / 0.26 * 3.14) * 3.2 * k; if (flash) x += Math.sin(q.hit * 60) * 0.9;
    const s = q.fig && q.fk === sim.tick * 4 + f && this.frame < q.ft! ? q.fig : (q.fk = sim.tick * 4 + f, q.ft = this.frame + 20, q.kit = p.army && !kid ? this.kit(p) : undefined, q.fig = this.figure(p, f)), lean = !near || still ? 0 : q.atk > 0 ? 0.28 * k : q.feet.on ? (run ? 0.17 * k : 0) : busy && beat === 2 ? 0.1 * k : 0, h = s.height * unit(s) * sq - 1; let ride = 0;
    if (own) { this.afloat(p, s, x, y, k); return; } const t = q.kit, big = t ? Math.pow(SPECIES[p.sp].size, 0.8) : 1, mounted = p.unit === 2 && !!p.army && SPECIES[p.sp].size < 1.3 && SPECIES[p.sp].key !== 'centauro'; if (t && this.cam.z > 0.8) { t.busy = p.cd > 0 || q.atk > 0; t.back ??= bake(`${t.id}|${ready()}|a`, (c) => troopBack(c, t, 0, 0, 1, col, big)); layer(cx, t.back, x, t.g !== 'carro' && mounted ? y - 3.4 - hop : y, k); }
    if (mounted) { this.sprite(animalSprite(4, f), x, y, k, 1, hop, 1, flash, 0, near && down && q.feet.on ? legsOf(animalSprite(4, f), 0.34) : 0, gx - gait * k * RIDE.reach * 0.7, gy); ride = 3.4 + hop; if (t && this.cam.z > 0.8) troopMount(cx, t, x, y - hop, k, col); cx.drawImage(stamp(s, k), x - s.width * unit(s) / 2, y - s.height * unit(s) - ride, s.width * unit(s), s.height * unit(s)); }
    else if (near && q.feet.on && q.atk <= 0) { const o = feetOf(s); this.sprite(s, x, y, k, 1, hop, sq, flash, lean, legsOf(s, 0.26), down ? gx - k * (gait > 0 ? o[1] : gait < 0 ? o[0] : (o[0] + o[1]) / 2) : 0, gy); } else this.sprite(s, x, y, k, 1, hop, sq, flash, lean); y -= ride || hop;
    if (run && q.feet.on && down && near) { cx.globalAlpha = 0.7; cx.drawImage(stamp(puff(1, '#e6d7b9')), x - 6 * k, foot - 2, 2.4, 2.4); cx.globalAlpha = 1; }
    if ((fighting || p.job === 'soldado' || p.job === 'guardia' || p.arm === 11) && !kid) {
      const hit = q.atk > 0, sw = hit ? 1 - Math.min(1, q.atk / 0.26) : 0; const all = !!t && this.cam.z > 0.8, hands = (c: CanvasRenderingContext2D, X: number, Y: number, K: number, H: number, S: number, spin: number): void => { if (!all || !troopFront(c, t!, X, Y, K, Y - H, S, col, big, spin)) drawArms(c, p, X, Y, K, S, col, t ? big : Math.pow(SPECIES[p.sp].size, 0.8), all && t!.g !== 'lanza'); };
      // Quieto o plantado en pelea se estampa la capa ya armada; sólo el instante del golpe se dibuja pieza por pieza.
      if (!all || hit || (t!.g === 'honda' && t!.busy)) hands(cx, x, y, k, h, sw, still ? 0.6 : now / 110 + p.id); else { const H = Math.round(s.height * unit(s) - 1), make = () => bake(`${t!.id}|${ready()}|${H}|${t!.busy}`, (c) => hands(c, 0, 0, 1, H, 0, 0)); layer(cx, t!.busy ? (t!.fight ??= make()) : (t!.rest ??= make()), x, y, k); }
      if (hit && near && ARMS[p.arm].reach < 3) { cx.globalAlpha = Math.min(1, q.atk * 5); const cutf = cut('efecto_tajo', once('efecto_tajo', 1 - q.atk / 0.26)); cx.drawImage(stamp(cutf ?? slashSprite(), k), k > 0 ? x + 4 : x - 10, y - 8, 6, 7.4); cx.globalAlpha = 1; }
    }
    if (this.cam.z < 1 || (this.lite && this.cam.z < 2 && !p.army)) { if (p.carry >= 0) carried(cx, p, x, y, k); return; } // De lejos sólo se distingue la carga.
    if (!fighting && !kid) laboring(cx, sim, p, x, y, k, still ? 1 : beat, this.calm); carried(cx, p, x, y, k);
    if (sim.kingOf(p)?.ruler === p.id && !(ready() && p.sp < 4 && p.job === 'gobernante' && !p.army && p.task?.k !== 'defender')) { const t = y - h - 0.6; cx.fillStyle = '#6b4310'; cx.fillRect(x - 2.7, t - 2.5, 5.4, 3); cx.fillStyle = '#ffd23f'; cx.fillRect(x - 2.2, t - 0.9, 4.4, 1); for (const d of [-2.2, -0.45, 1.3]) cx.fillRect(x + d, t - 2, 0.9, 1.2); cx.fillStyle = '#e0473c'; cx.fillRect(x - 0.4, t - 0.8, 0.8, 0.7); }
    if (p.sick && ready()) { const v = cut('efecto_veneno', at('efecto_veneno', still ? 0 : now, 260, p.id))!; cx.globalAlpha = 0.8; cx.drawImage(v, x - 2.4, y - h - 3.6, 5, 5); cx.globalAlpha = 1; } else if (p.sick) { cx.fillStyle = '#8bdc4a'; const b = still ? 0 : (now / 700 + p.id) % 1; cx.globalAlpha = 1 - b * 0.7; cx.fillRect(x + 1.6, y - h - 1 - b * 2.5, 1.6, 1.6); cx.globalAlpha = 1; }
    if (p.traits.includes('inmortal')) { cx.fillStyle = 'rgba(255,240,150,.95)'; cx.fillRect(x - 2, y - h - 2.2, 4, 0.7); }
  }
  /** Quien cruza el agua por sus medios: el que nada asoma medio cuerpo y el que vuela pasa por arriba, con su sombra en las olas. */
  private afloat(p: Person, s: HTMLCanvasElement, x: number, y: number, k: number): void {
    const { cx } = this, u = unit(s), W = s.width * u, H = s.height * u, b = this.calm ? 0 : Math.sin(this.now / 300 + p.id);
    if (SPECIES[p.sp].fly) { cx.fillStyle = 'rgba(10,30,50,.25)'; cx.fillRect(x - W / 3, y - 0.5, W * 0.66, 1.4); cx.drawImage(stamp(s, k), x - W / 2, y - H - 7 + b * 1.2, W, H); return; }
    const cut = 0.62; cx.drawImage(stamp(s, k), 0, 0, s.width, s.height * cut, x - W / 2, y - H * cut + b * 0.5, W, H * cut); cx.fillStyle = 'rgba(230,246,252,.7)'; cx.fillRect(x - W * 0.45, y - 0.4 + b * 0.5, W * 0.9, 0.8);
  }
  /** Edificio con lo que le pasa: aparece y sube de nivel con un rebote, tiembla si lo golpean, flamea su bandera y humea. */
  private house(b: Building, spr: HTMLCanvasElement, col: string, now: number): void {
    const { cx, sim } = this, z = this.cam.z, key = b.lvl * 10 + (working(b) ? Math.floor(b.prog / b.need * 6) : 9), x = b.x * TS + 4, y = b.y * TS + 9; let r = this.built.get(b.id);
    if (!r) this.built.set(b.id, (r = { key, hp: b.hp, t: sim.tick - b.born < 2 ? 0 : 9, hit: 0, seen: 0 })); r.seen = this.frame; r.t += this.dt; if (r.hit > 0) r.hit -= this.dt; if (r.key !== key) { r.t = b.lvl > Math.floor(r.key / 10) || !working(b) ? 0 : 0.18; r.key = key; } if (b.hp < r.hp - 3) r.hit = 0.3; r.hp = b.hp;
    const sq = this.calm || r.t > 0.9 ? 1 : 1 + Math.sin(r.t * 17) * 0.2 * Math.exp(-r.t * 5.5), dx = r.hit > 0 && !this.calm ? Math.sin(r.hit * 70) * 0.9 : 0, W = spr.width * FINE * (2 - sq), H = spr.height * FINE * sq;
    if (z > 0.9) { cx.fillStyle = 'rgba(20,12,30,.24)'; cx.fillRect(x - 5.5, y - 1.6, 14, 2.2); } cx.drawImage(stamp(spr, 1, r.hit > 0.2 && !this.calm ? 2 : 0), x - W / 2 + dx, y - H, W, H); if (z <= 1) return;
    const done = !working(b) || b.lvl > 0, fl = (b.arq && FLAG_OWN[b.type]) || FLAG[b.type]; if (fl && done && ready()) { if (b.type !== 'palacio' && b.type !== 'cuartel' && b.type !== 'torre' && b.type !== 'ayuntamiento') { /* Los demás ya llevan su escudo pintado. */ } else { const s = cut('efecto_bandera', this.calm ? 0 : at('efecto_bandera', now, 150, b.id), realm(col))!; cx.drawImage(s, x - 0.6, y - (peaks(spr).mast + s.height - 2) * FINE, s.width * FINE, s.height * FINE); } } else if (fl && done) { const s = bannerSprite(col, this.calm ? 0 : (Math.floor(now / 130) + b.id) & 3, false); cx.drawImage(s, x + fl[0] * FINE - 1, y - fl[1] * FINE - 3, s.width * FINE, s.height * FINE); }
    this.details(b, now); if (this.calm || z < 1.4 || !b.lvl || working(b)) return; const top = b.type === 'casa' && (b.lvl < 2 || b.id % (this.rich ? 2 : 5)) ? undefined : SMOKE[b.type]?.[b.type === 'casa' ? Math.min(3, b.lvl) - 1 : 0]; if (top) { const v = ready() ? peaks(spr).vent : top; this.smoke(x + v[0] * FINE, y - v[1] * FINE, now + b.id * 431); }
    if (b.type !== 'casa' && r.t < 0.5) for (let k = 0; k < 4; k++) { cx.globalAlpha = 0.8 * (1 - r.t * 2); const d = 5 + r.t * 9; cx.drawImage(stamp(puff(2, '#e6d7b9')), x + (k < 2 ? -d - k * 2 : d + (k - 2) * 2) - 1.6, y - 3 - (k & 1) * 2, 3.4, 3.4); } cx.globalAlpha = 1;
  }
  /** Árboles vistos de cerca: van a las mismas filas de profundidad que la gente, y los talados caen. */
  private nature(near: boolean, x0: number, y0: number, x1: number, y1: number): void {
    const { terrain: t, sim } = this, W = sim.w.w; if (near) { for (const f of t.felled) if (!sim.w.fire[f.i]) this.falls.push({ s: treeSprite(f.kind, treeV(f.i)), x: treeX(f.i, W), y: treeY(f.i, W), dir: hash2(f.i, 8) > 0.5 ? 1 : -1, t: 0 }); for (const i of t.sprouted) this.sprout.set(i, 0); } t.felled.length = t.sprouted.length = 0;
    for (const [i, a] of this.sprout) if (a > 0.8) this.sprout.delete(i); else this.sprout.set(i, a + this.dt);
    if (near) for (let y = y0; y <= Math.min(sim.w.h - 1, y1 + 1); y++) for (let x = x0; x <= x1; x++) { const i = y * W + x; if (t.kind[i]) this.row(treeY(i, W)).push(i); }
  }
  private tree(i: number): void {
    const { cx, terrain: t, sim, now } = this, W = sim.w.w, s = treeSprite(t.kind[i], treeV(i)), x = treeX(i, W), y = treeY(i, W), a = this.sprout.get(i), g = a === undefined ? 1 : spring(a), w = s.width * unit(s) * g, h = s.height * unit(s) * g;
    // El viento recorre el bosque en ráfagas; un hacha lo sacude.
    const wind = this.run ? Math.sin(now / 620 + (i % W) * 0.35 + ((i / W) | 0) * 0.2) : 0, lean = this.chopped.has(i) ? Math.sin(now / 45) * 0.045 : Math.abs(wind) > 0.25 ? wind * 0.05 : 0, img = stamp(s, hash2(i, 9) > 0.5 ? 1 : -1);
    if (!lean) cx.drawImage(img, x - w / 2, y - h, w, h); else { cx.transform(1, 0, -lean, 1, lean * y, 0); cx.drawImage(img, x - w / 2, y - h, w, h); cx.transform(1, 0, lean, 1, -lean * y, 0); }
  }
  private mourn(items: { y: number; f: () => void }[]): void {
    const { cx } = this, tip = (s: HTMLCanvasElement, x: number, y: number, rot: number, face: number, sc: number) => { cx.save(); cx.translate(x, y); cx.rotate(rot); cx.drawImage(stamp(s, face), -s.width * unit(s) * sc / 2, -s.height * unit(s) * sc, s.width * unit(s) * sc, s.height * unit(s) * sc); cx.restore(); };
    this.bodies = this.bodies.filter((b) => (b.t += this.dt) < 1.9); this.falls = this.falls.filter((f) => (f.t += this.dt) < 1.5); if (this.cam.z < 0.8) return;
    for (const b of this.bodies) items.push({ y: b.y - 1, f: () => {
      const k = Math.min(1, b.t / 0.3), hop = Math.sin(k * 3.14) * 3; cx.globalAlpha = Math.min(1, (1.9 - b.t) * 1.6); tip(b.s, b.x, b.y - hop - k * 1.5, this.calm ? 0 : -b.face * k * 1.5, b.face, b.sc);
      if (b.t > 0.35 && !this.calm) { const u = b.t - 0.35; cx.globalAlpha = Math.max(0, 0.85 - u * 0.6); cx.fillStyle = '#f4f8ff'; const X = b.x + Math.sin(u * 6) * 1.2, Y = b.y - 5 - u * 9; cx.fillRect(X - 1.4, Y - 2, 2.8, 3); cx.fillRect(X - 0.8, Y - 2.7, 1.6, 0.8); cx.fillRect(X - 1.4, Y + 1, 0.8, 0.8); cx.fillRect(X + 0.6, Y + 1, 0.8, 0.8); cx.fillStyle = '#49506a'; cx.fillRect(X - 0.8, Y - 1.2, 0.6, 0.7); cx.fillRect(X + 0.4, Y - 1.2, 0.6, 0.7); } cx.globalAlpha = 1; } });
    for (const f of this.falls) items.push({ y: f.y, f: () => { const k = Math.min(1, f.t / 0.75), rot = k * k * 1.5 * f.dir + (f.t > 0.75 ? Math.sin((f.t - 0.75) * 22) * 0.08 * Math.exp(-(f.t - 0.75) * 8) : 0); cx.globalAlpha = Math.min(1, (1.5 - f.t) * 2.4); tip(f.s, f.x, f.y, rot, 1, 1); if (f.t > 0.75) for (let j = 0; j < 4; j++) { const u = f.t - 0.75; cx.globalAlpha = Math.max(0, 0.7 - u); cx.drawImage(stamp(puff(2, '#dfe6c0')), f.x + f.dir * (4 + j * 2.6) - 1.5, f.y - 3 - u * 5 - (j & 1), 3.2, 3.2); } cx.globalAlpha = 1; } });
  }
  /** Lo que un edificio tiene a la vista: acopio, materiales de obra, aspas, daños. */
  private details(b: Building, now: number): void {
    const { cx, sim } = this, x = b.x * TS, y = b.y * TS;
    if (working(b)) { b.mat.slice(0, 2).forEach(([r, n], k) => { if (n > 0.5) { cx.globalAlpha = 0.45; pile(cx, x + 1 + k * 7, y + 9, r, n); cx.globalAlpha = 1; } }); return; }
    if (b.res >= 0) { if (b.inv[b.res] > 0.5) pile(cx, x + 8, y + 9, b.res, b.inv[b.res] / 3); return; }
    const s = sim.setts.get(b.set); if (!s) return;
    if (b.type === 'deposito') { const fill = (r: number) => Math.min(1, s.stock[r] / Math.max(1, s.cap[r])); if (s.stock[R.WOOD] > 1) pile(cx, x + 1.6, y + 8, R.WOOD, fill(R.WOOD) * 18); if (s.stock[R.STONE] > 1) pile(cx, x + 7, y + 8, R.STONE, fill(R.STONE) * 18); }
    else if (b.type === 'molino' && !ready()) { cx.save(); cx.translate(x + 4, y - 1.4); cx.rotate(this.calm || !this.run ? 0.4 : now / 900 + b.id); for (let k = 0; k < 4; k++) { cx.rotate(Math.PI / 2); cx.fillStyle = '#5a3a26'; cx.fillRect(-0.5, 0, 1, 8); cx.fillRect(-0.4, 1.8, 3.2, 6.2); cx.fillStyle = '#fff6e4'; cx.fillRect(0.4, 2.3, 1.9, 5.2); } cx.fillStyle = '#5a3a26'; cx.fillRect(-1, -1, 2, 2); cx.restore(); }
    if (b.hp < maxHp(b) * 0.5) { cx.fillStyle = 'rgba(40,30,28,.6)'; cx.fillRect(x + 1, y, 2, 3); cx.fillRect(x + 5, y + 3, 2, 2); }
  }
  private rubble(i: number, items: { y: number; f: () => void }[]): void {
    const { cx, sim } = this, x = (i % sim.w.w) * TS, y = ((i / sim.w.w) | 0) * TS; if (sim.w.bld[i] || sim.w.crop[i]) return;
    items.push({ y: y + 6, f: () => { cx.fillStyle = '#7d756b'; cx.fillRect(x, y + 5, 8, 2); cx.fillStyle = '#a49c90'; cx.fillRect(x, y + 1, 1.8, 5); if (hash2(i, 3) > 0.4) cx.fillRect(x + 6, y + 3, 1.6, 3); cx.fillStyle = '#5f9444'; cx.fillRect(x + 2, y + 4, 2, 1.4); cx.fillStyle = '#5b4636'; cx.fillRect(x + 3, y + 6, 3, 1); } });
  }
  private leaderOf(p: Person): number { const st = this.sim.st; return (p.army ? st.armies.find((a) => a.id === p.army)?.general : p.exp ? st.expeditions.find((e) => e.id === p.exp)?.leader ?? st.fleets.find((f) => f.id === p.exp)?.lead : st.parties.find((a) => a.id === p.party)?.leader) ?? p.id; }

  /** Reino cuyas guerras se resaltan: el que está bajo el puntero o, sin ratón, el elegido. */
  private focused(): number { const { sim, selected: q } = this; return sim.sett(this.hoverTown)?.kingdom ?? (q?.kind === 'asentamiento' ? sim.sett(q.id)?.kingdom : 0) ?? 0; }
  /** El recinto, tramo por tramo: cada uno según de qué está hecho y cómo está. Lo que falta se ve como una traza de estacas. */
  private walls(s: Settlement, inV: (x: number, y: number) => boolean, items: { y: number; f: () => void }[]): void {
    const { cx, sim } = this, W = sim.w.w, col = kcol(sim.king(s.kingdom)?.color ?? 0), harm = new Map(s.holes.map((h) => [h.i, h.hp])), work = new Map(s.def.works.map((g) => [g.i, g])), live = s.def.st === 'obra' || s.def.st === 'pausada', gates = new Set(s.ring.g), wild = s.def.st === 'abandonada' ? Math.min(1, (sim.tick - s.def.since) / 2400) : 0;
    const each = (i: number, f: (X: number, Y: number, x: number, y: number) => void) => { const x = i % W, y = (i / W) | 0; if (inV(x, y)) items.push({ y: y * TS + 5, f: () => f(x * TS, y * TS, x, y) }); };
    if (s.def.moat > 0.05) for (const i of s.ring.t) { const x = i % W, y = (i / W) | 0; if (!inV(x, y)) continue; const u = Math.sign(x - s.x), v = Math.sign(y - s.y), o = Math.abs(x - s.x) > Math.abs(y - s.y) ? [u, 0] : [0, v]; if (sim.w.bld[i] || isWater(sim.w.biome[i])) continue; items.push({ y: y * TS - 40, f: () => { cx.globalAlpha = 0.25 + s.def.moat * 0.5; cx.fillStyle = s.def.moat > 0.6 ? '#3d6b8c' : '#6b5236'; cx.fillRect(x * TS + o[0] * 6, y * TS + 2 + o[1] * 5, TS, o[1] ? 3.4 : TS); cx.globalAlpha = 1; } }); }
    for (const o of s.def.old) each(o.i, (X, Y) => { cx.globalAlpha = 0.92; if (o.k === TERRAPLEN) this.bank(X, Y, false, 0.4); else cx.drawImage(wallSprite(false, true, KINDS[o.k].lvl, col), X, Y - 2.67, TS, 10.67); cx.globalAlpha = 1; this.weeds(o.i, X, Y, 0.8); });
    const plan = s.def.plan, stage = (i: number, X: number, Y: number) => { const g = work.get(i); if (g) this.scaffold(X, Y, g.prog / g.need, g.mat.length === 0); else if (live) { cx.fillStyle = '#c9a26a'; cx.fillRect(X + 1, Y + 4, 0.9, 3); cx.fillRect(X + 5.6, Y + 4, 0.9, 3); cx.fillStyle = 'rgba(240,226,190,.75)'; cx.fillRect(X, Y + 4.6, TS, 0.5); } };
    if (plan) for (let j = 0; j < plan.t.length; j++) { const i = plan.t[j], k = plan.k[j]; if (k === RISCO || (made(k) && s.ring.t.includes(i))) continue; each(i, (X, Y) => { if (made(k)) this.part(X, Y, k, false, 1, col); else stage(i, X, Y); }); }
    for (let j = 0; j < s.ring.t.length; j++) { const i = s.ring.t[j], k = s.ring.k[j]; if (k === RISCO) continue; if (!k) { if (!plan) each(i, (X, Y) => stage(i, X, Y)); continue; }
      const top = fullHp(s, i), left = harm.has(i) ? harm.get(i)! / top : 1, gate = gates.has(i); each(i, (X, Y, x, y) => {
        const pass = gate && left > 0 && this.cam.z > 0.9 && this.vis.some((v) => sim.kingOf(v.p)?.id === s.kingdom && Math.abs(v.q.x - x) <= 1.4 && Math.abs(v.q.y - y) <= 1.4); this.part(X, Y, k, gate, left, col, pass); if (work.has(i)) stage(i, X, Y); if (wild > 0.1) this.weeds(i, X, Y, wild * (1.3 - left * 0.6));
        if (left > 0 && left < 0.75 && gate && s.def.st !== 'abandonada') { cx.fillStyle = '#2b1c2c'; cx.fillRect(X, Y - 4.67, TS, 1.6); cx.fillStyle = left > 0.4 ? '#f5c542' : '#ff5a4a'; cx.fillRect(X + 0.4, Y - 4.27, (TS - 0.8) * left, 0.8); }
      }); }
  }
  private part(X: number, Y: number, k: number, gate: boolean, left: number, col: string, pass = false): void {
    const { cx } = this, T = Y - 2.67; if (k === TERRAPLEN && !gate) { this.bank(X, Y, left > 0.35, left > 0 ? 1 : 0.45); return; }
    cx.drawImage(wallSprite(gate, left <= 0, KINDS[k].lvl, col), X, T, TS, 10.67); if (pass) { cx.fillStyle = '#1d1420'; cx.fillRect(X + 2.4, T + 5.4, 3.2, 5); cx.fillStyle = '#7a5230'; cx.fillRect(X + 1.6, T + 5.4, 0.8, 5); cx.fillRect(X + 5.6, T + 5.4, 0.8, 5); }
    if (left > 0 && left < 0.8) { cx.strokeStyle = '#2b1c2c'; cx.lineWidth = 0.5; cx.beginPath(); cx.moveTo(X + 2, T + 4); cx.lineTo(X + 3.4, T + 6.2); cx.lineTo(X + 2.8, T + 8); if (left < 0.45) { cx.moveTo(X + 6.4, T + 3.6); cx.lineTo(X + 5, T + 6); cx.lineTo(X + 6, T + 8.6); } cx.stroke(); }
  }
  /** Lomo de tierra apisonada, con una línea de estacas mientras lo cuidan. */
private bank(X: number, Y: number, stakes: boolean, f: number): void {
    const { cx } = this, h = 3.4 * f; cx.fillStyle = '#5e4630'; cx.fillRect(X, Y + 8 - h, TS, h); cx.fillStyle = '#7d6040'; cx.fillRect(X, Y - h, TS, 8); cx.fillStyle = '#8d7049'; cx.fillRect(X, Y + 1.6 - h, TS, 1.6); cx.fillStyle = '#6f9a4a'; for (const q of [0, 1, 2]) cx.fillRect(X + ((q * 3 + X) % 7), Y + 3.4 + q * 1.4 - h, 1.6, 0.8);
    if (stakes) { cx.fillStyle = '#5b4028'; cx.fillRect(X + 1, Y + 0.6 - h, 6, 0.7); cx.fillStyle = '#a57a4a'; for (const a of [1, 3.6, 6.2]) cx.fillRect(X + a, Y - 1.8 - h, 1.1, 4); }
  }
  private scaffold(X: number, Y: number, f: number, ready_: boolean): void { const { cx } = this, h = 6 * f; if (h > 0.4) { cx.fillStyle = '#8f8a86'; cx.fillRect(X, Y + 8 - h, TS, h); cx.fillStyle = '#aaa5a0'; cx.fillRect(X, Y + 8 - h, TS, 0.9); } cx.fillStyle = '#94693c'; for (const a of [0.6, 6.4]) cx.fillRect(X + a, Y - 1, 0.9, 9); cx.fillRect(X, Y + 1.6, TS, 0.8); cx.fillRect(X, Y + 5, TS, 0.8); if (!ready_) { cx.fillStyle = '#c9a26a'; cx.fillRect(X + 2.4, Y + 6.4, 3, 1.4); } }
  /** La vegetación va tapando lo que nadie cuida. */
  private weeds(i: number, X: number, Y: number, f: number): void { const { cx } = this, n = Math.round(f * 5); for (let q = 0; q < n; q++) { cx.fillStyle = q % 2 ? '#4f8a3a' : '#6aa84c'; const a = hash2(i, q, 5) * 6.6, b = hash2(i, q, 9) * 6; cx.fillRect(X + a, Y + 6.8 - b, 1.5, 1.1 + hash2(i, q, 2)); } }
  private water(x0: number, y0: number, x1: number, y1: number, now: number): void {
    if (this.calm) return; if (LOOK) { const w = this.sim.w, f = Math.floor(now / 480) & 3; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (isWater(w.biome[y * w.w + x])) swell(this.cx, w, x, y, f); return; }
    const { cx, sim } = this, w = sim.w, t = Math.floor(now / 420), g = this.cam.z * this.dpr >= 1.7 ? this.terrain.ground : null; if (g) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * w.w + x; if (w.biome[i] <= 3 && hash2(x, y, 77) < 0.3) glint(cx, x * TS, y * TS, now, i); } } else this.terrain.surf(cx, x0, y0, x1, y1, now);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const b = w.biome[y * w.w + x]; if (b === B.LAVA) { cx.fillStyle = hash2(x, y, t) > 0.5 ? 'rgba(255,200,70,.4)' : 'rgba(255,90,30,.25)'; cx.fillRect(x * TS, y * TS, TS, TS); continue; } if (!isWater(b) || hash2(x, y, t >> 1) < 0.95) continue; if (g && hash2(x, y, t + 5) >= 0.1) continue; if (b < B.LAKE + 2 && hash2(x, y, t + 5) < 0.1 && w.fish[y * w.w + x] > fishCap(b) * 0.55) { cx.fillStyle = '#d7dee6'; cx.fillRect(x * TS + 3, y * TS + 2, 2.4, 1); cx.fillRect(x * TS + 2.2, y * TS + 1.4, 0.8, 2); } cx.fillStyle = 'rgba(225,245,255,.5)'; const a = x * TS + Math.floor(hash2(x, y, (t >> 1) + 1) * 4), e = y * TS + 2 + Math.floor(hash2(x, y, (t >> 1) + 2) * 4); if (t & 1) { cx.fillRect(a, e, 2, 1); cx.fillRect(a + 2, e - 1, 2, 1); cx.fillRect(a + 4, e, 2, 1); } else cx.fillRect(a + 1, e, 4, 1); }
  }
  private smoke(x: number, y: number, now: number): void { const { cx } = this; const n = this.rich ? 4 : 2; if (ready()) { for (let k = 0; k < (n >> 1); k++) { const f = (now / 2600 + (k * 2) / n) % 1, s = 5 + f * 4; cx.globalAlpha = 0.8 * (1 - f * 0.8); cx.drawImage(cut('efecto_humo', once('efecto_humo', f))!, x + f * 3 - s / 2, y - f * 10 - s + 1, s, s); } cx.globalAlpha = 1; return; } for (let k = 0; k < n; k++) { const f = (now / 2600 + k / n) % 1, r = 1.4 + f * 3.4; cx.globalAlpha = 0.75 * (1 - f); cx.drawImage(stamp(puff(f < 0.5 ? 2 : 3, '#d9d6dc')), x + Math.sin(f * 4 + k) * 1.2 + f * 3 - r / 2, y - f * 12 - r / 2, r, r); } cx.globalAlpha = 1; }
  private fires(inV: (x: number, y: number) => boolean, now: number): void {
    const { cx, sim } = this, z = this.cam.z; for (const i of sim.st.fires) { const x = i % sim.w.w, y = (i / sim.w.w) | 0; if (!inV(x, y)) continue; const t = this.calm ? 0 : Math.floor(now / 95);
      for (let k = 0; k < (z > 1 ? 2 : 1); k++) { const s = flameSprite(t + i + k * 2), g = 0.62 + hash2(i, k, 1) * 0.3, w = s.width * FINE * g * 1.15, h = s.height * FINE * g * (1.1 + (this.calm ? 0 : Math.sin(now / 90 + i + k) * 0.12)); cx.drawImage(s, x * TS + 1 + k * 4 + hash2(i, k, 2) * 2 - w / 4, y * TS + 6 + k * 2 - h, w, h); }
      if (z > 1.4 && !this.calm) { const f = (now / 1100 + hash2(i, 5)) % 1; cx.fillStyle = f < 0.5 ? '#ffd24a' : '#ff8a2e'; cx.fillRect(x * TS + 4 + Math.sin(f * 7 + i) * 3, y * TS - f * 12, 1 - f * 0.4, 1 - f * 0.4); cx.globalAlpha = 0.45 * (1 - f); cx.drawImage(stamp(puff(3, '#5a5260')), x * TS + 2 + f * 4, y * TS - 4 - f * 14, 4 + f * 3, 4 + f * 3); cx.globalAlpha = 1; } }
  }

  private effects(dt: number): void {
    const { cx, sim } = this;
    for (const f of sim.fx) { if (this.live.length > 260 && f.k === 'flecha') continue; this.live.push({ ...f, age: 0, life: { rayo: 0.5, explosion: 1.1, golpe: 0.6, milagro: 1.4, humo: 1.2, temblor: 1.2, flecha: 0.22, ola: 1.6, roca: 0.7, fuego: 0.45, hielo: 0.4, arcano: 0.35, cura: 0.9, dano: 1.1 }[f.k] }); if (f.k === 'temblor' || f.k === 'explosion') this.cam.shake = Math.min(6, (f.r ?? 4) * 0.7); } sim.fx.length = 0;
    this.live = this.live.filter((e) => (e.age += dt) < e.life);
    for (const e of this.live) {
      const f = e.age / e.life, x = e.x * TS + 4, y = e.y * TS + 4, r = (e.r ?? 2) * TS;
      if (ready() && this.drawn(e, f, x, y, r)) continue;
      switch (e.k) {
        case 'rayo': if (f < 0.65) { cx.strokeStyle = f < 0.3 ? '#fffbe0' : '#bcd8ff'; cx.lineWidth = 2; cx.beginPath(); let a = x + (hash2(e.x, 1) - 0.5) * 30, b = y - 130; cx.moveTo(a, b); for (let k = 1; k < 7; k++) { a += (x - a) * 0.3 + (hash2(e.x * 7 + k, Math.floor(e.age * 22)) - 0.5) * 16; b += 130 / 7; cx.lineTo(a, b); } cx.lineTo(x, y); cx.stroke(); } cx.fillStyle = `rgba(255,255,235,${0.5 * (1 - f)})`; cx.beginPath(); cx.arc(x, y, 14 * (1 - f), 0, 7); cx.fill(); break;
        case 'explosion': { // Bola de fuego de bocanadas que pasan de blanco a naranja y a humo.
          const n = Math.min(46, 10 + r * 0.45), D = (c: string, X: number, Y: number, s: number, a: number) => { cx.globalAlpha = Math.max(0, a); cx.drawImage(stamp(puff(5, c)), X - s / 2, Y - s / 2, s, s); };
          for (let k = 0; k < n; k++) { const a = k * 2.4, d = Math.sqrt((k + 0.5) / n) * r * Math.min(1, f * 2.6), late = f - d / r * 0.25, c = late < 0.12 ? '#fff3c0' : late < 0.26 ? '#ffc83a' : late < 0.45 ? '#ff7a2e' : '#5c5160'; D(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.75 - Math.max(0, f - 0.35) * 26, (5 + r * 0.16) * (0.7 + hash2(k, 2) * 0.6) * (1 + f * 0.5), late > 0.45 ? 1.5 - f * 1.5 : 1); }
          cx.globalAlpha = 1; if (f < 0.6) { cx.fillStyle = '#ffd24a'; for (let k = 0; k < 14; k++) { const a = k * 0.45, d = r * (0.4 + f * 1.9); cx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7 - Math.sin(f * 5) * 14, 2, 2); } } break; }
        case 'milagro': for (let k = 0; k < 18; k++) { const a = k * 2.4, d = r * hash2(k, 4) * 1.1, g = Math.min(1, Math.max(0, f * 1.6 - hash2(k, 6) * 0.6)), s = Math.sin(g * 3.14) * 3.4, X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d - g * 14; cx.fillStyle = k % 3 ? '#fff2a8' : '#ffffff'; cx.fillRect(X - s / 2, Y - 0.5, s, 1); cx.fillRect(X - 0.5, Y - s / 2, 1, s); } break;
        case 'golpe': cx.fillStyle = `rgba(120,50,150,${1 - f})`; for (let k = 0; k < 7; k++) cx.fillRect(x + Math.cos(k) * 9 * f, y + Math.sin(k) * 9 * f, 2, 2); break;
        case 'humo': for (let k = 0; k < 9; k++) { const a = k * 0.72, d = (3 + hash2(k, e.x) * 7) * Math.sqrt(f), s = 4 + f * 5; cx.globalAlpha = 0.9 * (1 - f); cx.drawImage(stamp(puff(4, k % 3 ? '#b8aca2' : '#8d8480')), x + Math.cos(a) * d * 1.2 - s / 2, y - Math.abs(Math.sin(a)) * d - f * 6 - s / 2, s, s); } cx.globalAlpha = 1; if (f < 0.6) for (let k = 0; k < 8; k++) { const v = (k - 3.5) * 9; cx.fillStyle = k % 2 ? '#8a5c36' : '#a9a6ab'; cx.fillRect(x + v * f, y - Math.sin(f / 0.6 * 3.14) * (8 + hash2(k, 9) * 8) + 3, 1.8, 1.4); } break;
        case 'flecha': { const tx = (e.x2 ?? e.x) * TS + 4, ty = (e.y2 ?? e.y) * TS + 2, px = x + (tx - x) * f, py = y - 4 + (ty - y) * f - Math.sin(f * 3.14) * 7; const an = Math.atan2(ty - y - Math.cos(f * 3.14) * 22, tx - x); cx.save(); cx.translate(px, py); cx.rotate(an); cx.fillStyle = '#5a3a26'; cx.fillRect(-3.4, -0.4, 4, 0.8); cx.fillStyle = '#eef2f7'; cx.fillRect(0.4, -0.7, 1.4, 1.4); cx.fillStyle = '#fff'; cx.fillRect(-3.8, -0.8, 1.1, 1.6); cx.restore(); break; }
        case 'roca': case 'fuego': case 'hielo': case 'arcano': {
          const tx = (e.x2 ?? e.x) * TS + 4, ty = (e.y2 ?? e.y) * TS + 2, up = e.k === 'roca' ? 26 : 4, at = (g: number): [number, number] => [x + (tx - x) * g, y - 4 + (ty - y) * g - Math.sin(g * 3.14) * up], C = { roca: ['#6f6a74', '#a19ba6', '#6f6a74'], fuego: ['#ff7a2e', '#ffd24a', '#c0392b'], hielo: ['#7fd4ff', '#ffffff', '#4aa3e0'], arcano: ['#b06bff', '#f4e2ff', '#6a35c9'] }[e.k];
          if (e.k !== 'roca') for (let n = 1; n < 6; n++) { const [X, Y] = at(Math.max(0, f - n * 0.05)), z = 3 - n * 0.45; cx.globalAlpha = 0.7 - n * 0.11; cx.fillStyle = C[2]; cx.fillRect(X - z / 2, Y - z / 2, z, z); } cx.globalAlpha = 1;
          const [X, Y] = at(f), z = e.k === 'roca' ? 4.4 : 3.4; cx.fillStyle = C[0]; cx.fillRect(X - z / 2, Y - z / 2, z, z); cx.fillStyle = C[1]; cx.fillRect(X - z / 2 + 0.6, Y - z / 2 + 0.6, z * 0.45, z * 0.45); break; }
        case 'dano': { if (this.cam.z < 1.6) break; const s = e.t || String(e.n ?? ''), big = e.c === 'critico', X = x + (hash2(e.x + (e.n ?? 0), e.y) - 0.5) * 5, Y = y - 9 - f * 9; if (!s) break; cx.globalAlpha = Math.min(1, 2.2 * (1 - f)); cx.font = `700 ${big ? 5.2 : 4}px system-ui, sans-serif`; cx.textAlign = 'center'; cx.lineWidth = 1.3; cx.strokeStyle = 'rgba(20,14,24,.85)'; cx.strokeText(s, X, Y); cx.fillStyle = { mal: '#ff7a66', bien: '#fff2c0', critico: '#ffc83a', nada: '#cfd6e6' }[e.c ?? 'nada']; cx.fillText(s, X, Y); if (e.t && e.n) { cx.font = '700 4px system-ui, sans-serif'; cx.strokeText(String(e.n), X, Y - 5); cx.fillText(String(e.n), X, Y - 5); } cx.textAlign = 'left'; cx.globalAlpha = 1; break; }
        case 'cura': for (let n = 0; n < 6; n++) { const g = (f + n / 6) % 1, X = x + Math.sin(n * 2.4 + f * 5) * 5, Y = y - g * 13; cx.globalAlpha = 1 - f; cx.fillStyle = n % 2 ? '#8df0a0' : '#e8ffe9'; cx.fillRect(X - 0.5, Y - 1.5, 1, 3); cx.fillRect(X - 1.5, Y - 0.5, 3, 1); } cx.globalAlpha = 1; break;
        case 'ola': case 'temblor': cx.strokeStyle = e.k === 'ola' ? `rgba(200,238,250,${1 - f})` : `rgba(90,70,55,${0.7 * (1 - f)})`; cx.lineWidth = e.k === 'ola' ? 5 : 1.5; for (let k = 0; k < 3; k++) { cx.beginPath(); cx.arc(x, y, r * Math.max(0, f - k * 0.16), 0, 7); cx.stroke(); } break;
      }
    }
  }
  /** Efectos de la hoja. Devuelve false si ése se sigue dibujando por código. */
  private drawn(e: Live, f: number, x: number, y: number, r: number): boolean {
    const { cx } = this, put = (n: string, fr: number, X: number, Y: number, w: number, rot = 0, by = 1) => { const c = cut(n, fr)!, h = (w * c.height) / c.width; if (rot) { cx.save(); cx.translate(X, Y); cx.rotate(rot); cx.drawImage(c, -w / 2, -h * by, w, h); cx.restore(); } else cx.drawImage(c, X - w / 2, Y - h * by, w, h); };
    const tx = (e.x2 ?? e.x) * TS + 4, ty = (e.y2 ?? e.y) * TS + 2, fly = (g: number, up: number): [number, number] => [x + (tx - x) * g, y - 4 + (ty - y) * g - Math.sin(g * 3.14) * up], spin = (up: number) => Math.atan2(ty - y - Math.cos(f * 3.14) * up * 3.14, tx - x);
    switch (e.k) {
      case 'rayo': if (f < 0.7) put('efecto_rayo', Math.floor(e.age * 16) % 4, x, y + 1, 32); cx.fillStyle = `rgba(255,255,235,${0.45 * (1 - f)})`; cx.beginPath(); cx.arc(x, y, 13 * (1 - f), 0, 7); cx.fill(); return true;
      case 'explosion': if (e.t === 'hongo') { put('efecto_hongo_atomico', once('efecto_hongo_atomico', f), x, y + r * 0.35, r * 2.2); return true; } put('efecto_explosion', once('efecto_explosion', f), x, y, Math.max(16, r * 2.3), 0, 0.55); return true;
      case 'milagro': for (let k = 0, n = Math.min(9, 1 + Math.floor(r / 14)); k < n; k++) { const a = k * 2.4, d = n > 1 ? Math.sqrt(k / n) * r : 0; put('efecto_milagro', once('efecto_milagro', f), x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7 + 4, 11); } return true;
      case 'humo': put('efecto_humo', once('efecto_humo', f), x, y + 4 - f * 5, 11 + f * 5); return true;
      case 'flecha': { const [X, Y] = fly(f, 7); put('flecha', 0, X, Y, 4.8, spin(7), 0.5); return true; }
      case 'roca': { const [X, Y] = fly(f, 26); put('efecto_roca', Math.floor(e.age * 9) & 1, X, Y, e.r ? 9 : 6, e.age * 7, 0.5); return true; }
      case 'fuego': case 'hielo': case 'arcano': { const [X, Y] = fly(f, 4); put(e.k === 'fuego' ? 'efecto_bola_fuego' : 'efecto_' + e.k, Math.floor(e.age * 14) & 3, X, Y, 7, spin(4), 0.5); return true; }
      case 'cura': put('efecto_cura', once('efecto_cura', f), x, y + 4, 9); return true;
      case 'ola': { cx.globalAlpha = Math.min(1, 2.4 * (1 - f)); const n = Math.max(8, Math.floor(r / 5)); for (let k = 0; k < n; k++) { const a = (k / n) * 6.283, d = r * f; put('efecto_tsunami', Math.floor(e.age * 8 + k) & 3, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8 + 6, 14); } cx.globalAlpha = 1; return true; }
      default: return false;
    }
  }
  private storms(now: number, dt: number): void {
    void dt; const { cx, sim } = this;
    for (const s of sim.st.storms) {
      const x = s.x * TS, y = s.y * TS, r = s.r * TS;
      if (s.kind === 'tornado' && ready()) { const c = cut('efecto_tornado', this.calm ? 0 : at('efecto_tornado', now, 90))!, w = Math.max(24, r * 1.1), h = (w * c.height) / c.width; cx.drawImage(c, x - w / 2, y - h + 4, w, h); continue; }
      if (s.kind === 'tornado') { // Embudo de bocanadas que giran, con escombros alrededor.
        const t = this.calm ? 0 : now / 1000; for (let k = 0; k < 13; k++) { const w = 3 + k * 1.7, sway = Math.sin(t * 3 + k * 0.45) * (1.5 + k * 0.35), Y = y - k * 3.6; for (let j = 0; j < 3; j++) { const a = t * 9 + j * 2.1 + k * 0.7, d = 5 + k * 0.7; cx.globalAlpha = 0.85; cx.drawImage(stamp(puff(4, j === 1 ? '#8f8a98' : '#b3aeba')), x + sway + Math.cos(a) * w * 0.55 - d / 2, Y + Math.sin(a) * w * 0.16 - d / 2, d, d * 0.8); } }
        cx.globalAlpha = 1; for (let k = 0; k < 9; k++) { const a = t * 5 + k * 0.7, d = 7 + hash2(k, s.id) * 9; cx.fillStyle = k % 3 ? '#8a5c36' : '#5aa63e'; cx.fillRect(x + Math.cos(a) * d, y - 3 - hash2(k, 4) * 26 + Math.sin(a) * d * 0.3, 1.6, 1.4); } continue; }
      this.clouds(s.id, x, y, r, s.kind, now); const g = cx.createRadialGradient(x, y, r * 0.2, x, y, r); g.addColorStop(0, s.kind === 'tormenta' ? 'rgba(30,34,55,.42)' : s.kind === 'nieve' ? 'rgba(220,230,240,.3)' : 'rgba(60,80,105,.28)'); g.addColorStop(1, 'rgba(60,80,105,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
      if (this.cam.z < 0.8 || this.calm) continue; if (ready()) { const c = cut(s.kind === 'nieve' ? 'efecto_nieve' : 'efecto_lluvia', at('efecto_lluvia', now, s.kind === 'nieve' ? 420 : 110))!, q = 16, off = s.kind === 'nieve' ? (now / 90) % q : (now / 9) % q; cx.save(); cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.clip(); cx.globalAlpha = 0.75; for (let b = -r - q; b < r; b += q) for (let a = -r; a < r; a += q) if (a * a + b * b < (r + q) * (r + q)) cx.drawImage(c, x + a, y + b + off, q, q); cx.restore(); cx.globalAlpha = 1; continue; } const n = Math.min(150, r * 0.9); cx.fillStyle = s.kind === 'nieve' ? 'rgba(255,255,255,.85)' : 'rgba(190,220,240,.55)';
      for (let k = 0; k < n; k++) { const a = hash2(k, s.id) * 6.28, d = Math.sqrt(hash2(k, s.id, 2)) * r, f = (now / (s.kind === 'nieve' ? 2200 : 480) + hash2(k, s.id, 3)) % 1; cx.fillRect(x + Math.cos(a) * d + (s.kind === 'nieve' ? Math.sin(f * 6 + k) * 4 : -f * 5), y + Math.sin(a) * d - 22 + f * 24, s.kind === 'nieve' ? 1.2 : 0.6, s.kind === 'nieve' ? 1.2 : 4); }
    }
  }
  /** La tormenta se ve como nubes de verdad, flotando sobre la sombra que dejan. */
  private clouds(id: number, x: number, y: number, r: number, kind: string, now: number): void {
    this.sky.push(() => { const { cx } = this, col = kind === 'tormenta' ? '#6d7288' : kind === 'nieve' ? '#f2f6fb' : '#aeb8c8', n = Math.min(14, 3 + Math.floor(r / 14)); for (let k = 0; k < n; k++) { const a = k * 2.4, d = Math.sqrt((k + 0.3) / n) * r * 0.85, c = cloudSprite(k % 4, col), s = (0.75 + hash2(k, id, 5) * 0.55) * (ready() ? 0.6 : 1), bob = this.calm ? 0 : Math.sin(now / 1500 + k) * 2; cx.globalAlpha = this.cam.z > 3 ? 0.4 : 0.78; cx.drawImage(c, x + Math.cos(a) * d - c.width * s / 2 + bob, y + Math.sin(a) * d * 0.7 - 30 - c.height * s / 2, c.width * s, c.height * s); } cx.globalAlpha = 1; });
  }
  private sky: (() => void)[] = [];
  private starred = new Set<number>();
  /** La estrella que flota sobre cada favorito; de lejos se agranda para que se lo encuentre. */
  private drawStars(now: number): void {
    const { cx, sim } = this, u = Math.max(0.6, 1.5 / this.cam.z), img = favStar(); for (const f of sim.st.favs) {
      if (f.end || f.k === 'reino') continue; const q = (f.k === 'persona' ? this.pos : f.k === 'animal' ? this.apos : f.k === 'criatura' ? this.mpos : undefined)?.get(f.id), seen = q && this.frame - q.seen < 3, off = !seen && f.k === 'persona' ? 5 : !seen && f.k === 'animal' ? 1 : 0;
      const x = (seen ? q.x : f.x) * TS + 4 + (off ? (hash2(f.id, off) - 0.5) * 6 : 0), h = f.k === 'criatura' ? 26 : f.k === 'asentamiento' ? 20 : 13, y = (seen ? q.y : f.y) * TS + 6 - h - (this.calm ? 0 : Math.sin(now / 400 + f.id) * 0.8); cx.drawImage(img, x - 3.5 * u, y - 3.5 * u, 7 * u, 7 * u);
    }
  }
  private selection(now: number): void {
    const { cx, sim } = this, s = this.selected; if (!s) return; const pulse = this.calm ? 0 : Math.sin(now / 240) * 0.8; cx.strokeStyle = '#fff7da'; cx.lineWidth = 1;
    const ring = (x: number, y: number, r: number) => { cx.beginPath(); cx.ellipse(x, y, r + pulse, (r + pulse) * 0.55, 0, 0, 7); cx.stroke(); };
    if (s.kind === 'persona') {
      const p = sim.person(s.id), q = this.pos.get(s.id); if (!p) return; const x = (q?.x ?? p.x) * TS + 4, y = (q?.y ?? p.y) * TS + 7; ring(x, y, 5);
      if (p.path && p.pi < p.path.length) { cx.fillStyle = 'rgba(255,247,218,.6)'; for (let k = p.pi; k < p.path.length; k++) { const i = p.path[k]; cx.fillRect((i % sim.w.w) * TS + 3.4, ((i / sim.w.w) | 0) * TS + 3.4, 1.2, 1.2); } }
    } else if (s.kind === 'maquina') { const m = sim.st.machines.find((q) => q.id === s.id), q = m && this.epos.get(m.id); if (m) ring((q?.x ?? m.x) * TS + 4, (q?.y ?? m.y) * TS + 7, 10);
    } else if (s.kind === 'barco') { const h = this.hulls.find((q) => q[0] === s.id), q = sim.st.ships.find((o) => o.id === s.id); if (h) ring(h[1], h[2], 9); if (q?.way) { cx.fillStyle = 'rgba(255,247,218,.6)'; for (let k = q.wi ?? 0; k < q.way.length; k++) cx.fillRect((q.way[k] % sim.w.w) * TS + 3.4, ((q.way[k] / sim.w.w) | 0) * TS + 3.4, 1.2, 1.2); }
    } else if (s.kind === 'criatura') { const c = sim.st.creatures.find((q) => q.id === s.id), q = c && this.mpos.get(c.id); if (c) ring((q?.x ?? c.x) * TS + 4, (q?.y ?? c.y) * TS + 7, 9 + MYTHS[c.sp].rank * 2);
    } else if (s.kind === 'animal') { const a = sim.animals.get(s.id), q = this.apos.get(s.id); if (a) ring((q?.x ?? a.x) * TS + 4, (q?.y ?? a.y) * TS + 7, 6); }
    else if (s.kind === 'edificio') { const b = sim.buildings.get(s.id); if (b) cx.strokeRect(b.x * TS - 3.5, b.y * TS - 10, 15, 19.5); }
    else if (s.kind === 'asentamiento') { const t = sim.sett(s.id); if (t) { cx.setLineDash([4, 4]); cx.beginPath(); cx.arc(t.x * TS + 4, t.y * TS + 4, t.radius * TS, 0, 7); cx.stroke(); cx.setLineDash([]); } }
    else cx.strokeRect((s.id % sim.w.w) * TS, ((s.id / sim.w.w) | 0) * TS, TS, TS);
  }
  /** Hueste elegida en la interfaz. */ host = 0;
  /** Campamentos militares: foso, empalizada y torres, según cuánto se haya levantado. */
  private camps(inV: (x: number, y: number) => boolean, items: { y: number; f: () => void }[]): void {
    const { cx, sim } = this; for (const c of sim.st.camps) {
      if (c.dead || !inV(c.x, c.y)) continue; const X = c.x * TS + 4, Y = c.y * TS + 4, r = 17, col = kcol(sim.king(c.kingdom)?.color ?? 7);
      if (c.lvl) items.push({ y: Y - r * 0.7 - 2, f: () => { cx.strokeStyle = 'rgba(74,54,38,.55)'; cx.lineWidth = 2.6; cx.beginPath(); cx.ellipse(X, Y, r + 2.5, (r + 2.5) * 0.72, 0, 0, 7); cx.stroke(); } });
      const own = cut('tienda_militar', 0, realm(col)), pale = cut('empalizada_campamento'), high = cut('torre_campamento', 0, realm(col)), foot = (s: HTMLCanvasElement, x: number, y: number) => cx.drawImage(s, x - s.width * FINE / 2, y - s.height * FINE, s.width * FINE, s.height * FINE);
      const tent = (dx: number, dy: number) => items.push({ y: Y + dy + 3, f: () => { if (own) { foot(own, X + dx, Y + dy + 3.6); return; } const x = X + dx, y = Y + dy; cx.fillStyle = 'rgba(20,14,34,.25)'; cx.fillRect(x - 4, y + 2.4, 8, 1.2); cx.fillStyle = '#d8c7a0'; cx.beginPath(); cx.moveTo(x - 4, y + 3); cx.lineTo(x, y - 3); cx.lineTo(x + 4, y + 3); cx.fill(); cx.fillStyle = '#a8926a'; cx.beginPath(); cx.moveTo(x, y - 3); cx.lineTo(x + 4, y + 3); cx.lineTo(x + 0.8, y + 3); cx.fill(); cx.fillStyle = col; cx.fillRect(x - 0.5, y - 4.6, 1, 2); } });
      tent(-7, -3); tent(7, -3); if (c.lvl) { tent(-7, 6); tent(7, 6); }
      if (c.lvl > 1) for (let k = 0; k < 36; k++) { const a = (k / 36) * 6.283, x = X + Math.cos(a) * r, y = Y + Math.sin(a) * r * 0.72; if (Math.abs(Math.cos(a)) < 0.12 && Math.sin(a) > 0) continue; const tower = c.lvl > 2 && k % 9 === 4; items.push({ y: y + 1, f: () => { if (tower && high) foot(high, x, y + 1); else if (!tower && pale) foot(pale, x, y + 1); else if (tower) { cx.fillStyle = '#4b3424'; cx.fillRect(x - 2, y - 9, 4, 10); cx.fillStyle = '#8a6240'; cx.fillRect(x - 2.6, y - 10.4, 5.2, 2.6); cx.fillStyle = '#b98a58'; cx.fillRect(x - 2.6, y - 10.4, 5.2, 0.8); } else { cx.fillStyle = k & 1 ? '#7a5636' : '#8d6641'; cx.fillRect(x - 1.1, y - 4.6, 2.2, 5.6); cx.fillStyle = '#c29763'; cx.fillRect(x - 0.6, y - 5.6, 1.2, 1.2); } } }); }
    }
  }
  /** Estandarte de cada hueste con cuántos son, y su marcha si es la elegida. */
  private hosts(now: number): void {
    const { cx, sim } = this, z = Math.max(0.75, 1.5 / this.cam.z), f = this.calm ? 0 : Math.sin(now / 260) * 0.8; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    for (const a of sim.st.armies) {
      const g = sim.person(a.general); if (!g) continue; const q = this.pos.get(g.id), x = (q?.x ?? g.x) * TS + 4, y = (q?.y ?? g.y) * TS - 6, col = kcol(sim.king(a.kingdom)?.color ?? 7), on = a.id === this.host;
      if (on) {
        const t = a.post && a.state === 'marcha' ? a.post : sim.sett(a.state === 'retirada' ? a.from : a.target); if (t) { cx.strokeStyle = '#1c1030'; for (const [c, w] of [['#1c1030', 3.6], ['#ffd24a', 1.8]] as [string, number][]) { cx.strokeStyle = c; cx.lineWidth = w * z; cx.setLineDash([6 * z, 4 * z]); cx.lineDashOffset = this.calm ? 0 : -now / 60; cx.beginPath(); cx.moveTo(x, y + 12); cx.lineTo(t.x * TS + 4, t.y * TS + 4); cx.stroke(); } cx.setLineDash([]); }
        for (const u of sim.st.units) if (u.army === a.id && !u.kind && u.cmd) { const ux = u.x * TS + 4, uy = u.y * TS + 4, L = 12 * z; cx.strokeStyle = u.cmd.k === 'huir' ? '#ff5a48' : '#fff7da'; cx.lineWidth = 1.6 * z; cx.beginPath(); cx.moveTo(ux, uy); cx.lineTo(ux + u.fx * L, uy + u.fy * L); cx.stroke(); cx.beginPath(); cx.moveTo(ux + u.fx * L - (u.fx * 4 - u.fy * 3) * z, uy + u.fy * L - (u.fy * 4 + u.fx * 3) * z); cx.lineTo(ux + u.fx * L, uy + u.fy * L); cx.lineTo(ux + u.fx * L - (u.fx * 4 + u.fy * 3) * z, uy + u.fy * L - (u.fy * 4 - u.fx * 3) * z); cx.stroke(); }
      }
      const w = 13 * z, h = 9 * z, top = y - 20 * z; cx.fillStyle = '#1c1030'; cx.fillRect(x - 0.9 * z, top - z, 1.8 * z, 20 * z); cx.beginPath(); cx.moveTo(x, top - z); cx.lineTo(x + w + z, top - z + f * z); cx.lineTo(x + w - 2 * z, top + h / 2 + f * z); cx.lineTo(x + w + z, top + h + z + f * z); cx.lineTo(x, top + h + z); cx.fill(); cx.fillStyle = col; cx.beginPath(); cx.moveTo(x + z * 0.6, top); cx.lineTo(x + w - z * 0.6, top + f * z); cx.lineTo(x + w - 3 * z, top + h / 2 + f * z); cx.lineTo(x + w - z * 0.6, top + h + f * z); cx.lineTo(x + z * 0.6, top + h); cx.fill();
      cx.font = `800 ${7 * z}px "Alegreya Sans", sans-serif`; cx.lineWidth = 1.8 * z; cx.strokeStyle = 'rgba(28,16,48,.9)'; cx.strokeText(String(a.men.length), x + w * 0.42, top + h / 2 + 0.4 * z); cx.fillStyle = '#fff'; cx.fillText(String(a.men.length), x + w * 0.42, top + h / 2 + 0.4 * z);
      // Al lado del estandarte, qué clase de tropa lleva.
      const mix = this.mixOf(a), c = 6.4 * z, X = x + w + 2.4 * z, Y = top + h / 2 - c / 2; if (mix.length) { const W = mix.length * (c + 1.4 * z) + 1.4 * z; cx.fillStyle = '#1b1d22'; cx.fillRect(X - 0.7 * z, Y - 2 * z, W + 1.4 * z, c + 4 * z); cx.fillStyle = '#eef0f3'; cx.fillRect(X, Y - 1.3 * z, W, c + 2.6 * z); mix.forEach((b, i) => cx.drawImage(badge(b), X + 1.4 * z + i * (c + 1.4 * z), Y, c, c)); }
    }
  }
  /** Guerras, alianzas y vasallajes, de capital a capital. */
  private drawBonds(now: number): void {
    const { cx, sim } = this, L = sim.livingKings(), run = this.calm ? 0 : now / 60, z = Math.max(1, 1.7 / this.cam.z);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], war = sim.atWar(a.id, b.id), lord = a.overlord === b.id || b.overlord === a.id, r = a.rel[b.id]; if (!war && !lord && !r?.ally) continue;
      const s = sim.sett(b.overlord === a.id ? a.capital : b.capital), t = sim.sett(b.overlord === a.id ? b.capital : a.capital); if (!s || !t) continue; const x0 = s.x * TS + 4, y0 = s.y * TS + 4, x1 = t.x * TS + 4, y1 = t.y * TS + 4, mx = (x0 + x1) / 2 - (y1 - y0) * 0.12, my = (y0 + y1) / 2 + (x1 - x0) * 0.12;
      for (const [c, w] of [['#1c1030', 4.5], [war ? '#ff5a48' : lord ? '#ffd24a' : '#7be06a', 2.6]] as [string, number][]) { cx.strokeStyle = c; cx.lineWidth = w * z; cx.setLineDash(war ? [6 * z, 4 * z] : []); cx.lineDashOffset = -run; cx.beginPath(); cx.moveTo(x0, y0); cx.quadraticCurveTo(mx, my, x1, y1); cx.stroke(); } cx.setLineDash([]);
    }
  }
  /** El personaje en juego: aro, flecha, alcance del conjuro, destino y presa. */
  private drawMark(now: number): void {
    const { cx, sim, mark: m } = this; if (!m) return; const p = sim.person(m.id), q = this.pos.get(m.id); if (!p) return; const x = (q?.x ?? p.x) * TS + 4, y = (q?.y ?? p.y) * TS + 7, z = Math.max(1, 1.6 / this.cam.z), bob = this.calm ? 0 : Math.sin(now / 220) * 1.2;
    cx.lineWidth = 1.4 * z; cx.strokeStyle = m.auto ? '#c9ced8' : '#ffd24a'; cx.beginPath(); cx.ellipse(x, y, 5.5, 3, 0, 0, 7); cx.stroke(); const top = y - 17 - bob; cx.fillStyle = '#1c1030'; cx.beginPath(); cx.moveTo(x - 4 * z, top - 5 * z); cx.lineTo(x + 4 * z, top - 5 * z); cx.lineTo(x, top + z); cx.fill(); cx.fillStyle = cx.strokeStyle; cx.beginPath(); cx.moveTo(x - 2.6 * z, top - 4.1 * z); cx.lineTo(x + 2.6 * z, top - 4.1 * z); cx.lineTo(x, top - 0.4 * z); cx.fill();
    const R = (r: number, c: string) => { cx.strokeStyle = c; cx.lineWidth = 1.2 * z; cx.setLineDash([5 * z, 4 * z]); cx.strokeRect((p.x - r) * TS, (p.y - r) * TS, (2 * r + 1) * TS, (2 * r + 1) * TS); cx.setLineDash([]); }; if (m.range) R(m.range.r, m.range.color);
    if (m.crowd) { cx.strokeStyle = 'rgba(255,226,107,.55)'; cx.lineWidth = z; cx.beginPath(); cx.arc(x, y, m.crowd * TS * (this.calm ? 1 : ((now / 1800) % 1)), 0, 7); cx.stroke(); }
    if (m.goal) { const gx = m.goal.x * TS + 4, gy = m.goal.y * TS + 4; cx.fillStyle = '#1c1030'; cx.fillRect(gx - 0.9, gy - 9, 1.8, 10); cx.fillStyle = '#ffd24a'; cx.beginPath(); cx.moveTo(gx + 0.9, gy - 9); cx.lineTo(gx + 7, gy - 6.8); cx.lineTo(gx + 0.9, gy - 4.6); cx.fill(); }
    if (m.foe) { const c = m.foe.on === 'criatura' ? sim.st.creatures.find((o) => o.id === m.foe!.id) : sim.person(m.foe.id), o = m.foe.on === 'criatura' ? this.mpos.get(m.foe.id) : this.pos.get(m.foe.id); if (c) { cx.strokeStyle = '#ff5a48'; cx.lineWidth = 1.4 * z; cx.beginPath(); cx.arc((o?.x ?? c.x) * TS + 4, (o?.y ?? c.y) * TS + 4, 8 - bob * 0.5, 0, 7); cx.stroke(); } }
  }
  private drawFrom(now: number): void {
    const { cx, from: f, brush: b } = this; if (!f) return; const z = Math.max(1, 1.8 / this.cam.z), x = f.x * TS + 4, y = f.y * TS + 4; cx.strokeStyle = '#fff7da'; cx.lineWidth = 2 * z; cx.beginPath(); cx.arc(x, y, (10 + (this.calm ? 0 : Math.sin(now / 200))) * z, 0, 7); cx.stroke();
    if (b) { cx.setLineDash([5 * z, 4 * z]); cx.beginPath(); cx.moveTo(x, y); cx.lineTo(b.x * TS + 4, b.y * TS + 4); cx.stroke(); cx.setLineDash([]); }
  }
  /** Destinos posibles: un anillo punteado sobre cada uno. */
  private drawAims(now: number): void { const { cx } = this, z = Math.max(1, 1.6 / this.cam.z); cx.strokeStyle = '#8ff0c8'; cx.lineWidth = 1.6 * z; cx.setLineDash([4 * z, 3 * z]); cx.lineDashOffset = this.calm ? 0 : -now / 90; for (const q of this.aims) { cx.beginPath(); cx.arc(q.x * TS + 4, q.y * TS + 4, 13 * z, 0, 7); cx.stroke(); } cx.setLineDash([]); cx.lineDashOffset = 0; }
  /** Dónde acaba de pasar algo importante. */
  private drawPings(now: number): void { this.pings = this.pings.filter((q) => q.until > now); const { cx } = this, z = 1 / this.cam.z; for (const q of this.pings) { const f = this.calm ? 0.4 : (now % 1400) / 1400, x = q.x * TS + 4, y = q.y * TS + 4; cx.strokeStyle = q.color; cx.lineWidth = 3 * z; cx.globalAlpha = 1 - f; cx.beginPath(); cx.arc(x, y, (10 + f * 26) * z, 0, 7); cx.stroke(); cx.globalAlpha = 1; cx.fillStyle = '#fff'; cx.fillRect(x - 5 * z, y - 5 * z, 10 * z, 10 * z); cx.fillStyle = q.color; cx.fillRect(x - 3.5 * z, y - 3.5 * z, 7 * z, 7 * z); } }
  private drawBrush(): void { const { cx, brush: b } = this; if (!b) return; if (b.ghost) { const W = b.ghost.width * FINE, H = b.ghost.height * FINE; cx.globalAlpha = 0.72; cx.drawImage(b.ghost, b.x * TS + 4 - W / 2, b.y * TS + 9 - H, W, H); cx.globalAlpha = 1; } const tone = b.no ? '#e23b2e' : b.color; if (b.r > 0 && b.r < 25) { cx.globalAlpha = 0.24; cx.fillStyle = b.tint && !b.no ? b.tint : tone; for (let y = -b.r; y <= b.r; y++) for (let x = -b.r; x <= b.r; x++) if (Math.sqrt(x * x + y * y) <= b.r + 0.4) cx.fillRect((b.x + x) * TS, (b.y + y) * TS, TS, TS); cx.globalAlpha = 1; } cx.strokeStyle = tone; cx.lineWidth = Math.max(1, 1.6 / this.cam.z); cx.beginPath(); cx.arc(b.x * TS + 4, b.y * TS + 4, (b.r + 0.5) * TS, 0, 7); cx.stroke(); if (!b.r) { cx.globalAlpha = 0.14; cx.fillStyle = tone; cx.fill(); cx.globalAlpha = 1; } if (b.no) { const q = (b.r + 0.5) * TS * 0.7, X = b.x * TS + 4, Y = b.y * TS + 4; cx.beginPath(); cx.moveTo(X - q, Y - q); cx.lineTo(X + q, Y + q); cx.stroke(); } }

  /** Noche ambiental: un ciclo de 120 s de reloj real (los días simulados son demasiado breves para verse). */
  get dark(): number { const t = this.clock / 120; return Math.max(0, Math.min(1, (Math.cos((t - 0.8) * 6.283) - 0.35) * 1.9)); }
  private darkness(X: number, Y: number): void {
    const d = this.dark; if (d <= 0.01) return; const { cx, cam, sim } = this; cx.globalCompositeOperation = 'multiply'; cx.fillStyle = `rgb(${255 - d * 165},${255 - d * 145},${255 - d * 85})`; cx.fillRect(0, 0, cam.vw, cam.vh); cx.globalCompositeOperation = 'lighter';
    const glow = (wx: number, wy: number, r: number, a: number) => { const x = wx * cam.z + X, y = wy * cam.z + Y, R = r * cam.z; if (x < -R || y < -R || x > cam.vw + R || y > cam.vh + R) return; const g = cx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(255,170,70,${a * d})`); g.addColorStop(1, 'rgba(255,140,40,0)'); cx.fillStyle = g; cx.fillRect(x - R, y - R, R * 2, R * 2); };
    for (const s of sim.st.settlements) if (!s.dead) glow(s.x * TS + 4, s.y * TS + 4, 34 + s.radius * 3, 0.42);
    for (const c of sim.st.creatures) if (c.sp === M.hada || c.sp === M.fenix || c.sp === M.unicornio || c.sp === M.dragon) glow(c.x * TS + 4, c.y * TS, c.sp === M.hada ? 12 : 26, 0.4);
    if (cam.z > 1) for (const b of sim.st.buildings) if (b.lvl && (b.type !== 'casa' || b.id % 2)) glow(b.x * TS + 4, b.y * TS + 4, 13, 0.34);
    for (let k = 0; k < sim.st.fires.length && k < 70; k++) { const i = sim.st.fires[k]; glow((i % sim.w.w) * TS + 4, ((i / sim.w.w) | 0) * TS + 4, 26, 0.35); } cx.globalCompositeOperation = 'source-over';
  }
  private signposts(now: number): void {
    const { cx, cam, sim } = this, used: [number, number, number][] = [], far = cam.z < 1.7; /* De lejos el nombre de la formación tapa la batalla: queda sólo el signo de la tropa. */ cx.textAlign = 'center'; cx.textBaseline = 'middle';
    for (const s of this.signs.list(sim, now, (p) => this.got(this.pos, p.id) ?? p)) {
      let [x, y] = cam.toScreen(s.x * TS + 4, s.y * TS); if (x < -80 || y < 40 || x > cam.vw + 80 || y > cam.vh) continue; const size = 12 + (this.calm ? 0 : s.fresh * 2); cx.font = `800 ${size}px "Alegreya Sans", sans-serif`; const tag = s.roles ? [...new Set(s.roles.map(badgeOf))].slice(0, 3) : [], ico = tag.length * 15; if (far && !tag.length) continue; const w = far ? ico + 10 : Math.round(cx.measureText(s.text).width) + 14 + ico, h = 17 + Math.round(s.fresh * 2); x = Math.round(x); y = Math.round(y);
      for (let n = 0; n < 6 && used.some((u) => Math.abs(u[0] - x) < (u[2] + w) / 2 && Math.abs(u[1] - y) < h + 2); n++) y -= h + 3; used.push([x, y, w]);
      // Apenas un velo: el cartel nombra la formación sin tapar a la tropa. Recién adoptada se ve un poco más y después se apaga.
      cx.globalAlpha = 0.16 + 0.3 * s.fresh; cx.fillStyle = '#eef0f3'; cx.fillRect(x - w / 2, y - h / 2, w, h); cx.globalAlpha = 0.6 + 0.25 * s.fresh; cx.fillStyle = kcol(s.col); cx.fillRect(x - w / 2, y - h / 2, 3, h);
      if (!far) { cx.lineJoin = 'round'; cx.lineWidth = 2.5; cx.strokeStyle = 'rgba(238,240,243,.75)'; cx.strokeText(s.text, x + 2 + ico / 2, y + 1); cx.fillStyle = '#1b1d22'; cx.fillText(s.text, x + 2 + ico / 2, y + 1); } tag.forEach((b, i) => cx.drawImage(badge(b), x - w / 2 + 8 + i * 15, y - 6, 12, 12)); cx.globalAlpha = 1;
    }
  }
  private names(): void {
    const { cx, cam, sim } = this, eye = cam.z < FAR ? this.focused() : 0, foes = new Set(eye ? enemies(sim, eye) : []), used: [number, number, number, number][] = []; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round';
    const put = (t: string, x: number, y: number, size: number, col: string, font: string) => { cx.font = `${font} ${size}px "Alegreya Sans", sans-serif`; const w = cx.measureText(t).width + 8; if (x < -w || y < -20 || x > cam.vw + w || y > cam.vh + 20) return false; for (const u of used) if (Math.abs(u[0] - x) < (u[2] + w) / 2 && Math.abs(u[1] - y) < (u[3] + size) / 2 + 2) return false; used.push([x, y, w, size]); cx.strokeStyle = 'rgba(28,18,32,.86)'; cx.lineWidth = Math.max(3, size / 4.5); cx.strokeText(t, x, y); cx.fillStyle = col; cx.fillText(t, x, y); return true; };
    if (cam.z < 1.6) for (const k of sim.livingKings().sort((a, b) => b.pop - a.pop)) { let x = 0, y = 0, n = 0; for (const s of sim.livingSetts(k.id)) { x += s.x * s.pop; y += s.y * s.pop; n += s.pop; } if (!n) continue; const [a, b] = cam.toScreen(x / n * TS, y / n * TS); const size = Math.min(25, 14 + Math.sqrt(k.pop) * 0.5); if (put(k.base, a, b - 26, size, foes.has(k.id) ? '#ff8f80' : '#fff3d6', '800')) { const f = cloth(k), h = size * 0.95; cx.drawImage(f, a - (h * 1.45) / 2, b - 30 - size * 0.55 - h, h * 1.45, h); } }
    for (const s of sim.livingSetts().sort((a, b) => b.pop - a.pop)) { const k = sim.king(s.kingdom), [a, b] = cam.toScreen(s.x * TS + 4, s.y * TS - 13); put(`${k?.capital === s.id ? '★ ' : ''}${s.name} ${s.pop}`, a, b - 4, cam.z > 1 ? 14 : 13, '#ffffff', '700'); }
    for (const g of sim.st.regions) { const [a, b] = cam.toScreen(g.x * TS + 4, g.y * TS + 4); put(g.name, a, b, 13, g.state === 'perdida' ? '#b9b9b9' : '#cfe9ff', 'italic 700'); }
  }

  /** Qué hay bajo el puntero, priorizando lo más pequeño y visible. */
  pick(sx: number, sy: number): Pick {
    const { cam, sim } = this, [wx, wy] = cam.toWorld(sx, sy), tol = Math.max(5, 12 / cam.z); let best: Pick | null = null, bd = tol;
    for (const c of sim.st.creatures) { const q = this.mpos.get(c.id), big = MYTHS[c.sp].rank * 2.2; if (!q) continue; const d = Math.hypot(q.x * TS + 4 - wx, q.y * TS - 2 - (MYTHS[c.sp].fly ? 8 : 2) - wy) - big; if (d < bd) { bd = d; best = { kind: 'criatura', id: c.id }; } } if (best && bd < 2) return best;
    if (cam.z > 0.35) { let id = 0, near = 8; for (const [i, x, y] of this.hulls) { const d = Math.hypot(x - wx, y - 4 - wy); if (d < near) { near = d; id = i; } } if (id) return { kind: 'barco', id }; }
    if (cam.z > 0.6) { for (const v of this.vis) { if (v.p.army && !sim.regions()[sim.idx(v.p.x, v.p.y)]) continue; const d = Math.hypot(v.x - wx, v.y - 3 - wy); if (d < bd) { bd = d; best = { kind: 'persona', id: v.p.id }; } } if (!best) for (const a of sim.st.animals) { const q = this.apos.get(a.id); if (!q || this.frame - q.seen > 2) continue; const d = Math.hypot(q.x * TS + 4 - wx, q.y * TS + 4 - wy); if (d < bd) { bd = d; best = { kind: 'animal', id: a.id }; } } }
    if (best) return best;
    if (cam.z > 0.5) for (const m of sim.st.machines) if (Math.hypot((this.epos.get(m.id) ?? m).x * TS + 4 - wx, (this.epos.get(m.id) ?? m).y * TS + 2 - wy) < 9) return { kind: 'maquina', id: m.id };
    for (const s of sim.livingSetts()) if (Math.hypot(s.x * TS + 4 - wx, s.y * TS - wy) < Math.max(8, 24 / cam.z)) return { kind: 'asentamiento', id: s.id };
    if (cam.z > 0.5) for (const l of sim.st.lairs) if (Math.hypot(l.x * TS + 4 - wx, l.y * TS + 2 - wy) < 9) return { kind: 'guarida', id: l.id };
    const [tx, ty] = cam.toTile(sx, sy), x = Math.max(0, Math.min(sim.w.w - 1, tx)), y = Math.max(0, Math.min(sim.w.h - 1, ty)), i = sim.idx(x, y); if (sim.w.bld[i] && cam.z > 0.6) return { kind: 'edificio', id: sim.w.bld[i] };
    return { kind: 'tile', id: i };
  }
}
