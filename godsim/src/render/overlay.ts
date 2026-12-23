import type { Sim } from '../sim/sim';
import { isWater } from '../world/biomes';
import { fishCap } from '../world/deposits';
import { ORE, habitability } from '../world/world';
import { parcelAt } from '../law/property';
import { tempNow } from '../world/environment';
import { kcol, rcol } from './palette';

export type Layer = 'ninguna' | 'politica' | 'recursos' | 'poblacion' | 'temperatura' | 'religion' | 'conflictos' | 'cultura' | 'fertilidad' | 'habitabilidad' | 'propiedad';
export const LAYERS: { id: Layer; name: string; desc: string }[] = [
  { id: 'ninguna', name: 'Natural', desc: 'Sólo el terreno.' }, { id: 'politica', name: 'Fronteras', desc: 'Territorio de cada reino.' }, { id: 'recursos', name: 'Recursos', desc: 'Yacimientos, bosques, arbustos y bancos de peces.' },
  { id: 'poblacion', name: 'Población', desc: 'Dónde está la gente en este momento.' }, { id: 'temperatura', name: 'Temperatura', desc: 'Temperatura del mes en curso.' }, { id: 'religion', name: 'Religión', desc: 'Credo mayoritario por territorio.' },
  { id: 'conflictos', name: 'Conflictos', desc: 'Reinos en guerra, batallas y rebeldía latente.' }, { id: 'cultura', name: 'Cultura', desc: 'Pueblo dominante por territorio.' }, { id: 'fertilidad', name: 'Fertilidad', desc: 'Calidad del suelo.' }, { id: 'habitabilidad', name: 'Habitabilidad', desc: 'Qué tan apto es cada lugar para vivir.' },
];
LAYERS.push({ id: 'propiedad', name: 'Propiedad', desc: 'De quién es la tierra: azul privada, naranja noble, violeta del Estado, amarilla del templo, verde comunal.' });
const TITLE = { priv: [57, 135, 229], noble: [217, 89, 38], est: [144, 133, 233], tem: [201, 133, 0], com: [25, 158, 112] } as Record<string, [number, number, number]>;
const RES = 4;
const rgb = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const ramp = (t: number, stops: [number, number, number][]): [number, number, number] => { const k = Math.max(0, Math.min(0.9999, t)) * (stops.length - 1), i = Math.floor(k), f = k - i, a = stops[i], b = stops[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
const SHOAL: [number, number, number][] = [[20, 40, 70], [60, 200, 210]];
const HEAT: [number, number, number][] = [[70, 90, 190], [90, 170, 215], [235, 230, 170], [235, 140, 60], [180, 35, 35]];
const GREEN: [number, number, number][] = [[120, 70, 50], [210, 180, 90], [90, 170, 70], [20, 120, 60]];

const ORERGB: Record<number, [number, number, number]> = { [ORE.STONE]: [225, 225, 225], [ORE.IRON]: [235, 95, 50], [ORE.COAL]: [25, 25, 30], [ORE.GOLD]: [255, 215, 50], [ORE.COPPER]: [60, 200, 160], [ORE.TIN]: [170, 190, 230], [ORE.CLAY]: [200, 130, 80] };
/** Capa informativa semitransparente, recalculada unas dos veces por segundo. */
export class Overlay {
  canvas = document.createElement('canvas'); private cx: CanvasRenderingContext2D; private img: ImageData; private at = 0; private last: Layer = 'ninguna';
  constructor(private sim: Sim) { this.canvas.width = sim.w.w * RES; this.canvas.height = sim.w.h * RES; this.cx = this.canvas.getContext('2d')!; this.img = this.cx.createImageData(this.canvas.width, this.canvas.height); }

  update(layer: Layer, now: number): void {
    if (layer === this.last && now - this.at < 550) return; this.at = now; this.last = layer; if (layer === 'ninguna') return;
    const { sim, img } = this, w = sim.w, W = w.w, H = w.h, d = img.data; d.fill(0);
    const key = (i: number): number => { const s = w.owner[i] ? sim.setts.get(w.owner[i]) : undefined; if (!s) return 0; return layer === 'religion' ? s.religion + 1 : layer === 'cultura' ? s.culture : s.kingdom; };
    const areal = layer === 'politica' || layer === 'religion' || layer === 'cultura' || layer === 'conflictos';
    let dens: Float32Array | null = null, max = 1;
    if (layer === 'poblacion') { dens = new Float32Array(W * H); for (const p of sim.st.people) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const a = p.x + x, b = p.y + y; if (a >= 0 && b >= 0 && a < W && b < H) dens[b * W + a] += 1 / (1 + x * x + y * y); } for (const v of dens) if (v > max) max = v; }
    const atWar = new Set<number>(); if (layer === 'conflictos') for (const q of sim.st.wars) if (!q.end) for (const k of [...q.a, ...q.d]) atWar.add(k);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; let c: [number, number, number] | null = null, a = 0; const k = areal ? key(i) : 0;
      if (areal && k) {
        const s = sim.setts.get(w.owner[i])!;
        if (layer === 'politica') { c = rgb(kcol(sim.king(s.kingdom)!.color)); a = 88; } else if (layer === 'religion') { const r = sim.religion(s.religion); c = r ? rgb(rcol(r.color)) : [150, 150, 150]; a = r ? 120 : 60; } else if (layer === 'cultura') { c = rgb(rcol(s.culture * 3)); a = 115; }
        else { c = atWar.has(s.kingdom) ? [205, 45, 40] : s.loyalty < 35 ? [240, 150, 40] : [90, 130, 120]; a = atWar.has(s.kingdom) ? 125 : 80; }
      } else if (layer === 'temperatura') { c = ramp((tempNow(sim, i) + 25) / 65, HEAT); a = 165; }
      else if (layer === 'fertilidad' && !isWater(w.biome[i])) { c = ramp(w.fert[i] / 100, GREEN); a = 175; }
      else if (layer === 'habitabilidad' && !isWater(w.biome[i])) { c = ramp(habitability(w, i) / 85, GREEN); a = 175; }
      else if (layer === 'propiedad' && w.owner[i]) { const s = sim.setts.get(w.owner[i]), q = s && parcelAt(sim, s, i); if (q) { c = q.o === -1 ? TITLE.est : q.o === -2 ? TITLE.tem : q.o === 0 ? TITLE.com : sim.person(q.o)?.civ === 2 ? TITLE.noble : TITLE.priv; a = 150; } else if (w.crop[i]) { c = TITLE.com; a = 150; } }
      else if (layer === 'recursos') { if (w.oreN[i]) { c = ORERGB[w.ore[i]] ?? [90, 90, 90]; a = w.ore[i] === ORE.STONE ? 130 : 240; } else if (w.trees[i] > 90) { c = [30, 110, 50]; a = 110; } else if (w.berry[i] > 40) { c = [200, 60, 120]; a = 150; } else if (isWater(w.biome[i])) { c = ramp(w.fish[i] / Math.max(1, fishCap(w.biome[i])), SHOAL); a = 150; } else { c = [20, 18, 26]; a = 95; } }
      else if (dens && dens[i] > 0.15) { c = ramp(Math.sqrt(dens[i] / max), HEAT); a = 190; }
      if (!c) continue;
      const nb = areal ? [y > 0 ? key(i - W) : 0, y < H - 1 ? key(i + W) : 0, x > 0 ? key(i - 1) : 0, x < W - 1 ? key(i + 1) : 0] : null;
      for (let py = 0; py < RES; py++) for (let px = 0; px < RES; px++) {
        const o = ((y * RES + py) * W * RES + x * RES + px) * 4, edge = nb && ((py === 0 && nb[0] !== k) || (py === RES - 1 && nb[1] !== k) || (px === 0 && nb[2] !== k) || (px === RES - 1 && nb[3] !== k));
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = edge ? 245 : a;
      }
    }
    this.cx.putImageData(img, 0, 0);
  }
}
