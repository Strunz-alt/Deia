export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const $ = <T extends HTMLElement = HTMLElement>(q: string, r: ParentNode = document) => r.querySelector<T>(q)!;
/** Enlace interno: al pulsarlo se inspecciona o centra la entidad. */
export const link = (kind: string, id: number, text: string) => `<button class="lk" data-go="${kind}:${id}">${esc(text)}</button>`;
export const bar = (label: string, v: number, max = 100, bad = false) => `<div class="bar${bad ? ' bad' : ''}"><span>${esc(label)}</span><i><b style="width:${Math.max(0, Math.min(100, (v / max) * 100)).toFixed(0)}%"></b></i><em>${Math.round(v)}</em></div>`;
export const row = (k: string, v: string) => `<div class="kv"><dt>${esc(k)}</dt><dd>${v}</dd></div>`;
export const sw = (c: string) => `<i class="sw" style="background:${c}"></i>`;
export const sec = (t: string, body: string) => (body ? `<section><h3>${esc(t)}</h3>${body}</section>` : '');
/** Curva de una sola serie con lectura al pasar el puntero. */
export function lineChart(pts: [number, number][], label: string): string {
  if (pts.length < 2) return '<p class="mute">Hacen falta al menos dos años de datos.</p>';
  const step = Math.max(1, Math.ceil(pts.length / 220)), p = pts.filter((_, i) => i % step === 0 || i === pts.length - 1), W = 320, H = 116, max = Math.max(1, ...p.map((q) => q[1])), x0 = p[0][0], x1 = p[p.length - 1][0];
  const X = (v: number) => ((v - x0) / Math.max(1, x1 - x0)) * W, Y = (v: number) => H - 4 - (v / max) * (H - 16);
  return `<figure class="chart" data-pts='${JSON.stringify(p)}' data-label="${esc(label)}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}: de ${p[0][1]} a ${p[p.length - 1][1]}, máximo ${max}"><line x1="0" x2="${W}" y1="${Y(max)}" y2="${Y(max)}" class="grid"/><line x1="0" x2="${W}" y1="${H - 4}" y2="${H - 4}" class="grid"/><path d="M${p.map((q) => `${X(q[0]).toFixed(1)} ${Y(q[1]).toFixed(1)}`).join('L')}" class="ln"/><line class="cross" y1="0" y2="${H}" x1="-9" x2="-9"/></svg><figcaption><span>año ${x0}</span><output>máx. ${max}</output><span>año ${x1}</span></figcaption></figure>`;
}
