# Ejércitos variados y que se distingan

Pedido, tal cual:

En GODSIM (carpeta godsim/) quiero ejércitos variados y que se distingan a simple vista: que las tropas que ya existen aparezcan de verdad, y sumar tres nuevas: paladines, alquimistas de guerra y círculo de magos. Leé antes ARCHITECTURE.md (militar, magia, asedio, fe) y docs/pedidos/militar.md. No hagas un segundo sistema de unidades: todo pasa por ROLES, las doctrinas y Unit.

## Lo que se midió (delta y beta, 192×144, años 40 a 110, unidades permanentes)
- Hay 52 clases: 28 generales y 24 propias de razas.
- Delta: 58 % mesnaderos, 37 % milicia, 4 % hostigadores.
- Beta: 50 % milicia, 15 % lanceros, 14 % mesnaderos, 7 % infantería pesada, 6 % hostigadores.
- Ninguna unidad permanente de caballería, arqueros, ballesteros o ingenieros.
- La muestra es chica: hay pocas decenas de soldados por vez.

## Pistas en el código (verificalas)
- military/units.ts, roleFor: cada unidad nueva toma la clase más atrasada según la doctrina. Con una o dos unidades por reino, sólo sale la primera. Muchas clases piden un saber (tech) que llega tarde.
- politics/war.ts, muster: los magos entran sueltos, hasta 8 por ciudad, sin unidad ni lugar propio. Al salir también se reparten arcos y caballos a mano, por separado de la clase de la unidad.
- magic/spells.ts: battleCast y seis escuelas (fuego, hielo, vida, cielo, encantamiento, sombra).
- La clase "orden" (Hermanos de armas) y el juramento Oath 'orden'.
- entities/practice.ts: alquimia es una habilidad que hoy sólo mejora pociones.

## Etapa 1: que aparezca lo que ya existe
- Medí por qué no se forma cada clase: falta de gente, saber, caballos, armas, plata o doctrina. Dame la tabla antes de cambiar nada.
- Las unidades tienen que poder ser chicas y mixtas al comienzo: una compañía con lanceros al frente y algunos arqueros, que se separa en dos cuando hay gente.
- La clase sale de lo que el pueblo tiene: bosque y caza dan arqueros; llanura y caballos, jinetes; hierro, infantería pesada; puerto, marina; plata, mercenarios. Con carácter propio para cada cultura.
- Versiones tempranas: un arquero cazador no necesita el mismo saber que un arquero de línea. Revisá los requisitos sin regalar lo avanzado.
- Que la clase, el arma, la montura y el lugar en la formación coincidan siempre. Nada de "arqueros" con lanza.
- Una unidad con historia puede reconvertirse, con costo y tiempo.

## Etapa 2: que cada una importe
Usá lo que ya está en ROLES y en la batalla, y corregí lo que no se note:
- Picas y lanzas frenan a la caballería; la caballería castiga a tiradores y flancos; los tiradores desgastan a la infantería ligera; la pesada aguanta flechas y rompe líneas; hostigadores cansan y desordenan.
- Pesan el terreno, el cansancio, la formación y la moral. Son ventajas, no victorias automáticas: ninguna gana siempre.
- Hacé una prueba de enfrentamientos: cada clase contra cada clase, a igual costo, en llano, bosque y paso angosto. Mostrame la matriz y marcá las que no sirven nunca o sirven siempre.

## Etapa 3: que se reconozcan en el mapa
- Distinción por silueta, arma y postura, no sólo por color: arco en alto, pica larga, escudo grande, caballo, bastón, frasco.
- Se tiene que saber si alguien es infante, tirador, jinete, mago o de asedio con el aumento normal de juego. De más lejos, un ícono junto al estandarte.
- El color del reino se mantiene. Las élites tienen un detalle propio.
- Cada grupo se mueve a su modo: los jinetes por las alas, los tiradores detrás, los exploradores adelante.
- Usá las hojas de sprites y los dibujos existentes. Dame la lista de lo que falta dibujar, con medidas, y dejá un reemplazo dibujado por código mientras tanto.

## Etapa 4: las tres nuevas

### Paladines
- Guerreros consagrados de un credo. Nacen de una orden, un santuario importante, un milagro o la elección de un profeta, si ya existen. Son muy pocos: entre 3 y 8 por credo, sólo en algunos reinos.
- Hacen un voto concreto según su credo: proteger peregrinos, no rendirse, no atacar aldeas, cazar impíos. El voto cambia su conducta.
- Su fuerza sale de la fe: firmeza, protección cercana y ánimo para los que pelean al lado. No son superhombres: rodeados, caen.
- Si rompen el voto o pierden la fe, pierden la gracia. Pueden arrepentirse, irse o volverse caballeros caídos.
- Si el credo es hacia mí, puedo bendecirlos, probarlos o retirarles la gracia. Si creen en otro dios, no me obedecen.
- Un paladín famoso es candidato natural para el narrador.

### Alquimistas de guerra
- Piden alquimia, taller, materiales y plata. Van de a pocos, con ayudantes y un carro.
- Hacen cuatro cosas: fuego que no se apaga fácil con agua, humo que tapa la vista, vapores que obligan a dejar una posición y remedios para la tropa.
- Son fuertes en asedios, puentes, barcos y pasos angostos. Son débiles en campo abierto y cuerpo a cuerpo.
- Riesgo real: el viento devuelve el humo, el carro puede arder, la lluvia arruina el fuego, y se gasta la carga.
- Consecuencias: campos quemados, enfermos, rechazo de vecinos, leyes que los prohíben. Reusá fuego, clima, enfermedad y derecho de guerra.
- Son mecánicas de juego: sin recetas ni procedimientos reales en textos, enciclopedia ni comentarios.

### Círculo de magos
- Unidad de 3 a 8, con jefe y escolta, atrás de la línea. Reemplaza a los magos sueltos en muster cuando hay suficientes; si hay uno o dos, acompañan a otra unidad.
- Según sus escuelas hacen un conjuro conjunto, lento y visible: muro de hielo, lluvia de fuego, tormenta, curación de campo, ruptura de escudos.
- Gastan maná, se cansan y pueden ser interrumpidos. Con un golpe grande quedan vacíos por el resto del día.
- El enemigo los reconoce y manda jinetes o exploradores a cazarlos. Otro círculo puede contrarrestarlos.
- Respetá las leyes de magia, el poder sin magia y la mala fama de la sombra. Un reino que la prohíbe no los tiene.
- Uno de cada diez a veinte ejércitos lleva círculo en un mundo normal. No más.

## Etapa 5: para quien juega
- En la ficha de hueste y de ciudad: composición con íconos y cantidades, para qué sirve cada una y qué falta para formarlas ("faltan caballos").
- Como rey, elegir prioridad: infantería, tiradores, jinetes, asedio o equilibrio. No hace falta armar cada unidad a mano.
- En Militar, poder crear cualquiera de estas tropas para probar, con el buscador incluido.
- Una situación en Mundo nuevo, "Dos ejércitos": uno con infantería, arqueros y alquimistas; otro con caballería, paladines y magos, listos para enfrentarse.

## Metas (mismas semillas, antes y después)
- Un reino con 30 soldados o más tiene al menos 3 clases distintas.
- Ninguna clase pasa del 40 % de la tropa del mundo a partir del año 80.
- Hay tiradores en la mayoría de los reinos y caballería en los que tienen caballos y llanura.
- Dos culturas distintas dan ejércitos distintos.
- Paladines, alquimistas y magos juntos no pasan del 8 % de la tropa.
- Ganar depende más del plan, el terreno y el número que de tener una tropa rara.
Son señales, no números para forzar.

## Reglas
- Determinismo con sim.rng y partidas viejas que abren, incluso con una batalla en curso. Migrá con persistence/migrate.ts.
- Armas, caballos, materiales y gente salen de la economía. Nada aparece gratis, salvo lo que yo cree a mano.
- Rendimiento: no evalúes ventajas entre todos los soldados por día. Medí ms por año y ms por cuadro en una batalla de 200; hasta 5 % más es aceptable.
- Respetá las razas: hay cuerpos que no montan, no usan arco o no comen.
- Los textos explican para qué sirve cada tropa sin números sueltos.
- Pruebas: formación según recursos, unidad mixta que se separa, clase y arma que coinciden, voto roto, viento en contra, conjuro interrumpido, magia prohibida, magos contados una sola vez, guardar y cargar.
- No debilites pruebas para que pasen.

## Orden de trabajo
Un commit por etapa. Hacé la 1, la 2 y la 3 y PARÁ: quiero ver las tropas de hoy funcionando antes de sumar nuevas. Después paladines, magos y alquimistas, uno por commit, y al final la etapa 5.
En cada etapa: npm run typecheck, pruebas y npm run build, y mirá una batalla entera en el juego. Mostrame una captura con el aumento normal, no sólo de cerca.
Al final actualizá ARCHITECTURE.md y ROADMAP.md y decime qué quedó flojo.
