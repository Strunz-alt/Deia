import { aweRows } from './faith';
import { personLore } from './lore';
import { CLANS } from '../entities/races';
import { raceBody } from './race';
import { dateText, yearOf } from '../core/calendar';
import { accuracy, crit, evade, guardOf, pauseOf, power, resistMagic, sta } from '../combat/duel';
import { AT, ATTRS, AURAS, PSY, TRAITS, ZONES, attr, attrBase, frailty, gait, loadMax, loadOf, maxLife, mobility, grip, offhand, out, pain, psy, wits, woundText } from '../entities/body';
import { ARMORS, ARMS } from '../entities/gear';
import { pieces } from '../entities/kit';
import { fullName, relLabel } from '../entities/life';
import { SKS, armSkill, cap as roof, levelName, sk } from '../entities/practice';
import { SPECIES } from '../entities/species';
import { INST_NAMES } from '../law/catalog';
import { CRIMES } from '../law/crime';
import { civName } from '../law/legal';
import { SCHOOL, mageName } from '../magic/spells';
import { partyOf } from '../myth/parties';
import { charisma } from '../politics/kingdom';
import type { Sim } from '../sim/sim';
import { RES, SKILLS, type Person } from '../sim/state';
import { armPic, cultLink, suitPic } from './culture';
import { command } from './legion';
import { kinBox } from './society';
import { feeling, goalBox, implantBox, lastBig, memoryBox } from './mind';
import { told } from '../mind/memory';
import { cityPosts } from '../law/city';
import { more, part, placeIn, toPart, type Part, type Places } from './fold';
import { scholarBox } from './legalhist';
import { careerBox, itemsBox } from './guilds';
import { armsRows, estate, legalStatus } from './law';
import { workLife } from './town';
import { bar, esc, row, sec, tile, tiles } from './html';
import { ico, portrait } from './icons';
import { starRows } from './stars';
import { doing, hero, kingLink, partyCard, relg, settLink, who } from './inspector';

/** Ficha de una persona en cinco solapas con secciones plegables. Todo sale del estado: lo que se puede calcular, se calcula acá y no se guarda. */
export type PersonTab = 'resumen' | 'persona' | 'vinculos' | 'historia' | 'bienes';
export const PTABS: [PersonTab, string, string][] = [['resumen', 'Resumen', 'persona'], ['persona', 'Persona', 'cara'], ['vinculos', 'Vínculos', 'amistad'], ['historia', 'Historia', 'cronica'], ['bienes', 'Armas y bienes', 'espada']];
/** Secciones de cada solapa, en el orden en que se leen. Las que no tienen nada que decir de alguien no aparecen en su ficha. */
export const PARTS: Record<PersonTab, readonly string[]> = {
  resumen: ['quien', 'necesidades', 'ahora', 'quiere', 'ultimo'], persona: ['caracter', 'rasgos', 'habilidades', 'atributos', 'aspecto', 'raza'], vinculos: ['familia', 'trato', 'lugares', 'reputacion', 'ley', 'linaje', 'dios'],
  historia: ['logros', 'recuerdos', 'biografia', 'obra'], bienes: ['combate', 'mando', 'lleva', 'tiene'],
};
/** Las catorce solapas de antes y dónde quedó cada una. */
export const PLACES: Places<PersonTab> = {
  identidad: ['resumen', 'quien'], aspecto: ['persona', 'aspecto'], atributos: ['persona', 'atributos'], caracter: ['persona', 'caracter'], habilidades: ['persona', 'habilidades'], combate: ['bienes', 'combate'], mando: ['bienes', 'mando'],
  inventario: ['bienes', 'lleva'], vinculos: ['vinculos', 'familia'], memoria: ['historia', 'recuerdos'], historia: ['historia', 'biografia'], necesidades: ['resumen', 'necesidades'], organizaciones: ['vinculos', 'lugares'], reputacion: ['vinculos', 'reputacion'],
};
export const place = (id: string): readonly [PersonTab, string] => placeIn(PLACES, PARTS, id, 'resumen');
/** Cómo se está mirando la ficha: con el menú Intervenir abierto, o en modo básico, que despliega sólo lo primero. */
export interface SheetView { menu?: boolean; brief?: boolean }
const pct = (v: number) => `${Math.round(v * 100)} %`, dec = (v: number, n = 1) => v.toFixed(n).replace('.', ','), mute = (s: string) => `<p class="mute">${s}</p>`, Cap = (s: string) => s[0].toUpperCase() + s.slice(1), g = (p: Person, m: string, f: string) => (p.sex ? m : f);
const hint = (v: string, n: string) => `${v} <span class="mute">${n}</span>`;
export const SKINS = [['trigueña', 'dorada', 'morena', 'clara'], ['marfil', 'arena', 'bronce', 'pálida'], ['rubicunda', 'cobriza', 'tostada', 'clara'], ['verde musgo', 'verde oscuro', 'verde claro', 'verde parda']];
export const HAIRS = [['castaño', 'cobrizo', 'negro', 'rubio'], ['rubio pálido', 'ceniza', 'caoba', 'plateado'], ['rojizo', 'castaño', 'gris', 'cobre'], ['negro', 'pardo', 'negro', 'rojo oscuro']];
const EYES = ['pardos', 'negros', 'verdes', 'grises', 'miel', 'azules'];
export const lookOf = (p: Person): number => (p.look ?? p.id >> 2) & 3;
/** Apodo: el que le pusieron o el que se ganó. */
export function nickOf(p: Person): string { if (p.nick) return p.nick; if (p.fame < 25) return ''; const t = p.traits.find((q) => ({ 'fortachón': 1, 'ágil': 1, intimidante: 1, sanador: 1, valiente: 1, genio: 1, 'carismático': 1 })[q]); return t ? { 'fortachón': g(p, 'el Fuerte', 'la Fuerte'), 'ágil': g(p, 'el Veloz', 'la Veloz'), intimidante: g(p, 'el Temido', 'la Temida'), sanador: 'Manos de Bálsamo', valiente: g(p, 'el Valiente', 'la Valiente'), genio: g(p, 'el Sabio', 'la Sabia'), 'carismático': g(p, 'el Amado', 'la Amada') }[t]! : p.kills >= 5 ? 'Filo de ' + p.fam : ''; }
/** Tono de las razas nuevas: cada una tiene los suyos y se ven en el retrato. */
export const COAT = ['el más común de su raza', 'el segundo tono de su raza', 'el tercer tono de su raza', 'el tono más raro de su raza'];
const tall = (p: Person): number => [[163, 176], [170, 181], [128, 137], [172, 188]][p.sp]?.[p.sex] ?? Math.round(165 * SPECIES[p.sp].size + p.sex * 9);
/** Peso para su altura: los forzudos son macizos; las aves y los espectros, casi nada. */
const heft = (sp: number): number => { const d = SPECIES[sp]; return d.food === 'piedra' ? 62 : d.key === 'espectro' ? 1 : (15 + d.str * 0.75) * (d.fly ? 0.6 : 1) * Math.max(0.8, d.size); };
const height = (sim: Sim, p: Person): number => { const d = tall(p), grown = Math.min(1, 0.42 + (sim.age(p) / SPECIES[p.sp].adult) * 0.58); return Math.round((d + ((attrBase(p, AT.CON) + attrBase(p, AT.FUE)) / 2 - 50) * 0.22 + ((p.id * 37) % 17) - 8) * grown); };
const weight = (sim: Sim, p: Person): number => { const h = height(sim, p) / 100, bmi = ([22, 20, 29, 27][p.sp] ?? heft(p.sp)) + (attrBase(p, AT.FUE) - 50) * 0.08 - Math.max(0, p.hunger - 60) * 0.06; return Math.round(bmi * h * h); };
const build = (p: Person): string => { const f = attrBase(p, AT.FUE), c = attrBase(p, AT.CON); return f > 66 && c > 60 ? 'maciza' : f > 60 ? 'musculosa' : c < 36 ? 'menuda' : attrBase(p, AT.DES) > 62 ? 'fibrosa' : 'mediana'; };

function tabHead(tab: PersonTab): string { return `<nav class="ptabs five" aria-label="Ficha">${PTABS.map(([id, n, i]) => `<button data-act="ptab" data-id="${id}" aria-pressed="${id === tab}">${ico(i)}<span>${n}</span></button>`).join('')}</nav>`; }
/** Lo que se le puede hacer: poderes sobre su cuerpo y su casa, y lo que se le puede meter en la cabeza. */
function interveneHtml(sim: Sim, p: Person): string {
  const mind = implantBox(sim, p); return `<div class="inter"><div class="acts"><button data-act="arm" data-id="mudar" data-n="${p.id}">${ico('mudar')}Mudar</button><button data-act="arm" data-id="casar" data-n="${p.id}">${ico('casar')}Casar</button><button data-act="heal">${ico('curacion')}Curar</button><button data-act="immortal">${ico('inmortalidad')}Volver inmortal</button><button data-act="curse">${ico('maldicion')}Maldecir</button></div>${mind ? `<h4>Su memoria y sus metas</h4><div class="minds">${mind}</div>` : ''}</div>`;
}
export function personSheet(sim: Sim, p: Person, tab: PersonTab, view: SheetView = {}): string {
  const age = Math.floor(sim.age(p)), nick = nickOf(p), playing = sim.st.player?.id === p.id && !sim.st.player.auto, first = PARTS[tab][0];
  const l = TAB[tab](sim, p).filter((q) => q.body).map((q, i) => part({ ...q, open: view.brief ? q.id === first || i === 0 : q.open }));
  return `${hero(portrait(sim, p, 'face xl'), `${p.title ? esc(p.title) + ', ' : ''}${esc(SPECIES[p.sp].name)}, ${g(p, 'varón', 'mujer')}`, esc(fullName(p)) + (nick ? `, <i>${esc(nick)}</i>` : ''), p.dead ? `Murió en el año ${yearOf(p.dead)}, a los ${age} años: ${esc(p.cause)}.` : `${age} años. ${out(sim, p) ? 'Está sin sentido.' : `Ahora ${esc(doing(sim, p))}.`}`)}
  ${p.dead ? `<div class="acts"><button data-act="revive">${ico('resurreccion')}Resucitar</button></div>` : `<div class="acts top">${playing ? '' : `<button class="go" data-play="tomar:${p.id}">${ico('jugar')}Jugar</button>`}<button data-act="follow">${ico('seguir')}Seguir</button><button data-act="inter" aria-expanded="${!!view.menu}">${ico('bendicion')}Intervenir</button></div>${view.menu ? interveneHtml(sim, p) : ''}${bar('Salud', (p.hp / maxLife(p)) * 100, 100, p.hp < maxLife(p) * 0.4)}`}
  ${tabHead(tab)}<div class="psheet cols">${l.join('') || mute('Todavía no hay nada para contar.')}</div>`;
}

// ------------------------------------------------------------------ lo que dice cada sección
type Body = (sim: Sim, p: Person) => string;
/** Los rasgos de carácter que más se apartan de lo común, en palabras. */
const bent = (p: Person, n: number): string[] => PSY.map((d) => [d, psy(p, d.id)] as const).sort((a, b) => Math.abs(b[1] - 50) - Math.abs(a[1] - 50)).slice(0, n).map(([d, v]) => `${v >= 50 ? 'mucha' : 'poca'} ${d.name.toLowerCase()}`);
const bestSk = (p: Person, n: number) => SKS.map((d) => [d, sk(p, d.id)] as const).sort((a, b) => b[1] - a[1]).slice(0, n);
const who1: Body = (sim, p) => {
  const born = p.bio.find((b) => /^Nac/.test(b.s)), [top] = bestSk(p, 1), marks = [...p.traits.slice(0, 3).map((t) => esc(t)), ...bent(p, 1), top[1] >= 45 ? `${levelName(top[1]).toLowerCase()} en ${top[0].name.toLowerCase()}` : ''].filter(Boolean);
  return `<dl>${row('Se distingue por', `${marks.join(', ')}. ${toPart('caracter', 'Cómo es')}`)}${row('Nacimiento', `${yearOf(p.born) > 0 ? `año ${yearOf(p.born)}` : `${1 - yearOf(p.born)} años antes de que empiece la crónica`}${born ? `. ${esc(born.s)}` : ''}`)}${row('Raza', `${esc(SPECIES[p.sp].name)}, ${CLANS[SPECIES[p.sp].clan].toLowerCase()}. ${toPart('raza', 'Su cuerpo')}`)}${row('Cultura', cultLink(sim, p.culture))}${row('Lengua', p.culture ? `la de ${esc(sim.culture(p.culture)?.name ?? '')}` : 'sin lengua propia')}${row('Nacionalidad', kingLink(sim.kingOf(p)))}${row('Residencia', settLink(sim, p.set))}${row('Religión', relg(sim, p.religion))}${row('Ubicación', `${p.x}, ${p.y}`)}</dl>`;
};
/** Necesidades: cada renglón con su medida y si aprieta. */
function needs(sim: Sim, p: Person): { name: string; html: string; bad: boolean }[] {
  const w = sim.w, i = sim.idx(p.x, p.y), t = w.temp[i] + sim.st.climate, s = sim.sett(p.set), danger = p.fight?.foe ? 90 : s && sim.tick - s.alarm < 20 ? 60 : p.army ? 55 : 8, love = p.spouse ? 85 : p.rel.some((r) => r.v > 60) ? 55 : 20, soc = Math.min(100, p.rel.filter((r) => r.v > 15).length * 18), stress = Math.min(100, Math.max(0, pain(p) * 0.6 + danger * 0.4 + Math.max(0, p.hunger - 50) * 0.5 + (50 - p.happy) * 0.5));
  const m = (name: string, v: number, bad: boolean) => ({ name: name.toLowerCase(), html: bar(name, v, 100, bad), bad }), r = (name: string, short: string, v: string, bad: boolean) => ({ name: short, html: row(name, bad ? `<b class="warn">${v}</b>` : v), bad }), ill = p.sick ? sim.st.diseases.find((q) => q.id === p.sick)?.name : '';
  return [m('Hambre', Math.min(100, p.hunger), p.hunger > 70), m('Sed', Math.min(100, p.thirst), p.thirst > 80), m('Cansancio', 100 - p.energy, p.energy < 20), m('Dolor', pain(p), pain(p) > 40), ...(p.sick ? [r('Enfermedad', 'enfermedad', esc(ill), true)] : []), m('Ánimo', p.happy, p.happy < 30), m('Tensión', stress, stress > 60), m('Lealtad', p.loyal, p.loyal < 30), m('Compañía', soc, soc < 20), m('Afecto', love, love < 30),
    r('Temperatura', 'frío', `${Math.round(t)} grados${t < 4 && p.cloth <= 0 ? ': pasa frío' : ''}`, t < 4 && p.cloth <= 0), r('Seguridad', 'peligro', danger > 80 ? 'en pelea' : danger > 50 ? 'en riesgo' : 'a salvo', danger > 80), r('Techo', 'casa', p.home ? 'tiene casa' : 'sin casa', !p.home)];
}
const need1: Body = (sim, p) => { if (p.dead) return ''; const l = needs(sim, p), bad = l.filter((q) => q.bad), ok = l.filter((q) => !q.bad), put = (q: typeof l) => q.map((x) => x.html).join(''); return `${put(bad) || mute('Nada le aprieta ahora.')}${more('necesidades-resto', bad.length ? `Lo demás está bien (${ok.length})` : `Ver las ${ok.length}`, put(ok))}`; };
const needNote = (sim: Sim, p: Person): string => { if (p.dead) return ''; const n = needs(sim, p).filter((q) => q.bad).map((q) => q.name); return n.length ? n.join(', ') : 'nada le aprieta'; };
const last1: Body = (sim, p) => { const m = lastBig(p), b = p.bio.at(-1); if (!m && !b) return ''; const old = !m || (b && b.t > m.t); return `<p>${old ? esc(b!.s) : esc(told(m, true))}${old ? '' : ` <span class="mute">${feeling(m)[0].toUpperCase() + feeling(m).slice(1)}.</span>`}</p><p class="mute">${dateText(old ? b!.t : m.t)}. ${toPart(old ? 'historia' : 'memoria', old ? 'Toda su biografía' : 'Todos sus recuerdos')}</p>`; };
const look1: Body = (sim, p) => { const l = lookOf(p), hurt = p.body?.w ?? [], scars = hurt.filter((w) => !w.lost && w.sev <= 0), lost = hurt.filter((w) => w.lost); return `<div class="bigface">${portrait(sim, p, 'face xxl')}</div><dl>${row('Altura', `${dec(height(sim, p) / 100, 2)} m`)}${row('Peso', `${weight(sim, p)} kg`)}${row('Complexión', build(p))}${row('Piel', SKINS[p.sp]?.[l] ?? COAT[l])}${row('Cabello', frailty(sim, p) > 0.1 ? 'encanecido' : HAIRS[p.sp]?.[l] ?? 'como la piel, de su raza')}${row('Ojos', EYES[p.id % EYES.length])}${row('Miembros', lost.length ? lost.map((w) => woundText(w).toLowerCase()).join(', ') : 'completos')}${scars.length ? row('Cicatrices', scars.map((w) => `${woundText(w)} <span class="mute">${esc(w.by)}</span>`).join('<br>')) : ''}${p.ink?.length ? row('Tatuajes', p.ink.map(esc).join(', ')) : ''}</dl>${mute('Piel, cabello y ropa se ven en el mapa. La ropa sale del oficio y del reino.')}`; };
const attr1: Body = (sim, p) => { const old = frailty(sim, p); return `${ATTRS.map((a, i) => { const v = attr(sim, p, i), b = attrBase(p, i); return `${bar(a.name, v)}<p class="does">${Cap(a.does)}.${b - v > 3 ? ` <b>Su nivel sano y joven es ${Math.round(b)}.</b>` : ''}</p>`; }).join('')}${old > 0 ? mute(`La edad le quita un ${pct(old)} de fuerza, destreza y constitución.`) : ''}`; };
const attrNote = (sim: Sim, p: Person): string => ATTRS.map((a, i) => [a.name, attr(sim, p, i)] as const).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([n, v]) => `${n.toLowerCase()} ${Math.round(v)}`).join(', ');
const char1: Body = (_, p) => { const l = PSY.map((d) => [d, psy(p, d.id)] as const).sort((a, b) => Math.abs(b[1] - 50) - Math.abs(a[1] - 50)), put = (q: typeof l) => q.map(([d, v]) => `${bar(d.name, v)}<p class="does">${Cap(d.does)}.</p>`).join(''); return `${put(l.slice(0, 3))}${more('caracter-resto', `El resto de su carácter (${l.length - 3})`, put(l.slice(3)))}`; };
const skills1: Body = (sim, p) => { let grp = ''; const lv = (d: (typeof SKS)[number], v: number) => `${bar(d.name, v)}<p class="does">${levelName(v)}. Techo ${Math.round(roof(p, d.id))}. ${Cap(d.does)}.</p>`; return `${bestSk(p, 5).map(([d, v]) => lv(d, v)).join('')}${p.magic ? sec('Magia', `<p>${mageName(p)}, escuela de ${SCHOOL[p.magic].name.toLowerCase()}.</p>` + bar('Don', p.gift) + bar('Maná', p.mana, Math.max(1, p.gift)) + mute(`${SCHOOL[p.magic].war} ${SCHOOL[p.magic].peace}`)) : p.gift ? mute('Nació con un don arcano que todavía duerme.') : ''}${personLore(sim, p)}${sec('Aptitudes generales', SKILLS.map((n, i) => bar(n, p.skills[i])).join(''))}${more('habilidades-resto', `Todas sus habilidades (${SKS.length})`, SKS.map((d) => `${d.group !== grp ? `<h4>${(grp = d.group)}</h4>` : ''}${lv(d, sk(p, d.id))}`).join(''))}${sim.age(p) > SPECIES[p.sp].life * 0.75 ? mute('A su edad aprende a la mitad de velocidad.') : ''}`; };
const kin1: Body = (sim, p) => { const kin = new Set([p.mother, p.father].flatMap((id) => sim.anyone(id)?.children ?? [])); kin.delete(p.id); return `<dl>${row('Pareja', who(sim, p.spouse, 'ninguna'))}${row(`Hijos (${p.children.length})`, p.children.map((c) => who(sim, c)).join(', ') || 'ninguno')}${row('Madre', who(sim, p.mother, 'desconocida'))}${row('Padre', who(sim, p.father, 'desconocido'))}${row(`Hermanos (${kin.size})`, [...kin].map((c) => who(sim, c)).join(', ') || 'ninguno')}</dl>`; };
const ties = (sim: Sim, p: Person) => [...p.rel].sort((a, b) => b.v - a.v).filter((r) => sim.anyone(r.id));
const ties1: Body = (sim, p) => { const rel = ties(sim, p), put = (l: typeof rel) => l.map((r) => `<div class="kv"><dt>${relLabel(r.v)}</dt><dd>${who(sim, r.id)} <span class="mute">${r.v > 0 ? '+' : ''}${Math.round(r.v)}</span></dd></div>`).join(''), some = rel.filter((r) => r.v > -25 && r.v < 25); return rel.length ? `${sec('Amigos', put(rel.filter((r) => r.v >= 25)))}${sec('Rivales y enemigos', put(rel.filter((r) => r.v <= -25).reverse()))}${more('conocidos', `Conocidos (${some.length})`, put(some))}` : mute('Todavía no trató con nadie.'); };
const tiesNote = (sim: Sim, p: Person): string => { const l = ties(sim, p), a = l.filter((r) => r.v >= 25).length, e = l.filter((r) => r.v <= -25).length; return `${a} ${a === 1 ? 'amistad' : 'amistades'}, ${e} ${e === 1 ? 'rencor' : 'rencores'}`; };
/** Cargos, sin repetir el que figura en más de un registro. */
const postsOf = (sim: Sim, p: Person): string[] => { const s = sim.sett(p.set), k = sim.kingOf(p); const found = [...new Set([k?.ruler === p.id ? `Gobierna ${k.name}` : '', ...cityPosts(sim, p).map(Cap), s?.judges.includes(p.id) ? `Tribunal de ${s.name}` : '', ...(k?.legal.inst ?? []).filter((i) => i.k !== 'corona' && i.members.includes(p.id)).map((i) => `${INST_NAMES[i.k]}${p.office ? ` (${p.office})` : ''}`)].filter(Boolean))], l = found.length || !p.office ? found : [Cap(p.office)]; return l; };
const posts1: Body = (sim, p) => `${postsOf(sim, p).map((q) => `<p>${esc(q)}.</p>`).join('')}${careerBox(sim, { ...p, items: undefined })}${p.party > 0 ? partyCard(sim, partyOf(sim, p)) : p.party < 0 ? '<p class="warn">Huyó de su pueblo por practicar magia de sombra. Levanta muertos y vive escondido.</p>' : ''}${p.army ? `<p>Sirve en ${esc(sim.st.armies.find((a) => a.id === p.army) ? 'una hueste en campaña' : 'la reserva')}.</p>` : ''}`;
const fame1: Body = (sim, p) => { const k = sim.kingOf(p), like = p.rel.reduce((n, r) => n + r.v, 0) / Math.max(1, p.rel.length), auth = (k?.ruler === p.id ? 90 : 0) || (sim.sett(p.set)?.mayor === p.id ? 60 : 0) || (p.rank ? 20 + p.rank * 10 : 0) || (p.office ? 35 : 0); return `${bar('Prestigio', Math.min(100, p.fame))}${bar('Popularidad', Math.max(0, Math.min(100, 50 + like / 2)))}${bar('Autoridad', auth)}${bar('Influencia', Math.min(100, charisma(p) * 0.35 + auth * 0.4))}${k?.ruler === p.id ? bar('Legitimidad', k.legit) : ''}`; };
const casesOf = (sim: Sim, p: Person) => sim.st.cases.filter((c) => c.author === p.id && c.suspect === p.id);
const law1: Body = (sim, p) => { const l = casesOf(sim, p), rows = legalStatus(sim, p) + l.map((c) => row(CRIMES[c.crime].name, `${yearOf(c.t)}. ${esc(c.stage)}`)).join(''); return rows ? `<dl>${rows}</dl>${l.length ? '' : mute('Sin causas abiertas.')}` : ''; };
const fight1: Body = (sim, p) => { const a = ARMS[p.arm], open = (p.body?.w ?? []).filter((w) => w.sev > 0 && !w.lost), t = sim.tick, foe = p.fight?.foe ? sim.person(p.fight.foe) : undefined, fx = (p.body?.fx ?? []).filter((f) => f.until > t); return `${foe ? `<p class="warn">Pelea con ${who(sim, foe.id)}: ${esc(p.fight!.why)}.</p>` : ''}${tiles(tile('espada', 'Golpe', Math.round(power(p))), tile('escudo', 'Defensa', pct(1 - ARMORS[p.armor].keep)), tile('energia', 'Aliento', Math.round(sta(p)), sta(p) < 25), tile('guerra', 'Muertes', p.kills))}${p.bleed ? `<p class="warn">Se desangra: ${p.bleed} días más si nadie la corta.</p>` : ''}${sec('Heridas', open.map((w) => `<div class="kv${w.sev > 60 ? ' warn' : ''}"><dt>${woundText(w)}</dt><dd>${w.tr ? 'vendada' : 'sin atender'} <span class="mute">${esc(w.by)}, ${dateText(w.t)}</span></dd></div>`).join(''))}${fx.map((f) => row('Bajo efecto', `${AURAS[f.k]} (${f.until - t} días)`)).join('')}
  <dl>${row('Arma', `${a.name}${p.wear ? `, al ${Math.round(100 - p.wear)} %` : ''}`)}${row('Manejo', hint(String(Math.round(sk(p, armSkill(p.arm)))), SKS.find((d) => d.id === armSkill(p.arm))!.name))}${row('Precisión', pct(accuracy(p)))}${row('Esquiva', pct(evade(p)))}</dl>${more('combate-cifras', 'Todas las cifras', `<dl>${row('Alcance', `${a.reach} ${a.reach === 1 ? 'casilla' : 'casillas'}`)}${row('Un golpe cada', `${pauseOf(p)} días`)}${row('Bloqueo', hint(pct(guardOf(p)), 'del daño, al cubrirse'))}${row('Golpe crítico', pct(crit(p)))}${row('Resistencia a la magia', pct(resistMagic(p)))}${row('Paso', `×${dec(gait(sim, p), 2)}`)}${row('Movilidad', pct(mobility(p)))}${row('Brazo del arma', pct(grip(p)))}${row('Brazo del escudo', pct(offhand(p)))}${row('Lucidez', pct(wits(p)))}</dl>`)}${more('combate-zonas', 'Protección por zona', ZONES.map((z, i) => row(Cap(z.name), i === 0 ? (p.helm ? 'casco' : 'descubierta') : i === 1 ? ARMORS[p.armor].name : p.limb ? 'brazales y grebas' : p.armor > 1 ? 'parcial' : 'descubierto')).join(''))}${p.body && (p.body.won || p.body.lost || p.body.fled) ? sec('Marcador', `<dl>${row('Peleas ganadas', String(p.body.won ?? 0))}${row('Perdidas', String(p.body.lost ?? 0))}${row('Huidas', String(p.body.fled ?? 0))}</dl>`) : ''}`; };
/** Sólo si mandó o sirvió. */
const lead1: Body = (sim, p) => { const a = armsRows(sim, p), c = command(sim, p); return `${a ? `<dl>${a}</dl>` : ''}${c}`; };
const gear1: Body = (_, p) => { const l = pieces(p), load = loadOf(p), top = loadMax(p); return `${l.map((e) => `<div class="kv gear"><dt>${e.slot === 'arma' ? armPic(ARMS[p.arm].id, 'thumb') : e.slot === 'segunda' && p.alt ? armPic(ARMS[p.alt.arm].id, 'thumb') : e.slot === 'armadura' && p.suit ? suitPic(p.suit, 'thumb') : ''}${{ arma: 'Arma', segunda: 'Segunda arma', armadura: 'Armadura', casco: 'Cabeza', brazales: 'Brazos y piernas', escudo: 'Escudo' }[e.slot]}</dt><dd>${esc(e.name)}${e.wear ? ` <span class="mute">al ${Math.round(100 - e.wear)} %</span>` : ''}<br><span class="mute">${esc(e.note)}</span></dd></div>`).join('') || mute('No lleva armas ni armadura.')}${itemsBox(p.items, 'Objetos')}${bar('Peso', load, top, load > top * 0.75)}${mute(`Lleva ${dec(load)} de ${Math.round(top)} kilos.${load > top * 0.75 ? ' La carga lo frena.' : ''}`)}`; };
const own1: Body = (sim, p) => { const goods = p.carry >= 0 && p.carryN > 0.1 ? [[p.carry, p.carryN] as [number, number], ...p.bag] : p.bag; return `<dl>${row('Riqueza', `${dec(p.gold + p.grain * 0.1)} de oro o su equivalente`)}${row('Oro', dec(p.gold, 2))}${row('Grano propio', dec(p.grain))}${estate(sim, p)}${row('Herramienta', p.tool > 0 ? `sí, le quedan ${p.tool} usos` : 'no')}${row('Ropa de abrigo', p.cloth > 0 ? 'sí' : 'no')}${goods.map(([r, n]) => row(RES[r], dec(n))).join('')}</dl>`; };

const TAB: Record<PersonTab, (sim: Sim, p: Person) => Part[]> = {
  resumen: (sim, p) => [
    { id: 'quien', title: 'Quién es', icon: 'persona', open: true, body: who1(sim, p) },
    { id: 'necesidades', title: 'Necesidades', icon: 'pan', open: true, note: needNote(sim, p), body: need1(sim, p) },
    { id: 'ahora', title: 'Qué hace ahora', icon: 'martillo', open: true, body: workLife(sim, p) || (p.dead || sim.adult(p) ? '' : mute('Todavía es niñez: no tiene oficio.')) },
    { id: 'quiere', title: 'Qué quiere', icon: 'cordura', open: true, body: goalBox(sim, p) },
    { id: 'ultimo', title: 'Lo último importante', icon: 'cronica', open: true, body: last1(sim, p) },
  ],
  persona: (sim, p) => [
    { id: 'caracter', title: 'Carácter', icon: 'animo', open: true, note: bent(p, 2).join(', '), body: char1(sim, p) },
    { id: 'rasgos', title: 'Rasgos', icon: 'cara', open: true, note: p.traits.map(esc).join(', '), body: p.traits.map((t) => `<div class="kv"><dt>${Cap(esc(t))}</dt><dd>${esc(TRAITS[t]?.d ?? '')}${TRAITS[t]?.how ? ` <span class="mute">Se gana ${esc(TRAITS[t].how!)}.</span>` : ''}</dd></div>`).join('') },
    { id: 'habilidades', title: 'Habilidades', icon: 'martillo', open: true, note: bestSk(p, 2).map(([d, v]) => `${d.name.toLowerCase()} ${Math.round(v)}`).join(', '), body: skills1(sim, p) },
    { id: 'atributos', title: 'Atributos', icon: 'fuerza', note: attrNote(sim, p), body: attr1(sim, p) },
    { id: 'aspecto', title: 'Aspecto', icon: 'persona', note: `${dec(height(sim, p) / 100, 2)} m, complexión ${build(p)}`, body: look1(sim, p) },
    { id: 'raza', title: 'Su raza', icon: 'poblacion', note: esc(SPECIES[p.sp].name), body: raceBody(sim, p.sp, sim.sett(p.set)) },
  ],
  vinculos: (sim, p) => [
    { id: 'familia', title: 'Familia', icon: 'familia', open: true, note: `${p.spouse ? 'en pareja, ' : ''}${p.children.length} ${p.children.length === 1 ? 'hijo' : 'hijos'}`, body: kin1(sim, p) },
    { id: 'trato', title: 'Amistades y rencores', icon: 'amistad', open: true, note: tiesNote(sim, p), body: ties1(sim, p) },
    { id: 'lugares', title: 'Lugares que ocupa', icon: 'instituciones', open: true, note: esc(postsOf(sim, p)[0] ?? ''), body: posts1(sim, p) },
    { id: 'reputacion', title: `Qué piensan de ${p.name}`, icon: 'reinos', open: true, note: `prestigio ${Math.round(Math.min(100, p.fame))}`, body: fame1(sim, p) },
    { id: 'ley', title: 'Ante la ley', icon: 'normas', note: p.dead ? '' : esc(civName(p)), body: law1(sim, p) },
    { id: 'linaje', title: 'Linaje', icon: 'reinos', body: kinBox(sim, p) },
    { id: 'dios', title: `Lo que siente por ${sim.st.god.name}`, icon: 'credos', body: aweRows(sim, p) },
  ],
  historia: (sim, p) => { const st = starRows(sim, p); return [
    { id: 'logros', title: 'Lo que logró', icon: 'reinos', open: true, body: st && `<dl>${st}</dl>` },
    { id: 'recuerdos', title: 'Recuerdos', icon: 'cordura', open: true, note: String(p.mem.length), body: memoryBox(sim, p) },
    { id: 'biografia', title: 'Biografía', icon: 'cronica', open: true, note: `${p.bio.length} hechos`, body: p.bio.length ? `<ol class="bio">${p.bio.map((b) => `<li><time title="${dateText(b.t)}">${yearOf(b.t)}</time>${esc(b.s)}</li>`).join('')}</ol>` : '' },
    { id: 'obra', title: 'Vida intelectual', icon: 'tecnica', open: true, body: scholarBox(sim, p) },
  ]; },
  bienes: (sim, p) => { const arms = p.job === 'soldado' || p.army > 0 || !!p.fight?.foe || (p.body?.w ?? []).some((w) => w.sev > 0 && !w.lost); return [
    { id: 'combate', title: 'En combate', icon: 'espada', open: arms, note: `golpe ${Math.round(power(p))}, ${ARMS[p.arm].name.toLowerCase()}`, body: fight1(sim, p) },
    { id: 'mando', title: 'Mando', icon: 'general', open: true, body: lead1(sim, p) },
    { id: 'lleva', title: 'Lo que lleva', icon: 'recursos', open: true, body: gear1(sim, p) },
    { id: 'tiene', title: 'Lo que tiene', icon: 'oro', open: true, note: `${dec(p.gold)} de oro`, body: own1(sim, p) },
  ]; },
};
