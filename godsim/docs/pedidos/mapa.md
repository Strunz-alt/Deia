# Mapa nuevo (pedido textual)

En GODSIM (carpeta godsim/) quiero rehacer la generación y el dibujo del mapa: tierra firme limpia, biomas grandes y reconocibles, y estilo de bloques de píxeles, como los juegos de dioses en 2D (el aire de WorldBox, sin copiar sus gráficos). Conservá las zonas con nombre, que me encantan, y ampliá la idea. Leé antes ARCHITECTURE.md (mapa, suelo, biomas, regiones) y docs/pedidos/biomas.md.

## Lo que se midió (192×144, tierra 45 %, 6 semillas por forma)
- Cuerpos de agua separados por mapa, en promedio: Continentes 202, de los que 186 tienen 12 casillas o menos y 112 una sola; Pangea 104 y 57 de una; Archipiélago 451 y 283 de una.
- Manchas de Llanura: unas 130 por mapa, mediana de 2 casillas. Bosque 145, Colinas 187. La costa rocosa aparece en unos 380 pedazos y la playa en 600.
- Volcán: 2 casillas en todo el mapa. Oasis: en cerca de la mitad de los mapas. Yermo y Lava no salen al generar.
- Archipiélago parece ruido: más de 120 islotes de 12 casillas o menos.

## Causas probables (verificalas)
- world/worldgen.ts: el agua interior bajo el nivel del mar queda como lago sin importar el tamaño, y fill - elev > 4.5 convierte cada pozo del ruido en otro lago. La elevación usa 6 octavas, con demasiado detalle fino.
- classify decide bioma casilla por casilla, sin agrupar ni limpiar después.
- regions/place.ts: la hidra y el dragón eligen terreno por azar en cada casilla y dejan un salpicado parejo.
- render/soil.ts, where: a propósito redondea esquinas y deforma los bordes con ruido. De ahí sale el aspecto orgánico.

## Parte A. Generación

### 1. Agua
- Ningún lago de menos de 15 a 20 casillas. Los pozos chicos se rellenan con el terreno vecino.
- Entre 2 y 8 lagos por mapa mediano, con forma compacta. Nada de agua salpicada en el interior.
- Entre 3 y 8 ríos importantes: nacen en montaña o lago, llegan al mar, se ensanchan y no corren en paralelo pegados. Los hilos cortos se borran.
- Se eliminan los islotes de 1 a 5 casillas, salvo arrecifes o cadenas de islas puestas a propósito.
- Sin istmos, penínsulas ni canales de una casilla por accidente.
- La proporción de tierra pedida se respeta después de limpiar: hoy, con 45 %, quedan cerca de 40 %.

### 2. Biomas grandes
- Generá por zonas: clima y relieve definen provincias, cada una con un bioma principal, uno secundario y transiciones con sentido.
- Mancha mínima de 25 a 30 casillas para los comunes; las menores se unen al vecino que corresponda. Excepciones: oasis, volcán, playa.
- La costa es una franja continua: tramos largos de playa y tramos largos de roca, no alternados casilla por medio.
- Las montañas forman cordilleras, con colinas alrededor y cumbres adentro, y dejan pasos.
- Los volcanes son una montaña reconocible, con cráter y tierra volcánica.

### 3. Que aparezcan
- Un mundo mediano templado tiene al menos 10 biomas terrestres con presencia real: 1 % o más de la tierra cada uno.
- Asegurá siempre llanura, bosque, desierto o sabana, algo frío, algo húmedo y montaña, si el clima elegido lo permite.
- Los raros (encantado, oasis, volcánico, yermo) aparecen seguido, pero no todos en cada mapa.
- En Mundo nuevo: variedad (poca, normal, mucha) y, en avanzado, prender, apagar o reforzar cada bioma.
- Revisá si algún bioma se confunde con otro por color o árboles, y diferencialo.

### 4. Formas de mundo
- Continentes: 2 a 4 masas claras. Pangea: una. Archipiélago: 8 a 20 islas habitables, cada una con lugar para un pueblo.
- Agregá: Anillo, Gran lago, Dos continentes y Todo tierra.
- Vista previa antes de crear, con botón "Otro mapa". Tiene que ser rápida.

## Parte B. Estilo de bloques

### 5. Suelo
- La casilla manda: bordes rectos y escalonados sobre la grilla. Sacá el redondeo y la deformación de where.
- Pocos tonos planos por bioma, saturados y bien distintos. Dos o tres variantes de casilla con marcas simples, sin degradados ni ruido fino.
- Nada de colores mezclados en los bordes. Una fila de píxeles de contorno o sombra alcanza.
- Relieve en escalones: agua, llano, colina, montaña y cumbre, con su pared visible y del mismo alto en todos lados. Tiene que sentirse como bloques apilados.
- Agua: costa, mar y océano en tres tonos planos por escalones, espuma de un píxel y animación de 2 a 4 cuadros.
- De lejos tiene que leerse como un mapa de colores; de cerca, como bloques. Probá todos los aumentos: sin temblor, líneas entre casillas ni suavizado.

### 6. Lo que va encima
- Árboles, rocas y plantas apoyados en la grilla, con siluetas simples por bioma. Que el bosque se entienda sin tapar gente ni caminos.
- Mantené los sprites actuales de personas, edificios y árboles. Si alguno desentona, mostrámelo antes de rehacerlo.
- Caminos, campos y murallas siguen la misma grilla.
- Minimapa con los mismos colores.

Antes de aplicar el estilo, haceme tres variantes del mismo lugar, en tres aumentos: bloques puros, bloques con esquinas apenas recortadas, y bloques con más relieve. PARÁ y dejame elegir.

## Parte C. Lugares con nombre

### 7. Más zonas únicas
- Mantené las ocho regiones actuales, sus criaturas e historias. Su borde y su interior tienen que ser claros: el pantano, un pantano con uno o dos lagos, no puntitos; la cordillera, una cordillera.
- Entre 3 y 6 por mundo según el tamaño, sin superponerse y sobre un terreno que les corresponda.

### 8. Geografía común con nombre
- Nombrá también lo grande: bosques, cordilleras, desiertos, lagos, ríos, mares, bahías e islas.
- Al principio, un nombre descriptivo. Después cada pueblo puede darle el suyo, según lo que pasó: "Bosque de los Ahorcados", "Paso de Ferez". Los nombres viejos quedan en la historia.
- Dos pueblos pueden llamar distinto al mismo lugar.
- La crónica usa esos nombres: "cruzaron el río Lumar", no "cruzaron un río".
- En el mapa aparecen según el aumento, sin amontonarse, y se pueden apagar. Al tocar uno: qué es, quién le puso el nombre y qué pasó ahí.
- Quien juega puede renombrar cualquiera.

## Metas (al menos 20 semillas por forma)
- Cero lagos menores al mínimo y cero cuerpos de agua de una casilla.
- Menos de 12 cuerpos de agua interiores por mapa mediano.
- Menos del 5 % de la tierra en manchas de 12 casillas o menos, sin contar costa, ríos ni excepciones.
- La mayor masa de tierra tiene lugar para varios reinos.
- Todos los pueblos iniciales nacen en un lugar habitable, con agua y comida cerca.
Agregá scripts/mapas.ts (npm run mapas): genera una lámina con muchos mapas, las mediciones y un aviso si alguno no cumple.

## Reglas
- Las partidas guardadas conservan su terreno, casilla por casilla. Se ven con el estilo nuevo, pero no se regeneran.
- Misma semilla y mismas opciones = mismo mapa. Avisame que las semillas viejas darán mapas nuevos.
- Lo que el jugador pinta a mano no se limpia solo. La limpieza es sólo al generar.
- Cuidá lo que depende del terreno: pesca, minerales, puertos, razas de agua, montaña y pantano, ríos cruzables, migración de animales, clima y regiones. Con menos charcos, revisá que nadie se quede sin agua.
- Compará antes y después, con 5 semillas y 100 años: población, ciudades, hambre, sed, guerras y barcos.
- Un mapa mediano se genera en menos de 2 segundos. El dibujo no puede costar más que hoy.
- Pruebas: tamaño mínimo de lagos y manchas, ríos que llegan, variedad de biomas, formas, nombres sin repetir, determinismo y partida vieja intacta.

## Orden de trabajo
1. Medición y lámina de mapas de hoy.
2. Agua y biomas. PARÁ y mostrame la lámina nueva.
3. Tres variantes de estilo. PARÁ para que elija.
4. Estilo elegido en suelo, relieve, agua y minimapa.
5. Formas y vista previa.
6. Regiones y nombres.
Un commit por etapa. En cada una: npm run typecheck, pruebas y npm run build, y capturas del juego a tres aumentos. Al final actualizá ARCHITECTURE.md y ROADMAP.md y decime qué quedó flojo.
