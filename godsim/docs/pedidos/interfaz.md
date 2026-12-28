# Pedido: optimización integral de la interfaz (texto textual)

OPTIMIZACIÓN INTEGRAL DE LA INTERFAZ Y EXPERIENCIA DE USUARIO (UI/UX)
Quiero que realices una revisión y optimización integral de toda la interfaz del juego, incluyendo menús, paneles, ventanas, indicadores, inventarios, mapas, herramientas de administración y, especialmente, la barra de poderes del jugador.
El objetivo es conseguir una interfaz intuitiva, cómoda, eficiente y fácil de utilizar, que permita controlar un mundo complejo sin generar confusión ni saturación de información.
RESTRICCIÓN FUNDAMENTAL: PRESERVAR LA ESTÉTICA VISUAL EXISTENTE
No quiero que cambies visualmente el juego. Quiero mejorar su usabilidad, no rediseñar su identidad gráfica.
Debés conservar exactamente el lenguaje visual actual del proyecto:

* Paleta de colores.
* Fondos y texturas.
* Tipografías.
* Bordes y marcos.
* Estilos de botones.
* Iconografía existente.
* Apariencia de paneles y ventanas.
* Efectos visuales y animaciones.
* Estética general del juego.

No introduzcas nuevos temas visuales, no modernices la interfaz ni reemplaces los componentes existentes por otros de diferente estilo.
Podés modificar la distribución, ubicación, tamaño, organización y comportamiento de los elementos, siempre que mantengas su apariencia original.
Si necesitás crear nuevos paneles o controles, utilizá los mismos componentes, estilos y recursos gráficos que ya existen.
La interfaz debe verse como la misma interfaz de siempre, pero funcionar mucho mejor.
1. AUDITORÍA INTEGRAL
Antes de realizar cambios:

* Analizá todas las pantallas y componentes de la interfaz actual.
* Identificá elementos redundantes, innecesarios o difíciles de encontrar.
* Detectá botones poco intuitivos y funciones que requieran demasiados pasos.
* Revisá la distribución de paneles, ventanas y controles.
* Identificá problemas de superposición, tamaños, legibilidad y aprovechamiento del espacio.
* Detectá inconsistencias en la navegación.
* Comprobá que todas las funcionalidades existentes sean accesibles.

No elimines funcionalidades para simplificar la interfaz. Reorganizalas y hacelas más accesibles.
2. SISTEMA DE INFORMACIÓN CONTEXTUAL AL PASAR EL CURSOR (HOVER)
Quiero incorporar un sistema de información contextual inspirado en WorldBox.
Cuando deje el cursor del ratón reposando sobre una ciudad, un reino, un NPC u otra entidad relevante del mundo, debe aparecer automáticamente una pequeña ventana informativa con sus principales datos y características, sin necesidad de hacer clic.
La información debe aparecer después de un breve tiempo de permanencia del cursor sobre el objeto, evitando que se abran ventanas constantemente cuando simplemente estoy desplazando el ratón por el mapa.
2.1. Información de ciudades
Al dejar el cursor sobre una ciudad, mostrar un resumen con:

* Nombre de la ciudad.
* Reino al que pertenece.
* Población actual.
* Raza y cultura predominantes.
* Composición racial y cultural, si es relevante.
* Gobernante o autoridad principal.
* Tipo de gobierno o administración local.
* Nivel de prosperidad económica.
* Recursos principales.
* Actividades económicas predominantes.
* Nivel de desarrollo e infraestructura.
* Estado de sus fortificaciones.
* Estado de seguridad.
* Situación actual: crecimiento, estabilidad, crisis, decadencia, asedio, ocupación, etc.

2.2. Información de reinos
Al dejar el cursor sobre un reino o su territorio, mostrar:

* Nombre del reino.
* Gobernante actual.
* Tipo de gobierno.
* Población total.
* Cantidad de ciudades y asentamientos.
* Extensión territorial.
* Raza y cultura predominantes.
* Culturas y pueblos que lo integran.
* Situación económica.
* Poder militar.
* Estado diplomático.
* Relaciones relevantes con otros reinos.
* Estabilidad política.
* Situación jurídica e institucional.
* Guerras, conflictos o acontecimientos importantes.

2.3. Información de NPCs y personajes
Al dejar el cursor sobre un NPC, mostrar:

* Nombre.
* Retrato o modelo identificativo, si ya existe.
* Raza y cultura.
* Edad.
* Profesión u ocupación.
* Ciudad y reino de pertenencia.
* Rasgos de personalidad más importantes.
* Atributos principales.
* Estado físico y salud.
* Nivel de experiencia o habilidades.
* Equipo y armamento principal.
* Relaciones familiares o sociales relevantes.
* Afiliación política, militar o religiosa, cuando corresponda.
* Acontecimiento reciente o situación actual.

2.4. Otras entidades
Cuando corresponda, implementar información contextual para:

* Ejércitos: cantidad de integrantes, comandante, reino, composición, fuerza y situación.
* Barcos: propietario, tipo, función, capacidad y actividad actual.
* Gremios: nombre, especialidad, miembros, reputación y aventuras activas.
* Edificios: propietario, función, estado, nivel y actividad.
* Fortificaciones: tipo, resistencia, estado de conservación y nivel de deterioro.
* Puertos: nivel, capacidad, embarcaciones y actividades.
* Criaturas: especie, edad, salud, características y comportamiento.

2.5. Comportamiento de las ventanas contextuales

* La información debe aparecer automáticamente después de un breve retraso al mantener el cursor sobre una entidad.
* Debe desaparecer al retirar el cursor.
* No debe exigir hacer clic.
* No debe bloquear la interacción con el mapa.
* Debe posicionarse de manera inteligente para no quedar fuera de los límites de la pantalla.
* No debe tapar innecesariamente la entidad observada.
* Debe actualizarse cuando cambien los datos de la entidad.
* Debe mostrar información resumida, sin convertirse en un panel excesivamente grande.
* Debe permitir acceder al panel completo de la entidad mediante un clic, si corresponde.
* Debe distinguir claramente entidades seleccionadas de entidades simplemente observadas.
* Debe evitar conflictos con la barra de herramientas, otros paneles y las ventanas emergentes existentes.

Incorporá un retraso configurable para la aparición de la información y evitá que el sistema genere demasiadas actualizaciones mientras se desplaza el cursor.
2.6. Niveles de información
La información contextual debe tener dos niveles:
Nivel resumido: aparece automáticamente al dejar el cursor sobre la entidad. Muestra los datos más importantes para identificarla y conocer rápidamente su situación.
Nivel ampliado: si el usuario mantiene el cursor durante más tiempo o utiliza una interacción secundaria claramente indicada, permite consultar algunos datos adicionales sin abrir necesariamente el panel completo.
No sobrecargues la ventana contextual. Su objetivo es ofrecer información inmediata, no reemplazar los paneles de administración.
3. BARRA PRINCIPAL DE HERRAMIENTAS Y PODERES
Reorganizá funcionalmente la barra de herramientas principal para que sea compacta, intuitiva y fácil de utilizar.
No modifiques su estética original. Concentrate en mejorar su organización y comportamiento.
Organizá los poderes por categorías:

* Creación: terrenos, vegetación, agua, montañas, estructuras y asentamientos.
* Vida: generación, modificación y eliminación de criaturas, animales y razas.
* Civilizaciones: creación de pueblos, ciudades, reinos, culturas y personajes.
* Naturaleza: clima, estaciones, desastres naturales y ecosistemas.
* Militar: guerras, invasiones, batallas, ejércitos y asedios.
* Magia: hechizos, habilidades sobrenaturales y poderes especiales.
* Destrucción: terremotos, incendios, meteoritos, plagas y otros eventos destructivos.
* Administración: modificación de recursos, relaciones, atributos y condiciones del mundo.

Las categorías deben ser configurables y permitir agregar nuevas herramientas en el futuro.
Organización y accesibilidad

* Cada herramienta debe tener un icono reconocible.
* Mostrar el nombre de la herramienta al seleccionarla o pasar el cursor por encima.
* Incorporar descripciones breves de sus funciones.
* Permitir desplegar categorías y subcategorías.
* Destacar las herramientas utilizadas recientemente.
* Incorporar una sección de favoritos.
* Permitir reorganizar las herramientas.
* Agregar un buscador de poderes por nombre y categoría.
* Permitir asignar accesos rápidos mediante teclado.
* Mostrar claramente qué herramienta está seleccionada.
* Permitir contraer y expandir la barra.
* Evitar que todos los poderes ocupen permanentemente espacio en pantalla.

4. SISTEMA DE SELECCIÓN Y UTILIZACIÓN DE PODERES
La utilización de poderes debe ser sencilla y consistente.

* Al seleccionar una herramienta, el cursor debe indicar claramente qué acción se realizará.
* Las herramientas que afecten al terreno deben mostrar una previsualización antes de aplicarse.
* Los poderes que permitan seleccionar objetivos deben indicar qué entidades pueden recibirlos.
* Las herramientas con parámetros deben mostrar controles claros para modificarlos.
* Las acciones destructivas importantes deben contar con confirmación.
* Incorporar opciones para cancelar una acción o volver a la herramienta anterior.
* Permitir mantener una herramienta seleccionada para realizar múltiples acciones consecutivas.
* Evitar activaciones accidentales al intentar seleccionar entidades.
* Mostrar por qué una acción no puede realizarse: falta de recursos, objetivo inválido, distancia insuficiente o incompatibilidad.

5. PANELES DE INFORMACIÓN Y ADMINISTRACIÓN
Reorganizá los paneles para que la información esté distribuida de manera lógica.
Cada entidad debe contar con un panel contextual que muestre información relevante según su naturaleza.
Personajes y NPCs

* Nombre, raza y cultura.
* Edad, atributos y características.
* Profesión y ocupación.
* Inventario, armas y armadura.
* Relaciones familiares y sociales.
* Estado físico y necesidades.
* Afiliación política y militar.
* Historial y acontecimientos importantes.

Ciudades

* Población.
* Cultura y composición demográfica.
* Economía y recursos.
* Gobierno y autoridades.
* Instituciones jurídicas.
* Infraestructura.
* Fortificaciones.
* Ejército y seguridad.
* Comercio y relaciones exteriores.
* Acontecimientos históricos.

Reinos

* Territorio y ciudades.
* Gobierno y sucesión.
* Economía y finanzas.
* Legislación.
* Diplomacia.
* Ejército y guerras.
* Cultura e identidad.
* Estabilidad política.
* Historia y acontecimientos.

Organizá la información mediante pestañas, secciones desplegables y jerarquías claras. No muestres todos los datos simultáneamente.
6. NAVEGACIÓN Y MAPA
Mejorá la interacción con el mapa:

* Zoom fluido y cómodo.
* Desplazamiento preciso.
* Selección sencilla de entidades.
* Indicadores para ciudades, ejércitos, puertos, personajes y estructuras.
* Capas configurables para visualizar información política, económica, militar, cultural y geográfica.
* Posibilidad de activar y desactivar cada capa.
* Leyendas claras para interpretar los símbolos.
* Acceso rápido a ciudades y personajes mediante búsqueda.
* Indicadores de eventos importantes sin saturar el mapa.

Al seleccionar una ciudad, ejército o personaje, debe ser posible acceder a su panel sin perder innecesariamente la posición actual del mapa.
El sistema de información contextual por hover debe integrarse con la navegación del mapa y respetar las herramientas seleccionadas. No debe interferir con la selección de entidades ni con la ejecución de poderes.
7. MENÚS, VENTANAS Y NAVEGACIÓN CONTEXTUAL

* Unificá los criterios de organización de todas las ventanas.
* Evitá abrir demasiados paneles simultáneamente.
* Permití minimizar, cerrar, fijar y reorganizar paneles cuando resulte útil.
* Incorporá navegación mediante pestañas y jerarquías claras.
* Conservá el contexto de navegación al cambiar entre secciones.
* Utilizá ventanas emergentes para acciones rápidas y paneles completos para información extensa.
* Permití cerrar ventanas con Escape.
* Evitá ventanas que bloqueen innecesariamente la interacción con el mundo.

Mantené la apariencia original de todos estos componentes.
8. INFORMACIÓN Y NOTIFICACIONES
Reorganizá el sistema de notificaciones y noticias:

* Diferenciá acontecimientos menores, importantes y críticos.
* Utilizá los indicadores visuales existentes.
* Permití consultar un historial de acontecimientos.
* Incorporá filtros por categoría: política, economía, guerra, diplomacia, sociedad, religión y naturaleza.
* Permití hacer clic en una noticia para acceder directamente a la entidad involucrada.
* Evitá notificaciones repetitivas o irrelevantes.
* Permití configurar qué acontecimientos deben generar alertas.

Las noticias importantes deben ser visibles sin interrumpir constantemente la experiencia de juego.
9. COMODIDAD Y ACCESIBILIDAD

* Mantené textos legibles.
* Evitá que los elementos importantes queden ocultos.
* Incorporá escalado de interfaz si el sistema actual lo permite.
* Permití configurar la posición y visibilidad de los principales paneles.
* Agregá información contextual mediante descripciones emergentes.
* Incorporá atajos de teclado configurables.
* Asegurá que los controles puedan utilizarse cómodamente con mouse y teclado.
* Evitá depender exclusivamente del color para transmitir información.
* Reducí la cantidad de clics necesarios para las operaciones frecuentes.

10. MODOS DE INTERFAZ
Implementá tres configuraciones funcionales que permitan adaptar la cantidad de información visible sin cambiar la estética.
Modo básico

* Herramientas esenciales.
* Información resumida.
* Menos paneles abiertos.
* Acceso sencillo a las funciones principales.

Modo avanzado

* Acceso a todas las estadísticas.
* Herramientas de configuración detallada.
* Información completa de entidades.
* Mayor cantidad de controles disponibles.

Modo administración

* Interfaz centrada en economía, política, derecho, diplomacia, ejército y gestión de civilizaciones.
* Acceso rápido a indicadores y estadísticas.
* Herramientas para comparar ciudades y reinos.
* Consulta de información histórica y económica.

Estos modos deben cambiar la organización y cantidad de información visible, no la apariencia visual.
11. RENDIMIENTO Y ESTABILIDAD

* Evitá que los paneles actualicen información innecesariamente.
* Optimizá las búsquedas y filtros.
* Evitá reconstruir toda la interfaz cuando cambie un único dato.
* Asegurá que las ventanas no generen fugas de memoria.
* Mantené una respuesta fluida al abrir inventarios, mapas y paneles complejos.
* Verificá que la interfaz siga funcionando correctamente cuando existan miles de NPCs y numerosas civilizaciones.

En particular, el sistema de información contextual debe estar optimizado:

* No generar una ventana nueva en cada fotograma.
* Detectar correctamente cuándo el cursor permanece sobre la misma entidad.
* Evitar cálculos innecesarios para entidades que no están siendo observadas.
* Actualizar la información cuando cambien sus datos relevantes.
* Evitar conflictos entre ventanas contextuales simultáneas.
* Mantener un rendimiento adecuado con miles de entidades visibles.

12. PRUEBAS Y VALIDACIÓN
Una vez implementados los cambios:

* Comprobá todas las herramientas y poderes.
* Verificá que no se hayan perdido funcionalidades.
* Probá la navegación entre todos los paneles.
* Comprobá los accesos rápidos.
* Verificá el comportamiento de las ventanas.
* Probá la interfaz con diferentes resoluciones.
* Detectá errores visuales, superposiciones y controles inaccesibles.
* Comprobá que la interfaz siga siendo cómoda con una gran cantidad de entidades y acontecimientos.
* Probá el sistema de información contextual sobre ciudades, reinos, NPCs, ejércitos, barcos y edificios.
* Verificá que los datos mostrados coincidan con los datos reales de cada entidad.
* Comprobá que las ventanas aparezcan y desaparezcan correctamente.
* Verificá que el hover no interfiera con las herramientas ni con la selección de entidades.
* Compará la interfaz anterior y la nueva para verificar que se haya preservado su identidad gráfica.

No consideres terminada la tarea simplemente porque la interfaz funcione. Debe ser realmente más fácil y rápida de utilizar.
13. CONDICIONES FINALES DE IMPLEMENTACIÓN

1. Primero auditá la interfaz existente.
2. Identificá los problemas de usabilidad.
3. Elaborá un plan de reorganización.
4. Reutilizá los componentes visuales actuales.
5. Implementá las mejoras sin alterar la estética.
6. Incorporá el sistema de información contextual por hover.
7. Verificá que todas las funcionalidades anteriores continúen operativas.
8. Corregí los problemas detectados durante las pruebas.

No reemplaces sistemas funcionales por versiones simplificadas.
No elimines herramientas existentes.
No cambies los colores ni la identidad gráfica.
No realices modificaciones visuales que no sean necesarias para mejorar la comodidad.
No muestres información inventada ni valores aproximados cuando existan datos reales disponibles en el sistema. Si una característica no está disponible, indicá que no hay información en lugar de inventarla.
OBJETIVO FINAL: conservar exactamente la identidad visual que ya tiene el juego, pero conseguir que toda su interfaz sea mucho más intuitiva, ordenada, accesible y eficiente. Quiero que parezca la misma interfaz, solo que mejor organizada y mucho más cómoda de utilizar, con un sistema de información contextual al estilo WorldBox que permita conocer rápidamente las características de cualquier entidad con solo dejar el cursor sobre ella.

2.7. Diseño de información contextual: resumen inteligente y progresivo
El sistema de información contextual debe priorizar la rapidez de lectura y evitar saturar la pantalla.
Nivel 1 — Información inmediata
Al dejar el cursor sobre una entidad, mostrar entre 5 y 8 datos esenciales, seleccionados según el tipo de entidad.
La información debe permitir comprender rápidamente quién o qué es, a quién pertenece y cuál es su situación actual.
Ejemplos:

* Ciudad: nombre, población, reino, cultura predominante, gobernante, prosperidad y situación actual.
* Reino: nombre, gobernante, población, cantidad de ciudades, cultura predominante, poder militar y estabilidad.
* NPC: nombre, raza, edad, profesión, ciudad de pertenencia, salud y rasgo de personalidad principal.
* Ejército: nombre o identificación, reino, comandante, cantidad de soldados, composición y situación militar.

Nivel 2 — Información ampliada
Si el cursor permanece sobre la entidad durante más tiempo, mostrar información adicional de manera progresiva, sin abrir una ventana que bloquee el mapa.
Esta información puede incluir estadísticas secundarias, relaciones, recursos, atributos, antecedentes y acontecimientos recientes.
Nivel 3 — Ficha completa
Al hacer clic sobre la entidad, abrir su panel de información completo, con todas las estadísticas, características, relaciones, inventarios, historial y opciones de administración disponibles.
Criterios de diseño

* Priorizar siempre los datos más relevantes para cada tipo de entidad.
* No mostrar campos vacíos o información irrelevante.
* Adaptar automáticamente los datos mostrados al contexto.
* Mantener una jerarquía clara entre nombre, características principales y datos secundarios.
* Evitar textos extensos en las ventanas emergentes.
* Utilizar indicadores y valores reales del sistema.
* No repetir información que ya sea evidente en el mapa.
* Permitir que el usuario consulte rápidamente muchas entidades sin abrir y cerrar paneles constantemente.

Principio fundamental: el jugador debe poder recorrer el mundo con el cursor y comprender rápidamente el estado de sus ciudades, reinos, personajes y ejércitos. La información más importante debe estar disponible inmediatamente; la información detallada debe permanecer accesible sin saturar la pantalla.
La aparición progresiva de información debe estar optimizada para no afectar el rendimiento, especialmente cuando existan miles de entidades en el mundo.
