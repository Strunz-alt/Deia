/**
 * Cada clase contra cada clase, con el mismo gasto, en llano, en monte y en un paso angosto. No cambia nada: mide.
 *   node duelos.mjs terreno parte partes repeticiones salida.json     corre un pedazo
 *   node duelos.mjs --tabla a.json b.json …                           junta y muestra la matriz
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { cost } from '../src/military/classes';
import { DOCTRINES, ROLE } from '../src/military/tables';
import { arena, fight, type Host } from '../tests/arena';

const L = ['lanceros', 'pesada', 'ligera', 'hacheros', 'escuderos', 'espadachines', 'piqueros', 'hostigadores', 'honderos', 'cazadores', 'arqueros', 'ballesteros', 'cab_ligera', 'cab_pesada', 'cab_arquera', 'carros'], LAND = { llano: {}, monte: { wood: 140 }, paso: { pass: true } } as const, SHORT = (r: string) => ROLE[r].name.replace('Infantería', 'Inf.').replace('Caballería', 'Cab.').replace('Arqueros a caballo', 'Arq. a caballo').replace('Carros de guerra', 'Carros').replace('Arqueros cazadores', 'Cazadores');
const doc = (r: string) => [...DOCTRINES].sort((a, b) => (b.mix.find(([q]) => q === r)?.[1] ?? 0) - (a.mix.find(([q]) => q === r)?.[1] ?? 0))[0].id, host = (r: string): Host => r.includes('+') ? { ...host(r.split('+')[0]), roles: r.split('+'), n: Math.round(24 / r.split('+').reduce((n, q) => n + cost(ROLE[q]), 0)) } : ({ doc: doc(r), roles: [r], n: Math.round(24 / cost(ROLE[r])), kit: true, disc: 62, coh: 60, xp: 35 });
interface Out { land: string; cells: [string, string, number, number][] }
const args = process.argv.slice(2);
if (args[0] === '--tabla') {
  const files = args.slice(1).map((f) => JSON.parse(readFileSync(f, 'utf8')) as Out), all: Record<string, number[]> = {};
  for (const land of Object.keys(LAND)) {
    const M = new Map<string, number>(); for (const f of files) if (f.land === land) for (const [a, b, v] of f.cells) { M.set(`${a}|${b}`, v); M.set(`${b}|${a}`, 1 - v); } if (!M.size) continue; const l = L.filter((a) => L.some((b) => M.has(`${a}|${b}`)));
    console.log(`\n**${land[0].toUpperCase()}${land.slice(1)}.** De cada cien encuentros, cuántos gana la fila contra la columna.\n\n| | ${l.map(SHORT).join(' | ')} | Media |\n|---|${l.map(() => '---').join('|')}|---|`);
    for (const a of l) { const v = l.filter((b) => b !== a).map((b) => M.get(`${a}|${b}`)!).filter((q) => q !== undefined), m = v.reduce((p, q) => p + q, 0) / v.length; (all[a] ??= []).push(m, ...v); console.log(`| ${SHORT(a)} (${host(a).n}) | ${l.map((b) => (a === b ? '·' : Math.round((M.get(`${a}|${b}`) ?? NaN) * 100))).join(' | ')} | **${Math.round(m * 100)}** |`); }
  }
  const size = L.length; console.log(''); for (const a of L) { const q = all[a]; if (!q) continue; const means = q.filter((_, i) => i % size === 0), best = Math.max(...means), worst = Math.min(...means); if (worst > 0.62) console.log(`Siempre conviene: ${ROLE[a].name} (su peor suelo le da ${Math.round(worst * 100)}).`); if (best < 0.38) console.log(`No conviene nunca: ${ROLE[a].name} (su mejor suelo le da ${Math.round(best * 100)}).`); }
  process.exit(0);
}
if (args[0] === '--mezclas') {
  // Lo que importa en el juego: si a igual gasto una hueste combinada le gana a una de una sola clase.
  const P = [['lanceros+arqueros', 'lanceros'], ['lanceros+arqueros', 'arqueros'], ['pesada+arqueros', 'pesada'], ['lanceros+cab_ligera', 'lanceros'], ['pesada+cab_pesada', 'pesada'], ['lanceros+cab_ligera', 'arqueros'], ['escuderos+ballesteros', 'espadachines'], ['lanceros+arqueros+cab_ligera', 'pesada'], ['lanceros+arqueros', 'cab_pesada']];
  console.log('| Hueste combinada | Contra | Llano | Monte | Paso |\n|---|---|---|---|---|'); for (const [x, y] of P) console.log(`| ${x.split('+').map((r) => ROLE[r].name).join(' con ')} | ${ROLE[y].name} | ${Object.values(LAND).map((o) => { let v = 0; for (let r = 0; r < +args[1]; r++) { const sw = r % 2 === 1, w = fight(arena(300 + r, host(sw ? y : x), host(sw ? x : y), o)) * (sw ? -1 : 1); v += w > 0 ? 1 : w < 0 ? 0 : 0.5; } return Math.round((v / +args[1]) * 100); }).join(' | ')} |`); process.exit(0);
}
const [land, part, parts, reps, file] = args, out: Out = { land, cells: [] }; let n = 0;
for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { if (n++ % +parts !== +part) continue; let v = 0, lost = 0; for (let r = 0; r < +reps; r++) { const sw = r % 2 === 1, q = arena(300 + r, host(sw ? L[j] : L[i]), host(sw ? L[i] : L[j]), LAND[land as keyof typeof LAND]), w = fight(q) * (sw ? -1 : 1), X = sw ? q.b : q.a, Y = sw ? q.a : q.b, x = X.men.length / X.size0, y = Y.men.length / Y.size0; v += w > 0 ? 1 : w < 0 ? 0 : x > y + 0.1 ? 0.75 : y > x + 0.1 ? 0.25 : 0.5; lost += 1 - x; } out.cells.push([L[i], L[j], v / +reps, lost / +reps]); }
writeFileSync(file, JSON.stringify(out));
