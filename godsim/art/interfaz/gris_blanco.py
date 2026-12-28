"""Pasa el tema blanco y dorado a gris y blanco: marcos (PNG incrustados en tema.css) y colores fijos.
Uso: python3 gris_blanco.py tema_claro.css tema.css. El tema claro es el que trajo el paquete de interfaz (commit 980d2a9).
Los dibujos de colores (íconos, sprites) no se tocan."""
import base64, colorsys, io, re, sys
from PIL import Image

def tone(r, g, b, dark=False):
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255); L = 0.3 * r + 0.59 * g + 0.11 * b
    if not (s < 0.12 or 0.03 < h < 0.2): return r, g, b
    # El mármol y el papel quedan blancos; el oro, gris medio; los bordes, casi negros. Un punto de azul para que no se vea sucio.
    if s < 0.2 and L > 150: k = min(255, L + (255 - L) * 0.35)
    else: k = L * 0.92
    if dark: k = 26 + k * 0.4
    return round(min(255, k * 0.985)), round(min(255, k)), round(min(255, k * 1.02))

def png(m):
    name = m.group(1)[4:].split(':')[0]; im = Image.open(io.BytesIO(base64.b64decode(m.group(2)))).convert('RGBA'); dark = name.startswith('oro')  # Lo elegido lleva texto blanco.
    im.putdata([(*tone(*p[:3], dark), p[3]) for p in list(im.getdata())]); o = io.BytesIO(); im.save(o, 'PNG', optimize=True); return m.group(1) + base64.b64encode(o.getvalue()).decode() + ')'

FIXED = {'fdeebf': '#dfe3e7', 'f8dc84': '#6e757d', 'fdf6df': '#f3f5f7', 'fff0b0': '#dde1e5', 'd29a2e': '#565c64'}
def hexa(m):
    t = m.group(1); a = ''
    if t in FIXED: return FIXED[t]
    if len(t) in (3, 4): t = ''.join(c * 2 for c in t)
    if len(t) == 8: t, a = t[:6], t[6:]
    return '#' + ''.join(f'{c:02x}' for c in tone(*(int(t[i:i + 2], 16) for i in (0, 2, 4)))) + a

src = open(sys.argv[1], encoding='utf8').read(); css, art = src.split('/* ---- dibujos ---- */')
css = re.sub(r'(--p-[a-z-]+:url\(data:image/png;base64,)([^)]+)\)', png, css)
keep = []; css = re.sub(r'url\([^)]*\)', lambda m: (keep.append(m.group(0)), f'@@{len(keep) - 1}@@')[1], css)
css = css.replace('{background:var(--go);color:#33230f}', '{background:var(--go);color:var(--go-ink)}').replace('color:#33230f', 'color:var(--ink)')
# Los colores con significado no son decoración: se quedan.
safe = ['3c7434', '7a3fc0', '2f6a9c', '1f4a78', 'c65a45', '7a4fc0', '2f6fb5', 'b83c2c', '946200', 'a8408a', '257a5c', 'a8560f', '547a1c']
for i, c in enumerate(safe): css = css.replace('#' + c, f'~~{i}~~')
rest = css.split(';--side:372px;', 1)[1]
rest = re.sub(r'#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b(?!\{)', hexa, rest)
rest = re.sub(r'~~(\d+)~~', lambda m: '#' + safe[int(m.group(1))], rest)
head = ('/* GODSIM - tema gris y blanco. Cargar DESPUES del CSS del juego. Sale de art/interfaz/gris_blanco.py. */\n'
        ':root{color-scheme:light;--bg:#ffffff;--bg2:#f1f3f5;--bg3:#d5dade;--line:#a5acb4;--ink:#23272c;--dim:#555c65;--go:#5c636c;--go-ink:#fff;--bad:#ad3527;--gold:#4a5159;--oro:#7d858e')
css = re.sub(r'@@(\d+)@@', lambda m: keep[int(m.group(1))], head + ';--side:372px;' + rest)
# La barra de arriba y la bandeja, un tono más grises que las ventanas: separan el mapa de lo que se lee.
css += '#top,#tray,#play:not(.brief){background-color:#e2e6ea;background-blend-mode:multiply}\n'
open(sys.argv[2], 'w', encoding='utf8').write(css + '/* ---- dibujos ---- */' + art)
