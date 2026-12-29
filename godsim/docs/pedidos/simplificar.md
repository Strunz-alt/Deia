# Simplificar: razas, culturas e interfaz

Este es el documento de la etapa 1. **No cambia nada del juego**: dice qué hay, adónde iría cada cosa y qué hay que decidir. El pedido completo está al final.

## 1. Qué se verificó

Medido en el juego anterior a este pedido, con el mundo antiguo a los ocho años. Capturas en `simplificar/antes/`: [1366×768](simplificar/antes/1366x768.jpg), [1440×900](simplificar/antes/1440x900.jpg), [1920×1080](simplificar/antes/1920x1080.jpg) y [390×844](simplificar/antes/390x844.jpg).

Alto de la barra abierta, en píxeles y en parte de la pantalla:

| Pestaña | Botones | 1366×768 | 1440×900 | 1920×1080 | 390×844 | Nombres cortados a 1366 |
|---|---|---|---|---|---|---|
| A mano | 0 | 131 (17 %) | 131 (15 %) | 116 (11 %) | 195 (23 %) | ninguno |
| Mundo | 22 | 220 (29 %) | 220 (24 %) | 205 (19 %) | 147 (17 %) | Historias y plegarias, Destacados, Diplomacia, Comparar |
| Creación | 7 | 230 (30 %) | 230 (26 %) | 215 (20 %) | 189 (22 %) | ninguno |
| Vida | 13 | 191 (25 %) | 191 (21 %) | 177 (16 %) | 189 (22 %) | Elfos silvanos, Elfos marinos |
| Civilizaciones | 9 | 208 (27 %) | 208 (23 %) | 194 (18 %) | 278 (33 %) | ninguno |
| Naturaleza | 6 | 208 (27 %) | 208 (23 %) | 194 (18 %) | 278 (33 %) | Inundación |
| Militar | 5 | 208 (27 %) | 208 (23 %) | 194 (18 %) | 278 (33 %) | Diplomacia |
| Magia | 6 | 191 (25 %) | 191 (21 %) | 177 (16 %) | 189 (22 %) | Purificación, Inmortalidad |
| Destrucción | 10 | 148 (19 %) | 148 (16 %) | 133 (12 %) | 147 (17 %) | Lluvia ácida, Corrupción |
| Administración | 4 | 208 (27 %) | 208 (23 %) | 194 (18 %) | 206 (24 %) | ninguno |
| Vista | 19 | 254 (33 %) | 254 (28 %) | 239 (22 %) | 164 (19 %) | Temperatura, Formaciones, Toda la gente |

- Se confirma: 45 razas, 141 culturas, 220 px a 1440×900, 205 a 1920×1080 y fondo siempre de 1280 px, aun con cuatro botones.
- **Distinto de lo que dice el pedido:** a 1366×768 la barra llega a 220 px en Mundo (29 %) y a 254 en Vista (33 %). Los 148 px son los de Destrucción.
- **Distinto:** Mundo tiene hoy 22 botones y no 20. Se sumaron Historias y plegarias, y Destacados.
- **No estaba en el pedido:** la ficha de reino también tiene 14 solapas. Es la más cargada junto con la de persona.
- Mundo nuevo: 134 controles y 1857 px de alto. En una pantalla de 768 se ve poco más de un tercio, y «Crear mundo» queda al final.
- A 1366×768, con la barra abierta, en la ficha de Persona ni siquiera entran las solapas.
- El cartel «Historias: 4 novedades» tapa la ficha abierta. Se arregla en la etapa 2.

## 2. La barra

Metas: 130 px o menos a 1440×900 y a 1920×1080; 110 o menos a 1366×768.

| Pieza | Hoy | Propuesta |
|---|---|---|
| Pestañas | ícono sobre nombre, 40 px | ícono al lado del nombre, 30 px; a 1366 sólo la abierta muestra el nombre y las demás lo dicen al pasar el cursor y al lector de pantalla |
| Subcategorías | fila propia de 40 px | fila fina de 24 px. Con tres o menos, en la misma línea que las herramientas |
| Herramientas | hasta tres filas | una fila de 56 px, con flechas, rueda y un borde difuminado que avisa que hay más |
| Fondo | 1280 px siempre | el ancho del contenido, centrado |
| «Ventanas» de cada categoría | casilleros | enlaces chicos al final de la fila fina |
| Poder elegido | la bandeja sigue abierta | una línea: poder, pincel, opciones, cancelar. Un clic la vuelve a abrir |
| Opciones de construir (terminado, nivel, estilo) | segunda fila | un botón «Opciones» que las despliega |

Nombres que hoy no entran y cómo quedarían: Historias y plegarias → Historias; Elfos silvanos → Silvanos; Elfos marinos → Marinos; Temperatura → Calor; Formaciones → Filas; Toda la gente → Gente; Purificación → Purificar; Inmortalidad → Inmortal; Lluvia ácida → Ácido; Corrupción → Corromper. El resto (Destacados, Diplomacia, Comparar, Inundación) entra ajustando el ancho. El nombre completo queda en la ayuda y en el buscador.

## 3. Mundo

| Hoy | Adónde va |
|---|---|
| Crónica, Favoritos, Reinos, Ciudades, Gente, Diplomacia | a la vista |
| Historias y plegarias | a la vista, como pediste: quedan siete |
| Ejércitos, Casas | Más, Poder |
| Destacados | Más, Poder. No figuraba en el pedido; va ahí porque reúne generales, abogados y legisladores |
| Técnica, Credos, Culturas | Más, Saber y fe |
| Bestiario, Gremios | Más, Fantasía |
| Comparar, Datos, Reglas | Más, Análisis |
| Nuevo, Partidas, Ajustes, Ayuda | menú arriba, junto al nombre del mundo |

En modo Administración, Comparar y Datos pasan adelante, como hoy.

## 4. Ficha de persona: 14 solapas a 5

Lo que cada solapa vieja muestra hoy y su destino. **Se saca** quiere decir que el dato está repetido y queda en un solo lugar.

| Solapa vieja | Datos | Destino | Se saca por repetido |
|---|---|---|---|
| Identidad | nombre, apellido, apodo, sexo, edad, nacimiento, raza, cultura, lengua, nacionalidad, residencia, religión, ubicación | Resumen, «Quién es» | profesión y reino, que ya están en la cabecera |
| Identidad | cuerpo de su raza: alimento, descendencia, fuerza, paso, clima, tierras | Persona, «Su raza» (plegada) | |
| Identidad | trabajo: oficio, estado, lugar, horario, paga, antes fue | Resumen, «Qué hace ahora» | |
| Identidad | condición, organización | Vínculos, «Lugares que ocupa» | se repiten en Reputación y Organizaciones |
| Necesidades | cuerpo, mente, entorno | Resumen, «Necesidades»: sólo las que aprietan; el resto, plegado | |
| Memoria | lo que busca, metas anteriores | Resumen, «Qué quiere» | |
| Memoria | lo que vivió | Historia, «Recuerdos»; el último importante, también en Resumen | |
| Memoria | intervenir: darle una meta, venganza, contarle algo | menú Intervenir | |
| Aspecto | cuerpo, piel, ojos, cicatrices, tatuajes | Persona, «Aspecto» | |
| Atributos | atributos y rasgos | Persona, «Atributos» y «Rasgos» | |
| Carácter | los rasgos de carácter | Persona, «Carácter»: primero los tres que más lo definen | |
| Habilidades | saberes, aptitudes, armas, defensa, oficios, magia | Persona, «Habilidades»: primero las cinco mejores | |
| Combate | estado, cifras, protección por zona | Armas y bienes, «En combate» | la salud, que ya está en la cabecera |
| Mando | servicio, dotes, carácter en el mando | Armas y bienes, «Mando»: sólo si mandó o sirvió | valentía, ambición y lealtad, que están en Carácter |
| Inventario | equipo, bienes, peso | Armas y bienes, «Lo que lleva» y «Lo que tiene» | |
| Relaciones | familia, linaje, parentela, amigos, conocidos | Vínculos | |
| Relaciones | obligaciones: impuestos que debe | Armas y bienes, «Lo que tiene» | |
| Organizaciones | cargos, carrera, partidas | Vínculos, «Lugares que ocupa» | |
| Reputación | prestigio, popularidad, autoridad, influencia, ante la justicia, ante la ley | Vínculos, «Qué piensan de él o ella» | patrimonio, grado e instrucción, que están en Armas y bienes |
| Historia | lo que logró, biografía, obra de estudio | Historia | |

Arriba: Jugar, Seguir, Favorito e **Intervenir** (Mudar, Casar, Curar, Volver inmortal, Maldecir, y las cinco acciones de memoria). En los muertos sólo queda Resucitar.

## 5. Ciudad: 11 solapas a 5 (propuesta)

| Nueva | Contiene | De dónde viene |
|---|---|---|
| **Resumen** | qué le falta, lo próximo que hará, crisis, vecinos ilustres, anales | Resumen, Gente |
| **Gente y trabajo** | población, vivienda, malestar y qué se pide, cupos de oficios, condiciones de trabajo, encender una revuelta | Trabajo, Revueltas y la población de Resumen |
| **Economía y obras** | reservas, precios, comercio, cuentas, obras, edificios, adornos | Economía, Obras |
| **Gobierno** | quién gobierna, autonomía, ordenanzas, costumbres, organigrama, jerarquía, escuelas y saberes | Gobierno, Instituciones, Jerarquía, Saberes |
| **Defensa** | guarnición, cadena de mando, murallas, barrios, hechos de armas, gremio de aventureros | Ejército y la defensa de Resumen |

Saberes va en Gobierno, «Escuelas», porque son la misma gente y los mismos edificios. Si te parece mejor que tenga solapa propia, quedan seis.

## 6. Reino: 14 solapas a 6 (propuesta)

| Nueva | Contiene | De dónde viene |
|---|---|---|
| **Resumen** | estado, ciudades, relaciones, historia del reino | Resumen, Historia |
| **Gobierno** | régimen, bandos, consejeros, organigrama, jerarquía, cambiar el régimen | Gobierno, Instituciones, Jerarquía |
| **Leyes** | leyes, códigos, doctrina, historia jurídica | Leyes, Códigos, Doctrina, Historia jurídica |
| **Sociedad y justicia** | clases, casas, sucesión, desigualdad, juicios, delitos | Sociedad, Justicia |
| **Economía** | indicadores, rumbo, presupuesto, impuestos, deuda, trabajo | Economía, Tributos |
| **Ejército** | igual que hoy | Ejército |

Leyes es la más cargada: adentro lleva un selector fino con sus cuatro partes, porque cada una tiene su lista y sus filtros.

## 7. Crónica: 9 solapas a 5 (propuesta)

| Nueva | Contiene | De dónde viene |
|---|---|---|
| **Portada** | igual que hoy, con los avisos nuevos arriba | Portada |
| **Noticias** | lista con filtros; «Rumores» es un filtro más | Noticias, Rumores |
| **Historia** | por sucesos largos o en línea de tiempo | Crónicas, Línea |
| **Libros** | hechos y vidas, de cada reino y ciudad | Libro, Personajes |
| **Medios y avisos** | quién publica, qué se avisa y qué no | Medios, Avisos |

## 8. Cómo se conserva todo

- Cada solapa vieja queda en una tabla `vieja → [nueva, sección]`. Los enlaces internos pasan por ahí: abren la solapa, despliegan la sección y bajan hasta ella. Una prueba recorre las 14, 11, 14 y 9.
- Las preferencias pasan a una versión nueva: favoritas, recientes, teclas y orden se guardan por identificador, que no cambia. Sólo se traduce la pestaña abierta.
- «Volver» recuerda solapa, secciones abiertas y altura.
- En celular la ficha ocupa como mucho 60 % del alto y la barra se pliega al abrirla.

## 9. Mundo nuevo

Tres solapas: **Crear**, **Avanzado** y **Escenarios**.

- Crear: «Crear mundo» arriba y siempre a la vista, tamaño, cantidad de pueblos y las diez tarjetas.
- Avanzado: nombre, semilla, nombre divino, forma, tierra, clima, población máxima, las 45 razas por familia con su frecuencia, cercanía, gente inicial y un solo pueblo por reino.
- Escenarios: el valle de prueba y los reinos con leyes.
- «Permitir razas sobrenaturales» deja de ser un permiso aparte. Pasa a ser, en Avanzado, un botón que prende o apaga de una vez a ese grupo. Elegir una raza siempre alcanza, y no hay dos controles que se contradigan.
- Por defecto quedan prendidas las diez, con seis pueblos: cada mundo muestra seis de las diez.

## 10. Razas: las diez

La lista del pedido se sostiene. Comparé las 45 en trece números, comida, forma de nacer, oficios y tierras (`npx vite-node scripts/parecidas.ts -- --diez`). La distancia va de 0,56 (casi iguales) a más de 3.

| Par más parecido entre las diez | Distancia |
|---|---|
| Humanos y Orcos | 1,56 |
| Humanos y Elfos | 1,65 |
| Humanos y Enanos | 1,77 |
| Elfos y Enanos | 1,84 |

Ninguna elegida es casi igual a otra elegida. **No propongo cambios.** Las parecidas quedan afuera de las destacadas: Goblins, Hombres rata y Kobolds (0,56 a 0,92), los Elfos entre sí (0,92 a 1,10), Humanos, Tieflings y Aasimars (1,07 a 1,19), Ogros y Ursinos (1,16), Arpías y Aviaros (1,20), Orcos, Gnolls y Hombres lobo (1,26 a 1,33).

Las cuatro de siempre son las que más trabajo piden: se distinguen por números que en el mapa no se ven.

| Raza | Ya tiene | Falta para reconocerla en 30 segundos |
|---|---|---|
| Humanos | casa de tejado, tres culturas opuestas | un centro propio: plaza con feria. Problema: se dividen y se independizan |
| Elfos | casa en el árbol | no talan alrededor; ancianos que recuerdan. Problema: nacen pocos y una guerra cuesta un siglo |
| Enanos | casa en la roca | galería central y boca de mina a la vista. Problema: la veta se agota |
| Orcos | choza y empalizada | arena central de combate. Problema: se pelean por el mando cuando muere quien manda |
| Centauros | carpas, velocidad 1,5 | pueblo ancho y sin murallas, pista de carrera. Problema: el cerro y el hambre de tanto cuerpo |
| Aviaros | nido alto, vuelo | percha central; se los ve cruzar agua. Problema: frágiles en el suelo |
| Tritones | casa de coral, nado | ciudad sobre la orilla. Problema: lejos del agua no viven |
| Insectoides | colmena, reinas que ponen | reina visible en el centro. **Hoy nunca faltan reinas:** el juego toma a las más viejas del pueblo y la crisis no puede pasar |
| Gólems | taller y piedra | verlos tallar uno; el patio del taller. Problema: sin piedra se gastan |
| Esqueletos | cripta, rito | el círculo del rito con el muerto que vuelve. **Hoy nacen aunque no haya muertos:** si no encuentra ninguno, el rito «convoca» a alguien de la nada. Eso contradice su regla |

Los dos puntos en negrita son cambios de reglas y van en commits aparte, con parámetros para todas las razas (de cuántas reinas depende la cría, cuánto tarda en criarse una nueva, si el rito exige un muerto). Las mediciones por raza, con varias semillas, van en la etapa 6: antes y después de cada par.

## 11. Culturas

Comparé las 153 parejas de culturas de una misma raza en gobierno, leyes, oficios, armas, defensa y casa.

**No hay ninguna pareja casi idéntica.** Ninguna coincide en más de tres de los seis puntos, y 82 no coinciden en ninguno. El problema no es que estén repetidas sino que la diferencia no se ve. Las únicas tres que llegan a tres puntos:

| Raza | Culturas | En qué coinciden | En qué no |
|---|---|---|---|
| Titanes | Clanes elementales y Titanes errantes | gobierno, oficios, casa | leyes, armas, defensa |
| Insectoides | Repúblicas de castas y Ciudades independientes | gobierno, defensa, casa | leyes, oficios, armas |
| Zorros | Reinos caravaneros y Repúblicas diplomáticas | gobierno, defensa, casa | leyes, oficios, armas |

No propongo fusionar ninguna. Límite de la comparación: mira esos seis puntos. Todas las culturas de una raza comparten rito, y las de una misma forma de sociedad comparten leyes con las de otras razas; eso no figura acá.

Las 141 se reparten en 22 formas de sociedad. Las más comunes: reino (16), ciudades de comercio (15), pueblo andariego (15) y clanes (12).

Culturas emblema propuestas, elegidas por contraste en casa, defensa y gobierno:

| Raza | Emblemas |
|---|---|
| Humanos | Reinos feudales, Repúblicas mercantiles, Nómadas de las estepas |
| Elfos | Altos reinos élficos, Clanes de la fronda |
| Enanos | Reinos de las montañas, Repúblicas de los gremios |
| Orcos | Imperios guerreros, Pastores de la llanura |
| Centauros | Confederaciones de las praderas, Reinos forestales |
| Aviaros | Imperios celestes, Confederaciones migratorias del ala |
| Tritones | Imperios submarinos, Repúblicas portuarias |
| Insectoides | Imperios colmena, Clanes errantes del enjambre |
| Gólems | Ciudades de constructores, Órdenes guardianas |
| Esqueletos | Legiones eternas, Comunidades libres de huesos |

## 12. Para decidir

1. ¿Va el reparto de ciudad (5), reino (6) y Crónica (5)?
2. ¿Van las diez razas tal como las pediste y las 21 culturas emblema de arriba?
3. ¿Va que los Esqueletos dejen de crecer sin muertos y que una colmena pueda quedarse sin reina? Los mundos nuevos van a cambiar; en una partida vieja también rige desde que se abre.
4. ¿Destacados queda en Más, Poder?

---

# Pedido completo

En GODSIM (carpeta godsim/) quiero resolver dos problemas: hay mucha cantidad de razas y culturas sin diferencia visible, y la interfaz ocupa y reparte mal el espacio. No borres contenido ni agregues razas o culturas nuevas: hay que elegir, diferenciar, ordenar y esconder bien. Leé antes ARCHITECTURE.md, ROADMAP.md y docs/interfaz-auditoria.md.

## Lo que se midió en la versión publicada
- 45 razas en 5 familias y 141 culturas. En Mundo nuevo aparecen todas juntas, cada una con su frecuencia.
- Alto de la barra completa (#bar) abierta: 220 px de 900 (24 %) a 1440×900; 148 de 768 (19 %) a 1366×768; 205 de 1080 (19 %) a 1920×1080. El fondo mide siempre 1280 px de ancho, aunque adentro haya cuatro botones, como en Militar.
- "Mundo" tiene 20 botones: 16 ventanas y 4 de sistema (Nuevo, Partidas, Ajustes, Ayuda).
- La ficha de persona tiene 14 solapas (PTABS en ui/person.ts), la de ciudad 11 (TABS en ui/town.ts) y la Crónica 9 (ui/news.ts).
- Se cortan nombres: "Diploma…", "Elfos silv…", "Elfos ma…".

Verificá esto antes de cambiar nada y sacá capturas de "antes" a 1366×768, 1440×900, 1920×1080 y 390×844.

## PARTE A. Razas y culturas

### 1. Diez razas destacadas
Elegidas porque cada una cambia una regla que el juego ya tiene:
- Humanos: versátiles y de vida corta. Son la referencia.
- Elfos: viven 170 años. Pocas generaciones, memoria larga.
- Enanos: montaña y mina.
- Orcos: fuerza, vida corta, guerra.
- Centauros: los más veloces, malos en la montaña.
- Aviaros: vuelan, cruzan montes y agua.
- Tritones: viven en el agua y no necesitan barcos para cruzar.
- Insectoides: colmena, con pocas reinas que dan a luz.
- Gólems: se tallan en un taller, comen piedra, no se enferman.
- Esqueletos: no comen, y sólo crecen levantando a sus muertos.
Si al revisar encontrás una mejor candidata, proponela con un motivo, sin pasar de diez.

### 2. Que la diferencia se vea
Cada destacada tiene que reconocerse en 30 segundos de mirar el mapa, sin abrir ninguna ficha:
- Silueta: distinguible en negro y a la escala normal de juego.
- Ciudad: forma de asentarse, vivienda y un edificio o elemento central propios. Usá lo que ya existe en render/art/dwellings.ts y styles.ts antes de dibujar.
- Conducta: algo que sólo ellos hacen y se ve (la reina en el centro de la colmena, el taller donde se talla un gólem, el rito que levanta muertos).
- Una fortaleza y una debilidad que cambien cómo viven y cómo pelean.
- Un problema propio que genere historias: un pueblo de esqueletos sin muertos se apaga, una colmena sin reina entra en crisis.
Regla del proyecto: ningún sistema pregunta por una raza con nombre, sino por parámetros. Si falta un parámetro, agregalo a la tabla para todas.

Medilo: corré mundos de prueba con una sola raza cada uno, varias semillas, y compará población, velocidad de crecimiento, tamaño de ciudades, guerras y causas de muerte. Mostrame una tabla. Si dos destacadas dan mundos casi iguales, diferencialas. Ninguna tiene que extinguirse siempre ni dominar siempre.

### 3. Culturas
- Las 141 siguen existiendo y apareciendo en el juego, pero agrupadas a la vista por su forma de sociedad (las que ya están en LIFE, culture/peoples.ts: imperio, clan, nómada, mercantil, sagrado, etc.).
- Cada raza destacada tiene dos o tres culturas emblema bien contrastadas. Son las más probables en un mundo por defecto; las otras aparecen con menor frecuencia o en avanzado.
- En fichas y avisos mostrá primero lo que sirve: "Clan de cazadores, desconfían de los muros". El nombre propio va después.
- En la ventana Culturas: primero las que viven en este mundo, con filtro por sociedad y raza. El catálogo completo, aparte.
- Hacé una pasada automática que detecte culturas de la misma raza casi idénticas en gobierno, leyes, oficios, armas, defensa y casa. Dame la lista. No las fusiones sin preguntarme.

### 4. Mundo nuevo
- Lo primero que se ve: un botón grande "Crear mundo" que funciona sin tocar nada, tamaño y cantidad de pueblos.
- Razas: las diez destacadas como tarjetas con dibujo, una frase y su rasgo principal. Se prenden y apagan con un toque.
- "Avanzado", plegado: las 45 por familia, frecuencias, forma, clima, semilla, cercanía, gente inicial y demás opciones actuales. No se pierde ninguna.
- Gólems y Esqueletos dependen hoy de "Permitir razas sobrenaturales". Resolvelo para que elegirlos alcance, sin dejar dos controles que se contradigan.
- Los escenarios armados van en su propia solapa.
- El mismo criterio en la barra, en Vida: primero las destacadas y un botón "Todas las razas" que abre el resto. El buscador encuentra siempre las 45.

## PARTE B. Interfaz

### 1. La barra
- Meta: barra abierta de 130 px o menos a 1440×900 y a 1920×1080, y de 110 px o menos a 1366×768. Plegada, sólo las pestañas.
- El fondo se ajusta al contenido: si hay cuatro botones, que no ocupe 1280 px.
- Una sola fila de herramientas. Si no entran, se desplaza con flechas y rueda, y se ve que hay más. Las subcategorías van en la misma línea o en una fila fina, nunca en dos.
- Al elegir un poder, la bandeja se achica a una línea: poder activo, pincel, opciones y cancelar. Vuelve con un clic.
- Las ventanas repetidas dentro de cada categoría ("Ventanas: Ciudades, Culturas") pasan a un enlace chico.
- Ningún nombre cortado: acortá el texto o ajustá el ancho.

### 2. Mundo: de 20 botones a 6 y "Más"
- A la vista: Crónica, Favoritos, Reinos, Ciudades, Gente y Diplomacia.
- En "Más", con títulos: Poder (Ejércitos, Casas), Saber y fe (Técnica, Credos, Culturas), Fantasía (Bestiario, Gremios), Análisis (Comparar, Datos, Reglas).
- Nuevo, Partidas, Ajustes y Ayuda salen de la barra y van a un menú arriba, junto al nombre del mundo.
- Si ya existe "Historias y plegarias", va entre los visibles.

### 3. Ficha de persona: de 14 solapas a 5
- Resumen: identidad, necesidades, qué hace ahora, qué quiere y lo último importante que vivió.
- Persona: aspecto, atributos, carácter y habilidades.
- Vínculos: relaciones, organizaciones y reputación.
- Historia: biografía y memoria.
- Armas y bienes: combate, mando e inventario.
Dentro de cada una, secciones plegables en orden de utilidad. No apiles las catorce solapas viejas una abajo de la otra: sacá datos repetidos y mostrá primero lo que distingue a esa persona. Lo vacío no se muestra (sin mando, no hay sección Mando).
Arriba quedan Jugar, Seguir y Favorito; Mudar, Casar, Curar, Volver inmortal y Maldecir van en un menú "Intervenir".

### 4. Lo mismo para ciudad, reino y Crónica
Aplicá el mismo criterio, con un máximo de 5 o 6 solapas cada una. Proponeme el reparto en el documento de diseño antes de hacerlo.

### 5. Reglas de la interfaz
- Misma estética: marcos, colores, tipografías e íconos actuales. No es un rediseño visual.
- Todo lo que hoy se puede hacer se tiene que poder seguir haciendo, a dos clics como máximo desde el mapa o desde la ficha, y por el buscador.
- Se respetan favoritas, recientes, teclas propias, orden personalizado y los modos Básico, Avanzado y Administración. Migrá las preferencias guardadas.
- Los enlaces internos que abrían una solapa vieja tienen que llevar a la sección correcta y desplazarse hasta ahí.
- Volver recuerda solapa, sección y altura.
- En celular: botones de al menos 40 px, nada cortado, y con una ficha abierta se tiene que ver parte del mapa.
- Teclado y lector de pantalla: foco visible, aria-expanded en lo plegable.

## Reglas técnicas
- No cambies el número de ninguna raza ni el orden de SPECIES: Person.sp es el índice y se guarda en las partidas. "Destacada" es un dato aparte.
- Las partidas guardadas abren igual, y la interfaz no toca el estado de la simulación.
- Los cambios de reglas de la parte A van en commits separados de los de interfaz.
- Actualizá tests/ui.test.ts (hoy exige que toda herramienta tenga su lugar) y sumá pruebas: las 45 razas siguen siendo accesibles, cada dato de las 14 solapas viejas tiene destino, preferencias viejas que migran, enlaces internos y mundo por defecto válido.
- No debilites pruebas para que pasen.

## Orden de trabajo
1. Escribí docs/pedidos/simplificar.md: capturas de antes, a dónde va cada cosa que se mueve, reparto propuesto para ciudad, reino y Crónica, y análisis de razas y culturas parecidas. Pará y esperá mi visto bueno.
2. Barra y Mundo.
3. Ficha de persona.
4. Mundo nuevo y razas destacadas en Vida.
5. Ciudad, reino y Crónica.
6. Diferencias visibles de las razas destacadas, de a dos por commit, con captura de cada una.
7. Ventana Culturas.

En cada etapa: npm run typecheck, pruebas y npm run build; abrí el juego en un navegador, probalo en los cuatro tamaños y mostrame antes y después. Al terminar, actualizá ARCHITECTURE.md y ROADMAP.md y decime qué quedó flojo.
