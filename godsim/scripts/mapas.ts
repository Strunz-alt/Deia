/**
 * Lámina de mapas y mediciones: `npm run mapas -- [semillas] [tamaño] [carpeta]`.
 * Genera varias semillas de cada forma, escribe lamina.html (mapas y tabla) y avisa, con código de salida 1, si alguno no cumple las metas.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { GROUND } from '../src/render/palette';
import { cradles } from '../src/sim/genesis';
import { Sim } from '../src/sim/sim';
import { B, BIOMES } from '../src/world/biomes';
import { GOAL, measure, type MapStats } from '../src/world/measure';
import { nearestFresh, type WorldData } from '../src/world/world';
import { SHAPES, type Shape } from '../src/world/worldgen';

const [N = '20', size = '192x144', out = 'docs/mapas', show = '4'] = process.argv.slice(2).filter((a) => a !== '--'), [W, H] = size.split('x').map(Number);
const crc = (() => { const t = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }); return (b: Buffer) => { let c = 0xffffffff; for (const v of b) c = t[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; })();
const chunk = (type: string, d: Buffer) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length, 0); o.write(type, 4, 'latin1'); d.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + d.length)), 8 + d.length); return o; };
/** Dibuja el mapa con los colores planos del juego, `z` píxeles por casilla. */
export function png(w: WorldData, z = 2): Buffer {
  const raw = Buffer.alloc((w.w * z * 3 + 1) * w.h * z); let o = 0;
  for (let y = 0; y < w.h * z; y++) { raw[o++] = 0; for (let x = 0; x < w.w * z; x++) { const v = parseInt(GROUND[w.biome[((y / z) | 0) * w.w + ((x / z) | 0)]][0].slice(1), 16); raw[o++] = v >> 16; raw[o++] = (v >> 8) & 255; raw[o++] = v & 255; } }
  const h = Buffer.alloc(13); h.writeUInt32BE(w.w * z, 0); h.writeUInt32BE(w.h * z, 4); h[8] = 8; h[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const avg = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), mid = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1] ?? 0, one = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ','), pct = (v: number) => one(v * 100) + ' %';
/** Qué meta no cumple un mapa. */
function faults(s: MapStats, shape: Shape, dry: number, homes: number): string[] {
  const f: string[] = [], area = (W * H) / (192 * 144), big = Math.max(1, area);
  if (s.lakes.some((q) => q < GOAL.lake)) f.push(`${s.lakes.filter((q) => q < GOAL.lake).length} lagos chicos`); if (s.one) f.push(`${s.one} aguas de una casilla`); if (s.inland >= GOAL.inland * big) f.push(`${s.inland} aguas interiores`);
  if (s.crumbs >= GOAL.crumbs) f.push(`${pct(s.crumbs)} de la tierra en manchas chicas`); if (s.islets) f.push(`${s.islets} islotes`); if (s.rivers.length < Math.min(3, 3 * area) || s.rivers.length > 9 * big) f.push(`${s.rivers.length} ríos`); if (s.lost) f.push(`${s.lost} ríos que no llegan`); if (s.kinds.length < GOAL.kinds) f.push(`${s.kinds.length} biomas`);
  if (Math.abs(s.land - 0.45) > 0.02) f.push(`tierra ${pct(s.land)}`); if (s.masses[0] < (shape === 'archipielago' ? 500 : 2500) * area) f.push(`masa mayor de ${s.masses[0]}`); if (homes < 6) f.push(`sólo ${homes} cunas`); if (dry) f.push(`${dry} cunas sin agua cerca`); return f;
}
mkdirSync(out, { recursive: true }); const rows: string[] = [], figs: string[] = [], notes: string[] = [], md: string[] = []; let bad = 0;
for (const [shape, name] of Object.entries(SHAPES) as [Shape, string][]) {
  const all: MapStats[] = [], ms: number[] = []; let fail = 0, pics = '';
  for (let k = 0; k < +N; k++) {
    const seed = 1000 + k * 37, t0 = performance.now(), sim = Sim.create({ seed, w: W, h: H, shape, land: 0.45, warmth: 0 }); ms.push(performance.now() - t0); const s = measure(sim.w); all.push(s);
    const c = cradles(sim, [0, 1, 2, 3, 4, 5]), dry = c.filter((q) => nearestFresh(sim.w, q.x, q.y, 9) < 0).length, f = faults(s, shape, dry, c.length); if (f.length) { fail++; bad++; notes.push(`${name}, semilla ${seed}: ${f.join(', ')}`); }
    if (k < +show) pics += `<figure><img src="data:image/png;base64,${png(sim.w).toString('base64')}"><figcaption>${seed} · tierra ${pct(s.land)} · lagos ${s.lakes.length} · ríos ${s.rivers.length} · biomas ${s.kinds.length}</figcaption></figure>`;
  }
  const cell = (f: (s: MapStats) => number) => one(avg(all.map(f))), pat = (b: number) => { const l = all.flatMap((s) => s.patches[b] ?? []); return `${one(l.length / all.length)} (${mid(l)})`; };
  const v: [string, string][] = [['Tierra', pct(avg(all.map((s) => s.land)))], ['Aguas separadas', cell((s) => s.waters)], ['de 12 o menos', cell((s) => s.tiny)], ['de una', cell((s) => s.one)], ['Aguas interiores', cell((s) => s.inland)], ['Ríos que llegan', cell((s) => s.rivers.length)], ['Masas', cell((s) => s.masses.length)], ['Mayor masa', cell((s) => s.masses[0])], ['Islotes de 5 o menos', cell((s) => s.islets)], ['Tierra en manchas chicas', pct(avg(all.map((s) => s.crumbs)))], ['Biomas con 1 % o más', cell((s) => s.kinds.length)], ['Llanura: manchas (mediana)', pat(B.PLAINS)], ['Bosque', pat(B.FOREST)], ['Colinas', pat(B.HILLS)], ['Montaña', pat(B.MOUNTAIN)], ['Playa', pat(B.BEACH)], ['Costa rocosa', pat(B.CLIFF)], ['Tierra con agua dulce a 9 pasos', pct(avg(all.map((s) => s.fresh)))], ['Milisegundos', one(avg(ms))], ['Mapas que no cumplen', `${fail} de ${N}`]];
  if (!rows.length) { md.push(`| Forma | ${v.map(([k]) => k).join(' | ')} |`, `|---|${v.map(() => '---').join('|')}|`); rows.push(`<tr><th>Forma</th>${v.map(([k]) => `<th>${k}</th>`).join('')}</tr>`); }
  md.push(`| ${name} | ${v.map(([, q]) => q).join(' | ')} |`); rows.push(`<tr><th>${name}</th>${v.map(([, q]) => `<td>${q}</td>`).join('')}</tr>`); figs.push(`<h2>${name}</h2><div class="r">${pics}</div>`);
  const sh: Record<number, number> = {}; for (const s of all) for (const [b, q] of Object.entries(s.share)) sh[+b] = (sh[+b] ?? 0) + q / all.length; console.log(`${name.padEnd(13)} ${v.map(([k, q]) => `${k}: ${q}`).join(' · ')}\n  ${Object.entries(sh).sort((a, b) => b[1] - a[1]).map(([b, q]) => `${BIOMES[+b].name} ${pct(q)}`).join(', ')}`);
}
writeFileSync(`${out}/lamina.html`, `<!doctype html><meta charset="utf-8"><title>Lámina de mapas</title><style>body{font:14px/1.4 system-ui,sans-serif;margin:16px;background:#f4f4f2;color:#222}h1{font-size:20px}h2{font-size:16px;margin:14px 0 6px}.r{display:flex;flex-wrap:wrap;gap:10px}figure{margin:0}img{display:block;image-rendering:pixelated}figcaption{font-size:12px;margin-top:3px}table{border-collapse:collapse;font-size:11px;margin-top:16px}td,th{border:1px solid #ccc;padding:3px 5px;text-align:left}</style><h1>${N} semillas por forma, ${W}×${H}, tierra pedida 45 %</h1>${figs.join('')}<table>${rows.join('')}</table>`);
writeFileSync(`${out}/medicion.md`, `# Medición de mapas\n\n${N} semillas por forma, ${W}×${H}, tierra pedida 45 %. Generado con \`npm run mapas\`.\n\n${md.join('\n')}\n\n${notes.length ? `## No cumplen\n\n${notes.map((q) => `- ${q}`).join('\n')}\n` : 'Todos cumplen las metas.\n'}`);
console.log(notes.length ? `\nNO CUMPLEN ${bad}:\n${notes.slice(0, 12).join('\n')}` : '\nTodos cumplen.'); if (bad) process.exitCode = 1;
