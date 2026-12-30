import { fbm } from '../core/noise';
import { Rng } from '../core/rng';
import { patches } from './patches';
import type { GenOptions, Shape } from './worldgen';

/**
 * Dónde hay tierra firme. Cada forma es un campo suave (más alto = más seguro que sea tierra) hecho con unas pocas masas de lugar
 * conocido; el nivel del mar se busca por tanteo hasta que, ya limpio, el mapa tiene la tierra pedida.
 */
interface Mass { x: number; y: number; r: number; /** Estirado: 1 es redondo. */ k: number; a: number }
type Field = (x: number, y: number) => number;

/** Centros bien separados entre sí, lejos del borde. */
function centres(rng: Rng, n: number, W: number, H: number, pad: number): [number, number][] {
  const out: [number, number][] = []; for (let k = 0; k < n; k++) { let best: [number, number] = [W / 2, H / 2], top = -1; for (let t = 0; t < 60; t++) { const x = W * pad + rng.next() * W * (1 - 2 * pad), y = H * pad + rng.next() * H * (1 - 2 * pad), d = Math.min(1e9, ...out.map((o) => Math.hypot(o[0] - x, o[1] - y))); if (d > top) { top = d; best = [x, y]; } if (!k) break; } out.push(best); } return out;
}
/** Masas separadas por un brazo de mar: donde dos empatan, el terreno baja. */
const massField = (l: Mass[], strait: number): Field => (x, y) => {
  let a = 9, b = 9; for (const m of l) { const dx = x - m.x, dy = y - m.y, c = Math.cos(m.a), s = Math.sin(m.a), d = Math.hypot((dx * c + dy * s) / m.k, (dy * c - dx * s) * m.k) / m.r; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return 1 - a - Math.max(0, strait - (b - a)) * 2.6;
};
const FIELDS: Record<Shape, (rng: Rng, W: number, H: number) => Field> = {
  continentes: (rng, W, H) => { const n = W * H < 16000 ? 2 : rng.range(2, 4), size = Math.sqrt((W * H) / n); return massField(centres(rng, n, W, H, 0.24).map(([x, y]) => ({ x, y, r: size * rng.float(0.5, 0.68), k: rng.float(0.85, 1.2), a: rng.float(0, 3.14) })), 0.24); },
  pangea: (rng, W, H) => massField([{ x: W * rng.float(0.46, 0.54), y: H * rng.float(0.46, 0.54), r: Math.sqrt(W * H) * 0.56, k: Math.sqrt(W / H) * rng.float(0.95, 1.08), a: rng.float(-0.25, 0.25) }], 0),
  archipielago: (rng, W, H) => { const n = Math.max(8, Math.min(20, Math.round((W * H) / 2000 + rng.range(-2, 2)))), size = Math.sqrt((W * H) / n); return massField(centres(rng, n, W, H, 0.1).map(([x, y]) => ({ x, y, r: size * rng.float(0.5, 0.68), k: rng.float(0.8, 1.25), a: rng.float(0, 3.14) })), 0.34); },
};

/** Ninguna isla más chica que esto, y nada de agua salada encerrada. */
const ISLE = 40;
/** Limpia la máscara: sin aguas encerradas, sin islotes y sin nada, ni tierra ni agua, de una sola casilla de ancho. */
export function tidy(m: Uint8Array, W: number, H: number, isle = ISLE, single = false): void {
  const n = W * H, edge = (i: number) => i % W === 0 || i % W === W - 1 || i < W || i >= n - W, fits = new Uint8Array(n);
  /** Deja sólo lo que entra en un cuadrado de 2×2. */
  const thin = (v: number): number => { fits.fill(0); for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) { const i = y * W + x; if (m[i] === v && m[i + 1] === v && m[i + W] === v && m[i + W + 1] === v) fits[i] = fits[i + 1] = fits[i + W] = fits[i + W + 1] = 1; } let c = 0; for (let i = 0; i < n; i++) if (m[i] === v && !fits[i]) { m[i] = 1 - v; c++; } return c; };
  const lone = (): number => { let c = 0; const l = patches(W, H, (i) => m[i]), most = single ? Math.max(0, ...l.filter((p) => p.v).map((p) => p.t.length)) : 0; for (const p of l) if (p.v ? p.t.length < isle || (single && p.t.length < most) : !p.t.some(edge)) { c++; for (const i of p.t) m[i] = 1 - p.v; } return c; };
  /** Dos tierras que sólo se tocan por la esquina quedan unidas. */
  const corners = (): number => { let c = 0; for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) { const i = y * W + x; if (m[i] === m[i + W + 1] && m[i + 1] === m[i + W] && m[i] !== m[i + 1]) { m[m[i] ? i + 1 : i] = 1; c++; } } return c; };
  for (let k = 0; k < 12; k++) if (!(thin(1) + thin(0) + lone() + corners())) break;
  lone();
}

/** 1 = tierra. `extra`: casillas de más, para los lagos que después se van a cavar. */
export function landMask(o: GenOptions, extra: number): Uint8Array {
  const { w: W, h: H, seed } = o, n = W * H, field = FIELDS[o.shape](new Rng(seed ^ 0x3f84d5), W, H), f = new Float32Array(n), big = Math.sqrt(n / 27648);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const q = o.shape === 'archipielago' ? 0.7 : 1, wx = (fbm(x / (44 * big * q), y / (44 * big * q), seed + 11, 2) - 0.5) * 34 * big * q + (fbm(x / 13, y / 13, seed + 17, 2) - 0.5) * 17, wy = (fbm(x / (44 * big * q), y / (44 * big * q), seed + 29, 2) - 0.5) * 34 * big * q + (fbm(x / 13, y / 13, seed + 37, 2) - 0.5) * 17;
    const rim = Math.min(x, y, W - 1 - x, H - 1 - y); f[y * W + x] = field(x + wx, y + wy) + (fbm(x / (26 * big), y / (26 * big), seed, 2) - 0.5) * 0.8 - (rim < 7 ? ((7 - rim) / 7) ** 2 * 1.2 : 0) - (rim < 2 ? 9 : 0);
  }
  const want = Math.min(n * 0.92, o.land * n + extra), s = Float32Array.from(f).sort(), m = new Uint8Array(n); let lo = 0, hi = 1, best: Uint8Array | null = null, off = 1e9;
  for (let k = 0; k < 11 && off > n * 0.002; k++) { const t = k ? (lo + hi) / 2 : 1 - want / n, cut = s[Math.min(n - 1, Math.floor(t * n))]; for (let i = 0; i < n; i++) m[i] = f[i] > cut ? 1 : 0; tidy(m, W, H, ISLE, o.shape === 'pangea'); let c = 0; for (let i = 0; i < n; i++) c += m[i]; if (Math.abs(c - want) < off) { off = Math.abs(c - want); best = m.slice(); } if (c > want) lo = t; else hi = t; }
  return best!;
}
