import { breakOrnaments } from '../culture/ornaments';
import { MONTH_TEMP, TPY, monthOf } from '../core/calendar';
import { burnBuilding } from '../economy/buildings';
import { hurt } from '../entities/life';
import type { Sim } from '../sim/sim';
import { bushCap, growFish } from './deposits';
import { ecoYear, strainTile, wear } from './ecology';
import { ventsMonth } from './volcano';
import { B, BIOMES, climateBiome, climatic, isDeepWater, isWater, walkable } from './biomes';

/** El mapa se recorre por franjas: cada tile se actualiza cada STRIPE días. */
export const STRIPE = 60;

/** Árboles alrededor de un lugar. El bosque sólo se extiende donde queda luz, así no se cierra del todo. */
function crowd(w: Sim['w'], x: number, y: number): number { let n = 0; for (let b = Math.max(0, y - 1); b <= Math.min(w.h - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(w.w - 1, x + 1); a++) if (w.trees[b * w.w + a]) n++; return n; }

export const tempNow = (sim: Sim, i: number): number => sim.w.temp[i] + MONTH_TEMP[monthOf(sim.tick)] + sim.st.climate;

export function droughtAt(sim: Sim, i: number): boolean {
  if (!sim.st.droughts.length) return false;
  const x = i % sim.w.w, y = (i / sim.w.w) | 0;
  return sim.st.droughts.some((d) => (d.x - x) ** 2 + (d.y - y) ** 2 <= d.r * d.r);
}
export function rainAt(sim: Sim, x: number, y: number): boolean {
  return sim.st.storms.some((s) => s.kind !== 'tornado' && (s.x - x) ** 2 + (s.y - y) ** 2 <= s.r * s.r);
}

export function environmentTick(sim: Sim): void {
  const st = sim.st, { rng } = sim;
  vegetation(sim);
  if (st.fires.length) fires(sim);
  if (st.lava.length) st.lava = st.lava.filter((l) => {
    if (sim.tick < l.t) return true;
    if (sim.w.biome[l.i] === B.LAVA) { sim.setBiome(l.i, B.ASH); sim.w.fert[l.i] = 90; }
    return false;
  });
  storms(sim);
  if (sim.tick % 120 === 0) ecoYear(sim);
  if (sim.tick % 10 === 0) {
    ventsMonth(sim);
    st.droughts = st.droughts.filter((d) => d.until > sim.tick);
    // Clima global: deriva lenta hacia un objetivo que cambia cada varias décadas.
    const calm = st.off.includes('desastres');
    if (!calm && rng.chance(1 / (12 * 45))) {
      const old = st.climateGoal; st.climateGoal = Math.round(rng.bell() * 5 * 10) / 10;
      if (Math.abs(st.climateGoal - old) > 2) sim.log('catastrofe', st.climateGoal < old ? 'Los inviernos empiezan a alargarse: comienza una era más fría.' : 'Los hielos retroceden: comienza una era más cálida.', 3);
    }
    st.climate += (st.climateGoal - st.climate) * 0.006;
    if (!calm && rng.chance(1 / (12 * 22))) {
      const x = rng.int(sim.w.w), y = rng.int(sim.w.h), r = 14 + rng.int(22);
      if (!isWater(sim.w.biome[sim.idx(x, y)])) startDrought(sim, x, y, r, TPY * (1 + rng.int(3)));
    }
    const spring = monthOf(sim.tick) < 3;
    if (st.storms.length < 5 && rng.chance(spring ? 0.55 : 0.3)) {
      const x = rng.int(sim.w.w), y = rng.int(sim.w.h), cold = tempNow(sim, sim.idx(x, y)) < 0;
      st.storms.push({ id: sim.id(), kind: cold ? 'nieve' : !calm && rng.chance(0.3) ? 'tormenta' : 'lluvia', x, y, vx: rng.float(-0.25, 0.35), vy: rng.float(-0.12, 0.12), r: 9 + rng.int(12), until: sim.tick + 25 + rng.int(40) });
    }
  }
}

export function startDrought(sim: Sim, x: number, y: number, r: number, len: number): void {
  sim.st.droughts.push({ x, y, r, until: sim.tick + len });
  const near = sim.livingSetts().filter((s) => Math.hypot(s.x - x, s.y - y) < r);
  if (near.length) sim.log('catastrofe', `Una sequía agrieta la tierra alrededor de ${near.slice(0, 3).map((s) => s.name).join(', ')}.`, 3, { x, y, k: [...new Set(near.map((s) => s.kingdom))] });
}

function vegetation(sim: Sim): void {
  const { w, rng } = sim, n = w.w * w.h, W = w.w;
  for (let i = sim.tick % STRIPE; i < n; i += STRIPE) {
    const b = w.biome[i];
    if (w.flood[i]) { w.flood[i] = w.flood[i] > STRIPE ? w.flood[i] - STRIPE : 0; if (!w.flood[i]) { sim.touch(i); w.fert[i] = Math.min(100, w.fert[i] + 8); } }
    if (w.rad[i] && rng.chance(0.3)) w.rad[i]--;
    if (w.corr[i]) corruption(sim, i);
    if (isWater(b)) { growFish(w, i); continue; }
    const T = w.temp[i] + MONTH_TEMP[monthOf(sim.tick)] + sim.st.climate, dry = droughtAt(sim, i), def = BIOMES[b];
    if (w.traffic[i]) {
      const t = (w.traffic[i] = Math.floor(w.traffic[i] * 0.82));
      if (w.road[i] && t < 2 && rng.chance(0.12)) { w.road[i] = 0; sim.touch(i); }
    }
    if (w.crop[i] || w.bld[i]) continue;
    const g0 = w.grass[i] >> 5, t0 = w.trees[i] >> 5, r0 = w.berry[i] > 60;
    const bush = bushCap(w, i);
    if (dry) w.berry[i] = Math.max(0, w.berry[i] - 25); else if (T > 5 && w.berry[i] < bush) w.berry[i] = Math.min(bush, w.berry[i] + 16 + (w.fert[i] >> 3)); else if (w.berry[i] > bush) w.berry[i] = bush;
    const poison = w.rad[i] > 40 || w.corr[i] > 90;
    // Pasto: rebrota con calor, se agosta con sequía o frío.
    const gt = poison ? 0 : def.grass * (w.fert[i] + 30) / 115;
    if (dry || T < -4 || poison) w.grass[i] = Math.max(dry || poison ? 0 : gt * 0.25, w.grass[i] - (dry ? 26 : 12));
    else if (w.grass[i] < gt) w.grass[i] = Math.min(gt, w.grass[i] + 12 + (w.fert[i] >> 2));
    // Árboles: crecen despacio y se propagan a vecinos aptos.
    if (w.trees[i] && !w.road[i]) {
      if (poison || (dry && rng.chance(0.4))) w.trees[i] = Math.max(0, w.trees[i] - 14);
      else if (w.trees[i] < def.trees) w.trees[i] = Math.min(def.trees, w.trees[i] + 7);
      if (w.trees[i] > 120 && T > 3 && rng.chance(0.09)) {
        const x = (i % W) + rng.range(-1, 1), y = ((i / W) | 0) + rng.range(-1, 1);
        if (x >= 0 && y >= 0 && x < W && y < w.h) { const j = y * W + x; if (!w.trees[j] && BIOMES[w.biome[j]].trees > 60 && !w.crop[j] && !w.bld[j] && !w.road[j] && crowd(w, x, y) < 5) { w.trees[j] = 12; sim.touch(j); } }
      }
    }
    strainTile(sim, i, dry, !dry && rainAt(sim, i % W, (i / W) | 0), T > 4);
    if (w.fert[i] < def.fert * 0.8 && !poison && rng.chance(0.2)) w.fert[i]++;
    // Cambio climático persistente: el bioma migra si el clima real difiere del que lo formó.
    if (climatic(b) && rng.chance(0.02) && Math.abs(sim.st.climate) > 1.2) {
      const nb = climateBiome(w.temp[i] + sim.st.climate, w.moist[i]);
      if (nb !== w.base[i] && !poison) sim.setBiome(i, nb);
    } else if (b === B.WASTE && w.base[i] !== B.WASTE && !poison && rng.chance(0.05)) sim.setBiome(i, climateBiome(w.temp[i], w.moist[i]));
    if (w.grass[i] >> 5 !== g0 || w.trees[i] >> 5 !== t0 || w.berry[i] > 60 !== r0) sim.touch(i);
  }
}

/** La corrupción mata lo que cubre y se arrastra a los vecinos mientras conserve fuerza. */
function corruption(sim: Sim, i: number): void {
  const { w, rng } = sim, W = w.w;
  w.corr[i]--;
  if (w.corr[i] > 110 && rng.chance(0.3)) {
    const x = (i % W) + rng.range(-1, 1), y = ((i / W) | 0) + rng.range(-1, 1);
    if (x >= 0 && y >= 0 && x < W && y < w.h) { const j = y * W + x; if (w.corr[j] < w.corr[i] - 6 && !isDeepWater(w.biome[j])) { w.corr[j] = w.corr[i] - 6; sim.touch(j); } }
  }
  if (w.corr[i] > 90 && climatic(w.biome[i]) && w.biome[i] !== B.WASTE && rng.chance(0.25)) { sim.setBiome(i, B.WASTE); w.trees[i] = 0; w.crop[i] = 0; }
}

// ------------------------------------------------------------------ fuego
export function ignite(sim: Sim, i: number): boolean {
  const w = sim.w;
  if (w.fire[i] || isWater(w.biome[i]) || !walkable(w.biome[i])) return false;
  if (w.trees[i] < 30 && w.grass[i] < 60 && !w.crop[i] && !w.bld[i]) return false;
  w.fire[i] = 6 + (w.trees[i] >> 5); sim.st.fires.push(i); sim.touch(i);
  return true;
}
function fires(sim: Sim): void {
  const { w, rng } = sim, W = w.w, keep: number[] = [], list = sim.st.fires;
  sim.st.fires = keep;
  for (const i of list) {
    if (!w.fire[i]) continue;
    const x = i % W, y = (i / W) | 0, wet = rainAt(sim, x, y);
    w.fire[i]--;
    if (w.bld[i]) burnBuilding(sim, w.bld[i], 9);
    if (!wet) for (let k = 0; k < 2; k++) {
      const a = x + rng.range(-1, 1), b = y + rng.range(-1, 1); if (a < 0 || b < 0 || a >= W || b >= w.h) continue;
      const j = b * W + a, fuel = w.trees[j] / 255 * 0.32 + w.grass[j] / 255 * 0.05 + (w.bld[j] ? 0.12 : 0);
      if (rng.chance(fuel * (1.35 - w.moist[j] / 255) * (droughtAt(sim, j) ? 2 : 1))) ignite(sim, j);
    }
    sim.pgrid.near(x, y, 0, (p) => { if (!p.dead) hurt(sim, p, 7, 'fuego'); });
    sim.agrid.near(x, y, 0, (a) => { a.hp -= 7; });
    if (wet && rng.chance(0.4)) w.fire[i] = 0;
    if (!w.fire[i]) {
      if (w.trees[i] > 60) wear(sim, i, 26);
      w.trees[i] = 0; w.grass[i] = 0; w.berry[i] = 0; w.crop[i] = w.crop[i] ? 1 : 0; w.fert[i] = Math.min(100, w.fert[i] + 6);
    } else keep.push(i);
    sim.touch(i);
  }
}

// ------------------------------------------------------------------ tormentas
function storms(sim: Sim): void {
  const st = sim.st, { rng, w } = sim;
  if (!st.storms.length) return;
  for (const s of st.storms) {
    s.x += s.vx; s.y += s.vy;
    if (s.kind === 'tormenta' && rng.chance(0.012)) {
      const x = Math.round(s.x + rng.bell() * s.r), y = Math.round(s.y + rng.bell() * s.r);
      if (x >= 0 && y >= 0 && x < w.w && y < w.h) { sim.fx.push({ k: 'rayo', x, y }); if (rng.chance(0.35)) ignite(sim, sim.idx(x, y)); }
    }
    if (s.kind === 'tornado') {
      s.vx += rng.bell() * 0.12; s.vy += rng.bell() * 0.12;
      s.vx = Math.max(-0.7, Math.min(0.7, s.vx)); s.vy = Math.max(-0.7, Math.min(0.7, s.vy));
      const cx = Math.round(s.x), cy = Math.round(s.y);
      for (let dy = -s.r; dy <= s.r; dy++) for (let dx = -s.r; dx <= s.r; dx++) {
        const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= w.w || y >= w.h || dx * dx + dy * dy > s.r * s.r + 1) continue;
        const i = sim.idx(x, y);
        if (w.trees[i] && rng.chance(0.5)) { w.trees[i] = 0; sim.touch(i); }
        if (w.crop[i] > 1) { w.crop[i] = 1; sim.touch(i); }
        if (w.bld[i]) burnBuilding(sim, w.bld[i], 14, 'tornado');
      }
      breakOrnaments(sim, cx, cy, s.r, 0.3); sim.pgrid.near(cx, cy, s.r, (p) => { if (!p.dead) hurt(sim, p, 9, 'un tornado'); });
      sim.agrid.near(cx, cy, s.r, (a) => { a.hp -= 9; });
    }
  }
  st.storms = st.storms.filter((s) => s.until > sim.tick && s.x > -30 && s.y > -30 && s.x < w.w + 30 && s.y < w.h + 30);
}
