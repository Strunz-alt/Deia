# Etapa de corrección (pedido textual)

En GODSIM (carpeta godsim/) quiero una etapa sólo de corrección: nada de sistemas nuevos. Primero los errores comprobados, después los desequilibrios y al final una revisión por áreas. Leé antes ARCHITECTURE.md y ROADMAP.md.

## Método
- Antes de arreglar algo, reproducilo con una prueba que falle. Después arreglá la causa, no el síntoma.
- Lo que sigue se midió en la versión 786df9e: si algo ya cambió, decímelo y seguí.
- Buscá el mismo error en otros lugares.

## Parte A. Errores comprobados
1. ui/app.ts, frame: requestAnimationFrame está al final. Si algo falla antes, el juego queda congelado sin aviso. Tiene que seguir andando, avisar una vez, ofrecer exportar la partida y guardar el detalle. Si el error se repite, pausá en lugar de llenar de avisos. No autoguardes después de un error de simulación.
2. ui/app.ts, AUTO: un solo guardado que se pisa cada 30 segundos. Hacé uno por mundo, con 3 copias rotativas y límite de espacio. Empezar otro mundo no puede borrar el anterior. Si una copia no abre, ofrecé la anterior.
3. regions/life.ts, visit: todo regreso de expedición se registra con importancia 3, aunque no traiga nada. Son el 51 % de los hechos importantes. Sin hallazgo: importancia 1 y agrupado. Primera visita, hallazgo raro o tragedia: 3. Una región agotada deja de atraer por un tiempo y una banda no repite el mismo lugar decenas de veces.
4. Referencias a muertos: esclavos con dueño muerto (23 detecciones en la semilla beta), muertos dentro de unidades de reserva, alcalde, jefe de escuela y vecino de ciudad desaparecida. Resolvé la herencia o la libertad del esclavo según la ley, y revisá todo lo que guarda un id de persona.
5. divine/powers.ts, tsunami: lejos del mar sale sin hacer nada. Mostrá el motivo antes de gastarlo. Revisá todos los poderes y herramientas: ninguno puede fallar en silencio.
6. Textos: "la casa casa X" (military/corps.ts, ui/forces.ts y otros: el nombre ya incluye "casa"); epidemias sin concordancia (entities/names.ts: "Sudor negra", "Mal amarilla"); "pueblo fundada" (ui/town.ts, según el género de la etapa); "de 2 años a 1 años" en leyes. Usá funciones comunes para artículo, género y plural, y una prueba que recorra los textos generados en 100 años.

## Parte B. Desequilibrios
1. Guerras: 4 en 200 años (alfa), 4 en 160 (mixto), 21 en 170 (beta). De 31, 12 sin caídos y 20 con la desaparición de un reino. Buscá por qué, sin bajar el umbral a ciegas. Que perder no signifique desaparecer casi siempre: tributo, pérdida de una ciudad, vasallaje.
2. Un solo reino: en alfa, 27 ciudades y nadie más desde el año 130. Gobernar lejos tiene que costar: distancia, lealtades, gobernadores ambiciosos, herencias divididas. Que haya caminos creíbles hacia nuevos reinos, sin obligarlos.
3. Envejecimiento: entities/life.ts, roomFor corta los nacimientos cerca del tope. En alfa la edad media pasó de 17 a 41 años. Reemplazá el corte por frenos naturales (tierra, comida, vivienda, enfermedad, emigración) y dejá el tope como último recurso, sin romper la pirámide de edades.
4. Partidas pesadas: hasta 9.000 muertos con ficha completa. Compactá a los anónimos sin romper familias, favoritos, narrador ni crónica.
5. Velocidad: con unos 2.100 habitantes, cerca de 6 segundos por año; el imperio de 10.000, 225 ms por día (máquina cargada). Medí por sistema y atacá los tres más caros. Si no se sostiene la velocidad elegida, mostralo.

## Parte C. Revisión por áreas
Creá docs/auditoria.md con una tabla: área, qué promete, cómo se comprobó, resultado, arreglo. Para cada una respondé: ¿se activa sola?, ¿con qué frecuencia?, ¿tiene consecuencias?, ¿se ve?, ¿se puede jugar?, ¿falla en silencio?
Áreas: terreno y clima; animales y criaturas; necesidades y trabajo; economía y comercio; construcción; familia y casas; memoria y metas; leyes y justicia; gobierno y revueltas; diplomacia; ejércitos, batallas y asedios; barcos; magia; credos y fe; regiones y aventureros; saberes; crónica y narrador; poderes; edición; manejar a una persona; guardado; celular.
En unas 600 años de muestra no aparecieron 75 de 254 leyes ni 5 de los 9 planes militares más complejos que revisé por encima. Es una muestra cada 5 años, así que primero medí de verdad. Lo que nunca aparece: arreglá la condición, dejalo sólo como opción manual o proponeme sacarlo.
No borres contenido sin preguntarme.

## Herramienta permanente
npm run auditoria: corre varias semillas y mezclas de razas y falla si encuentra excepciones, números inválidos, depósitos negativos, referencias a muertos, reinos sin ciudades, huestes de más de 4 años, textos rotos o un tipo de hecho que supere el 25 % de la crónica. Además muestra guerras, reinos, edades, velocidad y peso de la partida. Que también haga clic en todos los controles, con eventos de puntero reales, en PC y celular.

## Reglas
- Determinismo, partidas viejas que abren y mismas órdenes = mismo mundo.
- Un commit por error, con su prueba. No debilites pruebas.
- Si un arreglo cambia el equilibrio, medí antes y después con las mismas semillas.
- La prueba de años de vida con peleas, en tests/combat.test.ts, puede pasar el minuto en máquinas lentas: dale un margen explícito.

## Orden
A1 y A2 primero. Después el resto de A, y PARÁ para mostrarme. Luego B, un punto por vez. Al final C, por tandas de cuatro áreas.
En cada etapa: npm run typecheck, pruebas y npm run build. Al terminar, dame qué se arregló, qué no pudiste reproducir y qué queda pendiente.
