# Hoja de ruta

Estado: **primera versión jugable terminada**. Actualizar este archivo en cada etapa.

## Terminado

- [x] **1. Base**: generación con semilla (4 tamaños, 3 formas), 20 biomas, cámara, editor de terreno, calendario, velocidades, guardado manual y automático, archivos.
- [x] **2. Vida**: 10 animales con cadena alimentaria, vegetación, clima, 4 especies, personas con necesidades, familia, personalidad y biografía.
- [x] **3. Economía**: asentamientos autónomos, oficios, producción, consumo, construcción, precios, caravanas, expansión y migración.
- [x] **4. Política**: reinos, sucesión, leyes, diplomacia, vasallaje, rebeliones, 21 técnicas.
- [x] **5. Guerra**: ejércitos, batallas, asedios, conquista, tratados.
- [x] **6. Cultura e historia**: religiones, cismas, culturas, crónica por siglos.
- [x] **7. Poderes**: 6 dones y 13 desastres con consecuencias en el mundo.

## Falta de la visión original

- [ ] Sonido y música.
- [ ] Formaciones de batalla elegidas por cada general y más unidades especiales.
- [ ] Exploración naval con flotas propias (hoy sólo se cruza el mar para colonizar o comerciar).
- [ ] Más capas: rutas comerciales y alianzas dibujadas en el mapa.
- [ ] Obras de arte, libros y monumentos con autor.
- [ ] Edición directa de una persona o de un reino.

## Equilibrio por ajustar

- Algunas semillas terminan dominadas por una sola especie (en la semilla `beta` los humanos y los elfos se extinguen antes del año 220).
- Los grandes carnívoros y los uros suelen extinguirse en dos siglos.
- Un mismo pueblo puede rebelarse muchas veces: aparecen guerras de independencia numeradas hasta X.
- Los reinos avanzados cubren de campos y murallas casi toda su tierra.

## Técnica

- [ ] Mover la simulación a un Web Worker para más de 3.000 habitantes.
- [ ] Reproducir una bitácora de órdenes desde la interfaz.
- [ ] Migraciones de partidas cuando cambie `State.version`.
- [ ] Pruebas automáticas de interfaz (hoy se verifica con un guion de navegador manual).
