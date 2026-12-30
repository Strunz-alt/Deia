# Arquitectura

## Idea central

La simulación es una función del estado, el azar sembrado y las órdenes del jugador. No sabe que existe una pantalla.

```
interfaz ──Command──▶ Sim.step() ──▶ State ──(sólo lectura)──▶ render / paneles
                          └──fx, dirty──▶ render (efectos y tiles a repintar)
```

- `State` (`src/sim/state.ts`) es todo lo que se guarda. Los índices de `Sim` (mapas por id, rejillas espaciales, miembros) se reconstruyen.
- Toda intervención es un `Command` serializable que queda en `sim.journal`. Misma semilla y misma bitácora dan la misma historia; lo verifica `tests/determinism.test.ts`.
- `fx` y `dirty` sólo salen de la simulación. Las posiciones suavizadas y las partículas viven en el render.

## Módulos (`src/`)

| Carpeta | Responsabilidad |
|---|---|
| `core` | azar, ruido, calendario |
| `world` | biomas, generación, clima, fuego, vegetación |
| `sim` | estado, bucle de tiempo, órdenes, rejilla espacial, mundo inicial (`genesis`) |
| `entities` | especies, animales, nombres, ciclo de vida |
| `ai` | decisiones de personas y animales, caminos |
| `economy` | edificios, oficios, producción, comercio, expansión |
| `law` | leyes, instituciones, bandos, reformas, justicia, propiedad, deudas, impuestos y provincias |
| `politics` | técnica, reinos, diplomacia, guerra, religión y cultura |
| `military` | unidades, mandos, doctrinas, batalla, campaña, reformas y órdenes de la tropa |
| `news` | hechos con causa, medios, versiones, redacción y avisos |
| `magic` | escuelas de magia, conjuros en combate y vida arcana de la ciudad (`spells`) |
| `myth` | bestiario, comportamiento de las criaturas, guaridas y partidas de aventureros |
| `society` | parentesco, casas, sucesión y clases |
| `lore` | saberes de cada persona, enseñanza, libros de oficio, mejoras y olvido |
| `mind` | recuerdos, metas propias, tradición de cada ciudad y sus órdenes |
| `orgs` | organizaciones con vida propia: gremios, encargos y escuelas filosóficas |
| `sea` | barcos, flotas y bloqueos |
| `culture` | cosmovisiones, armas, leyes y forma de defenderse propias de cada pueblo |
| `combat` | duelo cuerpo a cuerpo y tabla de movimientos |
| `player` | jugar con una persona: control, acciones por oficio y por cargo, votaciones |
| `divine` | poderes (`powers`) y órdenes sobre reinos, ciudades y personas (`realm`); construir, fronteras y cambios en grupo (`works`) |
| `history` | redacción y crónica por siglos |
| `persistence` | serialización, IndexedDB, archivos |
| `render` | terreno, sprites (`render/art`), animaciones, capas, cámara |
| `ui` | aplicación, entrada, herramientas, paneles, diálogos |

`ui/app.ts` es el único punto que une simulación, render y persistencia.

## Tiempo

1 tick = 1 día; 10 días por mes, 12 meses, 120 ticks por año. A ×1 corren 6 ticks por segundo (un año en 20 s). La interfaz reparte: hasta 22 ms de simulación por cuadro y después dibuja; si el equipo no alcanza, baja la velocidad real, nunca el resultado.

Un día dura 0,17 s a ×1, así que el ciclo visual de día y noche es ambiental (120 s) y no afecta a la simulación.

## Economía física

Regla: **ningún bien aparece en un depósito si alguien no lo sacó de su fuente y lo llevó.** `tests/economy.test.ts` compara lo que hay arriba con lo que falta abajo.

| Módulo (`economy/`) | Qué resuelve |
|---|---|
| `sources` | qué fuentes conoce cada pueblo, cuál conviene, exploración y campamentos |
| `jobs` | ciclo de cada oficio: ir, trabajar, levantar, acarrear, descargar |
| `storage` | carga personal, suelo, capacidad, pérdidas por fuego, saqueo, agua y podredumbre |
| `planning` | metas, necesidades, precios y consejo mensual de proyectos |
| `labor` | censo, demanda por oficio, reasignación, cupos del jugador y salarios |
| `status` | etapas, crisis y el estado legible de cada persona |
| `buildings`, `settlement`, `trade`, `expansion` | obras, consumo mensual, caravanas y convoyes, fundación |

- Fuentes en capas del mapa: `oreN` (finito), `trees`, `berry`, `fish`, `crop` y `fert` (`world/deposits.ts`). Un yacimiento vacío queda como mina agotada.
- La extracción es 1 a 1. Pericia y herramientas cambian el **tiempo**, nunca la cantidad que sale de la tierra.
- Una tarea es `{k, ph, …}`: `k` dice qué y `ph` en qué fase va. Hambre, sed, sueño, peligro y guerra la interrumpen; lo cargado cae al suelo y otro puede recogerlo. Ninguna tarea dura más de 260 días.
- Un proyecto se abre sólo si el pueblo tiene sus materiales. Si no, lo que falta pasa a ser meta de producción.
- El trabajo diario no cruza el mar. Sin esa regla, un pescador elegía la orilla de enfrente y cada búsqueda de camino recorría 27.000 casillas.
- El relevamiento de fuentes se guarda en el estado (`s.near`, `s.ores`): si se recalculara al cargar, la partida seguiría otro rumbo.

## Orden jurídico

Regla: **una ley sólo existe si otro sistema la consulta.** Los demás preguntan `has(k, id)`, `rate(k, id)` o `hasIn(sim, pueblo, id)` y nadie guarda copias. `tests/law.test.ts` falla si una ley del catálogo no la usa nadie (salvo tres que son la regla por defecto de su casillero).

| Módulo (`law/`) | Qué resuelve |
|---|---|
| `catalog` | qué dice cada ley, a quién favorece, qué exige, cuánto pesa y cuándo conviene |
| `legal` | qué rige en cada reino, historial, cumplimiento y paquete de cada régimen |
| `institutions`, `reform` | quién integra cada cuerpo, recorrido y voto de cada proyecto, agenda del reino |
| `factions`, `constitution` | bandos, apoyo, sucesión, elecciones, conjuras y revoluciones |
| `crime`, `justice` | delito, denuncia, investigación, juicio, apelación y pena |
| `property`, `family`, `credit`, `change` | parcelas, casas, herencia, matrimonio, deudas y condición de las personas |
| `city` | autonomía, concejo, alcaldía, oficiales, arcas, ordenanzas y fuero de cada ciudad |
| `thought`, `principles` | corrientes jurídicas de cada escuela, su peso en el reino y los principios que enseñan |
| `codes` | redacción, coherencia y certeza de los códigos |
| `usage` | costumbres de cada ciudad: cómo nacen, arraigan y se pierden |
| `seats` | quién dicta cada rama: el reino, las ciudades o ambos |
| `labour` | jornada, cansancio, accidentes, fiado, salario real, consumo y huelgas |
| `policy` | rumbo económico y comparación antes y después; los mecanismos están en `src/econ/` |
| `taxes`, `empire` | liquidación, cobro, sueldos, gasto, remesas, conquista y provincias |

- Unidad de cuenta: la medida de grano; una de oro vale veinte.
- Un impuesto nace al producir (`accrue`) o al liquidarse (`assess`). Recién cuenta como cobrado cuando alguien lo deja en el depósito público.
- La administración tiene capacidad y cada ley pesa. Si no alcanza, `enforcement` baja y todo se cumple peor.
- Un proyecto recorre las instituciones de `pathOf`. Cada integrante vota; sólo al final se llama a `enact` o `repeal`.
- Los reinos legislan solos con `agenda`: comparan conveniencia, apoyo y costo, con una espera mínima entre proyectos.
- **Qué rige en un pueblo**: `under(sim, pueblo)` arma la vista en este orden: fuero de la ciudad, estatuto de la provincia, ley del reino y, donde todo eso calla, las costumbres arraigadas (`city.rooted`). `hasIn` y `rateIn` la consultan. La vista se guarda por identidad de `city.fuero` y `city.rooted`: se reemplazan enteros, nunca se modifican por dentro.
- **Competencias**: `REGIME` da a cada gobierno su reparto entre `reino`, `compartida` y `ciudad`; `local(id)` dice qué leyes puede dictar una ciudad y `mayRule` si hoy le corresponde. Al pasar una rama al reino se borran sus fueros.
- **Doctrina**: cada escuela de derecho sigue una corriente (`Settlement.juris`); `jurisRealm` las promedia en `legal.jur`. `leaning` empuja la agenda y `leans` el voto de quienes viven ahí.
- **Códigos**: sancionar `cod_*` abre una comisión; al terminar, `certainty` acorta los juicios y achica su azar, y `load` cuenta menos esas leyes. Cada cambio le resta coherencia.
- **Trabajo**: `workMonth` mueve `Settlement.work`, `Person.tire` y `Person.tab`. `toil` entra en `pace`, `work.spend` en las metas de ropa, pan y herramientas, `work.raise` en los salarios y `onStrike` frena los oficios.
- El jugador usa las órdenes `ley` (como proyecto o por imposición), `regimen`, `competencia`, `codigo`, `principio` y `costumbre`.
- `sim/cases.ts` arma las diez situaciones que usan las pruebas y el diálogo de Mundo nuevo.
- `entities/featured.ts` dice qué diez razas se muestran primero, con su rasgo y su frase. Es un dato de presentación: ninguna regla lo mira, y no cambia los números de `SPECIES`. Para cambiar una destacada se toca sólo esa lista.

### Historia del pensamiento jurídico (`src/juris/`)

| Módulo | Qué resuelve |
|---|---|
| `types`, `concepts`, `traditions` | datos: fuentes, fueros, 23 conceptos (de qué problema nacen, qué exigen, qué leyes empujan) y 16 tradiciones descritas por rasgos |
| `mind` | peso de cada fuente, presión de los problemas, nacimiento, maduración y olvido de ideas, choques entre fuentes, fueros, instituciones |
| `works` | obras: escribir, copiar, traducir, prohibir, perder, desenterrar |
| `schools` | escuelas de juristas, maestros y discípulos, cátedras, debates y persecuciones |
| `spread` | lo que llega de afuera y las reacciones a conquistas, códigos y sentencias |

- Todo cuelga de `legal.mind` (reino), `State.texts` (obras), `Person.jur` y `Settlement.bench`. Un reino caído conserva su registro.
- `press(k, concepto, n, porqué)` es la única puerta por la que un problema pide una idea. `learn` la hace madurar hasta `ceiling`, que baja si faltan libros, escuelas o escritura.
- `thoughtPull` suma a la agenda de leyes, `bench` al criterio de cada juez y `knows(k, id)` responde de 0 a 1 a cualquier otro sistema.
- `realmClock` corre una vez por mes desde `law/index`, para no sumar costo diario.

## Gobierno de cada ciudad

- `Settlement.city` guarda concejo, oficiales, arcas, ordenanzas, fuero, cuentas y actas. `cityMonth` lo mueve una vez por mes.
- `autonomyParts` suma lo que el régimen, las leyes y la situación dan o quitan. Por debajo de 30 la corona nombra al alcalde, y también hasta 45 si rige `gob_prov`; desde 45 la ciudad puede apartarse en las ramas compartidas (las de `ciudad` son suyas siempre); desde 55 los vecinos eligen al alcalde.
- `hasIn(sim, pueblo, id)` mira primero el fuero de la ciudad, después el estatuto de la provincia, el reino y al final la costumbre. Todo sistema que actúa en un pueblo debe usar `hasIn` y no `has`.
- `ui/institutions.ts` arma las pestañas Instituciones y Ejército de una ciudad. No guarda nada: lee `city`, `legal.inst` y la guarnición. En la capital muestra los cuerpos del reino enteros; en las demás, a quiénes salieron de ahí.
- `findSite` (`economy/buildings.ts`) ubica cada obra en manzanas de un solar cada cuatro pasos de ancho y tres de fondo (`isLot`), con calle a los cuatro costados y uno de cada cinco solares reservado a edificios públicos; `GRIDS` pasa a una traza más apretada sólo cuando la anterior se llenó. `townCore` es el radio de lo edificado: los campos empiezan más allá.
- `ruled(pueblo, id)` dice si una ordenanza rige y además se pudo pagar ese mes.

## Cadena de mando y golpes de Estado

`politics/command.ts` ordena a los soldados de cada reino en un escalafón: general, capitán de plaza, y los grados que dependen de ellos. Cada soldado guarda su grado (`rank`) y su superior (`boss`).

- La lealtad de cada mando sale de su paga, su carácter, sus vínculos y la legitimidad de quien gobierna.
- Un golpe se decide contando a quién sigue cada soldado (`sides`): el que duda sigue a su superior. `odds` da el pronóstico y `launch` lo ejecuta con esa misma cuenta.
- Todos los meses los mandos desleales pueden conspirar; la conjura crece, puede descubrirse o estallar.

## Organización militar (`src/military/`)

`politics/war.ts` sigue llevando la guerra (movilizar, sitiar, golpear, saquear) y `politics/command.ts` el escalafón y los golpes. `military/` decide cómo se organiza y pelea la tropa.

| Archivo | Qué decide |
|---|---|
| `tables.ts` | nombres de cada escalón por cultura, clases de tropa, doctrinas, planes, órdenes y objetivos. Archivo hoja: no importa nada de la simulación |
| `units.ts` | crear, completar, juntar y disolver unidades; quién manda cada una y por qué ascendió; reparto en campaña (`deploy`) |
| `leaders.ts` | aptitudes militares y carácter, calculados de la persona; prestigio (`st.brass`), rivalidades y desobediencia |
| `battle.ts` | plan del general, mensajeros, formación, frente y flancos, ánimo, quiebre, relevo, retirada, prisioneros |
| `campaign.ts` | objetivo, exploración, víveres, campamentos, caminos, puentes, motines, mercenarios, hambre de la plaza |
| `reform.ts` | qué doctrina puede adoptar un reino, cuánto tarda y qué derrotas lo empujan |
| `orders.ts` | orden `tropa`: lo que manda el jugador, más partir y unir huestes; cada `…Lock` da el motivo por el que algo no se puede |
| `service.ts` | sociedad guerrera, aptos, reserva, práctica, llamado (`ban`) y censo (`roll`) |
| `corps.ts` | tropa jurada (`Person.oath`): mesnada, orden, guardia y destacamento, con quien la paga |
| `bands.ts` | compañías mercenarias (`st.bands`, `Person.band`): precio, firma, atraso, cambio de bando |
| `chest.ts` | arca de guerra: gasto militar (`upkeep`), cuánto se busca juntar (`chestOf`), aporte de cada pueblo (`share`) y pago en oro o en grano (`disburse`). Todo gasto militar nuevo sale por `disburse`, nunca de `k.treasury` a mano |
| soldada y contingentes | `ban(…, hire)` suma a quien va por la paga (`SOLDADA`), `hands` dice cuántas se pueden pagar y `enlist` las paga al salir: del arca o, si no hay, del granero de su pueblo. `contingents` en `politics/war.ts` junta a los vasallos y aliados a menos de 45 casillas con quien encabeza la guerra |
| `captives.ts` | prisioneros (`Person.pow`) y sus salidas |
| `policy.ts` | estrategia de la guerra (`k.mil.war`), tierra arrasada, parlamento |
| `forms.ts`, `kinroles.ts` | formaciones y tropa de cada raza, como datos. La posición en `FORMS` se guarda en las partidas: lo nuevo va al final |
| `classes.ts` | qué clase de tropa forma cada pueblo (`wants`): doctrina, cultura, tierra, caballos, hierro y saber; versiones tempranas (`EARLY`), compañías mixtas (`blend`, `classIn`) y lo que cuesta cada clase (`cost`) |
| `clash.ts` | qué pasa cuando una clase pega a otra. Se calcula por golpe, sólo entre los dos: nada compara a todos con todos. El suelo, el orden, el cansancio y el costado se suman en `edgeOf` |
| `muster.ts`, `reserve.ts`, `watch.ts` | cuánta gente sostiene en armas un pueblo, reservistas y guardia de cada ciudad. Lo que rinde el campo está en `economy/yield.ts` y de dónde salen los caballos, en `economy/horses.ts` |
| `sky.ts`, `ground.ts` | clima y suelo sobre la vista, las flechas, el paso y el orden |

- **Tres escalas**: `strategy` elige el objetivo; `battleDay` corre una vez por día y por hueste y decide por unidad; `soldierStep` mueve a cada soldado hasta su lugar (`place`) y lo deja pelear hasta donde permite la orden (`leash`). El golpe sigue siendo `strike`: no hay otro combate.
- **Órdenes**: `order` calcula la demora por distancia, terreno y desobediencia; el mensajero puede morir. Mientras no llega, la unidad cumple la anterior.
- **Unidades**: `st.units` guarda el árbol (`up`), la historia y las tradiciones. `sim.units` y `sim.squad` son índices que se rehacen, no se guardan.
- **Interfaz**: `ui/legion.ts` dibuja panel y fichas. Las fichas son las `Sheet` `unidad` y `hueste`.
- **Memoria militar**: `k.mil.book` cuenta qué plan y qué estrategia (`w:`) dieron resultado; `k.mil.arts` guarda lo copiado de otros (`f` formación, `r:` tropa, `p:` maniobra).
- **Clase, arma y dibujo**: la clase de alguien sale siempre de `classIn(unidad, persona)`. De ella dependen el arma, la montura, la armadura (`Role.mail`), el lugar en la formación y en la columna (`ranks.ts`: exploradores adelante, jinetes a los costados, tiradores atrás) y la silueta (`render/art/troops.ts`, `guise`). El dibujo mira además lo que hay en la mano, así que no puede mostrar un arco que no está.
- **Medir la tropa**: `scripts/armas.ts` cuenta clases en cuatro mundos y dice qué frena a cada una; `scripts/duelos.ts` enfrenta clase contra clase a igual gasto en llano, monte y paso, y con `--mezclas`, huestes combinadas. Resultados en `docs/equilibrio/ejercitos.md`.
- **Pruebas**: `tests/arena.ts` enfrenta dos huestes elegidas en un mapa sin sorpresas; `legion`, `military`, `maneuver` y `seawar` cubren organización, gente y dinero, equilibrio y mar.

### Defensa de una plaza (`politics/line.ts`)

- `post` da a cada defensor su lugar en la línea, calculado una vez por día a partir del enemigo más cercano. No se guarda: sale igual después de cargar la partida.
- `grip` es la única regla de ocupación: `dentro`, `disputa` o `afuera`. La usan el avance de la conquista, las correrías y la retirada.
- `retreat` devuelve `false` cuando la hueste no se va porque la ciudad está abierta (`open`). Las órdenes del jugador llegan sin motivo y siempre se cumplen.
- `taking` protege una ocupación en marcha: no la cortan el cansancio ni una paz mensual.

### Recinto, fronteras y banderas

- `politics/ring.ts` es la única definición del recinto. `inside` dice si un punto está dentro de la ciudad, `gap` cuánto falta para llegar al límite, `ringOf` da los tramos y puertas que dibuja el renderer y `barred`/`hedge` impiden que un soldado cruce una muralla enemiga y lo hacen rodearla. No se guarda nada: sale de `world.owner`.
- `render/borders.ts` recorre el contorno de cada territorio y lo suaviza en un `Path2D`. Sólo se rehace cuando cambia la firma de dueños. También pinta la capa política y el resaltado de enemigos.
- `politics/flag.ts` define la bandera (datos) y `render/art/flag.ts` la dibuja como tela, estandarte y escudo. `Kingdom.flag` es opcional: sin él sale del número del reino. `Kingdom.color` es un índice de la paleta o un color propio desde `OWN`; siempre se lee con `kcol`.

### Fortificaciones por tramos (`src/siege/fortify.ts`, `forts.ts`, `shelter.ts`)

La muralla no es un edificio: es el conjunto de tramos de `Settlement.ring` (`t` tiles, `g` puertas, `k` clase de cada tramo, `y` cuándo se levantó, `a` superficie que encierra). `Settlement.def` guarda en qué anda la obra.

- **Clases** (`forts.ts`, `KINDS`): empalizada, terraplén con foso, piedra, piedra con torres y defensa natural. Cada una con materiales y jornadas por tramo, solidez, desgaste por año y piedra que se recupera. `segCost` abarata lo que se levanta sobre cimientos o mejora un muro.
- **Traza** (`politics/ring.ts`): `layout` la decide una vez y queda fija. Lo que crece después es arrabal. `walledTile` impide edificar o sembrar encima. Hay que llamar a `redraw` cada vez que cambia un recinto.
- **Cultura** (`culture/defense.ts`): `Culture.fort` tiene aprecio por los muros (0-100) y una de siete formas de defenderse. Sale de la cosmovisión con variación por lengua y número, nunca de la raza. `doctrineYear` la mueve con ataques, conquistas y paz.
- **Decisión** (`want`): suma motivos con signo, los mismos que muestra la ficha. Empieza con 45 o más, más de 50 habitantes (`startLock`) y sin enemigo encima. `neglect` da el motivo para abandonar y tiene que sostenerse más de un año.
- **Obra** (`build`): abre pocos tramos a la vez, primero los que miran al vecino más hostil y sólo si hay material libre. Los albañiles llevan todo hasta el tramo (tarea `construir` con `id = -2 - tile`; `-1` es el foso). Se para sola y sigue sola. Un recinto mayor se arma en `def.plan`; al cerrarse, lo que sobra del viejo pasa a `def.old`.
- **Ruina** (`wear`, `rotOf`): cada tramo pierde solidez según material, clima, edad y si alguien lo cuida. Lo caído se reconstruye, se conserva (`keep`) o se desarma (`quarry`): la piedra va al depósito en manos de un albañil.
- **Gente** (`shelter.ts`): miedo, reclamos, guardias pagados por los ricos o patrullas de vecinos, familias que se van a una ciudad más segura, mudanzas dentro de la ciudad y recuerdos `muralla` y `ruinas`. El miedo por abandono alimenta la causa de revuelta `desamparo`.
- **Tributo** (`levy`): sale del oro de cada adulto, va a `def.fund` y paga albañiles de más; lo que sobra termina en el tesoro.

### Maquinaria de guerra (`src/siege/`)

- **`engines.ts`** es la tabla: ariete, catapulta, trabuquete, torre de asedio y balista, con madera, dotación, cadencia, daño a puerta y a muro, alcance, velocidad y técnica que piden. Cada máquina es un objeto del estado (`State.machines`) con posición, solidez y gente propia; `Army.engine` queda como resumen de 0 a 3 para la estrategia.
- **`walls.ts`** lleva los daños tramo por tramo. `Settlement.ring` guarda la traza (`t`) y sus puertas (`g`); `holes`, los tramos dañados. Un tramo en 0 es una brecha, y uno sin levantar también deja pasar. Los sitiados apuntalan y tapan, los albañiles arreglan primero las brechas.
- **Puertas**: `ring.trace` pone una donde un camino cruza el límite y una por rumbo si no hay otra cerca. `hedge` hace que la gente propia cruce la muralla sólo por ellas. Para el enemigo están cerradas: `sealed` dice si queda algún paso abierto (brecha o puente de una torre) y de eso dependen `barred`, la ocupación y el asalto. A mano la piedra casi no cede.
- **`machines.ts`**, ataque: `buildTrain` arma el tren al reunir la hueste; si falta con qué abrir la muralla, `fieldBuild` tala los árboles cercanos. `trainDay` cubre la dotación, elige un tramo, avanza y golpea. La artillería se queda a siete pasos de los arqueros; `escort` deja a uno de cada tres cuidando las máquinas; `storm` lleva a la tropa por la brecha.
- **`machines.ts`**, defensa: `watch` ordena las máquinas por peligro. `pelt` (muralla), `batteries` (torres y balistas) y `sallyDay` (salidas) tiran primero contra ellas o contra su dotación; por día sólo alcanzan a tirarle tres defensores a la misma, y el resto pelea. `lineOf` pone la línea frente a la brecha o a la máquina que golpea.
- Una hueste que huye deja las máquinas y la ciudad más cercana las desarma; la que se va en orden se las lleva.

## Noticias (`src/news/`)

- `books.ts` arma los dos libros de un reino, una ciudad o el mundo. No guarda estado, así que nunca queda viejo.


| Archivo | Qué decide |
|---|---|
| `events.ts` | categoría, nivel, hilo, causas, secreto y nombres de cada hecho. `sim.log` pasa todo por `enrich` |
| `quotes.ts` | declaraciones por cargo y carácter, y reconstrucciones |
| `press.ts` | medios: fundación, cierre, público, crédito, caja, censura, rumores y propaganda. Corre una vez por mes |
| `index.ts` | índice en memoria, búsqueda, cadenas de causas, crónicas y resúmenes. No se guarda |
| `story.ts` | titulares y texto de cada nota, y qué hay de cierto |
| `orders.ts` | órdenes `prensa` y `aviso` |

- Una causa sólo se anota donde el código sabe que un hecho produjo otro (`why`), o por una lista corta de pares seguros. Si no, la ficha dice que no hay causa comprobada.
- La nota guarda qué hecho cuenta, quién la publica, en qué estilo y con qué versión; el texto se redacta al leerla.
- El azar de la redacción sale de `mix`, no de `sim.rng`: leer no cambia el mundo.

## Armas y combate

`entities/gear.ts` define armas (`ARMS`), armaduras (`ARMORS`), formaciones (`FORMS`) y máquinas (`ENGINES`). `blow` resuelve un golpe entre dos personas y es el único lugar donde se cruzan arma, armadura, escudo y formación. `person.weapon` sigue siendo la calidad del metal; `person.arm`, el tipo de arma. `politics/war.ts` decide a quién se golpea y desde qué distancia.

### Cuerpo, práctica y duelos

- **Cuerpo** (`entities/body.ts`): nueve atributos heredados (`Person.gen`), veintitantos rasgos con efecto y forma de ganarse, dieciocho rasgos de carácter que se calculan de la personalidad (`bent` guarda sólo lo editado), ocho zonas con heridas, secuelas y cicatrices, y peso cargado. Todo lo que puede calcularse se calcula: no hay copias guardadas de ataque, defensa o esquiva.
- **Práctica** (`entities/practice.ts`): veinte habilidades que crecen usándolas, cada vez menos y hasta un techo que ponen los atributos. Sin práctica salen de las seis aptitudes generales.
- **Equipo** (`entities/kit.ts`): poner, sacar, ajustar y reparar; lo que se saca va al bolso con su desgaste y su hechizo.
- **Duelo** (`combat/duel.ts`, movimientos en `combat/moves.ts`): `hitPerson` es el único golpe del juego. Lo usan las riñas, el juicio por combate, los capitanes en batalla y quien juega. La IA elige según carácter, experiencia y aliento.
- **Quien juega** (`player/fight.ts`): las mismas reglas con otra mano. La acción de pegar se llama `pegar`; `golpe` es el golpe de Estado. Una prueba impide que dos acciones compartan identificador.
- **Forma de `Person`**: los campos opcionales se vacían con `= undefined`, nunca con `delete`, y se declaran en `roomy()`/`reshape()` (`sim/state.ts`). Un campo opcional nuevo va también ahí: si las personas tienen formas internas distintas, el día cuesta un 40 % más.

### Arsenal de cada cultura

- `entities/arsenal.ts` es la tabla: `ARMS` (armas con familia, golpe, daño, materiales y técnica) y `SUITS` (armaduras). `armsOf` y `suitsOf` dan las de una cultura. `Person.arm` y `Person.suit` guardan cuál lleva cada uno; `weapon` y `armor` siguen siendo el nivel.
- `render/art/arsenal.ts` dibuja cada arma y pinta la armadura sobre la silueta de cualquier especie. Toda arma nueva necesita su dibujo: lo verifica `tests/update.test.ts`.

### Razas y sus culturas

- `entities/races.ts` es la tabla de las 45 razas (`SPECIES`). `Person.sp` es el índice: una raza nueva va siempre al final. Todo lo que las distingue es un parámetro que lee algún sistema: `eat`, `drink` y `food` (comida), `breed` (quién las trae al mundo), `tmin`, `tmax` y `likes` (tierra), `climb`, `fly` y `swim` (camino), `size` y `str` (carga, costo de la armadura, dibujo), `ill`, `gift` y `school`. Ningún sistema pregunta por una raza con nombre; pregunta por el parámetro, por la familia (`clan`) o por el linaje (`line`).
- `entities/adapt.ts` mide qué tan apto es un lugar (`Settlement.fit`, por raza presente) y qué cuesta vivir donde no conviene: menos trabajo, más enfermedad y menos nacimientos. `Settlement.mouths` es la ración media; las cuentas de comida la usan en vez de contar cabezas.
- `entities/brood.ts` son los nacimientos que no vienen de una pareja: colmena (pocas reinas), taller (se tallan con piedra del depósito) y rito (se levanta alguien que murió hace poco en esa ciudad, con su nombre).
- `culture/peoples.ts` tiene las 141 culturas, una línea por cada una: modo de vida, tierra donde nace, casa, arma y lema. Se expanden al mismo tipo que las 14 históricas y se suman a `ALL_COSMOS`; el modo de vida trae las leyes, los oficios y el gobierno al que tienden (`kingdomYear`).
- `entities/racearms.ts` agrega el arsenal al mismo `ARMS` y `SUITS`; `render/art/bodies.ts` dibuja los cuerpos por partes y `render/art/dwellings.ts` once formas de vivienda.
- **Agua**: `ai/path.ts` deja cruzar a quien nada o vuela. Un ejército cruza sin barcos sólo si todo el reino puede hacerlo; `muster` marca entonces `Person.ford`. Una ciudad de puros nadadores edifica viviendas en el agua (`findSite`).
- `sim/peopling.ts` traduce la configuración del mundo nuevo (razas, frecuencia, cantidad, cercanía) a una lista de civilizaciones; `genesis` las ubica.

### Población y fauna

- `life.recovery` reúne lo que acelera o frena los nacimientos: gente perdida, casas libres, hambre, peste y sitio.
- **Viviendas**: `HOUSE_CAP` (14, 22 y 32 personas). `foldHouses` (`economy/settlement.ts`) muda a la gente de las casas que sobran y las desarma, con la mitad del material de vuelta. Un lote de cada tres queda para lo que no es vivienda.
- **Crecer**: `life.elbow` sube los nacimientos si hay lugar y comida; `expansion.growMonth` hace que un pueblo chico con reservas llame a familias de otro del reino y les pague el viaje, y que un caserío sin futuro se una al vecino.
- **Quién pelea**: `myth/mob.ts`. Contra una criatura sale cualquiera que esté en condiciones y se anime (`joins`), hasta el triple de lo necesario; ante una hueste (`hostAt`) sólo quienes viven de las armas (`armed`).
- **Quién se ve**: `ai/inside.ts`. `inside` dice quién está bajo techo y `unseen` a quién no se dibuja; el estado no cambia. «Toda la gente», en Vista, muestra a todos.
- **Fundar aldeas** es la regla `colonias` (`divine/realm.ts`), con interruptor en Ajustes y casilla al crear un mundo.
- **Formaciones a la vista**: `military/ranks.ts` lleva la columna de marcha. Sólo se guarda el rastro del general (`Army.trail`); el puesto de cada uno se reparte con la primera consulta del día (`berth`) y el dibujo lo lee con `berthSeen`, que no calcula nada. `render/banners.ts` pone el nombre de cada formación sobre la tropa («Formaciones», en Vista, los apaga).
- **Destacados**: `society/renown.ts` anota en `State.stars` cada batalla mandada, juicio llevado y proyecto presentado. El mínimo para figurar es el doble del promedio del oficio, con un piso. `law/counsel.ts` son los abogados: cada parte paga al suyo y el alegato mueve la prueba. `Battle.gens` recuerda quién mandaba, aunque muera o su hueste se disuelva. La ventana es `ui/stars.ts`.
- **Favoritos**: `news/favs.ts` (`State.favs`, orden `favorito`) y `ui/favs.ts`. Nada de la simulación los lee.
- `ai/animals.ts` reparte un cupo por especie (`wildQuota`). Por debajo de `SCARCE` ejemplares nadie la caza.

## El mapa se hace de lo grande a lo chico

`world/worldgen.ts` ordena los pasos y ninguno decide casilla por casilla:

- `coast.ts`: cada forma (`FIELDS`) es un campo suave con pocas masas. El nivel del mar se busca por tanteo hasta que el mapa, **ya limpio** (`tidy`: sin aguas encerradas, islotes ni istmos de una casilla), tiene la tierra pedida.
- `relief.ts`: cordilleras con pasos, lagos compactos y pocos ríos elegidos entre todos los caminos al mar. En un archipiélago, cada isla recibe primero su propia agua.
- `provinces.ts`: provincias con un bioma principal, uno secundario y franjas puente entre climas que no van juntos. `merge` funde las manchas chicas con su vecino. `fitClimate` acomoda temperatura y humedad para que `climateBiome` diga lo mismo que se ve: si se agrega un bioma climático, hay que sumarlo a `CLIME`.
- `habitats.ts`: lo raro (volcanes con cráter, oasis, encantados, yermos, arrecifes) y `assure`, que garantiza lo que un mundo no puede no tener.
- `GenOptions.variety` y `mix` (0 apaga, 2 refuerza) salen de Mundo nuevo y viajan con la partida.
- `patches.ts` agrupa casillas y `measure.ts` tiene las metas (`GOAL`). `npm run mapas` dibuja la lámina y avisa si un mapa no cumple.
- La limpieza es **sólo al generar**: ni las partidas guardadas ni lo pintado a mano se tocan.
- Un oasis es la vertiente misma: `isFresh` lo cuenta como agua dulce y no lleva charco.

## Biomas y ecosistemas

- `world/biomes.ts` nombra los terrenos y `kin()` agrupa los parecidos. `world/ecology.ts` tiene la tabla `ECO`: suelo, aire, enfermedad, hierbas, costo de obra, estorbo y en qué se convierte cada uno al gastarse. **Todo sistema que quiera saber cuánto pesa la tierra le pregunta a `ECO` o a `landOf(sim, s)`**; no se repiten listas de biomas en otros archivos.
- `w.base` guarda el bioma original y `w.wear` el desgaste. Talar, pastar y labrar suman; el descanso resta. `ecoYear` cambia el terreno y cuenta la causa en la crónica.
- `entities/species.ts` da el hábitat y la dieta de cada animal; `ai/animals.ts` los mueve, `ai/migrate.ts` los hace migrar y anota extinciones locales. Tope de 190 animales por mundo.
- `world/survey.ts` arma lo que muestran el cursor y las fichas. Sólo lee.

## Regiones únicas (`src/regions/`)

- `data.ts` es el catálogo (`REGIONS`, `MOODS`). `place.ts` las ubica al crear el mundo con un azar propio, para no alterar el del resto, y pinta el terreno. `life.ts` es su vida mensual y las expediciones.
- Estado en `st.regions`; la legendaria es una `Creature` común con `saga` (edad, historia, carácter, tratos por reino). Combate, guaridas y rutas son los de siempre: `myth/creatures.ts` sólo consulta `spares` y `dealt`.
- `harm[reino]` sube al talar, sacar o matar adentro (`trespass`) y baja con los meses. De ahí salen el enojo y la ruptura de pactos.
- El recurso exclusivo es un objeto (`Item`) que sale de `stock`; crece sólo mientras la región conserva su naturaleza. Comerciar con la criatura cuesta comida real del pueblo.
- Las partidas llegan por `visit`; `chances` depende de saber, combate, magia y peligro. Puede no haber premio.
- Para sumar una región: ficha en `REGIONS`, su pincel en `carve` si hace falta y su efecto en `regionsMonth`.

## Escuelas y dificultad de las leyes

`law/tiers.ts` da a cada ley y ordenanza una dificultad de 1 a 3 y calcula el lugar que tiene un reino (`realmRoom`) o una ciudad (`cityRoom`) según su escuela de derecho y sus juristas. `possible` mira los requisitos de siempre; `allowed` suma el lugar. Quien legisla dentro del mundo usa `allowed`; la orden del jugador usa `possible`. `law/schools.ts` lleva las corrientes filosóficas (`THOUGHTS`) y sus efectos mensuales.

## Familias y clases (`src/society/`)

- **`kin.ts`** deduce el parentesco de los padres guardados en cada persona; no hay un árbol aparte que pueda quedar desactualizado.
- **`houses.ts`** lleva las casas (`State.houses`): jefatura, caja, prestigio y trato con las demás. Las bodas las acercan, los crímenes las enfrentan y el trato pasa a quienes heredan. `Person.house` dice a cuál pertenece cada quien.
- **`dynasty.ts`** arma la lista de pretendientes al morir quien gobierna, según la ley de sucesión, y resuelve la crisis si hay dos con apoyo.
- **`classes.ts`** ubica a cada persona en su clase (`cls`) y recuerda la de origen (`orig`). `Kingdom.soc` guarda el reparto, la tensión y los pases del año.
- **`orders.ts`** son las órdenes del jugador (`k: 'casa'`). `ui/society.ts` dibuja árbol, casas, clases y sucesión.
- Los objetos con campos opcionales que cambian (`body`, `fight`) se crean y se cargan con todas sus claves en el mismo orden (`bodyShape`, `fightOf`): si no, guardar y seguir da un texto distinto a seguir sin guardar.

## Economía (`src/econ/`)

Regla: ninguna política toca un resultado. Toca una variable (tasa, capital, moneda, tope) y el resultado sale de las mismas cuentas para todos.

| Archivo | Qué hace |
| --- | --- |
| `types` | lo que se guarda de cada pueblo (`TownEcon`) y reino (`RealmEcon`), con sus series |
| `models` | fórmulas puras, documentadas y sin estado: equilibrio, faltante, rendimiento del capital, curva de salarios, nivel de precios, evasión, Laffer, tasa, deriva de la deuda |
| `market` | precio de equilibrio, tope legal, faltante, y cómo responden oferta y demanda |
| `town` | capital del campo, de los talleres y público; inversión y renta; producto por sector (valor agregado a precios fijos), empleo y jornal nominal |
| `realm` | moneda, ley metálica, inflación, expectativas, recesiones y foto trimestral |
| `debt`, `tariff` | deuda pública e impagos; aranceles, premios y represalias |
| `capacity` | capacidad del Estado en nueve partes y lo que se pierde por corrupción |
| `sheets`, `explain` | ficha teórica de cada política y descomposición de los cambios |
| `orders` | comandos `deuda` y `recargo` |

- **Orden mensual**: jornales → `econMonth` por pueblo → `legalMonth`, que cierra con `realmMonth` por reino. El rendimiento (`eco.eff`) lo lee `jobs.ts`; los puestos (`eco.hire`), `labor.ts`.
- **El grano es la unidad de cuenta**. El oro vale 20 de grano. `legal.infl` es el nivel de precios que viene del dinero; la escasez de cada bien va aparte.
- **MV = PQ no es instantánea**: los precios se acercan un 7 % por mes a su nivel, menos si sobra gente sin trabajo, y sólo pesa la parte de los tratos hecha en moneda. Hasta un 40 % del producto anual en oro reemplaza trueque sin mover precios.
- **Nada sale de la nada**: el capital se paga con materiales del depósito, el fomento con grano del fisco, la deuda con ahorros de alguien y la moneda aguada con cobre, estaño o hierro.
- **Límites**: el producto se mide sobre lo que se deposita, así que las obras y los cuidados no figuran; los coeficientes son de orden de magnitud preindustrial, no una estimación; el resto que `explain` no puede atribuir se muestra como «lo demás».

## Memoria y metas (`src/mind/`)

- **`memory.ts`** guarda en `Person.mem` hasta `CAP` recuerdos (`Memory`): qué pasó, cuándo, cuánto pesa (`w`), qué se siente (`e`), quién tiene la culpa (`a`), a quién le pasó (`b`) y de quién es (`o`). Con `g > 0` es un relato que contó `via`. Los nombres se copian en el recuerdo para que sobrevivan al olvido de los registros.
- Un hecho se anota con `remember(sim, p, tipo, …)` o, si le toca a muchos, con `ordeal`. Quien lo llama es el sistema donde ocurre el hecho; la memoria no los busca. La tabla `MEM` dice cuánto pesa cada tipo, cómo se cuenta y qué rasgos tuerce (`Person.bent`).
- Una vez por año `fadeYear` gasta los recuerdos, sostiene rencores y gratitudes y permite perdonar. Una vez por mes `hearth` hace que los padres cuenten lo suyo. Nada se hereda al nacer: si nadie lo cuenta, se pierde.
- `Settlement.lore` es la tradición: lo que muchos comparten entra en `loreYear`, las memorias escritas en `memoirs`, y `heirloom` se las enseña a quien llega a la adultez.
- **`goals.ts`** elige una meta (`Person.goal`) según carácter y recuerdos, la sigue cada mes y la cierra en `Person.aims`. Una venganza cumplida deja un hecho en la crónica con la muerte original como causa.
- **`orders.ts`** son las órdenes del jugador (`k: 'mente'`). `ui/mind.ts` dibuja la solapa Memoria y la tradición de la ciudad.
- Para un tipo de recuerdo nuevo: agregarlo a `MemKind` y a `MEM`, y llamar a `remember` donde ocurre. Usar siempre `blankMemory`: el orden de las claves importa al guardar.

## Conocimiento (`src/lore/`)

- El saber está en `Person.know` (de 0 a 100 por técnica o mejora): desde `KNOWS` (30) se ejerce y desde `MASTER` (58) se enseña. `Person.guide` es quien le enseñó. `Kingdom.techs` sigue diciendo qué puede hacer el reino, pero dura mientras alguien lo sostenga.
- **`arts.ts`** dice qué oficios llevan cada técnica (`CRAFT_OF`) y define las mejoras (`CRAFTS`): de qué técnica salen, qué piden, qué materiales gastan, a qué oficio le rinden y para qué apuro sirven. `mastered(p)` es el multiplicador que usan los oficios.
- **`learn.ts`** corre una vez por mes y por ciudad (`eduMonth`): se aprende de quien sabe más, de los libros, de los padres y de la práctica; lo que no se usa se borra. Quien investiga o enseña cuida primero lo que está por perderse.
- **`tomes.ts`**: los libros de oficio son obras (`Work` con `art`) del mismo registro que las jurídicas, para compartir copia, pérdida, prohibición y hallazgo. Las listas del derecho filtran `art`. Cada uno cuesta páginas de escriba y pergamino o arcilla.
- **`finds.ts`**: `hurdle` explica qué falta para una mejora; `invent` gasta los materiales y deja un `Find` con autor, causa y recorrido.
- **`realm.ts`**: `missing` son las condiciones materiales de una técnica; `wisdomMonth` olvida lo que nadie ejerce durante `FADE` y adopta lo que llega con gente, comercio o libros. `itinerant` y `gossip` son los viajes del saber. `Kingdom.wis.secret` los frena.
- **`orders.ts`** son las órdenes (`k: 'saber'`). `ui/lore.ts` dibuja el panel Técnica, la solapa Saberes de la ciudad y los saberes de una persona.
- Para una mejora nueva alcanza con agregarla a `CRAFTS`. Un oficio nuevo que lleve una técnica va en `CRAFT_OF`.

## Magia, criaturas y partidas

- `magic/spells.ts`: `awaken` da una escuela a alguien con don, `battleCast` lanza en combate gastando maná y `magicMonth` corre la vida arcana de cada ciudad.
- `myth/creatures.ts`: `mythMonth` decide qué aparece, con un tope por tamaño del mapa; `updateCreatures` mueve y hace pelear; `fightBeast` es la vía por la que cualquier persona enfrenta a una criatura. Contra las de peligro 4 y 5 sólo pelean soldados, aventureros y gente curtida.
- `myth/parties.ts`: una partida tiene meta (`GOALS`) y `person.party` apunta a ella; `-1` marca a un nigromante prófugo.
- `myth/lairs.ts`: una criatura se instala con `settle`; `lairMonth` corre hambre, cría, saqueo, tributo y sucesión del jefe (`crown`, `lordFalls`). Un reino sólo puede atacar una guarida que conoce (`reveal`).
- Las reglas `magia` y `criaturas` se apagan desde el panel Reglas.

## Organizaciones

- `orgs/orgs.ts` guarda lo común en `Org`: miembros, caja, reputación, registro, relaciones y sucesión. `orgMonth` corre una vez por mes. Una organización cerrada queda en la historia (`dead`).
- `orgs/contracts.ts`: el pago de un encargo sale de una caja real al publicarlo y vuelve si vence. `odds` sirve para decidir si conviene ir; el resultado lo da la pelea en el mapa.
- `orgs/guilds.ts`: `seek` elige encargo, `accept` planifica y compra víveres, `mishap` son los imprevistos, `storm` el saqueo y `reckon` el reparto. El oro nunca se crea al repartir.
- `orgs/thinkers.ts`: `CREEDS` dice qué régimen y qué leyes prefiere cada escuela. `influence` mide su peso por ciudades y cargos, `creedLean` inclina votos y `regimeMonth` trata con el gobierno.
- `entities/items.ts`: los objetos viven en `person.items`; `bonus` suma sus efectos y `bequeath` los hereda.

## Mar

- Cada barco es un objeto con dueño, casco y posición. `person` → `holder` → `sim.sailing` dice quién lo usa; el índice se rehace al cargar.
- `goTo` con `sail` lleva a la gente al muelle y de ahí al agua. Sin barco nadie entra en aguas profundas; lo verifica `tests/sea.test.ts`.
- `sea/fleets.ts` maneja bloqueos, caza, monstruos y regreso; sólo partidas y expediciones usan `reserveShips`.
- `sea/tiers.ts` (tabla de niveles y topes, sin dependencias) y `sea/ports.ts`: todo barco que entra al registro de una ciudad (botado, apresado o mudado) pasa por `room`; sin amarra, `launch` devuelve `null`, `adopt` busca otro puerto propio y si no hay se desguaza o se hunde.
- `sea/demand.ts` decide cuántos barcos necesita cada ciudad y por qué (`needs`: hambre y pescadores, puertos con quien comerciar, guerra y amenazas). `portProject` convierte lo que no entra en una obra de ampliación; `growLock`/`enlarge` son la orden de quien juega.
- `sea/crossing.ts` mueve ejércitos por mar. `Army.sea` guarda puerto, playa y ruta; cada galera lleva `leg` (acude, carga, ida, vuelta, regreso), `men` y `gear`. `updateArmies` llama a `crossDay` y, mientras dure, no corre otra lógica de la hueste; `soldierStep` llama a `crossStep`. Ningún otro camino embarca soldados: `goTo` no los sube a un barco.
- Mantenimiento cada 30 días por barco (`SHIPS[k].keep`); impago dos meses seguidos, el casco pierde 3 % por mes.
- La pesca embarcada sale a `grounds` (bancos más ricos dentro del alcance del puerto); el comercio por mar usa `voyage`, de muelle a muelle, y también sirve entre dos puertos de la misma costa.
- Sin leña cerca el pueblo planta y cuida su propio monte (`green`) y puede levantar un campamento de leñadores con piedra: antes una ciudad grande podía quedar trabada en cero.

## Reinos en manos del jugador

`divine/realm.ts` reúne tratados, cambios de dueño de las ciudades, mudanzas, bodas, prédica, edades del clima y reglas del mundo.

- Cada orden tiene su función `…Lock`, que devuelve por qué no se puede o `''`. La barra, las fichas y la propia orden usan la misma.
- `divine/works.ts` levanta edificios con el mismo `place` y `finishBuilding` que usa el consejo: lo puesto a mano no es distinto de lo construido. «Como obra» abre una obra con su costo y la levantan los vecinos.
- `Settlement.reach` guarda hasta dónde se amplió a mano una ciudad, para soltar todo su suelo si muere. `NOMAN` (65535) en la capa de dueños es tierra que nadie reclama; no es el id de ningún pueblo, así que siempre se consulta con `sim.sett`.
- `State.off` guarda las reglas apagadas. Sólo frenan lo que el mundo hace solo: una guerra declarada por el jugador empieza igual. `pactos` es al revés: figura en la lista cuando está activa, y frena guerras, adhesiones y paces que no ordene el jugador.

## Interfaz

- `ui/tema.css` se genera con `art/interfaz/gris_blanco.py` a partir de la hoja original.
- `ui/ventanas.css`, `ui/barra.css`, `ui/fichas.css` y `ui/mundonuevo.css`, que se cargan al final, sólo reparten el espacio (ventanas, ficha al pasar, buscador, leyenda, tamaños; la barra y el menú; las fichas con secciones; Mundo nuevo y las familias de razas).
- `ui/newworld.ts` es la ventana de Mundo nuevo: Crear, Avanzado y Escenarios son tres paneles del mismo formulario, así que lo elegido en uno sigue al pasar a otro. La casilla `sp` de cada raza está una sola vez; en Avanzado las destacadas son un espejo (`data-twin`) de su tarjeta, y `raceSync` los iguala. No hay permiso aparte: una raza prendida puede salir. `packed` resuelve los botones de grupo y `forecastText` dice qué va a pasar. Colores y marcos salen siempre de `tema.css`.
- `ui/catalog.ts` es la lista de categorías, subcategorías y herramientas esenciales. Una herramienta nueva se suma ahí; `tests/ui.test.ts` falla si falta o si está repetida. `ui/bar.ts` la dibuja. Una subcategoría puede mostrarse en grupos con nombre (`sets`), que pueden repetir algo de otra: así «Todas las razas» lista las 45 por familia aunque las diez destacadas vivan en la suya. `FRONT` y `BEHIND` reparten las ventanas de Mundo: a la vista o en «Más»; una ventana nueva va en una de las dos.
- **La barra** tiene tres estados: abierta (una fila de herramientas y, con más de tres subcategorías, una fila fina), achicada a la línea del poder que está en la mano, y plegada. `App.trayOn` decide cuál, a partir de `prefs.open`, el poder, si se pidió ver la bandeja (`wide`) y, en pantallas chicas, si hay una ficha abierta; `fitBar` lo aplica. `ui/reel.ts` mueve la fila con flechas y rueda, acorta las pestañas si no entran y devuelve el foco después de redibujar. Topes de alto: 130 px a 1440×900 y 1920×1080, 110 a 1366×768.
- Las opciones de construir (`#opts`) y el menú del programa (`#sysmenu`: mundo nuevo, partidas, ajustes, ayuda) son ventanitas que se cierran con Escape o tocando afuera.
- `ui/prefs.ts` guarda las preferencias de quien juega en el navegador (`godsim.interfaz`): modo, tamaño, demora de la ficha, favoritas, recientes, orden, teclas. Nunca entran en la partida.
- **Ficha al pasar el cursor**: `ui/glance.ts` lee la simulación y devuelve datos (`Glance`), sin tocarla; `ui/hover.ts` decide cuándo aparece, cuándo se amplía y dónde. Hay un solo elemento, se rehace cuando cambia la entidad o cada tanto, y no se calcula nada de lo que no se mira.
- **Antes de actuar**: `ui/aim.ts` anticipa destinos válidos, motivo por el que no se puede y a cuánta gente alcanza. Un poder de `RUINOUS` que alcanza a alguien pide confirmación.
- **Ventanas**: `ui/window.ts`. Hay dos (`#side` y `#side2`): se mueven a izquierda, centro o derecha, se achican, y al fijar una lo siguiente se abre en la otra. Volver repone pestaña, secciones abiertas y altura. `App.w` es la ventana en uso.
- `ui/find.ts` busca poderes, ventanas, capas, lugares y personas; `ui/compare.ts` ordena ciudades y reinos; `ui/settings.ts` es la pantalla de ajustes.
- `ui/tools.ts` define cada herramienta. Las hay de pincel (`cast`), de señalar una o dos cosas (`steps` y `run`) y de agarrar y soltar (`grab`).
- Las fichas se abren a un costado y los paneles grandes en el centro; se elige en Ajustes.
- `ui/icons.ts` dibuja por código los íconos, los escudos de los reinos y los retratos, que son las mismas figuras del mapa. En las pruebas, sin documento, devuelve imágenes vacías.
- Las herramientas políticas encienden la capa de fronteras y los vínculos entre capitales, y al soltarlas vuelve la vista anterior.

## Jugar con un personaje

El personaje vive en `State.player` (`Avatar`): a quién se controla, rumbo, destino, presa, acción sostenida, esperas, fervor, votaciones pendientes y bitácora. Todo se guarda y se repite con la semilla.

- **Órdenes** (`player/control.ts`): `jugar`, `piloto`, `andar`, `tocar`, `actuar` y `votar`. La interfaz no toca el estado.
- **Decisión**: `manual(sim, p)` saca a la persona de la decisión automática (`ai/people.ts`) y de las que tomaría por su cargo; `playerDay` mueve y ejecuta. En piloto automático vuelve a decidir sola.
- **Acciones** (`Action`): `show` (si le corresponde), `lock` (por qué no puede ahora), `pick` (opciones), `aim` (qué se señala) y `run`. Cada familia está en su archivo: `work`, `magic`, `faith`, `war`, `rule`. `still.ts` lleva las que duran varios días.
- **Votaciones** (`ballots.ts`): si el personaje integra el cuerpo que decide, la votación queda abierta hasta 30 días y espera su voto. Los demás votan como siempre.
- **Interfaz**: `ui/play.ts` dibuja el panel, el apuntado, los votos y la sucesión; `Renderer.mark` marca al personaje, su alcance, su destino y su presa.
- **Pruebas**: `tests/player.test.ts` cubre cada oficio y cargo; `tests/player-fuzz.test.ts` juega al azar con 122 personajes y revisa mensajes, coherencia y guardado.

## Ficha de una persona y modos

`ui/person.ts` arma cinco solapas (Resumen, Persona, Vínculos, Historia, Armas y bienes) con secciones plegables que sólo leen el estado. `PARTS` da las secciones de cada solapa y su orden, `TAB` lo que dice cada una; la que no tiene contenido no se dibuja. Cada dato vive en un solo lugar.

- `ui/fold.ts` tiene lo que cualquier ficha con secciones necesita: `part` (sección), `more` (lo secundario, detrás de un renglón), `toPart` (enlace a otra sección) y `placeIn`.
- `PLACES` dice dónde quedó cada una de las catorce solapas viejas. `App.toPart(id)` acepta una solapa vieja o una sección: abre la solapa, la despliega, baja hasta ella y le da el foco. Desde otra ventana se usa `data-go="persona:ID:seccion"`.
- `Win.folds` recuerda qué abrió o cerró a mano quien juega, por clave de sección, y vale también para la próxima persona. `Step` lo guarda junto con solapa y altura, para que Volver reponga todo. En modo básico sólo viene desplegada la primera sección.
- Mudar, Casar, Curar, Volver inmortal, Maldecir y lo que toca la memoria están en el menú Intervenir (`Win.inter`); Escape lo cierra.
- `ui/fichas.css` reparte el espacio; las solapas quedan pegadas arriba al desplazarse.

## Fichas de ciudad y de reino, y Crónica

Usan las mismas piezas que la ficha de una persona: `tabHead` (solapas), `sheetBody` (secciones) y `placeIn`, en `ui/fold.ts`.

- `ui/town.ts`: cinco solapas. `TPARTS` da sus secciones y `TPLACES` adónde fue cada una de las once viejas.
- `ui/kingdom.ts`: seis solapas (`KPARTS`, `KPLACES`, catorce viejas). En Leyes no hay secciones plegables: `LawUi.part` elige una de cuatro partes, y `Step` la guarda para Volver.
- `ui/news.ts`: cinco solapas (`NPARTS`, `NPLACES`, nueve viejas). `openNews` entiende los nombres viejos; los rumores son un filtro de Noticias (`NewsUi.list`), y `heard` los filtra por el texto publicado cuando quien mira no conoce la verdad.
- Quienes escriben el contenido (`cityTab`, `cityArmy`, `revoltTab`, `societyTab`, `economyTab`, `chain`, `budget`, `government`, `justice`, `taxes`) devuelven un registro con un texto por sección; las fichas sólo lo ubican. `bare` saca el título interno cuando ya lo lleva la sección.
- `App.toPart` y `data-go="reino:ID:seccion"` (o `asentamiento`, o `persona`) abren solapa y sección. Los nombres de sección no se repiten entre fichas, porque `Win.folds` es uno solo: lo controla `tests/fichas.test.ts`, que también revisa que no falte nada de las solapas viejas y que mirar no cambie el mundo.

`ui/edit.ts` y `sim/edit.ts` cubren los mismos campos en modo edición, con los límites y los motivos de rechazo del lado del motor (`speciesLock`, `orgLock`, `postLock`). La etiqueta junto a la fecha dice en qué modo se está: **Normal** (mirar), **Control** (jugar con alguien), **Edición** (cambiar valores a mano) o **Divino** (un poder en la mano). En pantallas táctiles, jugar muestra una cruceta para caminar.

## Edición del jugador

- `sim/edit.ts` define las órdenes `editar`, `cargo`, `ordenanza` y `fuero`. Son serializables, como el resto.
- Los límites (`PERSON_BARS`, `TOWN_FIELDS`, `ageRange`…) y los impedimentos (`postLock`, `landLock`, `techLock`) viven ahí. `ui/edit.ts` los lee, así un control nunca ofrece algo que la orden rechaza.
- Un campo nuevo editable: agregarlo a la tabla de límites y, si necesita efectos, un caso en `editPerson`, `editTown`, `editKing` o `editLand`.

## Rendimiento

- Trabajo escalonado por id: animales cada 3 días, vegetación en 60 franjas, revisiones mensuales y anuales repartidas.
- Vecindad con rejilla de celdas de 8×8; caminos con A* acotado y descarte por regiones conexas.
- El terreno se pinta una vez en un lienzo y sólo se repintan los tiles sucios.
- Medido en Chromium sin GPU, mapa 192×144, año 225 y 1.650 habitantes: 57 cuadros por segundo a ×1, 35 a ×10 y 22 a ×30.
- Valle de prueba, costo de un año simulado: unos 0,2 s con 100 habitantes, 0,4 con 500, 1 con 2.000 y 5 con 10.000. Con 10.000 y sin GPU el navegador dibuja entre 17 y 24 cuadros por segundo a ×1.
- Imperio de 10.000 habitantes con leyes, juicios e impuestos: unos 118 ms por día simulado en Node y alrededor de 30 cuadros por segundo a ×1 en Chromium sin GPU.
- La memoria y las metas suman entre 3 y 8 % al día en ese imperio y unos 2,5 MB al guardado.
- Con 569 soldados en dos huestes dentro de ese imperio, el día pasa de unos 120 a unos 127 ms.
- `Sim.advance(ms)` reparte un día entre varios cuadros sin cambiar el resultado (lo verifica `tests/determinism.test.ts`). Guardar o dar una orden completa antes el día a medias.
- El dibujo de personas usa sellos ya pintados y filas en vez de ordenar; con más de 1.500 habitantes dibuja hasta 4 figuras por casilla.
- El mapa pintado (`render/slabs.ts`) está partido en losas de 512 píxeles: al tocar un lienzo ya dibujado el navegador lo copia entero, y así copia sólo la losa que cambió. Las figuras con herramientas y armas se apoyan con `lay` (`render/stamp.ts`), sin guardar y restaurar el lienzo por persona.
- **Detalle automático**: `Renderer.pace` promedia lo que cuesta cada cuadro; por encima de 14 ms entra el modo liviano (`lite`) y por debajo de 6 sale. En liviano hay hasta 2 civiles por casilla, sin gestos de trabajo a menos de 2 aumentos (los soldados siguen con sus armas), el terreno se repasa cada 3 cuadros y se dibuja a un píxel por punto. Se fija en Ajustes, «Detalle del dibujo»; no toca la simulación. El tiempo por cuadro para simular (`room`) baja de 22 a 10 ms según lo que cueste dibujar.
- Medido antes y después con el imperio de 10.000, a ×1 y sin placa gráfica: con el mapa entero, de unos 80 a unos 55 ms por cuadro; de cerca, de unos 50 a unos 43. `findPath` usa un montículo en arreglos fijos y saltea vecinos que no pueden mejorar: con las demás mejoras, el día baja alrededor de un 7 % y la historia queda idéntica byte por byte.

**No** se simulan con menos detalle las zonas fuera de cámara: la historia dependería de dónde se mira y se perdería la reproducibilidad.

## Dibujo y animación

- **Arte** (`render/art`): mapas de texto, rectángulos y bultos sombreados sobre lienzos diminutos; `outline` agrega el contorno. Un píxel de arte fino mide 1/3 de píxel de mundo (`FINE`); los dibujos viejos usan `U` (2/3). `fine` marca la escala de cada lienzo y `unit` la devuelve: quien dibuja debe multiplicar por `unit(lienzo)`. Cada figura se arma una vez y queda en memoria. `render/sprites.ts` es la única puerta de entrada.
- **Tema de la interfaz**: `ui/style.css` da la disposición y `ui/tema.css`, que se carga después, el aspecto blanco y dorado: marcos en nueve partes, botones, pestañas y dibujos de la barra, todo incluido como datos. `ui/iconos.json` trae 156 íconos; los que falten salen dibujados por código (`ui/icons.ts`). Las piezas sueltas están en `art/interfaz`.
- **Hoja de sprites**: los PNG de `art/sprites` se empaquetan con `python3 scripts/atlas.py` en `src/render/art/atlas.png` y `atlas.json`, que viajan dentro del HTML. `render/art/atlas.ts` los recorta (`cut`, `at`, `once`) y cambia los magentas por el color del reino. Cada función de dibujo pregunta primero por la hoja y, si falta la imagen, usa la dibujada en código: `cut(...) ?? memo(...)`. Un sprite ausente nunca rompe nada.
- **Suelo** (`render/soil.ts`, `render/ground.ts`): `soil.ts` pinta por código cuadros de 8×8 casillas a 8 píxeles por casilla (lo que va encima se dibuja a 24); no usa las texturas de la hoja. `where` decide qué casilla se ve en cada píxel (gana el bioma que más pesa entre los cuatro centros vecinos, con ruido), y de ahí salen paredes, sombras, orillas y profundidad del agua. Quien necesite saber dónde termina un bioma en pantalla usa `where`, no redondea a mano. `ground.ts` arma los cuadros con un presupuesto de tiempo, les pone encima plantas y yacimientos, y con `shrink` pasa el mismo dibujo al mapa de lejos. Los meses sólo repintan los cuadros cuya firma (`sign`: nieve, pasto, frutos) cambió.
- **Terreno**: el suelo y los árboles van en lienzos separados. De lejos se estampan enteros; de cerca (zoom mayor que 2) cada árbol se dibuja en orden de profundidad y puede mecerse, brotar o caer. Los desniveles entre biomas (`TIER`) dibujan los acantilados. Las olas salen de un atlas que se llena a pedido.
- **Movimiento** (`render/motion.ts`, sin lienzo; `render/tracks.ts` lo une al estado): la simulación mueve de casilla en casilla una vez por día y el dibujo lo vuelve continuo. Cada figura guarda un recorrido de nodos y una cita: en qué punto debe estar y cuándo. Entre citas va a velocidad pareja.
  - `App.simulate` llama a `Renderer.sync()` apenas un día queda completo; nunca se toman posiciones a mitad de un día (`Sim.whole`).
  - `trek` es para quien tiene ruta (personas, barcos): lo que ya juntó de `p.mp` cuenta como camino hecho dentro de la casilla siguiente, así un paso de varios días avanza todo ese tiempo. `glide` es para quien no la tiene (animales, criaturas, máquinas, soldados en su fila): va al ritmo de sus pasos, o al del general.
  - `Clock` dice qué momento del mundo se muestra: un día detrás, más 0,18 de margen para el arranque. Avanza con `dt`. En pausa no avanza; si los días cuestan más de lo que duran, baja el ritmo sin saltar.
  - Las esquinas se redondean dentro de su casilla. `place` es para traslados reales: poderes, abordar, cambios de más de tres casillas sin ruta.
  - `Track.x` e `y` ya incluyen el corrimiento propio de cada figura: todo lo que la acompaña (arma, carga, estrella, cartel, clic) sale de ahí. `Renderer.spot` da ese punto a la cámara que sigue, en píxeles enteros de pantalla; por eso no tiembla.
  - Se mide con `npm run build && node scripts/medir.cjs <carpeta>`: clips de cinco segundos a ×0,5, ×1 y ×5 con reloj propio y siempre el mismo mundo.
- **Pasos** (`render/steps.ts`, sin lienzo): la pierna avanza con la distancia recorrida en pantalla, no con el reloj. `tread` suma lo andado y apoya un pie; `pose` dice qué cuadro va, dónde quedó ese pie y si el cuerpo está en el aire. El renderizador dibuja las piernas inclinadas hasta el pie apoyado, así no patina. El largo del paso sale del alto y del ancho del propio dibujo (`art/legs.ts`), por eso sirve para cualquier especie y para cuadros nuevos. `facing` evita que la figura se dé vuelta en un zigzag. Sólo saltan la niñez, las fiestas y los animales saltarines.
- **Gestos**: el renderizador los deduce comparando el estado con el cuadro anterior (baja la vida: destello; sube `cd`: embestida; muere: caída; cambia el nivel de un edificio: rebote). La simulación no sabe nada de animaciones.
- **Costo**: con más de 260 seres a la vista se apagan inclinaciones, sombras sueltas y parte del humo. Con «reducir movimiento» no hay saltos, viento, olas ni rebotes.

### Arquitectura de cada cultura

- `Building.arq` guarda la cosmovisión con que se levantó. `render/art/styles.ts` da a cada una su muro, techo, zócalo y colores; `render/art/houses.ts` los usa en todos los edificios comunes y `NATIVE` da planta propia a templo, palacio, granero, cuartel y torre.
- `culture/ornaments.ts` define los adornos urbanos: portal, monumento y detalle de cada cultura. Viven en `Settlement.deco` (casilla, cuál y desde cuándo), no son edificios, cuestan madera o piedra y suben un poco el ánimo. `ornamentMonth` los suma y los cuida; quedan aunque cambie la cultura. Su dibujo está en `render/art/ornaments.ts`; para agregar uno alcanza una entrada en `ORNAMENTS` y su trazo en `DRAW`.
- `economy/heritage.ts` define los 28 edificios culturales y qué aporta cada uno; `culture/works.ts` aplica esos aportes. `planWorks` los propone sólo a los pueblos de esa cultura: el de todos los días con madurez 15 y la obra mayor con madurez 55. Su dibujo está en `render/art/relics.ts`.

## Fe

Quien juega es un dios que la gente interpreta como puede. Todo está en `src/faith/`.

- **Actos** (`deeds.ts`): `runCommand` envuelve cada orden con `before` y `after`. Si alguien pudo ver lo que cambió, queda un `Act` en `st.god.acts` con testigos, alcanzados, muertos y su hecho de la crónica. Lo que se hace antes del primer día no cuenta. Tope: 160.
- **Lecturas** (`read.ts`): `godMonth` reparte a los testigos de cada pueblo entre cuatro versiones (vos, otro dios, alguien, nadie). El peso sale del credo, la religiosidad, los enemigos y lo claro del prodigio; el motivo, de un problema real del pueblo (`faults`, `merits`). Lo natural pasa por el mismo camino, así que pueden cargártelo.
- **Fe de cada persona** (`awe.ts`): `Person.awe` guarda fe, amor, temor y de dónde le vino. `aweYear` la gasta, la pasa de boca en boca y la enseña en los credos. El total no se guarda: se suma. Sin actos nuevos se apaga más rápido y se cuenta menos.
- **Credos** (`creeds.ts`): uno te tiene como dios si alguno de sus `gods` lleva `me`; `view` dice cómo te entiende y `tone` si sus ritos salen del amor o del temor. `devotion` empuja leyes suaves o severas, y `rift` enfrenta a reinos que te entendieron distinto.
- **Azar**: mientras nadie crea en vos, interpretar no toca `sim.rng`. Un mundo que nadie tocó es idéntico con y sin este sistema.

## Narrador

Está en `src/tales/` y sólo escribe `st.tales`. No usa `sim.rng` ni `sim.id()`, y ningún sistema lo lee: `tests/tales.test.ts` compara el mismo mundo con y sin él.

- **Tipos** (`people.ts`, `world.ts`): cada `Genre` sabe buscar conflictos abiertos (`seek`), presentar (`start`), notar qué cambió desde el mes pasado (`step`, con lo último visto en `Tale.q`), hacer la pregunta abierta (`ask`) y decir qué quedó (`after`).
- **Elegir** (`index.ts`): `worth` suma el conflicto, 45 si toca a un favorito, algo si se enlaza con otra, y resta por repetir tipo. Quiere tres abiertas; la cuarta entra si vale mucho. Una historia sin novedades se cierra diciéndolo.
- **Contar** (`tell.ts`): `write` anota un capítulo una sola vez, por su firma. `sure` marca rumor o interpretación, `mine` lo que hizo quien juega. La redacción varía con `mix()`.
- **Resúmenes** (`recap.ts`): `soFar` al abrir una partida o volver después de diez minutos; `meanwhile` al frenar después de diez años a ×10 o más, o si pasó un año con la ventana tapada. De tres a cinco puntos, completados con `digest()`.
- **Interfaz** (`ui/tales.ts`): solapas Historias y Tu fe, bandeja `#pend` con lo no leído y tarjeta `#recap`. Fijar, descartar, otra y leer son la orden `relato`, que queda en la bitácora.
- **Límites**: 4 abiertas, 40 terminadas, 24 capítulos cada una.

## Reservas, revueltas y secesiones

Los tres sistemas se alimentan entre sí: sin reserva no hay guardia, sin guardia el poder cae solo, y una secesión mal cerrada vuelve.

- **Reservas** (`law/reserves.ts`): la reserva es una sola cuenta, oro más grano, medida en meses de sueldos. `squeeze` dice cuánto aprieta el reino y de ahí sale qué se recorta (`trimmed`), en qué orden se paga (`LEAN_ORDER`) y qué obras se frenan. `brokeBy` da la causa de una quiebra. La interfaz usa `reserveOf`, que no toca la memoria de la simulación. `startRemit` lleva el oro de las provincias a la capital aunque no sobre grano.
- **Orden** (`politics/order.ts`): guardias de más por el malestar (`extraGuard`), refuerzos a pie desde otra ciudad (`relief`, con el juramento `plaza` y `from` para volver), la pelea (`fight`) y lo que deja (`scars`). `guards` cuenta sólo a quien ya está en la ciudad. `weary` sube el malestar que hace falta para otra revuelta mientras dure el recuerdo.
- **Secesión** (`politics/secession.ts`): `Settlement.quit` guarda contra quién se alzó la ciudad, cuántas veces y cómo terminó; vive en la ciudad, así que sobrevive al reino que fundó. `tired` dice por qué hoy no puede alzarse, `answer` elige la respuesta de la corona, y los finales son `recognise`, `pact` y `repress`. Con menos de `FIELD` personas en armas no hay alzamiento sino revuelta.
- **Nombres**: `startWar` llama «Guerra» al conflicto en que los dos lados pueden juntar `FIELD` personas o que abrió quien juega; a los demás, «Contienda».
- **Rivales** (`politics/diplomacy.ts`): `wary` dice si un reino tiene un vecino hostil que le conviene vigilar; entonces guarda más soldados en paz. `contested` (`politics/kingdom.ts`) es la legitimidad debajo de la cual una sucesión termina en guerra; sube con la cantidad de ciudades.
- **Medir**: `npm run balance` corre tres semillas y escribe un informe. Los de cada etapa están en `docs/equilibrio/`.

## Que nada falle en silencio

- **Pantalla** (`ui/crash.ts`): el cuadro siguiente se pide antes que nada. Simulación, dibujo y tareas corren por separado: si una falla, las demás siguen. El primer error muestra un cartel con «Exportar la partida» y «Guardar el detalle»; tres en diez segundos pausan el juego. Después de un error de simulación no se guarda solo.
- **Guardado** (`persistence/copies.ts`): cada mundo tiene su propio guardado automático, con tres copias separadas por cinco minutos o más y un tope de 240 MB. Al faltar lugar salen primero las copias viejas de otros mundos, nunca la última de ninguno. Si una copia no abre se ofrece la anterior, y volver a una vieja abre una rama aparte.
- **Referencias** (`sim/refs.ts`): `sweep` conoce todo lugar que guarda el id de una persona viva y lo deja libre el día en que alguien muere. Un campo nuevo que guarde personas se agrega ahí. Lo que es memoria (biografías, parentescos, crónica, causas cerradas) sí puede nombrar muertos.
- **Herramientas** (`divine/locks.ts`): cada poder y herramienta dice por qué no haría nada en ese lugar antes de gastarse. `tests/silencio.test.ts` prueba todas en todos los biomas.
- **Textos** (`history/prose.ts`): `the`, `agree`, `count` y `polish` resuelven artículo, género, número y enlaces (e, u, del, al). Toda crónica pasa por `prose` y toda ficha por `polish`. `tests/lint.ts` busca defectos.

## Decisiones

| Decisión | Motivo |
|---|---|
| TypeScript, Vite y Canvas 2D, sin dependencias en ejecución | el cuello de botella es la simulación, no el dibujo |
| Un único HTML | se comparte y se abre sin servidor |
| Interfaz en HTML | texto accesible, selección y móvil sin rehacer controles |
| Hoja de sprites con respaldo en código | arte a mano donde lo hay; lo que falta se dibuja solo y sigue siendo recoloreable por reino y oficio |
| Tope blando de población (`popCap`, configurable) | mantiene fluido el juego; la natalidad cae al acercarse |
| Archivo de muertos y hechos con límite (9.000 cada uno) | se olvida primero a los anónimos remotos; los ilustres quedan |

## Riesgos conocidos

- `Math.pow` y `Math.exp` pueden diferir en el último bit entre motores. Una semilla es idéntica en un mismo navegador; entre navegadores distintos podría divergir. Las partidas guardadas no dependen de esto.
- La simulación corre en el hilo de la interfaz. El día se reparte entre cuadros, pero guardar con miles de habitantes produce un tirón; un Web Worker lo evitaría y la separación por órdenes ya lo permite.
- `State.version` rechaza partidas de versiones más nuevas; las viejas pasan por `persistence/migrate.ts`. Todo campo nuevo del estado necesita su valor por defecto ahí.

## Agregar contenido

- **Un concepto jurídico**: una entrada en `juris/concepts.ts` con leyes que ya existan en `push`, y un `press` desde el sistema donde ocurre el problema. `tests/thought.test.ts` comprueba los nombres.
- **Una tradición**: una entrada en `juris/traditions.ts` con sus rasgos.

- **Máquina de guerra**: una fila en `siege/engines.ts` y su dibujo en `render/art/engines.ts` (o `maquina_<id>.png`, dos cuadros: reposo y golpe).
- **Sprite**: poner o reemplazar el PNG en `art/sprites` con el nombre que pide el código (la lista está en `art/sprites/LEEME.txt`), correr `python3 scripts/atlas.py` y volver a compilar. Las tiras de animación van en horizontal.
- **Recurso**: entrada en `RES` y `R` (`sim/state.ts`), color en `render/palette.ts` y, si se fabrica, su receta en `RECIPES`.
- **Edificio**: entrada en `BUILDINGS`, puntaje en `planning.ts` y dibujo en `render/art/houses.ts` (y su mástil en `FLAG`, si lleva bandera). Si es sede de una institución, sumarlo a la lista de sedes en `ui/institutions.ts`.
- **Edificio cultural**: entrada en `HERITAGE` (`economy/heritage.ts`) y dibujo en `RELICS` (`render/art/relics.ts`); la barra, la ficha de la cultura y el consejo lo toman solos.
- **Raza**: una fila al final de `SPECIES` (`entities/races.ts`), sílabas en `entities/racenames.ts`, cuerpo en `BODY` (`render/art/bodies.ts`), arsenal en `ROWS` (`entities/racearms.ts`) y al menos tres culturas en `culture/peoples.ts`. `tests/races.test.ts` dice qué falta.
- **Cultura de una raza**: una línea en `culture/peoples.ts`; no hace falta tocar nada más.
- **Técnica**: entrada en `politics/tech.ts` y consultar su id donde tenga efecto.
- **Poder**: entrada en `POWERS` y su caso en `castPower`; la interfaz lo muestra sola.
- **Ley**: entrada en `law/catalog.ts` y consultar su id donde tenga efecto; la interfaz y la agenda la toman solas. Si una ciudad puede dictarla, consultarla con `hasIn` o `rateIn`; si no, sumarla a `REALM` en `law/seats.ts`.
- **Corriente o principio**: entrada en `CURRENTS` (`law/thought.ts`) o `PRINCIPLES` (`law/principles.ts`); el principio necesita su `holds` donde actúe.
- **Ordenanza**: entrada en `CITY_LAWS` (`law/city.ts`) y consultar `ruled` donde tenga efecto; el concejo y la pestaña Gobierno la toman solos.
- **Arma**: entrada en `ARMS` y su trazo en `render/art/arms.ts`.
- **Criatura**: entrada en `MYTHS` (`myth/bestiary.ts`) con su botín y resistencias, dos cuadros en `render/art/myths.ts` y su conducta especial, si la tiene, en `updateCreatures`. La barra y el bestiario la toman solos.
- **Escuela filosófica**: entrada en `THOUGHTS` (`law/schools.ts`), en `CREEDS` y sus títulos en `orgs/thinkers.ts`.
- **Tipo de organización**: valor nuevo en `Org.kind`, su mes en `orgMonth` y su ficha en `ui/guilds.ts`.
- **Capa**: entrada en `LAYERS` y su color en `Overlay.update`.
- **Herramienta de la barra**: entrada en `ui/tools.ts`, ícono en `DRAW` de `ui/icons.ts` y, si hace falta, orden nueva en `divine/realm.ts`. `tests/realm.test.ts` recorre todos los casilleros.
- **Acción de personaje**: entrada en el archivo de su familia dentro de `player/`; el panel la muestra sola. Necesita un ícono de `ui/icons.ts`.
