/** Busca culturas de la misma raza casi idénticas y razas casi iguales en sus números. No cambia nada: `npx vite-node scripts/parecidas.ts`. */
import { PEOPLES, WAYS_OF_LIFE, type People } from '../src/culture/peoples';
import { ARMS } from '../src/entities/arsenal';
import { SPECIES, type SpeciesDef } from '../src/entities/races';

const same = (a: string[], b: string[]): boolean => [...a].sort().join() === [...b].sort().join(), arm = (id: string) => ARMS.find((a) => a.id === id);
/** Cada punto que se compara, con lo que tiene cada una. */
const POINTS: [string, (a: People, b: People) => boolean][] = [
  ['gobierno', (a, b) => a.gov === b.gov], ['leyes', (a, b) => same(a.laws, b.laws)], ['oficios', (a, b) => same(Object.keys(a.gift), Object.keys(b.gift))],
  ['armas', (a, b) => a.arm === b.arm || (!!arm(a.arm) && arm(a.arm)!.fam === arm(b.arm)?.fam)], ['defensa', (a, b) => a.fort[1] === b.fort[1] && Math.abs(a.fort[0] - b.fort[0]) < 15], ['casa', (a, b) => a.style.form === b.style.form],
];
const pairs: [number, People, People, string[]][] = []; for (let i = 0; i < PEOPLES.length; i++) for (let j = i + 1; j < PEOPLES.length; j++) { const a = PEOPLES[i], b = PEOPLES[j]; if (a.race !== b.race) continue; const eq = POINTS.filter(([, f]) => f(a, b)).map(([n]) => n); pairs.push([eq.length, a, b, eq]); }
pairs.sort((a, b) => b[0] - a[0]); const n = (k: number) => pairs.filter((p) => p[0] === k).length;
console.log(`${PEOPLES.length} culturas, ${pairs.length} pares de la misma raza. Coinciden en 6 puntos: ${n(6)}, en 5: ${n(5)}, en 4: ${n(4)}, en 3: ${n(3)}, en 2: ${n(2)}, en 1: ${n(1)}, en ninguno: ${n(0)}.\n`);
for (const [k, a, b, eq] of pairs) if (k >= 3) console.log(`| ${SPECIES.find((s) => s.key === a.race)!.plural} | ${a.name} | ${b.name} | ${k} | ${eq.join(', ')} | ${POINTS.map(([q]) => q).filter((q) => !eq.includes(q)).join(', ') || 'nada'} |`);
const ways = new Map<string, People[]>(); for (const p of PEOPLES) ways.set(p.way, [...(ways.get(p.way) ?? []), p]);
console.log('\n' + [...ways].sort((a, b) => b[1].length - a[1].length).map(([w, l]) => `${WAYS_OF_LIFE[w]} ${l.length}`).join(', '));

/** Lo que una raza cambia en el juego, llevado a la misma escala. */
const NUM: ((s: SpeciesDef) => number)[] = [(s) => Math.log(s.life) * 1.2, (s) => Math.log(s.fertility * 3) * 1.5, (s) => s.speed * 3, (s) => Math.log(s.hp) * 1.5, (s) => Math.log(s.str) * 1.5, (s) => s.climb * 1.5, (s) => Math.log(s.size) * 2, (s) => s.eat, (s) => (s.tmin + s.tmax) / 40, (s) => s.ill * 0.6, (s) => +s.fly * 2, (s) => +s.swim * 2, (s) => s.gift * 4];
const dist = (a: SpeciesDef, b: SpeciesDef): number => Math.sqrt(NUM.reduce((t, f) => t + (f(a) - f(b)) ** 2, 0) + (a.breed === b.breed ? 0 : 6) + (a.food === b.food ? 0 : 0.8) + a.skill.reduce((t, v, i) => t + ((v - b.skill[i]) / 14) ** 2, 0) + a.likes.filter((x) => !b.likes.includes(x)).length * 0.04);
const near = SPECIES.map((a) => SPECIES.filter((b) => b !== a).map((b): [number, SpeciesDef] => [dist(a, b), b]).sort((x, y) => x[0] - y[0])); console.log('\nLa raza más parecida a cada una (distancia, menos es más igual):');
for (const i of SPECIES.map((_, k) => k).sort((x, y) => near[x][0][0] - near[y][0][0])) console.log(`${near[i][0][0].toFixed(2)} ${SPECIES[i].plural} ~ ${near[i][0][1].plural}, ${near[i][1][1].plural}`);

const TEN = process.argv.includes('--diez') ? ['humano', 'elfo', 'enano', 'orco', 'centauro', 'aviaro', 'triton', 'insectoide', 'golem', 'esqueleto'].map((k) => SPECIES.find((s) => s.key === k)!) : [];
if (TEN.length) { console.log('\nEntre las diez destacadas, de más parecidas a menos:'); const l: [number, string][] = []; for (let i = 0; i < TEN.length; i++) for (let j = i + 1; j < TEN.length; j++) l.push([dist(TEN[i], TEN[j]), `${TEN[i].plural} ~ ${TEN[j].plural}`]); for (const [d, t] of l.sort((a, b) => a[0] - b[0]).slice(0, 8)) console.log(`${d.toFixed(2)} ${t}`); for (const s of TEN) console.log(`${s.plural}: ${PEOPLES.filter((p) => p.race === s.key).map((p) => `${p.id} (${p.name}; ${WAYS_OF_LIFE[p.way]}; ${p.style.form}; ${p.fort[1]})`).join(' / ')}`); }
