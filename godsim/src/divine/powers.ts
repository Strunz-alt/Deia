import { remember } from '../mind/memory';
import { breakOrnaments } from '../culture/ornaments';
import { blast } from '../siege/walls';
import { scorch } from '../siege/machines';
import { maxLife } from '../entities/body';
import { TPY } from '../core/calendar';
import { burnBuilding } from '../economy/buildings';
import { fullName, g, hurt, kill, startEpidemic, infect } from '../entities/life';
import { SPECIES } from '../entities/species';
import type { Sim } from '../sim/sim';
import { P, type Person } from '../sim/state';
import { disc, reconcile } from '../sim/commands';
import { climatic, B, SEA_LEVEL, isDeepWater, isSalt, isWater, walkable } from '../world/biomes';
import { ORE } from '../world/world';
import { ignite, startDrought } from '../world/environment';

export type PowerId = 'rayo' | 'fuego' | 'lluvia' | 'sequia' | 'tornado' | 'terremoto' | 'tsunami' | 'inundacion' | 'meteorito' | 'volcan' | 'plaga' | 'radiacion' | 'corrupcion' | 'bendicion' | 'curacion' | 'inmortalidad' | 'maldicion' | 'resurreccion' | 'purificar' | 'bomba' | 'atomica' | 'acido' | 'lava' | 'fuerza' | 'vacio' | 'locura' | 'cordura';
export interface PowerDef { id: PowerId; name: string; kind: 'desastre' | 'don'; radius: number; desc: string }
export const POWERS: PowerDef[] = [
  { id: 'rayo', name: 'Rayo', kind: 'desastre', radius: 1, desc: 'Fulmina un punto y puede iniciar un incendio.' },
  { id: 'fuego', name: 'Incendio', kind: 'desastre', radius: 2, desc: 'Prende la vegetación; se propaga según humedad y viento seco.' },
  { id: 'tornado', name: 'Tornado', kind: 'desastre', radius: 2, desc: 'Vaga durante semanas arrancando casas, árboles y cosechas.' },
  { id: 'terremoto', name: 'Terremoto', kind: 'desastre', radius: 10, desc: 'Derrumba edificios y altera el relieve.' },
  { id: 'tsunami', name: 'Tsunami', kind: 'desastre', radius: 16, desc: 'El mar cubre las costas bajas cercanas durante meses.' },
  { id: 'inundacion', name: 'Inundación', kind: 'desastre', radius: 7, desc: 'Anega tierras llanas; al retirarse deja limo fértil.' },
  { id: 'sequia', name: 'Sequía', kind: 'desastre', radius: 18, desc: 'Dos a cuatro años sin pasto ni cosechas.' },
  { id: 'meteorito', name: 'Meteorito', kind: 'desastre', radius: 6, desc: 'Abre un cráter, incendia los alrededores y deja hierro.' },
  { id: 'volcan', name: 'Erupción', kind: 'desastre', radius: 5, desc: 'Levanta un volcán. La lava se enfría y deja suelo fértil.' },
  { id: 'plaga', name: 'Plaga', kind: 'desastre', radius: 4, desc: 'Una enfermedad nueva que viaja con migrantes y caravanas.' },
  { id: 'radiacion', name: 'Radiación', kind: 'desastre', radius: 6, desc: 'Contamina el suelo por generaciones: enferma y esteriliza.' },
  { id: 'corrupcion', name: 'Corrupción', kind: 'desastre', radius: 4, desc: 'Se arrastra sola, seca la tierra y vuelve violenta a la gente.' },
  { id: 'maldicion', name: 'Maldición', kind: 'desastre', radius: 0, desc: 'Marca a una persona: vida breve y desdichada.' },
  { id: 'locura', name: 'Locura', kind: 'desastre', radius: 0, desc: 'Una persona pierde la razón y ataca a quien tenga cerca.' },
  { id: 'acido', name: 'Lluvia ácida', kind: 'desastre', radius: 5, desc: 'Corroe casas, campos y bosques, y quema a los seres vivos.' },
  { id: 'lava', name: 'Lava', kind: 'desastre', radius: 1, desc: 'Derrama roca fundida. Al enfriarse deja suelo fértil.' },
  { id: 'fuerza', name: 'Empujón', kind: 'desastre', radius: 5, desc: 'Una onda lanza lejos a personas y animales.' },
  { id: 'bomba', name: 'Bomba', kind: 'desastre', radius: 3, desc: 'Vuela casas, murallas y gente en un radio corto.' },
  { id: 'atomica', name: 'Bomba atómica', kind: 'desastre', radius: 11, desc: 'Borra una ciudad y deja radiación por generaciones.' },
  { id: 'vacio', name: 'Vacío', kind: 'desastre', radius: 2, desc: 'Quita toda vida del lugar sin tocar nada más.' },
  { id: 'cordura', name: 'Cordura', kind: 'don', radius: 4, desc: 'Cura la locura y las maldiciones.' },
  { id: 'lluvia', name: 'Lluvia', kind: 'don', radius: 10, desc: 'Apaga incendios, rompe sequías y hace crecer los campos.' },
  { id: 'bendicion', name: 'Bendición', kind: 'don', radius: 3, desc: 'Fortalece a las personas alcanzadas y fertiliza el suelo.' },
  { id: 'curacion', name: 'Curación', kind: 'don', radius: 5, desc: 'Sana heridas, hambre y enfermedades.' },
  { id: 'purificar', name: 'Purificación', kind: 'don', radius: 6, desc: 'Limpia radiación y corrupción.' },
  { id: 'inmortalidad', name: 'Inmortalidad', kind: 'don', radius: 0, desc: 'Una persona deja de envejecer y no puede morir.' },
  { id: 'resurreccion', name: 'Resurrección', kind: 'don', radius: 4, desc: 'Devuelve a la vida a quien murió más recientemente en la zona.' },
];

/** Probabilidad de que cada desastre derribe los adornos que alcanza. */
const WRECK: Partial<Record<PowerId, number>> = { terremoto: 0.5, tsunami: 0.7, meteorito: 1, volcan: 1, lava: 1, bomba: 0.9, atomica: 1 };
const DEATH: Partial<Record<PowerId, string>> = { rayo: 'un rayo', terremoto: 'un terremoto', meteorito: 'un meteorito', volcan: 'una erupción', tsunami: 'un tsunami' };

/** La persona viva más cercana al punto elegido. */
export function pickPerson(sim: Sim, x: number, y: number, r = 2): Person | undefined {
  let b: Person | undefined, bd = 99; sim.pgrid.near(x, y, r, (p, d) => { if (!p.dead && d < bd) { bd = d; b = p; } }); return b;
}

export function castPower(sim: Sim, id: PowerId, x: number, y: number, r: number, target?: number): void {
  const { w, rng } = sim, before = sim.st.counters.deaths;
  const folk = (rad: number, fn: (p: Person, d: number) => void) => { const l: [Person, number][] = []; sim.pgrid.near(x, y, rad, (p, d) => { if (!p.dead) l.push([p, d]); }); for (const [p, d] of l) fn(p, d); };
  const beasts = (rad: number, dmg: number) => sim.agrid.near(x, y, rad, (a) => { a.hp -= dmg; });
  const cause = DEATH[id] ?? '', near = sim.livingSetts().filter((s) => Math.hypot(s.x - x, s.y - y) <= r + 8).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  /** Registra el desastre con sus víctimas reales. */
  const report = (name: string, imp: number) => { folk(r + 3, (p) => { remember(sim, p, 'desastre', { s: cause || 'una desgracia que cayó del cielo' }); }); const n = sim.st.counters.deaths - before; if (near || n) sim.log('catastrofe', `${name}${near ? ` cerca de ${near.name}` : ''}${n ? `: ${n} ${n === 1 ? 'muerto' : 'muertos'}` : ', sin víctimas inmediatas'}.`, Math.min(5, imp + (n > 12 ? 1 : 0)), { x, y, set: near?.id }); };
  if (WRECK[id]) breakOrnaments(sim, x, y, r, WRECK[id]);
  const one = () => (target ? sim.person(target) : undefined) ?? pickPerson(sim, x, y, 3);
  switch (id) {
    case 'rayo': sim.fx.push({ k: 'rayo', x, y }); folk(1, (p, d) => hurt(sim, p, d ? 45 : 200, cause)); beasts(1, 90); scorch(sim, x, y, 1, 90, 'le cae un rayo'); ignite(sim, sim.idx(x, y)); if (w.bld[sim.idx(x, y)]) burnBuilding(sim, w.bld[sim.idx(x, y)], 60); report('Un rayo cae', 1); break;
    case 'fuego': scorch(sim, x, y, r, 60, 'arde con la tierra'); disc(sim, x, y, r, (i) => ignite(sim, i)); report('Arde la tierra', 2); break;
    case 'lluvia':
      sim.st.storms.push({ id: sim.id(), kind: 'lluvia', x, y, vx: rng.float(-0.06, 0.06), vy: rng.float(-0.06, 0.06), r, until: sim.tick + 45 }); sim.st.droughts = sim.st.droughts.filter((d) => Math.hypot(d.x - x, d.y - y) > d.r + 2);
      disc(sim, x, y, r, (i) => { if (w.fire[i]) w.fire[i] = 1; if (!isWater(w.biome[i])) w.grass[i] = Math.min(255, w.grass[i] + 25); }); break;
    case 'sequia': startDrought(sim, x, y, r, TPY * (2 + rng.int(3))); break;
    case 'tornado': sim.st.storms.push({ id: sim.id(), kind: 'tornado', x, y, vx: rng.float(-0.4, 0.4), vy: rng.float(-0.4, 0.4), r: 2, until: sim.tick + 70 + rng.int(60) }); if (near) sim.log('catastrofe', `Un tornado se forma cerca de ${near.name}.`, 2, { x, y, set: near.id }); break;
    case 'terremoto':
      sim.fx.push({ k: 'temblor', x, y, r }); disc(sim, x, y, r, (i, d) => {
        if (w.bld[i] && rng.chance(0.85 - d / r * 0.5)) burnBuilding(sim, w.bld[i], 40 + rng.int(140), 'terremoto');
        if (rng.chance(0.07) && !isWater(w.biome[i])) { const e = w.elev[i] + rng.range(-16, 18); w.elev[i] = Math.max(SEA_LEVEL + 2, Math.min(250, e)); if (w.biome[i] >= B.HILLS || w.elev[i] >= 168) { if (w.elev[i] >= 192) sim.setBiome(i, w.elev[i] >= 222 ? B.PEAK : B.MOUNTAIN); else if (w.elev[i] >= 168) sim.setBiome(i, B.HILLS); } }
        reconcile(sim, i);
      });
      for (const s of sim.livingSetts()) if (Math.hypot(s.x - x, s.y - y) < r) s.walls *= 0.4; blast(sim, x, y, r, 260);
      folk(r, (p, d) => { if (rng.chance(0.3 * (1 - d / (r + 4)))) hurt(sim, p, 30 + rng.int(100), cause); }); sim.invalidateRegions(); report('La tierra tiembla', 3); break;
    case 'tsunami': case 'inundacion': {
      if (id === 'tsunami') { let sea = false; disc(sim, x, y, 5, (i) => { if (isSalt(w.biome[i])) sea = true; }); if (!sea) return; }
      sim.fx.push({ k: 'ola', x, y, r }); const limit = id === 'tsunami' ? SEA_LEVEL + 22 : 165;
      disc(sim, x, y, r, (i, d) => { if (isDeepWater(w.biome[i]) || w.elev[i] > limit - d * 0.6) return; w.flood[i] = 120 + rng.int(100); w.trees[i] >>= 1; if (w.crop[i]) w.crop[i] = 1; w.fire[i] = 0; if (w.bld[i]) burnBuilding(sim, w.bld[i], id === 'tsunami' ? 45 + rng.int(120) : 25 + rng.int(40), 'agua'); sim.touch(i); });
      folk(r, (p) => { if (w.flood[sim.idx(p.x, p.y)] && rng.chance(id === 'tsunami' ? 0.4 : 0.1)) hurt(sim, p, 40 + rng.int(90), cause || 'ahogamiento'); }); sim.agrid.near(x, y, r, (a) => { if (w.flood[sim.idx(a.x, a.y)] && rng.chance(0.4)) a.hp -= 70; });
      report(id === 'tsunami' ? 'El mar se levanta y cubre la costa' : 'Las aguas desbordan', 3); break;
    }
    case 'meteorito':
      sim.fx.push({ k: 'explosion', x, y, r });
      disc(sim, x, y, r, (i, d) => {
        if (w.bld[i]) burnBuilding(sim, w.bld[i], 400 * (1 - d / (r + 1)) + 30, 'impacto');
        if (d < r * 0.45 && !isWater(w.biome[i])) { w.elev[i] = Math.max(SEA_LEVEL + 3, w.elev[i] - 25); w.trees[i] = 0; w.grass[i] = 0; sim.setBiome(i, B.WASTE); if (rng.chance(0.4)) { w.ore[i] = ORE.IRON; w.oreN[i] = 120 + rng.int(130); } } else if (d < r && rng.chance(0.6)) ignite(sim, i);
        reconcile(sim, i);
      });
      blast(sim, x, y, r, 1500); scorch(sim, x, y, r + 1, 500, 'le cae encima un meteorito'); folk(r, (p, d) => hurt(sim, p, 260 * (1 - d / (r + 1.5)), cause)); beasts(r, 120); sim.invalidateRegions(); report('Un meteorito se estrella', 4); break;
    case 'volcan': {
      sim.fx.push({ k: 'explosion', x, y, r });
      disc(sim, x, y, r, (i, d) => {
        if (d < 1) { w.elev[i] = 238; sim.setBiome(i, B.VOLCANO); }
        else if (d < 2.2) { w.elev[i] = Math.max(w.elev[i], 205); sim.setBiome(i, B.MOUNTAIN); }
        else if (rng.chance(0.75 - d / r * 0.45)) { if (isSalt(w.biome[i])) w.elev[i] = SEA_LEVEL + 20; w.elev[i] = Math.max(w.elev[i], 170); if (w.bld[i]) burnBuilding(sim, w.bld[i], 999, 'lava'); sim.setBiome(i, B.LAVA); sim.st.lava.push({ i, t: sim.tick + 50 + rng.int(220) }); }
        else ignite(sim, i);
        reconcile(sim, i);
      });
      folk(r, (p, d) => hurt(sim, p, 180 * (1 - d / (r + 2)), cause)); beasts(r, 100); sim.invalidateRegions(); report('La tierra se abre y nace un volcán', 4); break;
    }
    case 'plaga': { const s = near && Math.hypot(near.x - x, near.y - y) < near.radius + 3 ? near : undefined; if (s) startEpidemic(sim, s, 0.22 + rng.next() * 0.3); else { const p = one(); const ps = p && sim.sett(p.set); if (p && ps) { startEpidemic(sim, ps); infect(sim, p, ps.plague); } } break; }
    case 'radiacion': sim.fx.push({ k: 'explosion', x, y, r: r - 2 }); disc(sim, x, y, r, (i, d) => { w.rad[i] = Math.max(w.rad[i], 230 * (1 - d / (r + 2))); sim.touch(i); }); report('Una luz verdosa envenena el suelo', 3); break;
    case 'corrupcion': disc(sim, x, y, r, (i, d) => { if (!isDeepWater(w.biome[i])) { w.corr[i] = Math.max(w.corr[i], 200 * (1 - d / (r + 4))); sim.touch(i); } }); report('Una mancha oscura brota de la tierra', 3); break;
    case 'locura': { const p = one(); if (!p || p.traits.includes('loco')) return; p.traits.push('loco'); p.pers[P.AGR] = 100; p.loyal = 0; sim.fx.push({ k: 'golpe', x: p.x, y: p.y }); sim.bio(p, 'Perdió la razón de un día para el otro.'); break; }
    case 'cordura': sim.fx.push({ k: 'milagro', x, y, r }); folk(r, (p) => { if (!p.traits.includes('loco') && !p.traits.includes('maldito')) return; if (p.traits.includes('loco')) p.pers[P.AGR] = 45; p.traits = p.traits.filter((t) => t !== 'loco' && t !== 'maldito'); sim.bio(p, 'Recobró la paz que había perdido.'); }); break;
    case 'acido': sim.st.storms.push({ id: sim.id(), kind: 'lluvia', x, y, vx: 0, vy: 0, r, until: sim.tick + 6 }); disc(sim, x, y, r, (i, d) => { if (isWater(w.biome[i]) || !rng.chance(1.1 - d / (r + 2))) return; w.trees[i] = 0; w.grass[i] = 0; w.crop[i] = 0; w.berry[i] = 0; w.road[i] = 0; w.fert[i] = Math.max(0, w.fert[i] - 45); if (w.bld[i]) burnBuilding(sim, w.bld[i], 60 + rng.int(90), 'ácido'); if (climatic(w.biome[i]) && rng.chance(0.4)) sim.setBiome(i, B.WASTE); reconcile(sim, i); }); folk(r, (p) => hurt(sim, p, 20 + rng.int(50), 'lluvia ácida')); beasts(r, 40); report('Cae una lluvia que quema la tierra', 3); break;
    case 'lava': disc(sim, x, y, r, (i) => { if (isDeepWater(w.biome[i])) { w.elev[i] = SEA_LEVEL + 12; } if (w.bld[i]) burnBuilding(sim, w.bld[i], 999, 'lava'); sim.setBiome(i, B.LAVA); sim.st.lava.push({ i, t: sim.tick + 50 + rng.int(160) }); reconcile(sim, i); }); folk(r, (p) => hurt(sim, p, 90, 'lava')); beasts(r, 90); sim.invalidateRegions(); report('La tierra vomita lava', 2); break;
    case 'fuerza': { sim.fx.push({ k: 'temblor', x, y, r }); const fly = (q: { x: number; y: number }, d: number) => { const a = d ? Math.atan2(q.y - y, q.x - x) : rng.next() * 6.283, n = r - d + 3; for (let k = n; k > 0; k -= 0.5) { const u = Math.round(q.x + Math.cos(a) * k), v = Math.round(q.y + Math.sin(a) * k); if (u >= 0 && v >= 0 && u < w.w && v < w.h && (walkable(w.biome[sim.idx(u, v)]) || isDeepWater(w.biome[sim.idx(u, v)]))) { q.x = u; q.y = v; return; } } }; folk(r, (p, d) => { fly(p, d); p.path = null; hurt(sim, p, 6 + rng.int(14), 'una caída'); }); const l: [{ x: number; y: number }, number][] = []; sim.agrid.near(x, y, r, (a, d) => { l.push([a, d]); }); for (const [a, d] of l) fly(a, d); break; }
    case 'bomba': case 'atomica': {
      const big = id === 'atomica', why = big ? 'una bomba atómica' : 'una bomba'; sim.fx.push({ k: 'explosion', x, y, r, t: big ? 'hongo' : undefined });
      disc(sim, x, y, r, (i, d) => { const f = 1 - d / (r + 1.5); if (w.bld[i]) burnBuilding(sim, w.bld[i], (big ? 900 : 320) * f + 20, 'explosión'); if (!isWater(w.biome[i])) { if (rng.chance(f)) { w.trees[i] = 0; w.grass[i] = 0; w.crop[i] = 0; w.road[i] = 0; } if (big && d < r * 0.5) sim.setBiome(i, B.WASTE); if (rng.chance(big ? 0.35 : 0.2)) ignite(sim, i); } if (big) w.rad[i] = Math.max(w.rad[i], 220 * f); reconcile(sim, i); });
      for (const s of sim.livingSetts()) if (Math.hypot(s.x - x, s.y - y) < r + 3) s.walls *= big ? 0.1 : 0.7; blast(sim, x, y, r, big ? 3000 : 700); scorch(sim, x, y, r + 1, big ? 900 : 260, 'vuela en una explosión'); folk(r, (p, d) => hurt(sim, p, (big ? 420 : 190) * (1 - d / (r + 2)), why)); beasts(r, big ? 300 : 90); report(big ? 'Un sol cae sobre la tierra' : 'Estalla una bomba', big ? 4 : 2); break;
    }
    case 'vacio': folk(r, (p) => kill(sim, p, 'el vacío')); sim.agrid.near(x, y, r, (a) => { a.hp = 0; }); report('Un silencio se traga toda vida', 2); break;
    case 'purificar': disc(sim, x, y, r, (i) => { w.rad[i] = 0; w.corr[i] = 0; sim.touch(i); }); sim.fx.push({ k: 'milagro', x, y, r }); break;
    case 'bendicion': sim.fx.push({ k: 'milagro', x, y, r }); disc(sim, x, y, r, (i) => { if (walkable(w.biome[i])) w.fert[i] = Math.min(100, w.fert[i] + 10); }); folk(r, (p) => { if (p.traits.includes('bendito')) return; p.traits = [...p.traits.filter((t) => t !== 'maldito'), 'bendito']; p.happy = Math.min(100, p.happy + 25); p.fame += 6; sim.bio(p, 'Recibió una bendición del cielo.'); }); break;
    case 'curacion': sim.fx.push({ k: 'milagro', x, y, r }); folk(r, (p) => { if (p.sick || p.hp < 70) { sim.bio(p, 'Sanó de manera milagrosa.'); remember(sim, p, 'milagro', { s: 'sanó sin que nadie supiera cómo' }); } if (p.sick) { p.immune.push(p.sick); p.sick = 0; } p.hp = maxLife(p); p.hunger = 0; p.thirst = 0; }); break;
    case 'inmortalidad': { const p = one(); if (!p || p.traits.includes('inmortal')) return; p.traits.push('inmortal'); p.fame += 40; sim.fx.push({ k: 'milagro', x: p.x, y: p.y, r: 2 }); sim.bio(p, 'Dejó de envejecer: la muerte ya no puede alcanzarle.'); sim.log('milagro', `${fullName(p)} recibe el don de la inmortalidad.`, 3, { x: p.x, y: p.y, who: [p.id], set: p.set }); break; }
    case 'maldicion': { const p = one(); if (!p || p.traits.includes('maldito')) return; p.traits = [...p.traits.filter((t) => t !== 'bendito' && t !== 'inmortal'), 'maldito']; p.happy = 5; sim.fx.push({ k: 'golpe', x: p.x, y: p.y }); sim.bio(p, 'Una maldición cayó sobre su sombra.'); break; }
    case 'resurreccion': {
      let b: Person | undefined; for (const p of sim.st.graves) if (Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) <= Math.max(4, r) && (!b || p.dead > b.dead)) b = p; if (target) b = sim.graves.get(target) ?? b; if (!b) return;
      const d = SPECIES[b.sp], years = Math.round((sim.tick - b.dead) / TPY), aged = (b.dead - b.born) / TPY;
      sim.st.graves = sim.st.graves.filter((p) => p !== b); sim.graves.delete(b.id);
      b.born = sim.tick - Math.round(Math.min(aged, d.life * 0.55) * TPY); b.dead = 0; b.cause = ''; b.hp = d.hp; b.hunger = b.thirst = 0; b.sick = 0; b.army = b.exp = 0; b.home = 0; b.job = 'ninguno'; b.title = ''; b.fame += 45; b.task = null; b.path = null; b.preg = 0;
      const s = sim.sett(b.set) ?? near; b.set = s?.id ?? 0; if (!walkable(w.biome[sim.idx(b.x, b.y)])) { b.x = x; b.y = y; }
      const sp = sim.person(b.spouse); if (sp && !sp.spouse) sp.spouse = b.id; else b.spouse = 0;
      sim.st.people.push(b); sim.people.set(b.id, b); sim.fx.push({ k: 'milagro', x: b.x, y: b.y, r: 2 });
      sim.bio(b, `Volvió de entre los muertos${years > 0 ? ` tras ${years} años` : ''}.`); sim.log('milagro', `${fullName(b)} vuelve de entre ${g(b, 'los muertos', 'los muertos')}${years > 0 ? ` después de ${years} años` : ''}.`, 5, { x: b.x, y: b.y, who: [b.id], set: b.set }); break;
    }
  }
}
export { kill };
