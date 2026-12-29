import { VIEWS, moodOf } from '../faith/awe';
import { calling, creedYear, ritesYear, understand } from '../faith/creeds';
import { doctrineOf } from '../culture/defense';
import { pickCosmos } from '../culture/culture';
import { TPY } from '../core/calendar';
import { convert, fullName } from '../entities/life';
import { godName } from '../entities/names';
import { SPECIES } from '../entities/species';
import type { Sim } from '../sim/sim';
import { P, type Culture, type Person, type Religion, type Settlement } from '../sim/state';
import { B } from '../world/biomes';
import { coastal } from '../world/world';

/** Virtudes: cada una modifica algún sistema (ver usos de `.virtue`). */
export const VIRTUES: Record<string, string> = {
  paz: 'Sus reinos rara vez inician guerras.', guerra: 'Enardece a los ejércitos y justifica la conquista.', proselitismo: 'Sus sacerdotes convierten mucho más.',
  sabiduría: 'Los estudios rinden un 15 % más.', fecundidad: 'Las familias son más numerosas.',
};
/** Tabúes: 'cazar' impide la caza de sus fieles; 'mestizaje' y 'usura' pesan en la vida social y la fusión de credos. */
export const TABOOS: Record<string, string> = { cazar: 'Sus fieles no cazan: sólo capturan animales para el corral.', sincretismo: 'Jamás se funde con otros credos.', ninguno: 'Sin prohibiciones mayores.' };
const RITES = ['queman hierbas al amanecer', 'lavan los pies de los ancianos', 'marcan la frente con ceniza', 'entierran una semilla por cada muerto', 'velan en silencio la noche más larga', 'comparten pan sin sal', 'cantan los nombres de los fundadores'];
const CUSTOMS = ['tatuarse el linaje en el brazo', 'celebrar las bodas junto al agua', 'heredar las herramientas y no la casa', 'contar la historia del pueblo en cada deshielo', 'enterrar a los suyos mirando a la capital', 'poner nombre a cada árbol del poblado', 'dirimir pleitos en duelos de versos', 'pintar las puertas al nacer un hijo'];
const DRIFT = ['guerrera', 'mercantil', 'agraria', 'artesana', 'erudita', 'marinera', 'contemplativa'];

const setting = (sim: Sim, s: Settlement) => {
  const w = sim.w, b = w.biome[sim.idx(s.x, s.y)];
  return coastal(w, s.x, s.y, 6) ? 'la orilla del mar' : b === B.FOREST || b === B.TAIGA ? 'el corazón del bosque' : b === B.HILLS ? 'las colinas' : b === B.JUNGLE ? 'la espesura' : b === B.TUNDRA ? 'la llanura helada' : 'la llanura abierta';
};

/** Qué venera cada raza además de lo que venera cualquiera. */
const SACRED: Record<string, string[]> = {
  alto_elfo: ['las estrellas', 'la memoria'], drow: ['la noche', 'la seda y el secreto'], elfo_silvano: ['el bosque', 'la caza'], elfo_marino: ['las mareas', 'los faros'], goblin: ['la suerte', 'las cosas rotas'], mediano: ['el hogar', 'la buena mesa'], gnomo: ['el ingenio', 'los engranajes'], kobold: ['los dragones', 'los túneles'], ogro: ['la olla', 'la roca'],
  minotauro: ['el laberinto', 'el juramento'], centauro: ['el galope', 'el cielo abierto'], lagarto: ['el sol', 'el pantano'], arpia: ['el viento', 'los naufragios'], gnoll: ['la manada', 'la sangre'], satiro: ['el vino', 'la música'], ciclope: ['la fragua', 'el volcán'], gigante: ['el invierno', 'la montaña'], draconido: ['los dragones', 'el honor'], gargola: ['la piedra', 'la vigilia'], golem: ['el primer artesano', 'la palabra que despierta'], titan: ['el primer día', 'la montaña'],
  vampiro: ['la noche', 'el linaje'], esqueleto: ['el juramento', 'la tumba'], espectro: ['lo que quedó pendiente', 'la niebla'], liche: ['el saber prohibido', 'las estrellas'], driade: ['el bosque', 'la semilla'], hada: ['las estaciones', 'los sueños'], tiefling: ['el pacto', 'el abismo'], aasimar: ['la luz', 'la justicia'],
  licantropo: ['la manada', 'la luna llena'], felino: ['el sol', 'la sombra'], rata: ['los túneles', 'la suerte'], aviaro: ['el viento', 'el huevo primero'], tortuga: ['la paciencia', 'las mareas'], insectoide: ['la reina', 'el enjambre'], ursino: ['el invierno', 'la miel'], zorro: ['los caminos', 'el engaño'], sirenido: ['las mareas', 'el canto'], triton: ['las profundidades', 'las corrientes'], sahuagin: ['las profundidades', 'la sangre en el agua'], anfibio: ['la lluvia', 'el pantano'],
};
export function newCulture(sim: Sim, sp: number, parent: number, s: Settlement): Culture {
  const { rng } = sim, pa = parent ? sim.culture(parent) : undefined, pool = SPECIES[sp].values;
  let values = pa ? [...pa.values] : [rng.pick(pool)];
  if (pa) values[rng.int(values.length)] = rng.pick(DRIFT); else { const v = rng.pick(pool); if (!values.includes(v)) values.push(v); }
  values = [...new Set(values)];
  const f = sim.anyone(s.founder);
  const c: Culture = { id: (sim.st.cultures.at(-1)?.id ?? 0) + 1, name: `Pueblo de ${s.name}`, sp, parent, born: sim.tick, values, customs: [...new Set([rng.pick(CUSTOMS), rng.pick(CUSTOMS)])], myth: pa ? `Se apartaron del ${pa.name} y olvidaron parte de sus costumbres.` : `Cuentan que ${f ? fullName(f) : 'alguien sin nombre'} condujo a los primeros hasta ${setting(sim, s)} y allí mandó detenerse.`, lang: rng.int(1000), cosmos: pa && rng.chance(0.75) ? pa.cosmos : pickCosmos(sim, sp, s.x, s.y), ripe: pa ? Math.round(pa.ripe * 0.6) : 0, know: pa ? [...pa.know] : [], fort: { v: 50, way: 'murallas' } }; c.fort = doctrineOf(c, pa?.fort);
  sim.st.cultures.push(c); return c;
}

/** Nace un credo de la mano de un profeta; su mito nace de hechos que ocurrieron de verdad en la partida. */
export function foundReligion(sim: Sim, prophet: Person, s: Settlement, parent?: Religion): Religion {
  const { rng } = sim, domains = ['la cosecha', 'la muerte', 'el fuego', 'la tormenta', 'los antepasados', 'la luna'];
  if (coastal(sim.w, s.x, s.y, 8)) domains.push('el mar', 'el mar'); if (SPECIES[prophet.sp].name === 'Enano') domains.push('la montaña', 'la fragua'); if (SPECIES[prophet.sp].name === 'Elfo') domains.push('el bosque', 'las estrellas'); if (SPECIES[prophet.sp].name === 'Orco') domains.push('la sangre', 'la guerra'); domains.push(...(SACRED[SPECIES[prophet.sp].key] ?? []));
  const gods: Religion['gods'] = parent ? parent.gods.slice(0, 1 + rng.int(parent.gods.length)) : [], call = parent ? null : calling(sim, prophet, s); if (call) gods.push({ name: sim.st.god.name, domain: call.domain, me: true });
  const want = parent ? gods.length + (rng.chance(0.5) ? 1 : 0) : 1 + rng.int(3); while (gods.length < want) { const name = godName(rng), domain = rng.pick(domains); if (name !== sim.st.god.name) gods.push({ name, domain }); }
  const calamity = [...sim.st.events].reverse().find((e) => (e.type === 'catastrofe' || e.type === 'epidemia' || e.type === 'batalla') && e.x >= 0 && Math.hypot(e.x - s.x, e.y - s.y) < 40);
  const mine = gods.some((g) => g.me), view = mine ? understand(sim, prophet, s, parent) : undefined, main = gods[0], when = calamity ? `En el año ${Math.floor(calamity.t / TPY) + 1}` : '';
  const myth = call ? call.myth : parent && view && parent.view ? `${fullName(prophet)} predicó que en ${parent.name} habían entendido mal a ${sim.st.god.name}: no es ${VIEWS[parent.view].name}, es ${VIEWS[view].name}.` : parent ? `${fullName(prophet)} predicó que la fe de ${parent.gods[0].name} se había corrompido y que ${main.name} pedía volver al principio.`
    : calamity ? `${when} ${lower(calamity.s)} ${fullName(prophet)} afirmó que era la voz de ${main.name}, a quien pertenece ${main.domain}.` : `${fullName(prophet)} contó haber oído, en ${setting(sim, s)}, la voz de ${main.name}, a quien pertenece ${main.domain}.`;
  const ag = prophet.pers[P.AGR], virtue = parent && rng.chance(0.5) ? parent.virtue : ag > 66 ? 'guerra' : ag < 34 ? 'paz' : rng.pick(['proselitismo', 'sabiduría', 'fecundidad']);
  const pre = rng.pick(['Culto de', 'Fe de', 'Senda de', 'Hijos de', 'Orden de']), nm = parent ? `${main.name} ${rng.pick(['Renovado', 'el Puro', 'del Alba', 'el Oculto'])}` : main.name;
  const r: Religion = { id: (sim.st.religions.at(-1)?.id ?? 0) + 1, name: `${pre} ${nm}`, parent: parent?.id ?? 0, born: sim.tick, dead: 0, founder: prophet.id, gods, virtue, taboo: rng.pick(['cazar', 'sincretismo', 'ninguno']), rite: rng.pick(RITES), festival: rng.int(12), myth, color: sim.st.religions.length, followers: 1, peak: 1 }; if (view) r.view = view;
  sim.st.religions.push(r); prophet.fame += 32; convert(sim, prophet, r.id); prophet.job = 'sacerdote'; if (!prophet.title) prophet.title = prophet.sex ? 'Profeta' : 'Profetisa'; sim.bio(prophet, `Fundó ${r.name}.`);
  const m = sim.mem(s.id); for (const p of m) if (!p.dead && (parent ? p.religion === parent.id : !p.religion) && rng.chance(parent ? 0.4 : 0.35)) convert(sim, p, r.id);
  sim.log('religion', parent ? `Cisma en ${parent.name}: ${fullName(prophet)} funda ${r.name} en ${s.name}.` : `${fullName(prophet)} predica en ${s.name} y funda ${r.name}.`, parent ? 4 : 3, { set: s.id, who: [prophet.id], th: `f${parent?.id ?? r.id}` });
  return r;
}
const lower = (t: string) => t[0].toLowerCase() + t.slice(1);

/** Revisión anual de credos y culturas: nacimientos, cismas, fusiones, desapariciones y deriva cultural. */
export function beliefsYear(sim: Sim): void {
  const st = sim.st, { rng } = sim, count = new Map<number, number>();
  for (const p of st.people) if (p.religion) count.set(p.religion, (count.get(p.religion) ?? 0) + 1);
  for (const r of st.religions) {
    if (r.dead) continue; r.followers = count.get(r.id) ?? 0; r.peak = Math.max(r.peak, r.followers);
    if (!r.followers) { r.dead = sim.tick; sim.log('religion', `${r.name} pierde a su último fiel.`, r.peak > 60 ? 4 : 2, { th: `f${r.id}` }); }
  }
  ritesYear(sim);
  for (const s of sim.livingSetts()) {
    const m = sim.mem(s.id).filter((p) => !p.dead); if (m.length < 14) continue;
    const pious = () => m.filter((p) => sim.adult(p) && p.pers[P.PIE] > 62 && !p.army && sim.king(s.kingdom)?.ruler !== p.id).sort((a, b) => b.pers[P.PIE] - a.pers[P.PIE] || a.id - b.id)[0];
    const none = m.filter((p) => !p.religion).length;
    const mood = moodOf(m), share = mood.n / m.length;
    if (!s.religion && none > m.length * 0.6 && m.length > 22 && rng.chance(share > 0.25 ? 0.4 : 0.09)) { const p = pious(); if (p) foundReligion(sim, p, s); continue; }
    const r = s.religion ? sim.religion(s.religion) : undefined;
    if (r && r.followers > 130 && sim.king(s.kingdom)?.religion === r.id && s.id !== sim.king(s.kingdom)?.capital && rng.chance(0.0045 * Math.min(3, r.followers / 200))) { const p = pious(); if (p) foundReligion(sim, p, s, r); continue; }
    if (r && share > 0.2 && creedYear(sim, s, r, mood, pious())) continue;
    // Sincretismo: dos credos parejos y tolerantes que conviven terminan por fundirse.
    if (r && r.taboo !== 'sincretismo' && rng.chance(0.012)) {
      const c = new Map<number, number>(); for (const p of m) if (p.religion && p.religion !== r.id) c.set(p.religion, (c.get(p.religion) ?? 0) + 1);
      for (const [id, n] of c) { const o = sim.religion(id)!; if (n > m.length * 0.28 && o.taboo !== 'sincretismo' && o.followers < r.followers * 1.2 && !o.dead) { const add = r.gods.length < 5 && !r.gods.some((g) => g.name === o.gods[0].name); if (add) { r.gods.push({ ...o.gods[0] }); if (o.gods[0].me) r.view = o.view; } for (const p of m) if (p.religion === id) convert(sim, p, r.id); sim.log('religion', `En ${s.name}, los fieles de ${o.name} se funden con ${r.name}${add ? `, que incorpora a ${o.gods[0].name} entre sus dioses` : ''}.`, 3, { set: s.id }); break; } }
    }
    // Deriva cultural: el aislamiento y la independencia engendran pueblos nuevos.
    const k = sim.king(s.kingdom)!, old = sim.tick - s.founded > TPY * 70, cap = sim.sett(k.capital);
    if (old && s.culture && sim.culture(s.culture) && sim.tick - sim.culture(s.culture)!.born > TPY * 70 && ((s.id === k.capital && k.culture === s.culture && sim.st.settlements.some((o) => !o.dead && o.kingdom !== k.id && o.culture === s.culture)) || (cap && Math.hypot(cap.x - s.x, cap.y - s.y) > 42)) && rng.chance(0.012)) {
      const c = newCulture(sim, s.sp, s.culture, s); for (const p of m) if (p.sp === s.sp && rng.chance(0.85)) p.culture = c.id; s.culture = c.id;
      sim.log('cultura', `Las costumbres de ${s.name} ya no se parecen a las de sus mayores: nace el ${c.name}.`, 3, { set: s.id });
    }
  }
}
