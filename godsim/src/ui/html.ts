import { ico } from './icons';
export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const $ = <T extends HTMLElement = HTMLElement>(q: string, r: ParentNode = document) => r.querySelector<T>(q)!;
/** Enlace interno: al pulsarlo se inspecciona o centra la entidad. */
export const link = (kind: string, id: number, text: string) => `<button class="lk" data-go="${kind}:${id}">${esc(text)}</button>`;
/** Ícono que acompaña a cada medidor y a cada sección conocida. */
const SIGN: Record<string, string> = { Salud: 'amistad', Hambre: 'pan', Sed: 'gota', 'Energía': 'energia', 'Ánimo': 'animo', Lealtad: 'escudo', 'Lealtad de los mandos': 'escudo', Legitimidad: 'reinos', 'Hartazgo bélico': 'conflictos', Estabilidad: 'normas', 'Confianza judicial': 'normas', 'Corrupción': 'oro', Cumplimiento: 'carta', Desigualdad: 'datos', Vivienda: 'casa', Densidad: 'poblacion', Murallas: 'ciudades', Agua: 'gota', Comida: 'pan', Obras: 'martillo', Obra: 'martillo', Defensa: 'escudo', Fertilidad: 'fertil', Humedad: 'gota', Pasto: 'fertilidad', Arbolado: 'bosque', Habitabilidad: 'casa', Solidez: 'martillo', Agresividad: 'guerras', 'Ambición': 'reinos', Combate: 'guerras', Mando: 'reinos', Comercio: 'oro',
  Estado: 'animo', Vida: 'persona', Familia: 'familia', Personalidad: 'cara', Habilidades: 'martillo', 'Vínculos': 'amistad', 'Biografía': 'cronica', 'Población': 'poblacion', Asentamientos: 'ciudades', Relaciones: 'alianza', Guerras: 'guerras', Saberes: 'tecnica', 'Quienes gobernaron': 'reinos', 'En campaña': 'guerras', Necesidades: 'pan', 'Lo próximo': 'martillo', Anales: 'cronica', Instituciones: 'normas', Bandos: 'familia', Provincias: 'ciudades', 'Cambiar el régimen': 'coronar', 'Cadena de mando': 'general', 'Conjura en marcha': 'golpe', 'Hechos de armas y de cuartel': 'cronica', Religiones: 'credos', Culturas: 'cultura', Balance: 'datos', 'De qué muere la gente': 'desastres', Pueblos: 'poblacion', 'Población del mundo': 'poblacion', 'Guerras en curso': 'guerras', Sustento: 'pan', Oficios: 'martillo', Saber: 'libro', Guerra: 'guerras', Recursos: 'recursos' };
const sign = (t: string, cls = '') => { const i = SIGN[t.replace(/ \(.*$/, '')]; return i ? ico(i, cls) : ''; };
/** Ficha con ícono y cifra grande. */
export const tile = (icon: string, label: string, v: string | number, bad = false) => `<div class="tile${bad ? ' bad' : ''}">${ico(icon)}<b>${v}</b><span>${esc(label)}</span></div>`;
export const tiles = (...l: string[]) => `<div class="tiles">${l.join('')}</div>`;
export const bar = (label: string, v: number, max = 100, bad = false) => `<div class="bar${bad ? ' bad' : ''}"><span>${sign(label)}${esc(label)}</span><i><b style="width:${Math.max(0, Math.min(100, (v / max) * 100)).toFixed(0)}%"></b></i><em>${Math.round(v)}</em></div>`;
export const row = (k: string, v: string) => `<div class="kv"><dt>${esc(k)}</dt><dd>${v}</dd></div>`;
export const sw = (c: string) => `<i class="sw" style="background:${c}"></i>`;
export const sec = (t: string, body: string) => (body ? `<section><h3>${sign(t)}${esc(t)}</h3>${body}</section>` : '');
/** Curva de una sola serie con lectura al pasar el puntero. */
export function lineChart(pts: [number, number][], label: string): string {
  if (pts.length < 2) return '<p class="mute">Hacen falta al menos dos años de datos.</p>';
  const step = Math.max(1, Math.ceil(pts.length / 220)), p = pts.filter((_, i) => i % step === 0 || i === pts.length - 1), W = 320, H = 116, max = Math.max(1, ...p.map((q) => q[1])), x0 = p[0][0], x1 = p[p.length - 1][0];
  const X = (v: number) => ((v - x0) / Math.max(1, x1 - x0)) * W, Y = (v: number) => H - 4 - (v / max) * (H - 16);
  return `<figure class="chart" data-pts='${JSON.stringify(p)}' data-label="${esc(label)}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}: de ${p[0][1]} a ${p[p.length - 1][1]}, máximo ${max}"><line x1="0" x2="${W}" y1="${Y(max)}" y2="${Y(max)}" class="grid"/><line x1="0" x2="${W}" y1="${H - 4}" y2="${H - 4}" class="grid"/><path d="M${p.map((q) => `${X(q[0]).toFixed(1)} ${Y(q[1]).toFixed(1)}`).join('L')}" class="ln"/><line class="cross" y1="0" y2="${H}" x1="-9" x2="-9"/></svg><figcaption><span>año ${Math.floor(x0)}</span><output>máx. ${max.toLocaleString('es-AR')}</output><span>año ${Math.floor(x1)}</span></figcaption></figure>`;
}
