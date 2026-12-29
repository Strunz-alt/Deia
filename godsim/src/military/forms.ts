/**
 * Las formaciones, como datos. Ninguna suma puntos porque sí: cada una pide instrucción, suelo y gente adecuada, y paga lo que gana de frente
 * con lo que pierde de costado, en el paso o en el giro. Archivo hoja: no importa nada de la simulación.
 */
export const F = { linea: 0, muro: 1, cuna: 2, abierto: 3, erizo: 4, columna: 5, cuadro: 6, falange: 7, testudo: 8, escalon: 9, hostigar: 10, picas: 11, manipular: 12, cohortes: 13, profunda: 14, carga: 15, mixta: 16, vuelo: 17, mole: 18, acecho: 19, marea: 20 } as const;
export interface Form {
  id: string; name: string; desc: string; /** Cómo se dice en una frase. */ say: string; /** Qué gana y qué paga. */ pro: string; con: string;
  /** Instrucción que pide para salir bien, 0 a 100. */ need: number; /** Suelo parejo que pide, 0 a 100. */ ask: number; /** Paso frente a lo común. */ pace: number; /** Cuánto puede girar por día. */ turn: number; /** Cuánto le pesa un golpe de costado o de atrás. */ side: number; /** Cuánto cansa pelear así: menos de 1 es que se relevan. */ tire: number;
  /** Quiénes la pueden hacer: gente que vuela, gigantes, gente de cueva o de monte cerrado, gente de agua, jinetes. */ kin?: 'vuela' | 'grande' | 'cueva' | 'agua' | 'monta';
}
const T = (id: string, name: string, say: string, need: number, ask: number, pace: number, turn: number, side: number, tire: number, pro: string, con: string, kin?: Form['kin']): Form => ({ id, name, say, need, ask, pace, turn, side, tire, pro, con, desc: `${pro} ${con}`, kin });
/** En el orden de `F`. Lo nuevo va siempre al final: las partidas guardan el número. */
export const FORMS: Form[] = [
  T('linea', 'Línea de batalla', 'línea', 0, 25, 1, 0.24, 1, 1, 'La sabe hacer cualquiera y no tiene un punto flojo especial.', 'Tampoco una ventaja.'),
  T('muro', 'Muro de escudos', 'muro de escudos', 30, 40, 0.8, 0.2, 1, 1, 'Quien lleva escudo recibe un 30 % menos, y la mitad si son flechas.', 'Todos pegan un 12 % menos y avanzan despacio.'),
  T('cuna', 'Cuña', 'cuña', 35, 25, 1.05, 0.2, 1.1, 1.1, 'Pega un 20 % más donde golpea; los jinetes, el doble de eso.', 'Recibe un 10 % más y se cansa antes.'),
  T('abierto', 'Orden abierto', 'orden abierto', 0, 0, 1.1, 0.3, 0, 0.95, 'Las flechas aciertan mucho menos y el monte no la desarma.', 'Los jinetes la destrozan.'),
  T('erizo', 'Erizo de picas', 'erizo de picas', 42, 45, 0.7, 0.14, 0, 1, 'Los jinetes enemigos pegan la mitad y no tiene flancos.', 'Quieta y apretada, es blanco fácil para las flechas.'),
  T('columna', 'Columna', 'columna', 0, 5, 1.35, 0.3, 1.1, 1, 'La más rápida para marchar.', 'Sorprendida así, pega menos y recibe más.'),
  T('cuadro', 'Cuadro', 'cuadro', 50, 35, 0.75, 0.24, 0, 1, 'Mira hacia los cuatro lados: no tiene flancos y los jinetes le hacen casi la mitad de daño.', 'Sólo una parte de la gente pelea a la vez.'),
  T('falange', 'Falange hoplítica', 'falange', 45, 65, 0.75, 0.09, 1.8, 1, 'Escudo con escudo: de frente recibe un 35 % menos.', 'De costado o en suelo quebrado se deshace, y girar le lleva días.'),
  T('testudo', 'Testudo', 'testudo', 60, 60, 0.6, 0.14, 1.4, 1.2, 'Escudos por todos lados: las flechas casi no entran.', 'Avanza muy lento, pega poco y agota.'),
  T('escalon', 'Orden escalonado', 'orden escalonado', 48, 30, 0.95, 0.24, 0.5, 1, 'Filas corridas hacia un costado: el flanco sufre la mitad.', 'Si la tropa no sabe, quedan huecos.'),
  T('hostigar', 'Hostigamiento', 'orden de hostigamiento', 0, 0, 1.1, 0.3, 0.6, 0.9, 'Sueltos, tirando y corriéndose.', 'No sostiene un frente y los jinetes la castigan.'),
  T('picas', 'Falange macedónica', 'falange de picas', 58, 85, 0.62, 0.05, 2.3, 1, 'Cinco filas de picas largas: de frente ni la infantería ni los jinetes llegan a tocarla.', 'Pide llanura y mucha instrucción. No puede girar, las flechas la alcanzan y de costado muere.'),
  T('manipular', 'Orden manipular', 'orden manipular', 52, 10, 1, 0.26, 0.7, 0.62, 'Bloques chicos con huecos: se adapta al monte y a las lomas, y las filas cansadas pasan atrás.', 'De frente empuja menos que una falange, y sin jefes ni años de cuartel es un desorden.'),
  T('cohortes', 'Orden de cohortes', 'orden de cohortes', 62, 32, 0.95, 0.24, 0.7, 0.75, 'Bloques grandes que se sostienen solos: aguanta de frente un 15 % más y se releva.', 'Cara de instruir; en suelo muy quebrado pierde contra los manípulos.'),
  T('profunda', 'Columna de ataque', 'columna de ataque', 32, 35, 0.95, 0.12, 1.4, 0.95, 'Muchas filas empujando en un punto: desordena lo que tiene delante.', 'Frente angosto, fácil de rodear y blanco grande para las flechas.'),
  T('carga', 'Línea de carga', 'línea de carga', 45, 55, 1.15, 0.12, 1.2, 1.35, 'Jinetes hombro con hombro: la primera carga parte una línea.', 'Frenada pelea mal, se cansa enseguida y contra las picas se estrella.', 'monta'),
  T('mixta', 'Orden mixto', 'orden mixto', 50, 30, 0.9, 0.2, 1, 1, 'Tiradores entre la infantería: unos tapan y otros tiran.', 'Ninguno hace lo suyo del todo y los jinetes encuentran por dónde entrar.'),
  T('vuelo', 'Bandada', 'bandada', 25, 0, 1.2, 0.5, 0, 1.45, 'Atacan desde arriba: no hay monte, río ni flanco que valga.', 'Volar agota y no hay dónde taparse de las flechas.', 'vuela'),
  T('mole', 'Avance de gigantes', 'avance de gigantes', 8, 20, 0.95, 0.16, 0.9, 1.15, 'Separados, a zancadas: cada golpe abre un hueco en la línea.', 'Son un blanco enorme para los tiradores.', 'grande'),
  T('acecho', 'Acecho', 'acecho', 30, 0, 0.9, 0.35, 0.3, 0.9, 'Pegados al suelo y a las sombras: pocas flechas los encuentran y golpean al desordenado.', 'En campo abierto y de frente ceden, sobre todo ante jinetes.', 'cueva'),
  T('marea', 'Oleada', 'oleada', 28, 10, 1.05, 0.26, 0.8, 0.85, 'Van y vienen por turnos desde el agua o el barro, donde el otro se hunde.', 'Lejos del agua es una línea floja.', 'agua'),
];
/** Cuánto le sale a una tropa una formación, 0 a 1: la instrucción que le falta se paga en huecos, choques y filas torcidas. */
export const grasp = (form: number, disc: number, xp: number): number => Math.max(0, Math.min(1, 1 - (FORMS[form].need - (disc * 0.72 + xp * 0.28)) / 45));

const mid = (c: number, w: number) => c - (w - 1) / 2;
/** Lugar de un soldado respecto del centro de su unidad: `r` hacia el costado, `d` hacia atrás. */
export function slot(form: number, i: number, n: number): [number, number] {
  const rows = (w: number, gap = 1): [number, number] => { const row = Math.floor(i / w), left = Math.min(w, n - row * w); return [mid(i % w, left) * gap, row]; }, root = Math.sqrt(n);
  switch (form) {
    case F.columna: return rows(2); case F.cuna: { let r = 0, k = i; while (k > r) { k -= r + 1; r++; } return [k - r / 2, r]; } case F.falange: return rows(Math.max(3, Math.ceil(root * 1.35))); case F.testudo: return rows(Math.max(3, Math.ceil(root * 0.9))); case F.picas: return rows(Math.max(3, Math.ceil(root * 1.1))); case F.muro: return rows(Math.max(4, Math.ceil(n / 2)));
    case F.cuadro: { const s = Math.max(2, Math.ceil(n / 4)), side = Math.floor(i / s) % 4, k = mid(i % s, s), h = s / 2; return side === 0 ? [k, -h] : side === 1 ? [h, k] : side === 2 ? [-k, h] : [-h, -k]; } case F.erizo: return rows(Math.max(3, Math.ceil(root)));
    // Damero: la segunda línea tapa los huecos de la primera.
    case F.manipular: { const line = Math.max(4, Math.ceil(n / 3)), l = Math.floor(i / line), c = i % line, [r] = [mid(c, Math.min(line, n - l * line))]; return [r * 1.5 + (l % 2 ? 1.5 : 0), l * 2 + (c % 2 ? 0 : 0.4)]; }
    case F.cohortes: { const b = Math.max(3, Math.ceil(n / 3)), q = Math.floor(i / b), j = i % b, w = Math.max(2, Math.ceil(b / 2)); return [mid(j % w, w) + (q === 0 ? 0 : (q === 1 ? -1 : 1) * (w + 1)), Math.floor(j / w) + (q === 0 ? 0 : 1)]; }
    case F.profunda: return rows(Math.max(2, Math.round(root * 0.6))); case F.carga: return rows(Math.max(5, Math.ceil(n / 2)), 1.2); case F.mixta: return rows(Math.max(4, Math.ceil(n / 3)), 1.3);
    case F.vuelo: { const a = i * 2.4, q = 0.9 * Math.sqrt(i + 0.5); return [Math.cos(a) * q * 1.5, Math.sin(a) * q * 1.5]; } case F.mole: return rows(Math.max(3, Math.ceil(n / 2)), 2); case F.acecho: { const [r, d] = rows(Math.max(4, Math.ceil(n / 2)), 1.8); return [r, d * 1.5 + (i % 3) * 0.7]; } case F.marea: return rows(Math.max(4, Math.ceil(n / 3)), 1.4);
    case F.abierto: case F.hostigar: return rows(Math.max(3, Math.ceil(n / 3)), 2); case F.escalon: { const [r, d] = rows(Math.max(4, Math.ceil(n / 3))); return [r, d + Math.max(0, r) * 0.8]; } default: return rows(Math.max(4, Math.ceil(n / 3)));
  }
}

/** Las sueltas: cada uno busca a su enemigo. En todas las demás se pelea sin dejar la fila. */
export const LOOSE = new Set<number>([F.abierto, F.hostigar, F.carga, F.vuelo, F.mole, F.acecho, F.marea]);
/** Las que al deshacerse dejan a una multitud que no puede moverse. */
const TIGHT = new Set<number>([F.falange, F.testudo, F.erizo, F.cuadro, F.picas, F.cohortes]);
/**
 * Efecto de la formación de quien pega y de quien recibe, para las que no están en gear.ts. `op` y `of` dicen cuánto orden conserva cada una, 0 a 1:
 * lo que una formación da se pierde con el orden; lo que cuesta, no.
 */
export function formFx(fp: number, ff: number, reach: number, horse: boolean, shield: boolean, op: number, of: number): { hit: number; dmg: number } {
  let hit = 0, dmg = 1; const far = reach > 2, mix = (v: number, o: number) => 1 + (v - 1) * o;
  switch (fp) {
    case F.columna: dmg *= 0.85; break; case F.cuadro: dmg *= mix(0.92, op); break; case F.falange: dmg *= mix(reach === 2 ? 1.18 : 1.02, op); break; case F.testudo: dmg *= mix(0.65, op); break; case F.hostigar: dmg *= far ? mix(1.1, op) : 0.85; break;
    case F.picas: dmg *= reach === 2 ? mix(1.3, op) : 0.85; break; case F.manipular: dmg *= mix(1.04, op); break; case F.cohortes: dmg *= mix(1.02, op); break; case F.profunda: dmg *= far ? 0.8 : mix(1.08, op); break; case F.carga: dmg *= horse ? mix(1.22, op) : 0.9; break;
    case F.mixta: dmg *= far ? mix(1.1, op) : 0.95; break; case F.vuelo: dmg *= 0.96; if (!far) hit += 0.05 * op; break; case F.mole: if (!far) dmg *= mix(1.08, op); break; case F.acecho: dmg *= of < 0.5 ? 1.22 : 0.88; break; case F.marea: dmg *= mix(1.02, op); break;
  }
  switch (ff) {
    case F.columna: dmg *= 1.15; break; case F.cuadro: if (horse) dmg *= mix(0.55, of); if (far) hit += 0.05 * of; break; case F.falange: dmg *= far ? 0.95 : mix(0.65, of); break; case F.testudo: dmg *= far ? mix(shield ? 0.28 : 0.6, of) : mix(0.9, of); break; case F.hostigar: if (far) hit -= 0.2 * of; if (horse) dmg *= 1.35; break;
    case F.picas: if (far) hit += 0.07; else dmg *= mix(horse ? 0.38 : 0.46, of); break; case F.manipular: dmg *= mix(far ? 0.92 : 0.94, of); break; case F.cohortes: dmg *= mix(far ? 0.9 : 0.85, of); break; case F.profunda: if (far) hit += 0.1; else dmg *= mix(0.95, of); break;
    case F.carga: dmg *= 1.08; break; case F.mixta: dmg *= horse ? 1.15 : far ? 0.95 : mix(0.92, of); break; case F.vuelo: if (far) { hit += 0.12; dmg *= 1.15; } else if (reach < 2) hit -= 0.14 * of; else hit -= 0.03; break; case F.mole: if (far) hit += 0.12; break; case F.acecho: if (far) hit -= 0.18 * of; if (horse) dmg *= 1.3; break; case F.marea: if (horse) dmg *= 1.1; break;
  }
  if (of < 0.35 && TIGHT.has(ff)) dmg *= 1.25; return { hit, dmg };
}
/** Orden que un golpe le saca a quien lo recibe, además del daño: el empuje de una columna, la primera carga, un gigante. */
export const shove = (fp: number, op: number, first: boolean): number => (fp === F.profunda ? 1.1 : fp === F.mole ? 1.4 : fp === F.carga && first ? 5 : fp === F.cuna ? 0.5 : 0) * op;
