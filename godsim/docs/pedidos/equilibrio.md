# Pedido: equilibrio de revueltas, guerras y reservas

En GODSIM (carpeta godsim/) quiero arreglar tres problemas de equilibrio que se alimentan entre sí: revueltas sin costo, guerras chicas que se repiten y Estados sin reservas. No agregues sistemas nuevos: corregí y conectá los que ya existen. Antes de tocar nada, leé ARCHITECTURE.md y ROADMAP.md.

## Lo que se midió
Tres mundos (semillas alfa, beta y gamma, 192×144, unos 130 años cada uno, con scripts/headless.ts):
- 99 revueltas triunfantes, 70 con 0 muertes. Kragghul triunfó 7 veces.
- En otra corrida, 48 asaltos: unos 10 rebeldes contra 0,8 guardias en promedio. En 24 no había ningún guardia y ninguno de esos tuvo muertes.
- 162 guerras, 85 de independencia. De 149 terminadas, 100 tuvieron 5 caídos o menos y 52 tuvieron 0.
- Casi todos los reinos tienen k.treasury en 0. Ojo: el Estado también guarda grano en s.fisc, así que oro 0 no siempre es quiebra. Según chestOf, algunos tienen meses de reserva y otros están en 0 de verdad (alfa, año 32: arca 0 con meta 185).

## Pistas en el código (verificalas, no las des por ciertas)
- politics/revolt.ts, clashOf: si no hay guardias, saltea cada choque y no hay heridos ni muertos. storm y triumph siguen igual.
- politics/revolt.ts, guards: sólo cuenta guardias y soldados de esa ciudad, leales y fuera de campaña. No llegan refuerzos.
- economy/labor.ts, j.guardia: el cupo es cerca del 3,5 % de los adultos. Sube por alarma, guerra, frontera y delito, pero no por el descontento (s.unrest).
- politics/kingdom.ts, rebel: la secesión crea un reino nuevo y suele abrir una guerra. Al reconquistar, s.conquered se renueva y la causa vuelve a ser "la dominación extranjera". Como el reino rebelde murió, su tregua no sirve: parece ser el círculo que repite las independencias.
- politics/revolt.ts: tras una revuelta hay sólo 3 años de espera.
- politics/diplomacy.ts, makePeace: la tregua es entre reinos, no recuerda a la ciudad.

## Paso 0: medir
Creá scripts/balance.ts (npm run balance) que corra varias semillas y muestre: asaltos con cantidad de rebeldes, defensores y muertos; revueltas y secesiones por ciudad; guerras por causa, duración, tropa y caídos; y por reino, oro, grano público, ingresos, gastos, sueldos impagos y meses de reserva. Guardá la línea de base y contame en pocas líneas la causa real de cada problema. Si contradice mis pistas, seguí los datos. Después continuá sin esperarme.

## Paso 1: reservas del Estado
- Encontrá dónde se corta el circuito: impuesto que no existe o no se cobra, pérdida, remesa que no llega a la capital, gasto que se come todo.
- Un reino en paz y sin hambre debe poder juntar algunos meses de gastos. La crisis fiscal tiene que seguir existiendo, pero con causa: guerra, hambre, corrupción, derroche.
- Con poca plata, el reino ajusta antes de llegar a cero: recorta corte y obras, prioriza la guardia, sube un impuesto con costo político.
- Prohibido crear oro o grano de la nada: todo sale de alguien y pasa por los mecanismos existentes.
- Que la interfaz muestre la reserva total (oro más grano), no sólo el oro.

## Paso 2: revueltas con costo
- El descontento alto y sostenido hace que la ciudad sume guardias, si puede pagarlos, y que el reino mande tropa de una ciudad cercana. Llega caminando y puede llegar tarde.
- Si hay defensores, hay choque con heridos y muertos de los dos lados.
- Si no hay ninguno, el poder cae sin batalla y la crónica lo dice ("nadie defendió a…"), en vez de "Costó 0 muertes". No inventes muertes para llegar a un número.
- Toda revuelta deja marca, gane o pierda: producción perdida, daños o saqueo, gente que se va, recuerdos y rencores con los sistemas de mind/.
- Quien triunfa carga con el problema: si no resuelve la causa, pierde apoyo.

## Paso 3: guerras de independencia que cierran
- Guardá en la ciudad la memoria de sus secesiones (cuándo, contra quién, cómo terminó), para que sobreviva a la muerte del reino rebelde.
- Tras una secesión o una reconquista tiene que haber una salida, según el carácter del gobernante, la fuerza y la legitimidad:
  a) reconocimiento con tregua larga, que ninguno rompe sin un motivo nuevo;
  b) autonomía real, con las competencias y el fuero que ya existen;
  c) represión: guarnición, exilios o ejecuciones. Compra años de calma, cuesta plata y legitimidad, y deja un rencor que puede volver una generación después.
- Una ciudad agotada no puede volver a levantarse enseguida: necesita gente, líder y una causa que siga viva.
- Una secesión chica puede resolverse como revuelta o negociación, sin abrir una guerra con nombre propio. Reservá "Guerra de…" para cuando hay fuerzas de verdad.
- Que los caídos salgan de batallas y asedios, no de subir el daño a mano.

## Metas orientativas (mismas semillas, 130 años)
- Ningún asalto con defensores presentes se resuelve sin choque.
- Una misma ciudad no triunfa más de 2 veces en 50 años, salvo causa nueva y explicable.
- Las de independencia bajan a un tercio de las guerras o menos.
- La mayoría de las guerras con nombre tiene más de 5 caídos.
- La mayoría de los reinos en paz tiene al menos 2 meses de reserva.
- Siguen existiendo revueltas, secesiones y quiebras. La población a los 130 años no cambia más de un 20 % sin una razón que me expliques.
Son señales, no números para forzar: si una meta exige trampas, no la cumplas y decime por qué.

## Reglas
- Mantené el determinismo: todo azar de la simulación sale de sim.rng.
- Las partidas guardadas tienen que seguir abriendo. Si agregás campos, pasá por persistence/migrate.ts y por roomy()/reshape() si son de Person.
- No aumentes el costo por día de forma apreciable: medí ms por año antes y después.
- Respetá la regla "Guerra y paz sólo por tu mano" y la de Rebeliones apagadas.
- Textos en español rioplatense, con singular y plural bien.
- Agregá pruebas de: asalto con y sin guardias, refuerzos, memoria de la secesión tras morir el reino rebelde, tregua, represión, conservación de oro y grano, y guardar y cargar.
- Un commit por paso. Corré npm run typecheck y las pruebas afectadas en cada uno; al final, la suite completa y npm run build.
- No debilites pruebas existentes para que pasen. Si una cambia porque cambió la regla, explicámelo.

## Al terminar
Actualizá ARCHITECTURE.md y ROADMAP.md y dame una tabla de antes y después con las mismas semillas, qué metas no se cumplieron y qué límites quedan.
