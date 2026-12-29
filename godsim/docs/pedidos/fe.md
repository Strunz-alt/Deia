# Pedido: fe y narrador

En GODSIM (carpeta godsim/) quiero sumar dos cosas que se potencian: un NARRADOR que siga pocas historias de punta a punta, y que SER DIOS SIGNIFIQUE ALGO, con fe hacia quien juega, plegarias, profetas y sacrificios. Leé antes ARCHITECTURE.md y ROADMAP.md. Reutilizá lo que hay: no hagas un segundo sistema de noticias, de credos ni de metas.

## Lo que ya existe (verificalo)
- news/index.ts: sagas(), chain(), causesOf(), heirsOf() y digest(). news/favs.ts: favoritos.
- mind/goals.ts: metas propias, incluida la venganza. mind/memory.ts: recuerdos, incluido "milagro". society/houses.ts y dynasty.ts: casas y sucesiones.
- ui/app.ts: seguimiento de una persona con la cámara (follow).
- politics/beliefs.ts, foundReligion: el mito puede nacer de una catástrofe real, pero los dioses llevan nombres al azar.
- divine/powers.ts: poderes sin costo. Que un acto fue tuyo casi no deja rastro para la gente.
- player/faith.ts: rezar, predicar y fundar credos con un personaje. military/captives.ts: prisioneros (Person.pow).

## PARTE A. Ser dios significa algo

### 1. Tu nombre y tu fe
- Al crear el mundo elijo mi nombre divino (o uno al azar). Las partidas viejas reciben uno.
- Un credo puede tenerme como dios, solo o junto a otros. Puede haber varios credos míos que se contradigan y se peleen por quién me entendió bien. También hay pueblos que creen en otros dioses o en ninguno.
- La fe es de cada persona y sale de lo que vivió, vio o le contaron. No es un número global que sube solo: el total se calcula sumando.
- Mi reputación tiene dos ejes: amor y temor. Un pueblo puede adorarme por miedo. Cambia sus ritos, sus leyes y qué me pide.

### 2. Actos divinos
- Cada poder mío queda como acto: qué, dónde, cuándo, a quién tocó y quién lo vio.
- La gente no lee mi intención, la interpreta según credo, carácter, cultura e interés. También me atribuye cosas que no hice (una sequía natural) y le atribuye a otro lo que sí hice.
- La ficha del hecho muestra las dos cosas: lo que pasó y lo que creen que pasó.

### 3. Profetas
- Pocos, con nombre, carácter y agenda: sinceros, fanáticos, oportunistas, farsantes. Nacen de un milagro, una desgracia o una crisis, y dependen de cuánta gente los sigue.
- Traducen mis actos en mandamientos concretos que cambian conductas o empujan leyes. Se equivocan con lógica: si cae un rayo sobre un ladrón, uno dice "castiga el robo" y otro "odia ese barrio".
- Puedo responderles con una señal: confirmar, desmentir, castigar o callar. La señal también puede malinterpretarse, pero menos si repito el mensaje o el profeta es sabio.
- Un profeta desmentido puede perder seguidores, inventar una excusa, provocar un cisma o terminar mal.

### 4. Plegarias y pedidos
- Nacen de una necesidad real de la simulación: una madre con un hijo enfermo, un pueblo sin agua, un general cercado, alguien que quiere vengarse. Nunca frases al azar.
- Las comunes se agrupan por ciudad. Sólo llegan como pedido con decisión las importantes: hasta 3 pendientes a la vez.
- Cada pedido muestra quién pide, por qué, qué ofrece, qué pasa si no hago nada y un botón para ir al lugar.
- Opciones, según el caso:
  a) conceder;
  b) conceder a medias o de otra manera;
  c) poner una condición ("primero liberá a los cautivos"), que ellos cumplen o no;
  d) negarlo con una señal;
  e) castigar a quien pide;
  f) callar.
- Conceder usa efectos reales del mundo (lluvia, cura, niebla, coraje), no un "listo". El juego propone los poderes que sirven y me deja elegir.
- El silencio también se interpreta: prueba de fe, enojo o abandono.
- Ojo con el tiempo: a ×1 un año pasa en 20 segundos. Los plazos tienen que ser jugables. Un pedido grave baja la velocidad o pausa (configurable), y los demás esperan en una bandeja sin tapar el mapa.

### 5. Ofrendas y sacrificios
- Escala: comida y objetos, animales, tesoros, ayunos y promesas, y sacrificio humano. El valor sale de lo que le cuesta a quien ofrece: la única cabra de un pobre vale más que cien de un rey.
- Un profeta puede invocarme con un rito: necesita lugar, gente, ofrenda y tiempo. Si se completa, me llega un pedido directo, con más opciones que una plegaria.
- El sacrificio humano depende de cultura, credo, ley, carácter y desesperación. En la mayoría de los pueblos es impensable. Sólo adultos. Muestra sobria: procesión, fuego, silencio, consecuencias. Nada de detalle gráfico.
- Puedo prohibirlo o exigirlo con señales. Cada credo lo entenderá a su modo.

### 6. La gran hecatombe del rey
- Un rey desesperado o fanático puede sacrificar a 50 personas o más para pedir algo enorme: la victoria en una guerra, un heredero, el fin de una peste, la ruina de un enemigo, años de vida.
- Es rarísima: la mayoría de los mundos no ve ninguna en un siglo. Los reinos suelen tener entre 100 y 300 habitantes, así que 50 personas es una catástrofe demográfica. Tiene que notarse.
- Las víctimas son personas concretas de la simulación: prisioneros, condenados, esclavos, voluntarios o, si no alcanza, súbditos. Cada opción tiene su costo. Nadie aparece de la nada.
- Es un proceso con etapas: anuncio, reunión de víctimas, camino al altar, rito. En el medio pueden intervenir una fuga, el rescate del reino enemigo, una conjura, un sacerdote que se niega, una revuelta o yo.
- Me llega como decisión mayor, con pausa y cámara:
  a) aceptar y conceder;
  b) aceptar la sangre y no cumplir;
  c) cumplir de forma torcida (le doy la victoria y pierdo a su hijo);
  d) detener el rito y salvar a las víctimas;
  e) castigar al rey delante de todos;
  f) callar.
- "Victoria" no es ganar automáticamente: es una ayuda muy fuerte y visible (tormenta sobre el enemigo, tropa sin miedo, una muralla que cede). Se puede perder igual, y eso también es historia.
- Consecuencias largas: familias con recuerdos y venganzas, miedo o fervor, vecinos horrorizados, posible guerra santa, un rey que ya no puede frenar. Si concedo, otros reyes aprenden que funciona. Si castigo, quizá nadie lo repita por generaciones.

### 7. Modo Fe (opcional)
- Al crear el mundo: "Dios libre" (como hoy, sin costo; es el modo por defecto) o "Dios de la fe". Las partidas viejas quedan en Dios libre.
- En Dios de la fe los poderes gastan fe según alcance y daño. La fe viene de creyentes, ritos y pedidos resueltos, y se pierde por abandono o credos rivales.
- Siempre hay algo barato para hacer: con pocos fieles quedan señales chicas. No puede haber un punto sin salida.
- El costo se ve antes de usar el poder. Editar el mundo a mano queda fuera del modo o aparte y marcado.
- Objetivos largos y opcionales, sin pantalla de derrota: que un pueblo me recuerde 300 años, unir dos credos enemigos, terminar con los sacrificios, sostener una dinastía.

## PARTE B. El narrador

### 1. Elegir pocas historias
- Sigue entre 2 y 4 a la vez. Tipos: dinastía, venganza, ascenso y caída, amor o familia partida, profeta, ciudad que resiste, guerra, criatura legendaria.
- Las elige por conflicto abierto, personajes con vínculos, causas encadenadas y variedad. Mis favoritos pesan más. Puedo fijar, descartar o pedir otra.
- No inventa hechos ni cambia la simulación. Sólo elige, ordena y cuenta lo que pasó. Si algo es rumor o interpretación, lo dice.

### 2. Contar de punta a punta
- Cada historia tiene título, protagonistas, qué está en juego, capítulos (comienzo, giros, desenlace) y una pregunta abierta: "¿Llegará Ugma antes de que muera el juez?".
- Se cierra de verdad, con un final y su epílogo. Si el protagonista muere, puede seguir en un heredero, un vengador o un discípulo.
- Un capítulo nuevo sólo si algo cambió. Nada de repetir "van otra vez a la montaña".
- Textos cortos, concretos y variados, en español rioplatense sobrio. Nada de frases grandilocuentes ni de explicar la emoción.

### 3. Cámara
- En un momento clave aparece un aviso chico: "Está por pasar algo". Si acepto, la cámara va, sigue a los personajes, baja la velocidad y muestra una línea de texto.
- Nunca me saca el control sin permiso: mover el mapa la suelta. Al terminar vuelve a donde estaba, con la velocidad anterior.
- Modo "Espectador" opcional: la cámara va sola de historia en historia.
- Opciones: apagado, sólo avisos o automático.

### 4. Resumen al volver
- El mundo no avanza con el juego cerrado. Al abrir una partida, mostrá "Hasta ahora": en qué quedó cada historia, quién es quién y qué decisión hay pendiente.
- Después de avanzar rápido o de estar mucho tiempo en otra ventana: "Mientras tanto", con lo que cambió.
- Tres a cinco puntos, legible en 20 segundos, con enlaces para ir al lugar. Partí de digest().

## Cómo se unen
Un pedido, un profeta o una hecatombe pueden abrir una historia, y mis decisiones son giros. El narrador recuerda lo que decidí y muestra, años después, qué causó.

## Interfaz
- Misma estética. Un solo lugar nuevo, "Historias y plegarias", con dos solapas, y una bandeja discreta de pendientes. No agregues botones sueltos a la barra.
- Tiene que funcionar en celular.

## Reglas técnicas
- Determinismo: toda decisión mía es un Command que queda en sim.journal. El azar de la simulación sale de sim.rng; el de la redacción, de mix().
- El narrador, la cámara y el texto no modifican el estado de la simulación.
- Partidas viejas: tienen que abrir. Usá persistence/migrate.ts, y roomy()/reshape() para campos de Person.
- Rendimiento: interpretaciones y plegarias se calculan por mes o por hecho, no por persona por día. Medí ms por año antes y después; hasta 5 % más es aceptable.
- Límites de tamaño para actos, pedidos e historias guardados.
- Todo con pruebas: atribución correcta y errónea, cada respuesta a un pedido, vencimiento, rito interrumpido, víctimas reales y contadas una sola vez, modo Fe sin punto muerto, una historia que se cierra, guardar y cargar en medio de un rito, y misma semilla con mismas órdenes = mismo mundo.

## Orden de trabajo
Un commit por etapa, cada una jugable:
1. Actos divinos, tu nombre y fe.
2. Narrador con historias y resumen "Hasta ahora".
3. Plegarias, pedidos y respuestas.
4. Profetas y ofrendas.
5. Hecatombe.
6. Cámara y Espectador.
7. Modo Fe y objetivos.

Antes de empezar, escribí en docs/pedidos/fe-y-narrador.md un diseño breve: datos nuevos, archivos que tocás y riesgos. Hacé las etapas 1 y 2 y pará para que las pruebe. No sigas con la 3 hasta que te diga.
Al final de cada etapa corré npm run typecheck, las pruebas y npm run build, actualizá ARCHITECTURE.md y ROADMAP.md, y contame qué probar en el juego, paso a paso, y qué quedó flojo.
En la etapa 5, agregá además una situación en Mundo nuevo donde un rey cercado ya esté por hacer la hecatombe, para poder verla sin esperar un siglo.
