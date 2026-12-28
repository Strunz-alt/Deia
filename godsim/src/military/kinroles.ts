import { B } from '../world/biomes';
import type { Role } from './tables';

/**
 * Tropas propias de algunos pueblos. No son mejores: están hechas para su cuerpo, su tierra y su manera de pelear, y pagan lo que ganan.
 * Las que dependen del cuerpo (`kin` sin `lend`) sólo las forma esa gente; las que son un oficio (`lend`) las puede aprender quien las sufrió o las tuvo de vecinas.
 */
type K = Pick<Role, 'id' | 'name' | 'unit' | 'post' | 'arms' | 'desc' | 'like' | 'kin'> & Partial<Role>;
const T = (id: string, name: string, like: string, kin: string, unit: Role['unit'], post: Role['post'], arms: string[], desc: string, o: Partial<Role> = {}): K => ({ id, name, unit, post, arms, desc, like, kin: kin.split(' '), ...o });
const { FOREST: FO, JUNGLE: JU, TAIGA: TA, SWAMP: SW, HILLS: HI, MOUNTAIN: MO, PLAINS: PL, SAVANNA: SA, BEACH: BE, RIVER: RI, LAKE: LA, SEA } = B;
export const KIN_ROLES: K[] = [
  T('barbas', 'Barbas de hierro', 'pesada', 'enano', 0, 'linea', ['hacha', 'maza', 'espada'], 'Enanos con más armadura que cuerpo. No retroceden; tampoco alcanzan a nadie.', { keep: 0.84, pace: 0.82, eat: 1.15, nerve: 1.12 }),
  T('picas_hondas', 'Picas de galería', 'piqueros', 'enano kobold gnomo', 0, 'linea', ['pica', 'lanza'], 'Aprendieron a cerrar un túnel. En una loma o un paso angosto son una puerta; en el llano abierto, piqueros lentos.', { tech: 'estrategia', pace: 0.84, land: [HI, MO], lend: true }),
  T('rompemuros', 'Rompemuros', 'zapadores', 'enano goblin rata kobold insectoide', 0, 'atras', ['maza', 'hacha'], 'Cavan por debajo de lo que otros golpean por delante.', { tech: 'fortificacion', craft: 'obra', eat: 1.05, lend: true }),
  T('guardabosques', 'Guardabosques', 'arqueros', 'elfo_silvano elfo driade', 1, 'van', ['arco'], 'Viven entre los árboles y tiran sin que se los vea. En campo raso son arqueros con poca ropa.', { folk: true, craft: 'vista', land: [FO, JU, TA], pace: 1.12, keep: 1.08 }),
  T('cantoflecha', 'Cantoflechas', 'arqueros', 'alto_elfo elfo aasimar', 1, 'atras', ['arco_recurvo', 'arco'], 'Décadas de tiro. Pocos, caros y difíciles de reponer.', { tech: 'arqueria', hit: 1.08, cost: 0.03, nerve: 1.05 }),
  T('hojas_mudas', 'Hojas mudas', 'ligera', 'drow vampiro', 0, 'van', ['daga', 'espada'], 'Entran de noche y por el costado. De frente y de día no se quedan.', { pace: 1.14, hit: 1.08, keep: 1.12, nerve: 0.92 }),
  T('rompelineas', 'Rompelíneas', 'espadachines', 'orco gnoll', 0, 'linea', ['hacha', 'espada'], 'Todo el peso en el primer golpe. Si la línea aguanta, se cansan antes que el otro.', { folk: true, hit: 1.13, keep: 1.09, eat: 1.15 }),
  T('hacheros_juramento', 'Juramentados del hacha', 'hacheros', 'orco enano ursino', 0, 'linea', ['hacha'], 'Juraron no volver sin haber peleado. Se los nota más en la derrota que en la victoria.', { hit: 1.1, keep: 1.1, nerve: 1.25, lend: true }),
  T('galope', 'Galope libre', 'cab_ligera', 'centauro', 0, 'ala', ['lanza', 'arco'], 'Jinete y caballo son la misma persona: no hay monturas que comprar ni que perder. En el monte cerrado no caben.', { folk: true, pace: 1.3, eat: 1.45, craft: 'vista', land: [PL, SA] }),
  T('tormenta_cascos', 'Tormenta de cascos', 'cab_pesada', 'centauro minotauro', 0, 'ala', ['lanza', 'maza'], 'Una pared de músculo a la carrera. Frenada, es un blanco grande.', { pace: 1.1, hit: 1.12, keep: 1.08, eat: 1.6, land: [PL, SA] }),
  T('cienagueros', 'Cazadores del pantano', 'hostigadores', 'lagarto anfibio tortuga', 1, 'van', ['honda', 'arco'], 'Se hunden hasta los ojos y esperan. Fuera del barro y del monte pierden lo que los hace temibles.', { folk: true, land: [SW, JU, RI, LA], pace: 1.08 }),
  T('lanzas_marea', 'Lanzas de la marea', 'marina', 'sirenido triton sahuagin elfo_marino anfibio', 0, 'linea', ['lanza', 'maza'], 'Salen del agua y vuelven al agua. No necesitan barco para llegar a una playa.', { folk: true, land: [SEA, BE, RI, LA, SW], pace: 1.02 }),
  T('escamados', 'Guardia de escamas', 'guardia', 'draconido', 3, 'linea', ['mandoble', 'espada'], 'Nacen con la armadura puesta y comen por dos.', { hit: 1.1, keep: 0.9, eat: 1.6, cost: 0.05, nerve: 1.12 }),
  T('tramperos', 'Tramperos', 'hostigadores', 'goblin kobold gnomo zorro', 1, 'van', ['honda', 'arco'], 'Estacas, pozos y sogas: donde esperan, el que llega se desordena. Si tienen que avanzar, no sirven de mucho.', { folk: true, hit: 0.9, pace: 1.1, lend: true }),
  T('enjambre', 'Enjambre', 'lanceros', 'goblin kobold rata insectoide', 0, 'linea', ['lanza', 'daga'], 'Muchos, baratos y apretados. Uno solo se escapa.', { folk: true, eat: 0.8, hit: 0.94, pace: 1.06, nerve: 0.85 }),
  T('mazos', 'Mazos', 'pesada', 'ogro gigante ciclope titan', 0, 'linea', ['maza', 'hacha'], 'Cada golpe abre un hueco. Se comen un carro de víveres por semana y no hay flecha que les erre.', { folk: true, hit: 1.12, keep: 1.06, eat: 1.9, pace: 0.92 }),
  T('embestidores', 'Embestidores', 'pesada', 'minotauro', 0, 'linea', ['hacha', 'maza'], 'Bajan la cabeza y corren. Difícil pararlos y difícil hacerlos volver.', { folk: true, hit: 1.12, keep: 1.04, eat: 1.3, nerve: 1.1 }),
  T('alados', 'Lanceros del aire', 'hostigadores', 'arpia aviaro gargola hada', 1, 'ala', ['arco', 'honda'], 'Cruzan por arriba de la línea. Un buen arquero los baja uno por uno.', { folk: true, pace: 1.25, keep: 1.14, craft: 'vista', eat: 1.15 }),
  T('manada', 'Manada', 'ligera', 'licantropo gnoll felino', 0, 'van', ['daga', 'lanza'], 'Persiguen hasta el final. Contra una fila cerrada dan vueltas sin saber por dónde entrar.', { folk: true, pace: 1.2, hit: 1.06, keep: 1.08 }),
  T('sin_descanso', 'Los que no descansan', 'lanceros', 'esqueleto espectro liche', 0, 'linea', ['lanza', 'espada'], 'No comen, no se asustan y no aprenden. Lo que se rompe hay que volver a levantarlo.', { folk: true, eat: 0.1, nerve: 1.4, hit: 0.92, pace: 0.9 }),
  T('bloques', 'Bloques', 'escuderos', 'golem gargola', 0, 'linea', ['maza'], 'Paredes que caminan. Las máquinas y los mazos las parten.', { folk: true, keep: 0.82, pace: 0.78, eat: 0.6, nerve: 1.3, hit: 0.95 }),
  T('casta_guerrera', 'Casta guerrera', 'pesada', 'insectoide', 0, 'linea', ['alabarda', 'lanza'], 'Nacieron para esto y no saben otra cosa. Sin su cámara cerca, dudan.', { keep: 0.93, eat: 1.1, nerve: 1.1 }),
  T('zarpas', 'Zarpas pardas', 'pesada', 'ursino', 0, 'linea', ['hacha', 'maza'], 'Lentos para enojarse. En invierno comen el doble.', { folk: true, hit: 1.08, keep: 0.95, eat: 1.5, land: [TA, FO, MO] }),
  T('ojeadores', 'Ojeadores', 'exploradores', 'zorro felino mediano satiro', 1, 'van', ['honda', 'arco'], 'Van, miran y vuelven con la cuenta hecha.', { folk: true, pace: 1.25, craft: 'vista', hit: 0.88 }),
];
