import { hash2 } from '../core/rng';
import { maxHp, working } from '../economy/buildings';
import type { Fx, Sim } from '../sim/sim';
import type { Building, Person } from '../sim/state';
import { B, isDeepWater } from '../world/biomes';
import { Camera } from './camera';
import { Overlay, type Layer } from './overlay';
import { R } from '../sim/state';
import { fishCap } from '../world/deposits';
import { carried, dropPile, pile, working as laboring } from './activity';
import { kcol } from './palette';
import { animalSprite, bannerSprite, boatSprite, buildingSprite, personSprite } from './sprites';
import { TS, Terrain } from './terrain';

export interface Pick { kind: 'persona' | 'animal' | 'edificio' | 'asentamiento' | 'tile'; id: number }
export interface Brush { x: number; y: number; r: number; color: string }
interface Pos { x: number; y: number; face: number; moving: number; seen: number }
interface Seen { p: Person; q: Pos; x: number; y: number }
interface Live extends Fx { t: number; life: number }

type Img = ImageBitmap | HTMLCanvasElement;
const BMP = new WeakMap<HTMLCanvasElement, Img[]>(), OFF = typeof OffscreenCanvas !== 'undefined';
/** Figura lista para estampar miles de veces: imagen inmutable (más barata que un lienzo), su espejo y la sombra ya pintada bajo los pies. */
function stamp(s: HTMLCanvasElement, face = 1, shade = false): Img {
  let m = BMP.get(s);
  if (!m) {
    const make = (flip: boolean, dark: boolean): Img => {
      const h = s.height + (dark ? 1 : 0), c = OFF ? new OffscreenCanvas(s.width, h) : Object.assign(document.createElement('canvas'), { width: s.width, height: h }), x = c.getContext('2d') as CanvasRenderingContext2D;
      if (dark) { x.fillStyle = 'rgba(20,15,25,.22)'; x.fillRect(0, s.height, s.width, 1); }
      if (flip) { x.translate(s.width, 0); x.scale(-1, 1); } x.drawImage(s, 0, 0); return 'transferToImageBitmap' in c ? c.transferToImageBitmap() : c as HTMLCanvasElement;
    };
    BMP.set(s, (m = [make(false, false), make(true, true), make(false, true)]));
  }
  return m[!shade ? 0 : face < 0 ? 1 : 2];
}

/** Dibuja la simulación. Sólo lee estado; sus posiciones suavizadas y partículas son propias. */
export class Renderer {
  cam: Camera; terrain: Terrain; overlay: Overlay; layer: Layer = 'ninguna'; night = true; labels = true; weather = true;
  selected: Pick | null = null; brush: Brush | null = null; clock = 20;
  private cx: CanvasRenderingContext2D; private pos = new Map<number, Pos>(); private apos = new Map<number, Pos>(); private live: Live[] = []; private frame = 0; private dpr = 1; private run = true;
  private vis: Seen[] = []; private rows: (Seen | { y: number; f: () => void })[][] = [];
  /** Figuras ya dibujadas en cada casilla en este cuadro (cuadro × 8 + cuántas). */
  private heap = new Float64Array(0);
  private row(y: number) { const i = Math.max(0, Math.round(y)); return (this.rows[i] ??= []); }
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(public canvas: HTMLCanvasElement, public sim: Sim) {
    this.cx = canvas.getContext('2d')!; this.terrain = new Terrain(sim); this.overlay = new Overlay(sim); this.cam = new Camera(sim.w.w * TS, sim.w.h * TS); this.resize(); this.cam.z = this.cam.tz = Math.max(this.cam.minZ, 1.2);
  }
  resize(): void { this.dpr = Math.min(2, devicePixelRatio || 1); const r = this.canvas.getBoundingClientRect(); this.canvas.width = Math.max(1, Math.round(r.width * this.dpr)); this.canvas.height = Math.max(1, Math.round(r.height * this.dpr)); this.cam.resize(r.width, r.height); }

  private ease(m: Map<number, Pos>, id: number, tx: number, ty: number, k: number): Pos {
    let q = m.get(id); if (!q) { q = { x: tx, y: ty, face: 1, moving: 0, seen: 0 }; m.set(id, q); }
    q.seen = this.frame; const dx = tx - q.x, dy = ty - q.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) { q.x = tx; q.y = ty; } else { q.x += dx * k; q.y += dy * k; }
    q.moving = Math.abs(dx) + Math.abs(dy) > 0.06 ? 1 : 0; if (Math.abs(dx) > 0.05) q.face = dx > 0 ? 1 : -1;
    return q;
  }

  draw(dt: number, now: number, rate: number): void {
    const { cx, cam, sim } = this, { st, w } = sim; this.frame++;
    this.run = rate > 0; if (rate > 0 && !this.calm) this.clock = (this.clock + dt) % 120;
    cam.update(dt); this.terrain.update(); this.overlay.update(this.layer, now);
    const sh = cam.shake && !this.calm ? cam.shake : 0, ox = (Math.random() - 0.5) * sh * 3, oy = (Math.random() - 0.5) * sh * 3;
    cx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); cx.imageSmoothingEnabled = cam.z < 0.9; cx.fillStyle = '#173a5c'; cx.fillRect(0, 0, cam.vw, cam.vh);
    const z = cam.z, X = cam.vw / 2 - cam.x * z + ox, Y = cam.vh / 2 - cam.y * z + oy;
    cx.setTransform(this.dpr * z, 0, 0, this.dpr * z, Math.round(X * this.dpr), Math.round(Y * this.dpr));
    cx.drawImage(this.terrain.canvas, 0, 0);
    const [wx0, wy0] = cam.toWorld(0, 0), [wx1, wy1] = cam.toWorld(cam.vw, cam.vh);
    const x0 = Math.max(0, Math.floor(wx0 / TS) - 1), y0 = Math.max(0, Math.floor(wy0 / TS) - 1), x1 = Math.min(w.w - 1, Math.ceil(wx1 / TS) + 1), y1 = Math.min(w.h - 1, Math.ceil(wy1 / TS) + 2);
    if (z > 1.1) this.water(x0, y0, x1, y1, now);
    if (this.layer !== 'ninguna') { cx.imageSmoothingEnabled = false; cx.drawImage(this.overlay.canvas, 0, 0, w.w * TS, w.h * TS); }
    cx.imageSmoothingEnabled = cam.z < 0.9;

    // ---- Cosas y seres, ordenados por profundidad.
    const items: { y: number; f: () => void }[] = [], rows = this.rows, inV = (x: number, y: number) => x >= x0 && y >= y0 && x <= x1 && y <= y1;
    const k = 1 - Math.exp(-dt * Math.max(7, Math.min(30, rate * 1.1))), step = Math.floor(now / 170);
    if (z > 0.35) {
      for (const s of st.settlements) if (!s.dead && x1 > s.x - 9 && x0 < s.x + 9 && y1 > s.y - 9 && y0 < s.y + 9) {
        const col = kcol(sim.king(s.kingdom)?.color ?? 0); items.push({ y: s.y * TS + 7, f: () => cx.drawImage(bannerSprite(col), s.x * TS + 1, s.y * TS - 2) }); if (s.wallsMax > 0) this.walls(s.x, s.y, s.walls / s.wallsMax, items);
      }
      for (const b of st.buildings) if (inV(b.x, b.y)) {
        const s = sim.setts.get(b.set), spr = buildingSprite(b.type, Math.min(3, b.lvl), s?.sp ?? 0, kcol(sim.king(s?.kingdom ?? 0)?.color ?? 0), working(b) ? Math.min(0.99, Math.floor(b.prog / b.need * 5) / 5) : 1);
        items.push({ y: b.y * TS + 7, f: () => { cx.drawImage(stamp(spr), b.x * TS - 2, b.y * TS - 6); if (z > 1) this.details(b, now); if ((['herreria', 'horno', 'molino', 'taberna'].includes(b.type) || (b.type === 'casa' && b.id % 3 === 0)) && b.lvl && !this.calm && z > 1.4) this.smoke(b.x * TS + 7, b.y * TS - 5, now + b.id * 431); } });
      }
    }
    if (z > 0.8) { for (const d of st.drops) if (inV(d.x, d.y)) items.push({ y: d.y * TS + 6, f: () => dropPile(cx, d, TS) }); for (const r of st.ruins) if (r.x > x0 - 12 && r.x < x1 + 12 && r.y > y0 - 12 && r.y < y1 + 12) for (const i of r.at) this.rubble(i, items); }
    if (z > 0.6) for (const a of st.animals) {
      if (a.rider || a.hp <= 0 || !inV(a.x, a.y)) continue; const q = this.ease(this.apos, a.id, a.x, a.y, k * 0.5), spr = animalSprite(a.sp, q.moving ? (step + a.id) & 1 : 0), baby = sim.tick - a.born < 90 ? 0.65 : 1;
      const jx = (hash2(a.id, 1) - 0.5) * 6, jy = (hash2(a.id, 2) - 0.5) * 5, px = q.x * TS + 4 + jx, py = q.y * TS + 7 + jy;
      items.push({ y: py, f: () => { this.sprite(spr, px, py, q.face, baby); if (a.owner) { cx.fillStyle = kcol(sim.king(sim.setts.get(a.owner)?.kingdom ?? 0)?.color ?? 0); cx.fillRect(px - 1, py - spr.height * baby - 1, 2, 1); } } });
    }
    this.vis.length = 0; const crowd = st.people.length > 1500; if (this.heap.length !== w.w * w.h) this.heap = new Float64Array(w.w * w.h);
    for (const p of st.people) {
      if (p.dead || !inV(p.x, p.y)) continue; const q = this.ease(this.pos, p.id, p.x, p.y, k), px = q.x * TS + 4 + (hash2(p.id, 5) - 0.5) * 6, py = q.y * TS + 7 + (hash2(p.id, 6) - 0.5) * 5;
      const v = { p, q, x: px, y: py }; this.vis.push(v);
      // En una casilla llena, del quinto en adelante no se distingue a nadie: no se dibuja.
      if (crowd) { const at = p.y * w.w + p.x, n = Math.max(0, this.heap[at] - this.frame * 8); if (n >= 4 && !p.army && !(this.selected?.kind === 'persona' && this.selected.id === p.id)) continue; this.heap[at] = this.frame * 8 + Math.min(4, n + 1); }
      if (z <= 0.6) { cx.fillStyle = kcol(sim.kingOf(p)?.color ?? 7); cx.fillRect(px - 1.5, py - 3, 3, 3); continue; }
      this.row(py).push(v);
    }
    for (const it of items) this.row(it.y).push(it); // Orden por filas de un píxel: con miles de figuras, ordenar todo cuesta más que dibujar.
    for (const l of rows) if (l?.length) { for (const it of l) if ('f' in it) it.f(); else this.person(it.p, it.q, it.x, it.y, step); l.length = 0; }
    if (this.frame % 240 === 0) { for (const m of [this.pos, this.apos]) for (const [id, q] of m) if (this.frame - q.seen > 120) m.delete(id); }

    this.fires(inV, now); this.effects(dt); if (this.weather) this.storms(now, dt);
    this.selection(now); if (this.brush) this.drawBrush();
    cx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.night) this.darkness(X, Y); if (this.labels) this.names();
  }

  private sprite(s: HTMLCanvasElement, x: number, y: number, face: number, sc = 1): void {
    const { cx } = this, W = s.width * sc, H = s.height * sc;
    cx.drawImage(stamp(s, face, true), x - W / 2, y - H, W, H + sc);
  }
  private person(p: Person, q: Pos, x: number, y: number, step: number): void {
    const { cx, sim } = this, col = kcol(sim.kingOf(p)?.color ?? 7), sea = isDeepWater(sim.w.biome[sim.idx(p.x, p.y)]);
    if (sea) { if (!p.army && !p.exp || p.id === this.leaderOf(p)) this.sprite(boatSprite(col), x, y + 1, q.face); return; }
    const kid = sim.age(p) < (p.sp === 1 ? 14 : 9), fighting = !!p.army || p.task?.k === 'defender', mv = q.moving, run = p.task?.k === 'huir' || p.task?.k === 'cazar', f = mv ? ((run ? Math.floor(performance.now() / 85) : step) + p.id) & 1 : 0;
    if (p.unit === 2 && p.army) { this.sprite(animalSprite(4, f), x, y, q.face); y -= 3; }
    const s = personSprite(p.sp, p.job, p.sex, p.id >> 2, f, kid, col, fighting || p.job === 'soldado');
    this.sprite(s, x, y - (mv && f ? (run ? 1.2 : 0.5) : 0), q.face); if (run && mv && f) { cx.fillStyle = 'rgba(230,215,185,.7)'; cx.fillRect(x - 4.5 * q.face, y - 1, 1.5, 1); } const h = s.height, k = q.face;
    if (p.unit === 1 && p.army) { cx.fillStyle = '#7a4b2a'; cx.fillRect(x + 3 * k, y - 5, 0.8, 4.5); } else if ((fighting || p.job === 'soldado') && !kid) { cx.fillStyle = p.weapon ? '#dfe5ec' : '#8a6338'; const up = p.cd > 1 ? 2 : 0; cx.fillRect(x + 3 * k, y - 6 - up, 1, 4); }
    if (this.cam.z < 1) { if (p.carry >= 0) carried(cx, p, x, y, k); return; } // De lejos sólo se distingue la carga.
    if (!fighting && !kid) laboring(cx, sim, p, x, y, k, this.calm || !this.run ? 1 : (step + p.id) & 3, this.calm); carried(cx, p, x, y, k);
    if (sim.kingOf(p)?.ruler === p.id) { cx.fillStyle = '#ffd447'; cx.fillRect(x - 2, y - h - 1.4, 4, 1); cx.fillRect(x - 2, y - h - 2.4, 1, 1); cx.fillRect(x - 0.5, y - h - 2.4, 1, 1); cx.fillRect(x + 1, y - h - 2.4, 1, 1); }
    if (p.sick) { cx.fillStyle = '#8bdc4a'; cx.fillRect(x + 1.5, y - h - 1.5, 1.5, 1.5); }
    if (p.traits.includes('inmortal')) { cx.fillStyle = 'rgba(255,240,170,.8)'; cx.fillRect(x - 0.5, y - h - 3.5, 1, 1); }
  }
  /** Lo que un edificio tiene a la vista: acopio, materiales de obra, aspas, daños. */
  private details(b: Building, now: number): void {
    const { cx, sim } = this, x = b.x * TS, y = b.y * TS;
    if (working(b)) { b.mat.slice(0, 2).forEach(([r, n], k) => { if (n > 0.5) { cx.globalAlpha = 0.45; pile(cx, x + 1 + k * 7, y + 9, r, n); cx.globalAlpha = 1; } }); return; }
    if (b.res >= 0) { if (b.inv[b.res] > 0.5) pile(cx, x + 8, y + 9, b.res, b.inv[b.res] / 3); return; }
    const s = sim.setts.get(b.set); if (!s) return;
    if (b.type === 'deposito') { const fill = (r: number) => Math.min(1, s.stock[r] / Math.max(1, s.cap[r])); if (s.stock[R.WOOD] > 1) pile(cx, x + 1.6, y + 8, R.WOOD, fill(R.WOOD) * 18); if (s.stock[R.STONE] > 1) pile(cx, x + 7, y + 8, R.STONE, fill(R.STONE) * 18); }
    else if (b.type === 'molino') { cx.save(); cx.translate(x + 4, y - 1); cx.rotate(this.calm || !this.run ? 0.4 : now / 900 + b.id); cx.fillStyle = '#f6efdf'; for (let k = 0; k < 4; k++) { cx.rotate(Math.PI / 2); cx.fillRect(-0.7, 0, 1.6, 6); } cx.restore(); }
    if (b.hp < maxHp(b) * 0.5) { cx.fillStyle = 'rgba(40,30,28,.6)'; cx.fillRect(x + 1, y, 2, 3); cx.fillRect(x + 5, y + 3, 2, 2); }
  }
  private rubble(i: number, items: { y: number; f: () => void }[]): void {
    const { cx, sim } = this, x = (i % sim.w.w) * TS, y = ((i / sim.w.w) | 0) * TS; if (sim.w.bld[i] || sim.w.crop[i]) return;
    items.push({ y: y + 6, f: () => { cx.fillStyle = '#7d756b'; cx.fillRect(x, y + 5, 8, 2); cx.fillStyle = '#a49c90'; cx.fillRect(x, y + 1, 1.8, 5); if (hash2(i, 3) > 0.4) cx.fillRect(x + 6, y + 3, 1.6, 3); cx.fillStyle = '#5f9444'; cx.fillRect(x + 2, y + 4, 2, 1.4); cx.fillStyle = '#5b4636'; cx.fillRect(x + 3, y + 6, 3, 1); } });
  }
  private leaderOf(p: Person): number { const st = this.sim.st; return (p.army ? st.armies.find((a) => a.id === p.army)?.general : st.expeditions.find((e) => e.id === p.exp)?.leader) ?? p.id; }

  private walls(sx: number, sy: number, hp: number, items: { y: number; f: () => void }[]): void {
    const { cx, sim } = this, r = 5, seg = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= sim.w.w || y >= sim.w.h) return; const i = sim.idx(x, y), b = sim.w.biome[i]; if (b <= B.RIVER || sim.w.bld[i]) return; const gate = x === sx || y === sy, broken = hash2(x, y, 3) > hp + 0.15;
      items.push({ y: y * TS + 5, f: () => { if (gate) { cx.fillStyle = '#6b655e'; cx.fillRect(x * TS, y * TS - 2, 1.5, 9); cx.fillRect(x * TS + 6.5, y * TS - 2, 1.5, 9); return; } cx.fillStyle = '#8b857c'; cx.fillRect(x * TS, y * TS + (broken ? 4 : 1), 8, broken ? 3 : 6); if (!broken) { cx.fillStyle = '#b3ada3'; cx.fillRect(x * TS, y * TS + 1, 8, 1.6); cx.fillRect(x * TS, y * TS - 1, 2, 2); cx.fillRect(x * TS + 4, y * TS - 1, 2, 2); } } });
    };
    for (let k = -r; k <= r; k++) { seg(sx + k, sy - r); seg(sx + k, sy + r); if (Math.abs(k) < r) { seg(sx - r, sy + k); seg(sx + r, sy + k); } }
  }
  private water(x0: number, y0: number, x1: number, y1: number, now: number): void {
    if (this.calm) return; const { cx, sim } = this, w = sim.w, t = Math.floor(now / 420);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const b = w.biome[y * w.w + x]; if (b === B.LAVA) { cx.fillStyle = hash2(x, y, t) > 0.5 ? 'rgba(255,200,70,.4)' : 'rgba(255,90,30,.25)'; cx.fillRect(x * TS, y * TS, TS, TS); continue; } if (b > 3 || hash2(x, y, t) < 0.86) continue; if (b < B.LAKE + 2 && hash2(x, y, t + 5) < 0.1 && w.fish[y * w.w + x] > fishCap(b) * 0.55) { cx.fillStyle = '#d7dee6'; cx.fillRect(x * TS + 3, y * TS + 2, 2.4, 1); cx.fillRect(x * TS + 2.2, y * TS + 1.4, 0.8, 2); } cx.fillStyle = 'rgba(225,245,250,.42)'; cx.fillRect(x * TS + Math.floor(hash2(x, y, t + 1) * 5), y * TS + Math.floor(hash2(x, y, t + 2) * 7), 3, 1); }
  }
  private smoke(x: number, y: number, now: number): void { const { cx } = this; for (let k = 0; k < 3; k++) { const f = ((now / 1900 + k / 3) % 1); cx.fillStyle = `rgba(225,222,218,${0.4 * (1 - f)})`; cx.fillRect(x + Math.sin(f * 5 + k) * 1.5, y - f * 9, 1 + f * 1.6, 1 + f * 1.6); } }
  private fires(inV: (x: number, y: number) => boolean, now: number): void {
    const { cx, sim } = this; for (const i of sim.st.fires) { const x = i % sim.w.w, y = (i / sim.w.w) | 0; if (!inV(x, y)) continue; const f = Math.floor(now / 110); for (let k = 0; k < 4; k++) { const h = 3 + hash2(i, f + k, 1) * 6, a = k * 2; cx.fillStyle = '#e2502a'; cx.fillRect(x * TS + a, y * TS + 8 - h, 2, h); cx.fillStyle = '#ffc340'; cx.fillRect(x * TS + a, y * TS + 8 - h * 0.5, 2, h * 0.5); } }
  }

  private effects(dt: number): void {
    const { cx, sim } = this;
    for (const f of sim.fx) { if (this.live.length > 260 && f.k === 'flecha') continue; this.live.push({ ...f, t: 0, life: { rayo: 0.5, explosion: 1.1, golpe: 0.6, milagro: 1.4, humo: 1.2, temblor: 1.2, flecha: 0.22, ola: 1.6 }[f.k] }); if (f.k === 'temblor' || f.k === 'explosion') this.cam.shake = Math.min(6, (f.r ?? 4) * 0.7); } sim.fx.length = 0;
    this.live = this.live.filter((e) => (e.t += dt) < e.life);
    for (const e of this.live) {
      const f = e.t / e.life, x = e.x * TS + 4, y = e.y * TS + 4, r = (e.r ?? 2) * TS;
      switch (e.k) {
        case 'rayo': if (f < 0.65) { cx.strokeStyle = f < 0.3 ? '#fffbe0' : '#bcd8ff'; cx.lineWidth = 2; cx.beginPath(); let a = x + (hash2(e.x, 1) - 0.5) * 30, b = y - 130; cx.moveTo(a, b); for (let k = 1; k < 7; k++) { a += (x - a) * 0.3 + (hash2(e.x * 7 + k, Math.floor(e.t * 22)) - 0.5) * 16; b += 130 / 7; cx.lineTo(a, b); } cx.lineTo(x, y); cx.stroke(); } cx.fillStyle = `rgba(255,255,235,${0.5 * (1 - f)})`; cx.beginPath(); cx.arc(x, y, 14 * (1 - f), 0, 7); cx.fill(); break;
        case 'explosion': cx.fillStyle = `rgba(255,${200 - f * 130},${90 - f * 70},${0.85 * (1 - f)})`; cx.beginPath(); cx.arc(x, y, r * Math.min(1, f * 2.2), 0, 7); cx.fill(); cx.strokeStyle = `rgba(255,240,210,${1 - f})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(x, y, r * (0.3 + f * 1.3), 0, 7); cx.stroke(); break;
        case 'milagro': for (let k = 0; k < 14; k++) { const a = k * 2.4, d = r * hash2(k, 4) * 1.1; cx.fillStyle = `rgba(255,244,180,${1 - f})`; cx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d - f * 18, 1.5, 2.5); } break;
        case 'golpe': cx.fillStyle = `rgba(120,50,150,${1 - f})`; for (let k = 0; k < 7; k++) cx.fillRect(x + Math.cos(k) * 9 * f, y + Math.sin(k) * 9 * f, 2, 2); break;
        case 'humo': cx.fillStyle = `rgba(120,112,105,${0.6 * (1 - f)})`; cx.beginPath(); cx.arc(x, y - f * 8, 3 + f * 6, 0, 7); cx.fill(); break;
        case 'flecha': { const tx = (e.x2 ?? e.x) * TS + 4, ty = (e.y2 ?? e.y) * TS + 2, px = x + (tx - x) * f, py = y - 4 + (ty - y) * f - Math.sin(f * 3.14) * 7; cx.strokeStyle = '#f3ead2'; cx.lineWidth = 0.7; cx.beginPath(); cx.moveTo(px, py); cx.lineTo(px - (tx - x) * 0.08, py - (ty - y) * 0.08); cx.stroke(); break; }
        case 'ola': case 'temblor': cx.strokeStyle = e.k === 'ola' ? `rgba(200,238,250,${1 - f})` : `rgba(90,70,55,${0.7 * (1 - f)})`; cx.lineWidth = e.k === 'ola' ? 5 : 1.5; for (let k = 0; k < 3; k++) { cx.beginPath(); cx.arc(x, y, r * Math.max(0, f - k * 0.16), 0, 7); cx.stroke(); } break;
      }
    }
  }
  private storms(now: number, dt: number): void {
    void dt; const { cx, sim } = this;
    for (const s of sim.st.storms) {
      const x = s.x * TS, y = s.y * TS, r = s.r * TS;
      if (s.kind === 'tornado') { for (let k = 0; k < 9; k++) { const w = 4 + k * 2.6, a = this.calm ? 0 : Math.sin(now / 130 + k * 0.8) * 3; cx.fillStyle = `rgba(${150 - k * 4},${142 - k * 4},${135 - k * 4},.72)`; cx.fillRect(x - w / 2 + a, y - k * 4.4, w, 4); } continue; }
      const g = cx.createRadialGradient(x, y, r * 0.2, x, y, r); g.addColorStop(0, s.kind === 'tormenta' ? 'rgba(30,34,55,.42)' : s.kind === 'nieve' ? 'rgba(220,230,240,.3)' : 'rgba(60,80,105,.28)'); g.addColorStop(1, 'rgba(60,80,105,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
      if (this.cam.z < 0.8 || this.calm) continue; const n = Math.min(150, r * 0.9); cx.fillStyle = s.kind === 'nieve' ? 'rgba(255,255,255,.85)' : 'rgba(190,220,240,.55)';
      for (let k = 0; k < n; k++) { const a = hash2(k, s.id) * 6.28, d = Math.sqrt(hash2(k, s.id, 2)) * r, f = (now / (s.kind === 'nieve' ? 2200 : 480) + hash2(k, s.id, 3)) % 1; cx.fillRect(x + Math.cos(a) * d + (s.kind === 'nieve' ? Math.sin(f * 6 + k) * 4 : -f * 5), y + Math.sin(a) * d - 22 + f * 24, s.kind === 'nieve' ? 1.2 : 0.6, s.kind === 'nieve' ? 1.2 : 4); }
    }
  }
  private selection(now: number): void {
    const { cx, sim } = this, s = this.selected; if (!s) return; const pulse = this.calm ? 0 : Math.sin(now / 240) * 0.8; cx.strokeStyle = '#fff7da'; cx.lineWidth = 1;
    const ring = (x: number, y: number, r: number) => { cx.beginPath(); cx.ellipse(x, y, r + pulse, (r + pulse) * 0.55, 0, 0, 7); cx.stroke(); };
    if (s.kind === 'persona') {
      const p = sim.person(s.id), q = this.pos.get(s.id); if (!p) return; const x = (q?.x ?? p.x) * TS + 4 + (hash2(p.id, 5) - 0.5) * 6, y = (q?.y ?? p.y) * TS + 7 + (hash2(p.id, 6) - 0.5) * 5; ring(x, y, 5);
      if (p.path && p.pi < p.path.length) { cx.fillStyle = 'rgba(255,247,218,.6)'; for (let k = p.pi; k < p.path.length; k++) { const i = p.path[k]; cx.fillRect((i % sim.w.w) * TS + 3.4, ((i / sim.w.w) | 0) * TS + 3.4, 1.2, 1.2); } }
    } else if (s.kind === 'animal') { const a = sim.animals.get(s.id), q = this.apos.get(s.id); if (a) ring((q?.x ?? a.x) * TS + 4 + (hash2(a.id, 1) - 0.5) * 6, (q?.y ?? a.y) * TS + 7 + (hash2(a.id, 2) - 0.5) * 5, 6); }
    else if (s.kind === 'edificio') { const b = sim.buildings.get(s.id); if (b) cx.strokeRect(b.x * TS - 2, b.y * TS - 6, 12, 15); }
    else if (s.kind === 'asentamiento') { const t = sim.sett(s.id); if (t) { cx.setLineDash([4, 4]); cx.beginPath(); cx.arc(t.x * TS + 4, t.y * TS + 4, t.radius * TS, 0, 7); cx.stroke(); cx.setLineDash([]); } }
    else cx.strokeRect((s.id % sim.w.w) * TS, ((s.id / sim.w.w) | 0) * TS, TS, TS);
  }
  private drawBrush(): void { const { cx, brush: b } = this; if (!b) return; cx.strokeStyle = b.color; cx.lineWidth = Math.max(1, 1.6 / this.cam.z); cx.beginPath(); cx.arc(b.x * TS + 4, b.y * TS + 4, (b.r + 0.5) * TS, 0, 7); cx.stroke(); cx.globalAlpha = 0.14; cx.fillStyle = b.color; cx.fill(); cx.globalAlpha = 1; }

  /** Noche ambiental: un ciclo de 120 s de reloj real (los días simulados son demasiado breves para verse). */
  get dark(): number { const t = this.clock / 120; return Math.max(0, Math.min(1, (Math.cos((t - 0.8) * 6.283) - 0.35) * 1.9)); }
  private darkness(X: number, Y: number): void {
    const d = this.dark; if (d <= 0.01) return; const { cx, cam, sim } = this; cx.globalCompositeOperation = 'multiply'; cx.fillStyle = `rgb(${255 - d * 165},${255 - d * 145},${255 - d * 85})`; cx.fillRect(0, 0, cam.vw, cam.vh); cx.globalCompositeOperation = 'lighter';
    const glow = (wx: number, wy: number, r: number, a: number) => { const x = wx * cam.z + X, y = wy * cam.z + Y, R = r * cam.z; if (x < -R || y < -R || x > cam.vw + R || y > cam.vh + R) return; const g = cx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(255,170,70,${a * d})`); g.addColorStop(1, 'rgba(255,140,40,0)'); cx.fillStyle = g; cx.fillRect(x - R, y - R, R * 2, R * 2); };
    for (const s of sim.st.settlements) if (!s.dead) glow(s.x * TS + 4, s.y * TS + 4, 34 + s.radius * 3, 0.42);
    if (cam.z > 1) for (const b of sim.st.buildings) if (b.lvl && (b.type !== 'casa' || b.id % 2)) glow(b.x * TS + 4, b.y * TS + 4, 13, 0.34);
    for (let k = 0; k < sim.st.fires.length && k < 70; k++) { const i = sim.st.fires[k]; glow((i % sim.w.w) * TS + 4, ((i / sim.w.w) | 0) * TS + 4, 26, 0.35); } cx.globalCompositeOperation = 'source-over';
  }
  private names(): void {
    const { cx, cam, sim } = this, used: [number, number, number, number][] = []; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round';
    const put = (t: string, x: number, y: number, size: number, col: string, font: string) => { cx.font = `${font} ${size}px "Alegreya Sans", sans-serif`; const w = cx.measureText(t).width + 8; if (x < -w || y < -20 || x > cam.vw + w || y > cam.vh + 20) return false; for (const u of used) if (Math.abs(u[0] - x) < (u[2] + w) / 2 && Math.abs(u[1] - y) < (u[3] + size) / 2 + 2) return false; used.push([x, y, w, size]); cx.strokeStyle = 'rgba(28,18,32,.86)'; cx.lineWidth = Math.max(3, size / 4.5); cx.strokeText(t, x, y); cx.fillStyle = col; cx.fillText(t, x, y); return true; };
    if (cam.z < 1.6) for (const k of sim.livingKings().sort((a, b) => b.pop - a.pop)) { let x = 0, y = 0, n = 0; for (const s of sim.livingSetts(k.id)) { x += s.x * s.pop; y += s.y * s.pop; n += s.pop; } if (!n) continue; const [a, b] = cam.toScreen(x / n * TS, y / n * TS); put(k.base, a, b - 26, Math.min(25, 14 + Math.sqrt(k.pop) * 0.5), '#fff3d6', '800'); }
    for (const s of sim.livingSetts().sort((a, b) => b.pop - a.pop)) { const k = sim.king(s.kingdom), [a, b] = cam.toScreen(s.x * TS + 4, s.y * TS - 10); put(`${k?.capital === s.id ? '★ ' : ''}${s.name} ${s.pop}`, a, b - 4, cam.z > 1 ? 14 : 13, '#ffffff', '700'); }
  }

  /** Qué hay bajo el puntero, priorizando lo más pequeño y visible. */
  pick(sx: number, sy: number): Pick {
    const { cam, sim } = this, [wx, wy] = cam.toWorld(sx, sy), tol = Math.max(5, 12 / cam.z); let best: Pick | null = null, bd = tol;
    if (cam.z > 0.6) { for (const v of this.vis) { const d = Math.hypot(v.x - wx, v.y - 3 - wy); if (d < bd) { bd = d; best = { kind: 'persona', id: v.p.id }; } } if (!best) for (const a of sim.st.animals) { const q = this.apos.get(a.id); if (!q || this.frame - q.seen > 2) continue; const d = Math.hypot(q.x * TS + 4 + (hash2(a.id, 1) - 0.5) * 6 - wx, q.y * TS + 4 + (hash2(a.id, 2) - 0.5) * 5 - wy); if (d < bd) { bd = d; best = { kind: 'animal', id: a.id }; } } }
    if (best) return best;
    for (const s of sim.livingSetts()) if (Math.hypot(s.x * TS + 4 - wx, s.y * TS - wy) < Math.max(8, 24 / cam.z)) return { kind: 'asentamiento', id: s.id };
    const [tx, ty] = cam.toTile(sx, sy), x = Math.max(0, Math.min(sim.w.w - 1, tx)), y = Math.max(0, Math.min(sim.w.h - 1, ty)), i = sim.idx(x, y); if (sim.w.bld[i] && cam.z > 0.6) return { kind: 'edificio', id: sim.w.bld[i] };
    return { kind: 'tile', id: i };
  }
}
