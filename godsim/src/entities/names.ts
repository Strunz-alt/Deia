import type { Rng } from '../core/rng';

/** Generadores de nombres por especie: sílabas propias, sin listas prestadas. */
const SYL = [
  { a: ['Al', 'Ber', 'Ced', 'Dor', 'El', 'Fer', 'Gil', 'Hel', 'Is', 'Jor', 'Lor', 'Mar', 'Nor', 'Os', 'Per', 'Ro', 'San', 'Te', 'Val', 'Yel'], m: ['a', 'e', 'i', 'an', 'en', 'in', 'ba', 'de', 'mi', 'ri', 'ver', 'gan'], f: ['a', 'ia', 'ena', 'isa', 'ora', 'ina', 'eta'], h: ['o', 'an', 'rico', 'mundo', 'ez', 'aldo', 'ín'], s: ['Arce', 'Brumal', 'Cantero', 'Dorante', 'Espiga', 'Ferrol', 'Galván', 'Hierbal', 'Lindero', 'Morante', 'Norteño', 'Olmedo', 'Pradal', 'Quiroga', 'Ribera', 'Salvat', 'Tordo', 'Umbral', 'Vallejo', 'Zarza'], p1: ['Villa', 'Puerto', 'San ', 'Monte', 'Vado ', 'Alta', 'Río', 'Campo', 'Torre', 'Fuente'], p2: ['laurel', 'rey', 'norte', 'sol', 'luz', 'mar', 'alba', 'ledo', 'real', 'gris', 'verde', 'nogal', 'lobos', 'miel'] },
  { a: ['Ae', 'Cael', 'Eil', 'Fae', 'Ily', 'Lue', 'Mae', 'Nim', 'Oer', 'Syl', 'Thae', 'Vael', 'Yll', 'Zae'], m: ['la', 'li', 'the', 'ri', 'no', 'sse', 'va', 'lo'], f: ['wen', 'iel', 'ssa', 'nna', 'thë', 'ril'], h: ['dir', 'las', 'ron', 'thir', 'mir', 'nor'], s: ['Hojaluna', 'Rocíoalto', 'Ramaclara', 'Sombraverde', 'Cantolargo', 'Alboreda', 'Vientosauce', 'Plataserena', 'Raízhonda', 'Lluviamansa'], p1: ['Lael', 'Ily', 'Thae', 'Eru', 'Sil', 'Nae', 'Ael', 'Cyr'], p2: ['doril', 'nemar', 'thalas', 'viel', 'lorath', 'sirë', 'maren', 'ondel'] },
  { a: ['Bal', 'Bru', 'Dum', 'Gar', 'Gru', 'Hal', 'Kaz', 'Kor', 'Mor', 'Rag', 'Thor', 'Ur', 'Vor', 'Zar'], m: ['du', 'ga', 'ri', 'go', 'mu', 'ki', 'ba'], f: ['ma', 'dra', 'gin', 'hild', 'na', 'run'], h: ['din', 'grim', 'dok', 'rak', 'nir', 'bur'], s: ['Yunquefirme', 'Pechopétreo', 'Barbacobre', 'Picohondo', 'Martillogris', 'Vetaclara', 'Fraguavieja', 'Puñohierro', 'Rocanegra', 'Cincelfino'], p1: ['Kar', 'Bor', 'Dur', 'Gund', 'Thur', 'Zar', 'Mog', 'Bel'], p2: ['gadur', 'dahk', 'rimdal', 'hald', 'grund', 'bazar', 'dorn', 'tark'] },
  { a: ['Gha', 'Gro', 'Kra', 'Mug', 'Nar', 'Og', 'Raz', 'Shu', 'Sna', 'Ug', 'Vra', 'Zug'], m: ['ga', 'ka', 'zu', 'ru', 'gu', 'na'], f: ['sha', 'gra', 'zha', 'rak', 'ma'], h: ['g', 'k', 'zod', 'rok', 'bag', 'thak'], s: ['Quiebrahuesos', 'Ojorrojo', 'Colmillo', 'Trueno', 'Garranegra', 'Pielcurtida', 'Sangrefría', 'Hachamellada', 'Cráneopartido', 'Lobobravo'], p1: ['Grok', 'Mur', 'Zhar', 'Urg', 'Krag', 'Naz', 'Gor', 'Dush'], p2: ['mash', 'gath', 'dum', 'rok', 'zahar', 'nak', 'ghul', 'vark'] },
];

export function personName(rng: Rng, sp: number, sex: 0 | 1): string {
  const s = SYL[sp];
  let n = rng.pick(s.a) + (rng.chance(0.45) ? rng.pick(s.m) : '') + rng.pick(sex ? s.h : s.f);
  n = n.replace(/([aeiouë])\1+/g, '$1');
  return n;
}
export const familyName = (rng: Rng, sp: number) => rng.pick(SYL[sp].s);
export function placeName(rng: Rng, sp: number, used: (n: string) => boolean): string {
  const s = SYL[sp];
  for (let k = 0; k < 40; k++) {
    let a = rng.pick(s.p1), b = rng.pick(s.p2);
    if (k > 12) b += rng.pick(sp === 0 ? [' del Norte', ' del Sur', ' la Vieja', ' de Abajo', ' Real'] : ['or', 'im', 'ul', 'esh', 'un']);
    if (a.endsWith(' ')) b = b[0].toUpperCase() + b.slice(1);
    const n = (a + b).replace(/([aeiou])\1/g, '$1');
    if (!used(n)) return n;
  }
  return rng.pick(s.p1).trim() + ' ' + (100 + rng.int(900));
}

const GOD_A = ['Ash', 'Bel', 'Cor', 'Dha', 'Ea', 'Hur', 'Ish', 'Kem', 'Lug', 'Mor', 'Nab', 'Oru', 'Pell', 'Sur', 'Tam', 'Ul', 'Vey', 'Xar'];
const GOD_B = ['ara', 'eth', 'imun', 'os', 'uth', 'anna', 'iel', 'orak', 'une', 'azar', 'ix', 'omé'];
export const godName = (rng: Rng) => rng.pick(GOD_A) + rng.pick(GOD_B);

const PLAGUE_A = ['Fiebre', 'Peste', 'Tos', 'Mal', 'Viruela', 'Sudor', 'Podredumbre'];
const PLAGUE_B = ['gris', 'de los pantanos', 'escarlata', 'del sueño', 'negra', 'de ceniza', 'amarilla', 'silente'];
export const plagueName = (rng: Rng) => `${rng.pick(PLAGUE_A)} ${rng.pick(PLAGUE_B)}`;
