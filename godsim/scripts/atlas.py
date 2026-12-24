"""Junta los dibujos de art/sprites en una sola hoja: src/render/art/atlas.png y atlas.json.

Uso: python3 scripts/atlas.py   (necesita Pillow). Correrlo cada vez que cambie un dibujo.
Cada entrada del json es [x, y, ancho de un cuadro, alto, cuadros]."""
import json, pathlib
from PIL import Image

RAIZ = pathlib.Path(__file__).resolve().parent.parent
TIRAS = {'cuerpo': 3, 'ropa': 3, 'animal': 3, 'mito': 2, 'guarida': 2, 'arbol': 3, 'suelo': 4, 'borde': 16, 'camino': 16, 'yacimiento': 2, 'barco': 2, 'pila': 3,
         'labranza': 2, 'nieve_encima': 4, 'ceniza': 2, 'radiacion': 2, 'corrupcion': 2, 'olas': 4, 'planta_arbusto': 2, 'planta_flores': 4, 'planta_pasto': 3, 'planta_junco': 2, 'planta_cactus': 2, 'planta_cultivo': 4,
         'efecto_estandarte': 4, 'efecto_bandera': 4, 'efecto_llama': 4, 'efecto_humo': 6, 'efecto_nube': 4, 'efecto_tajo': 3, 'efecto_explosion': 8, 'efecto_rayo': 4, 'efecto_roca': 2, 'efecto_bola_fuego': 4, 'efecto_hielo': 4, 'efecto_arcano': 4,
         'efecto_milagro': 6, 'efecto_cura': 6, 'efecto_veneno': 4, 'efecto_polvo': 4, 'efecto_tornado': 6, 'efecto_tsunami': 4, 'efecto_lluvia': 2, 'efecto_nieve': 2, 'efecto_hongo_atomico': 10, 'efecto_globo': 6}
ANCHO = 2048

dibujos = {p.stem: Image.open(p).convert('RGBA') for p in sorted((RAIZ / 'art/sprites').glob('*.png'))}
x = y = alto = 0
sitio, mapa = {}, {}
for n, im in sorted(dibujos.items(), key=lambda d: (-d[1].height, d[0])):
    if x + im.width > ANCHO: x, y, alto = 0, y + alto, 0
    c = TIRAS.get(n, TIRAS.get(n.split('_')[0], 1))
    assert im.width % c == 0, f'{n}: {im.width} no se divide en {c} cuadros'
    sitio[n], mapa[n] = (x, y), [x, y, im.width // c, im.height, c]
    x, alto = x + im.width, max(alto, im.height)
hoja = Image.new('RGBA', (ANCHO, y + alto))
for n, im in dibujos.items(): hoja.paste(im, sitio[n])
fuera = RAIZ / 'src/render/art'
hoja.save(fuera / 'atlas.png', optimize=True)
(fuera / 'atlas.json').write_text('{\n' + ',\n'.join(f'"{n}": {json.dumps(m)}' for n, m in sorted(mapa.items())) + '\n}\n')
print(len(mapa), 'dibujos', hoja.size, (fuera / 'atlas.png').stat().st_size // 1024, 'KB')
