/**
 * Mide cuánta tropa sostiene cada ciudad y con qué: oficios, desocupados, comida, viajes y milisegundos. No cambia la simulación: sólo la mira.
 * Uso: npm run tropa -- semilla salida.json [años 120]   (con GUARDA=archivo deja la partida de veinte años antes del final; con SIGUE=archivo arranca de ahí)   |   npm run tropa -- --tabla título=archivo.json,otro.json título=…
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { TPY } from '../src/core/calendar';
import { hashSeed } from '../src/core/rng';
import { scout } from '../src/economy/expansion';
import { elder } from '../src/economy/jobs';
import { foodYears } from '../src/economy/labor';
import { musterOf } from '../src/military/muster';
import { ban, fit } from '../src/military/service';
import { fromText, toText } from '../src/persistence/serialize';
import { atWarAny } from '../src/politics/kingdom';
import { Sim } from '../src/sim/sim';
import { R } from '../src/sim/state';

const FOOD = ['agricultor', 'pescador', 'pastor', 'cazador'], RAW = ['leñador', 'minero'];
/** Una ciudad en el último mes, para el detalle. */
interface City { name: string; realm: string; adults: number; soldiers: number; guards: number; idle: number; food: number; years: number; call: number; war: boolean; cap: boolean; want: number; fed: number; pay: number; n: number }
interface Out { seed: string; years: number; ms: number; pop: number[]; births: number; causes: Record<string, number>; wars: number; warYears: number; open: number; hash: number; cities: City[]; share: Record<string, number>; sum: Record<string, number> }

function measure(seed: string, years: number): Out {
  const old = process.env.SIGUE; const sim = old ? fromText(readFileSync(old, 'utf8')) : Sim.create({ seed: hashSeed(seed), w: 192, h: 144, shape: 'continentes', land: 0.45, warmth: 0 });
  if (!old) for (const sp of [0, 1, 2, 3]) { const t = scout(sim, sp, sim.w.w >> 1, sim.w.h >> 1, 0, sim.w.w >> 1, 500); if (t) { sim.send({ k: 'gente', x: t.x, y: t.y, sp, n: 16 }); sim.flush(); for (let i = 0; i < 40; i++) sim.step(); } }
  const o: Out = { seed, years, ms: 0, pop: [], births: 0, causes: {}, wars: 0, warYears: 0, open: 0, hash: 0, cities: [], share: {}, sum: {} }, add = (k: string, n = 1) => { o.sum[k] = (o.sum[k] ?? 0) + n; }, from = Math.max(0, years - 20), med: number[] = []; let ms = 0;
  for (let y = 0; y < years; y++) {
    if (y === from && process.env.GUARDA) writeFileSync(process.env.GUARDA, toText(sim));
    for (let d = 0; d < TPY; d++) {
      const t0 = performance.now(); sim.step(); ms += performance.now() - t0; if (y < from || d % 30 !== 29) continue;
      // Promedio de los últimos veinte años: un solo día engaña, porque una guerra o una cosecha lo cambian todo.
      const sizes: number[] = [];
      for (const s of sim.livingSetts()) {
        const war = atWarAny(sim, s.kingdom), m = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p)); let sold = 0, able = 0; if (!m.length) continue; add('muestras'); sizes.push(m.length); add('comida', foodYears(s)); add('daGrano', s.prod[R.FOOD]); add('daMonte', s.prod[R.WOOD] + s.prod[R.STONE] + s.prod[R.CLAY] + s.prod[R.IRON] + s.prod[R.COAL] + s.prod[R.COPPER] + s.prod[R.TIN]);
        for (const p of m) {
          add('adultos'); if (fit(sim, p)) able++; if (elder(sim, p)) add('ancianos'); if (p.job === 'ninguno') { add('sinOficio'); if (!elder(sim, p) && !p.sick && !p.army && !p.exp && p.jail <= sim.tick) add('desocupados'); }
          if (FOOD.includes(p.job)) add('sustento'); if (RAW.includes(p.job)) add('materias'); if (p.job === 'agricultor') { add('agricultores'); add(!p.task ? 'agNada' : p.task.k !== 'trabajar' ? 'agOtra' : p.task.ph === 0 || p.task.ph === 2 ? 'agViaje' : 'agLabor'); }
          if (p.job === 'soldado') { sold++; add('soldados'); } if (p.job === 'guardia') add('guardias'); if ((p as { res?: number }).res) add('reservistas'); if (p.army) add('campana'); o.share[p.job] = (o.share[p.job] ?? 0) + 1;
        }
        add(war ? 'adGuerra' : 'adPaz', m.length); add(war ? 'solGuerra' : 'solPaz', sold); add('aptos', able); if (d % 120 === 89 && m.length >= 40 && m.length <= 60) { add('n50c'); add('campo50', ban(sim, sim.king(s.kingdom)!, s).n + sold); } if (m.length >= 40 && m.length <= 60) { add('n50'); add('sol50', sold); if (!war) { add('n50paz'); add('sol50paz', sold); } }
      }
      for (const k of sim.livingKings()) { const l = sim.livingSetts(k.id).map((s) => s.adults).sort((a, b) => b - a); add('reinos'); add('mayor', l[0] ?? 0); }
      sizes.sort((a, b) => a - b); if (sizes.length) med.push(sizes[sizes.length >> 1]);
    }
    if (y % 20 === 19) o.pop.push(sim.st.people.length);
  }
  o.ms = ms / years; o.births = sim.st.counters.births; o.causes = { ...sim.st.counters.byCause }; o.wars = sim.st.wars.length; o.open = sim.st.wars.filter((w) => !w.end).length; for (const w of sim.st.wars) o.warYears += ((w.end || sim.tick) - w.start) / TPY; o.sum.mediana = med.reduce((a, b) => a + b, 0) / Math.max(1, med.length); o.sum.pan = 0;
  for (const s of sim.livingSetts()) { const k = sim.king(s.kingdom)!, m = sim.mem(s.id).filter((p) => !p.dead && sim.adult(p)), n = (j: string[]) => m.filter((p) => j.includes(p.job)).length; o.sum.pan += s.stock[R.FOOD]; o.cities.push({ name: s.name, realm: k.base, adults: m.length, soldiers: n(['soldado']), guards: n(['guardia']), idle: m.filter((p) => p.job === 'ninguno' && !elder(sim, p) && !p.army).length, food: n(FOOD), years: foodYears(s), call: ban(sim, k, s).n, war: atWarAny(sim, k.id), cap: k.capital === s.id, ...(({ want, food, pay, n }) => ({ want, fed: food, pay, n }))(musterOf(sim, s, k, m.length, m.length)) }); }
  let h = 0; for (const p of sim.st.people) h = (Math.imul(h, 31) + p.id * 7 + p.x + p.y * 193) | 0; o.hash = h; return o;
}

const n1 = (v: number) => v.toFixed(1).replace('.', ','), pc = (a = 0, b = 0) => (b ? `${n1((a / b) * 100)} %` : '—');
/** Las mismas filas para cada tanda; con varias semillas, suma antes de dividir. */
function table(groups: [string, Out[]][]): string {
  const T = (l: Out[], k: string) => l.reduce((a, o) => a + (o.sum[k] ?? 0), 0), J = (l: Out[], j: string) => l.reduce((a, o) => a + (o.share[j] ?? 0), 0), avg = (l: Out[], f: (o: Out) => number) => l.reduce((a, o) => a + f(o), 0) / l.length, hunger = (o: Out) => Object.entries(o.causes).filter(([k]) => /hambre|inanici/.test(k)).reduce((a, [, n]) => a + n, 0);
  const rows: [string, (l: Out[]) => string][] = [
    ['Soldados por ciudad', (l) => n1(T(l, 'soldados') / T(l, 'muestras'))], ['Soldados, de los adultos', (l) => pc(T(l, 'soldados'), T(l, 'adultos'))], ['En paz', (l) => pc(T(l, 'solPaz'), T(l, 'adPaz'))], ['En guerra', (l) => pc(T(l, 'solGuerra'), T(l, 'adGuerra'))], ['Guardias', (l) => pc(T(l, 'guardias'), T(l, 'adultos'))],
    ['Ciudad de 40 a 60 adultos: soldados en paz', (l) => (T(l, 'n50paz') ? n1(T(l, 'sol50paz') / T(l, 'n50paz')) : '—')], ['La misma ciudad: soldados y vecinos que puede poner en el campo', (l) => (T(l, 'n50c') ? n1(T(l, 'campo50') / T(l, 'n50c')) : '—')], ['Reservistas, de los adultos', (l) => pc(T(l, 'reservistas'), T(l, 'adultos'))], ['Movilizables, de los aptos (al final)', (l) => { const c = l.flatMap((o) => o.cities), a = c.reduce((x, q) => x + q.adults, 0); return pc(c.reduce((x, q) => x + q.call + q.soldiers + q.guards, 0), a * (T(l, 'aptos') / T(l, 'adultos'))); }],
    ['Sin oficio, contando ancianos', (l) => pc(T(l, 'sinOficio'), T(l, 'adultos'))], ['Desocupados sanos', (l) => pc(T(l, 'desocupados'), T(l, 'adultos'))], ['Ancianos', (l) => pc(T(l, 'ancianos'), T(l, 'adultos'))], ['Agricultores', (l) => pc(T(l, 'agricultores'), T(l, 'adultos'))], ['Toda la comida', (l) => pc(T(l, 'sustento'), T(l, 'adultos'))], ['Leña y minería', (l) => pc(T(l, 'materias'), T(l, 'adultos'))],
    ['Talleres y obra', (l) => pc(['carpintero', 'herrero', 'artesano', 'cocinero', 'albañil'].reduce((a, j) => a + J(l, j), 0), T(l, 'adultos'))], ['Saber, culto, comercio y gobierno', (l) => pc(['comerciante', 'sacerdote', 'investigador', 'maestro', 'escriba', 'filósofo', 'jurista', 'médico', 'funcionario', 'juez', 'gobernante', 'hechicero'].reduce((a, j) => a + J(l, j), 0), T(l, 'adultos'))], ['Aventureros', (l) => pc(J(l, 'aventurero'), T(l, 'adultos'))],
    ['Tiempo de quien cultiva: labor, viaje, otra cosa, nada', (l) => ['agLabor', 'agViaje', 'agOtra', 'agNada'].map((k) => Math.round((T(l, k) / T(l, 'agricultores')) * 100)).join(' / ')], ['Comida al año por quien la produce', (l) => n1(T(l, 'daGrano') / T(l, 'sustento'))], ['Madera y piedra al año por quien las saca', (l) => n1(T(l, 'daMonte') / T(l, 'materias'))], ['Años de comida guardada', (l) => n1(T(l, 'comida') / T(l, 'muestras'))],
    ['Adultos en la ciudad mediana', (l) => n1(avg(l, (o) => o.sum.mediana))], ['Adultos en la mayor de cada reino', (l) => n1(T(l, 'mayor') / T(l, 'reinos'))], ['Ciudades al final', (l) => n1(avg(l, (o) => o.cities.length))], ['Población final', (l) => String(Math.round(avg(l, (o) => o.pop.at(-1) ?? 0)))],
    ['Muertes por hambre, de todas', (l) => pc(l.reduce((a, o) => a + hunger(o), 0), l.reduce((a, o) => a + Object.values(o.causes).reduce((x, n) => x + n, 0), 0))], ['Guerras y años que duran', (l) => `${n1(avg(l, (o) => o.wars))} y ${n1(l.reduce((a, o) => a + o.warYears, 0) / Math.max(1, l.reduce((a, o) => a + o.wars, 0)))}`], ['Milisegundos por año', (l) => String(Math.round(avg(l, (o) => o.ms)))],
  ];
  return `| | ${groups.map(([n]) => n).join(' | ')} |\n|---|${groups.map(() => '---').join('|')}|\n${rows.map(([n, f]) => `| ${n} | ${groups.map(([, l]) => f(l)).join(' | ')} |`).join('\n')}\n`;
}

const a = process.argv.slice(2).filter((q) => q !== '--');
if (a[0] === '--tabla') console.log(table(a.slice(1).map((q) => { const [n, f] = q.split('='); return [n, f.split(',').map((x) => JSON.parse(readFileSync(x, 'utf8')) as Out)]; })));
else writeFileSync(a[1], JSON.stringify(measure(a[0], +(a[2] ?? 120))));
