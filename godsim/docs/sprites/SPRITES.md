# GODSIM · Lista de sprites

Encargo de arte para un juego de simulación de civilizaciones visto de costado y desde arriba (tres cuartos), en pixel art. Hoy todo se dibuja por código; esta lista sale de ese código, con los nombres y medidas que usa el juego. `referencia.png` muestra cómo se ve hoy cada cosa: sirve para entender qué es y qué tamaño tiene, no como estilo a copiar.

## 1. Reglas para todos los archivos

- **PNG con fondo transparente**, sin suavizado de bordes, sin halos ni semitransparencias (salvo sombras, humo y nubes).
- **Escala única: 1 casillero del mapa = 24×24 px.** Todas las medidas de abajo ya están en esa escala. Dibujar a tamaño real, no agrandado.
- **Tiras horizontales:** los cuadros de animación van uno al lado del otro, todos del mismo tamaño, sin separación ni margen. El archivo mide `ancho × cantidad de cuadros`.
- **Apoyo abajo al centro:** los pies, ruedas o cimientos tocan la última fila de píxeles, centrados. Los voladores se dibujan igual; la altura la pone el juego.
- **Personas, animales y criaturas miran a la derecha.** El juego los espeja.
- **Sin sombra en el suelo:** la pone el juego. **Luz desde arriba a la izquierda.**
- **Color del reino:** lo que deba teñirse (telas de bandera, toldos, escudos, capas de soldado, velas) se pinta sólo con estos tres magentas, y no se usan en ninguna otra parte: claro `#FF66FF`, medio `#FF00FF`, oscuro `#990099`. El juego los cambia por el color de cada reino.
- **Nombres de archivo** exactamente como figuran: minúsculas, sin tildes ni espacios.
- **La medida es la caja del dibujo.** Puede variar 2 o 3 px si el diseño lo pide; lo que no puede cambiar es la proporción entre cosas.

**Estilo:** sobrio, casi histórico. Colores terrosos y algo apagados, tres o cuatro tonos por material, contorno oscuro de 1 px que no sea negro puro (`#2F262B`). Proporciones algo compactas, sin ojos enormes ni caras de caricatura. Siluetas que se reconozcan a tamaño real. Diseño original: no copiar sprites de WorldBox, Dwarf Fortress ni otros juegos.

## 2. Resumen

| Grupo | Archivos | Dibujos |
|---|---|---|
| Cuerpos | 12 | 36 |
| Ropa por oficio | 96 | 288 |
| Herramientas | 18 | 18 |
| Cargas | 5 | 5 |
| Animales | 11 | 33 |
| Criaturas míticas | 27 | 54 |
| Guaridas | 8 | 16 |
| Edificios comunes | 42 | 42 |
| Casas por cultura | 42 | 42 |
| Edificios propios | 70 | 70 |
| Patrimonio cultural | 28 | 28 |
| Murallas | 9 | 9 |
| Obras y campamentos | 5 | 5 |
| Árboles | 9 | 27 |
| Plantas chicas | 8 | 19 |
| Suelos | 20 | 80 |
| Capas de suelo | 9 | 64 |
| Yacimientos | 8 | 16 |
| Barcos | 3 | 6 |
| Armas (dos tamaños) | 52 | 52 |
| Escudo y proyectiles | 3 | 3 |
| Recursos: ícono | 20 | 20 |
| Recursos: pila | 20 | 60 |
| Efectos | 22 | 101 |
| Íconos | 156 | 156 |
| **Total** | **703** | **1250** |

## 3. Personas

Se arman por capas, para no dibujar cada combinación: **cuerpo + ropa del oficio + arma**. Las capas de una misma especie comparten lienzo y calzan una sobre otra.

Lienzo por cuadro: **28×32 px**. Cuadros: **3** (quieto, paso A, paso B).

### 3.1 Cuerpos (12 tiras de 3 cuadros)

Con ropa simple de tela neutra, sin arma. La figura ocupa la medida indicada dentro del lienzo.

| Archivo | Figura | Rasgos |
|---|---|---|
| `cuerpo_humano_hombre.png` | 12×22 | proporción media |
| `cuerpo_humano_mujer.png` | 12×22 | proporción media |
| `cuerpo_humano_ninez.png` | 11×16 | cabeza grande, cuerpo corto |
| `cuerpo_elfo_hombre.png` | 12×24 | más alto y fino, orejas largas, pelo claro |
| `cuerpo_elfo_mujer.png` | 12×24 | más alto y fino, orejas largas, pelo claro |
| `cuerpo_elfo_ninez.png` | 11×16 | cabeza grande, cuerpo corto |
| `cuerpo_enano_hombre.png` | 18×19 | bajo y ancho, barba (él) o trenzas (ella) |
| `cuerpo_enano_mujer.png` | 18×19 | bajo y ancho, barba (él) o trenzas (ella) |
| `cuerpo_enano_ninez.png` | 11×16 | cabeza grande, cuerpo corto |
| `cuerpo_orco_hombre.png` | 18×22 | ancho, piel verde, colmillos |
| `cuerpo_orco_mujer.png` | 18×22 | ancho, piel verde, colmillos |
| `cuerpo_orco_ninez.png` | 11×16 | cabeza grande, cuerpo corto |

Piel y pelo: usar una sola variante de cada uno; el juego genera las otras tres por cambio de paleta. Entregar aparte la lista de colores usados en piel y en pelo.

### 3.2 Ropa por oficio (24 oficios × 4 especies = 96 tiras de 3 cuadros)

Sólo la ropa, el tocado y el objeto del oficio, sobre transparente. Archivo: `ropa_<oficio>_<especie>.png`, con especie `humano`, `elfo`, `enano` u `orco`. Sirve para hombre y mujer. La niñez no lleva ropa de oficio.

**Si hay que recortar:** hacer primero las 24 de humano; el resto puede venir después.

| Oficio | Archivo (humano) | Qué lo distingue |
|---|---|---|
| Agricultor | `ropa_agricultor_humano.png` | sombrero de paja, azada |
| Pastor | `ropa_pastor_humano.png` | sombrero de ala, cayado, manto de lana |
| Cazador | `ropa_cazador_humano.png` | capucha verde, arco a la espalda |
| Pescador | `ropa_pescador_humano.png` | sombrero, caña |
| Leñador | `ropa_lenador_humano.png` | gorro, hacha a la espalda |
| Minero | `ropa_minero_humano.png` | casco, pico |
| Herrero | `ropa_herrero_humano.png` | delantal de cuero, martillo |
| Carpintero | `ropa_carpintero_humano.png` | delantal, regla o sierra |
| Albañil | `ropa_albanil_humano.png` | pañuelo, paleta |
| Artesano | `ropa_artesano_humano.png` | ropa de color, bolsa de herramientas |
| Comerciante | `ropa_comerciante_humano.png` | gorro, capa y morral |
| Médico | `ropa_medico_humano.png` | túnica blanca, bolso |
| Cocinero | `ropa_cocinero_humano.png` | gorro y delantal blancos |
| Gobernante | `ropa_gobernante_humano.png` | túnica rica, corona o diadema, capa en color del reino |
| Guardia | `ropa_guardia_humano.png` | casco simple, coraza, detalle en color del reino |
| Soldado | `ropa_soldado_humano.png` | casco, peto y capa en color del reino |
| Sacerdote | `ropa_sacerdote_humano.png` | túnica clara y larga, tocado |
| Investigador | `ropa_investigador_humano.png` | túnica azul, libro |
| Juez | `ropa_juez_humano.png` | toga negra, cuello blanco |
| Funcionario | `ropa_funcionario_humano.png` | túnica sobria, rollo |
| Jurista | `ropa_jurista_humano.png` | toga bordó, birrete, libro |
| Filósofo | `ropa_filosofo_humano.png` | manto claro sobre un hombro |
| Hechicero | `ropa_hechicero_humano.png` | túnica violeta, sombrero en punta |
| Aventurero | `ropa_aventurero_humano.png` | capa, mochila, botas altas |

### 3.3 Herramientas en la mano (18 dibujos sueltos, 1 cuadro)

De pie, con el puño en el centro inferior. Lienzo **16×24**. El juego las rota para dar el golpe.

| Archivo | Se usa para |
|---|---|
| `herramienta_hacha.png` | talar |
| `herramienta_pico.png` | picar piedra y mineral |
| `herramienta_martillo.png` | construir y forjar |
| `herramienta_azada.png` | sembrar |
| `herramienta_hoz.png` | cosechar |
| `herramienta_cana.png` | pescar |
| `herramienta_sierra.png` | aserrar |
| `herramienta_pala_horno.png` | horno y ladrillos |
| `herramienta_huso.png` | tejer |
| `herramienta_olla.png` | cocinar |
| `herramienta_libro.png` | estudiar |
| `herramienta_baculo.png` | oficiar |
| `herramienta_botiquin.png` | curar |
| `herramienta_cayado.png` | arrear |
| `herramienta_rollo.png` | gobernar |
| `herramienta_balde.png` | sacar agua |
| `herramienta_mapa.png` | explorar |
| `herramienta_antorcha.png` | protestar |

### 3.4 Cargas (5, 1 cuadro)

| Archivo | Qué es | Medida |
|---|---|---|
| `carga_tronco.png` | tronco al hombro | 24×8 |
| `carga_baldes.png` | dos baldes en un palo | 24×12 |
| `carga_canasto.png` | canasto con mineral o comida | 14×12 |
| `carga_bolsa.png` | bolsa a la espalda | 12×12 |
| `carga_carretilla.png` | carretilla vacía | 28×16 |

## 4. Animales

11 especies, **3 cuadros** cada una (quieto, paso A, paso B). Las crías son el mismo dibujo achicado.

| Animal | Archivo | Medida por cuadro |
|---|---|---|
| Conejo | `animal_conejo.png` | 16×16 |
| Ciervo | `animal_ciervo.png` | 30×37 |
| Oveja | `animal_oveja.png` | 26×24 |
| Uro | `animal_uro.png` | 40×28 |
| Caballo | `animal_caballo.png` | 36×32 |
| Jabalí | `animal_jabali.png` | 36×20 |
| Lobo | `animal_lobo.png` | 34×23 |
| Oso | `animal_oso.png` | 44×25 |
| Jaguar | `animal_jaguar.png` | 32×20 |
| Camello | `animal_camello.png` | 38×30 |
| Gallina | `animal_gallina.png` | 14×16 |

## 5. Criaturas míticas

27 criaturas, **2 cuadros** cada una: las que caminan, dos pasos; las que vuelan, alas arriba y abajo; las del mar, dos ondulaciones.

| Criatura | Archivo | Medida por cuadro |
|---|---|---|
| Dragón | `mito_dragon.png` | 62×41 |
| Gigante | `mito_gigante.png` | 46×53 |
| Hidra | `mito_hidra.png` | 46×35 |
| Trol | `mito_trol.png` | 27×30 |
| Trasgo | `mito_trasgo.png` | 17×17 |
| Esqueleto | `mito_esqueleto.png` | 18×24 |
| Espectro | `mito_espectro.png` | 25×25 |
| Unicornio | `mito_unicornio.png` | 30×26 |
| Hada | `mito_hada.png` | 13×13 |
| Fénix | `mito_fenix.png` | 36×29 |
| Guardián del bosque | `mito_guardian.png` | 44×48 |
| Grifo | `mito_grifo.png` | 35×28 |
| Gólem | `mito_golem.png` | 31×31 |
| Ogro | `mito_ogro.png` | 31×34 |
| Orco | `mito_orco.png` | 21×23 |
| Araña gigante | `mito_arana.png` | 32×21 |
| Basilisco | `mito_basilisco.png` | 43×27 |
| Minotauro | `mito_minotauro.png` | 30×35 |
| Vampiro | `mito_vampiro.png` | 25×30 |
| Licántropo | `mito_licantropo.png` | 26×29 |
| Liche | `mito_liche.png` | 32×32 |
| Demonio | `mito_demonio.png` | 42×42 |
| Arpía | `mito_arpia.png` | 22×20 |
| Kraken | `mito_kraken.png` | 72×49 |
| Serpiente marina | `mito_serpiente.png` | 43×25 |
| Sirena | `mito_sirena.png` | 21×21 |
| Centauro | `mito_centauro.png` | 32×30 |

## 6. Guaridas

8 lugares, **2 cuadros**: habitada (con luz, huevos o movimiento) y vacía (apagada, gris).

| Guarida | Archivo | Medida por cuadro |
|---|---|---|
| boca de cueva en la roca | `guarida_cueva.png` | 45×27 |
| nido grande con huevos | `guarida_nido.png` | 45×24 |
| entrada de tumba | `guarida_cripta.png` | 45×30 |
| muros caídos | `guarida_ruina.png` | 45×24 |
| torre en ruinas con luz violeta | `guarida_torre.png` | 45×33 |
| laberinto visto desde arriba | `guarida_laberinto.png` | 45×27 |
| pozo en el mar, círculos cada vez más oscuros | `guarida_fosa.png` | 51×27 |
| tiendas toscas con estandartes | `guarida_campamento.png` | 45×27 |

## 7. Edificios

**1 cuadro** cada uno, terminados y vistos de frente. Entran en 2 a 3 casilleros de ancho (60–62 px). Los andamios, el humo, la luz de las ventanas de noche y las banderas los agrega el juego: **no dibujarlos**. Las puertas van al centro cuando se pueda.

### 7.1 Edificios comunes (42)

Estilo neutro, valen para todas las culturas.

| Edificio | Archivo | Medida |
|---|---|---|
| Pozo | `edificio_pozo.png` | 38×39 |
| Granja | `edificio_granja.png` | 60×34 |
| Granero | `edificio_granero.png` | 52×42 |
| Corral | `edificio_corral.png` | 58×22 |
| Establo | `edificio_establo.png` | 60×35 |
| Almacén | `edificio_almacen.png` | 54×38 |
| Depósito de materiales | `edificio_deposito.png` | 58×41 |
| Armería | `edificio_armeria.png` | 56×38 |
| Aserradero | `edificio_aserradero.png` | 60×40 |
| Horno | `edificio_horno.png` | 54×51 |
| Herrería | `edificio_herreria.png` | 56×51 |
| Taller de artesanos | `edificio_taller.png` | 58×38 |
| Molino y panadería | `edificio_molino.png` | 48×55 |
| Mercado | `edificio_mercado.png` | 58×33 |
| Puerto | `edificio_puerto.png` | 60×44 |
| Astillero | `edificio_astillero.png` | 62×55 |
| Casa de aventureros | `edificio_casa_avent.png` | 62×51 |
| Taberna | `edificio_taberna.png` | 60×51 |
| Templo | `edificio_templo.png` | 56×53 |
| Escuela de derecho | `edificio_esc_derecho.png` | 60×49 |
| Academia de filosofía | `edificio_academia.png` | 62×43 |
| Torre arcana | `edificio_torre_arcana.png` | 40×86 |
| Biblioteca | `edificio_biblioteca.png` | 58×43 |
| Hospital | `edificio_hospital.png` | 60×45 |
| Ayuntamiento | `edificio_ayuntamiento.png` | 62×73 |
| Cuartel | `edificio_cuartel.png` | 60×58 |
| Torre de vigilancia | `edificio_torre.png` | 38×67 |
| Muralla | `edificio_muralla.png` | 54×49 |
| Tribunal superior | `edificio_tribunal.png` | 58×56 |
| Casa del concejo | `edificio_concejo.png` | 60×58 |
| Juzgado | `edificio_juzgado.png` | 54×52 |
| Senado | `edificio_senado.png` | 60×66 |
| Escuela de magia | `edificio_esc_magia.png` | 60×65 |
| Escuela de oficiales | `edificio_esc_militar.png` | 60×49 |
| Casa de gremios | `edificio_gremio.png` | 62×55 |
| Baños públicos | `edificio_banos.png` | 54×42 |
| Teatro | `edificio_teatro.png` | 60×34 |
| Aduana | `edificio_aduana.png` | 58×45 |
| Cárcel | `edificio_carcel.png` | 54×41 |
| Tesorería | `edificio_tesoreria.png` | 56×43 |
| Palacio | `edificio_palacio.png` | 62×57 |
| Campamento | `edificio_campamento.png` | 56×35 |

### 7.2 Casas por cultura (14 culturas × 3 niveles = 42)

Nivel 1: choza o casa mínima. Nivel 2: casa familiar. Nivel 3: casa rica de dos plantas. Archivo: `casa_<cultura>_<nivel>.png`.

| Cultura | Archivos | Nivel 1 | Nivel 2 | Nivel 3 | Arquitectura |
|---|---|---|---|---|---|
| Mesopotámica | `casa_mesopotamia_1.png` … `_3` | 50×29 | 46×49 | 50×65 | ladrillo de barro, techo plano almenado, guardas azules |
| Egipcia | `casa_egipto_1.png` … `_3` | 50×26 | 48×49 | 52×65 | piedra arenisca, techo plano, detalles rojos |
| Ateniense | `casa_atenas_1.png` … `_3` | 50×33 | 50×49 | 54×65 | cal blanca, teja, azul, frontones |
| Espartana | `casa_esparta_1.png` … `_3` | 50×33 | 50×49 | 54×65 | piedra austera, teja bordó |
| Romana | `casa_roma_1.png` … `_3` | 50×33 | 50×49 | 54×65 | ladrillo, teja naranja, arcos |
| Índica | `casa_india_1.png` … `_3` | 50×38 | 46×49 | 50×65 | arenisca rosada, cúpulas |
| China | `casa_china_1.png` … `_3` | 50×40 | 52×49 | 56×65 | madera roja, techo verde de aleros curvos, dorado |
| Hebrea | `casa_hebrea_1.png` … `_3` | 50×26 | 48×49 | 52×65 | piedra clara, techo plano, azul |
| Persa | `casa_persia_1.png` … `_3` | 50×38 | 46×49 | 50×65 | ladrillo, cúpulas turquesa |
| Germánica | `casa_germania_1.png` … `_3` | 50×45 | 52×49 | 56×65 | troncos, techo de paja muy alto |
| Mexica | `casa_mexica_1.png` … `_3` | 50×37 | 46×49 | 50×65 | cal, taludes, rojo y turquesa |
| Andina | `casa_andina_1.png` … `_3` | 50×45 | 52×49 | 56×65 | piedra encastrada, techo de paja |
| Japonesa | `casa_japon_1.png` … `_3` | 50×40 | 52×49 | 56×65 | madera oscura, papel blanco, techo gris de aleros curvos |
| Otomana | `casa_otomana_1.png` … `_3` | 50×38 | 46×49 | 50×65 | piedra clara, cúpulas grises, verde azulado |

### 7.3 Edificios propios de cada cultura (14 × 5 = 70)

Con la misma arquitectura de la tabla anterior. Reemplazan al edificio común del mismo tipo. Archivo: `<tipo>_<cultura>.png`, por ejemplo `templo_egipto.png`.

| Cultura (`id`) | Templo | Palacio | Granero | Cuartel | Torre |
|---|---|---|---|---|---|
| Mesopotámica (`mesopotamia`) | 54×44 | 62×52 | 50×37 | 56×48 | 34×65 |
| Egipcia (`egipto`) | 54×41 | 62×49 | 50×34 | 58×48 | 36×62 |
| Ateniense (`atenas`) | 56×53 | 62×57 | 52×42 | 60×58 | 38×67 |
| Espartana (`esparta`) | 56×53 | 62×57 | 52×42 | 60×58 | 38×67 |
| Romana (`roma`) | 56×53 | 62×57 | 52×42 | 60×58 | 38×67 |
| Índica (`india`) | 54×56 | 62×61 | 50×48 | 56×57 | 34×73 |
| China (`china`) | 58×55 | 62×64 | 54×49 | 62×56 | 40×73 |
| Hebrea (`hebrea`) | 54×41 | 62×49 | 50×34 | 58×48 | 36×62 |
| Persa (`persia`) | 54×56 | 62×61 | 50×48 | 56×57 | 34×73 |
| Germánica (`germania`) | 58×60 | 62×69 | 54×54 | 62×58 | 40×76 |
| Mexica (`mexica`) | 54×52 | 62×60 | 50×45 | 56×53 | 34×73 |
| Andina (`andina`) | 58×60 | 62×69 | 54×54 | 62×58 | 40×76 |
| Japonesa (`japon`) | 58×55 | 62×64 | 54×49 | 62×56 | 40×73 |
| Otomana (`otomana`) | 54×56 | 62×61 | 50×48 | 56×57 | 34×73 |

### 7.4 Patrimonio cultural (28)

Uno o dos monumentos por cultura. Son las piezas más vistosas: conviene cuidarlas.

| Monumento | Archivo | Medida |
|---|---|---|
| Zigurat | `patrimonio_zigurat.png` | 60×61 |
| Casa de las tablillas | `patrimonio_tablillas.png` | 58×33 |
| Pirámide | `patrimonio_piramide.png` | 62×64 |
| Casa de la vida | `patrimonio_casa_vida.png` | 60×41 |
| Acrópolis | `patrimonio_acropolis.png` | 62×64 |
| Ágora | `patrimonio_agora.png` | 60×40 |
| Memorial de los caídos | `patrimonio_memorial.png` | 58×68 |
| Comedor común | `patrimonio_comedor.png` | 62×45 |
| Anfiteatro | `patrimonio_anfiteatro.png` | 62×60 |
| Acueducto | `patrimonio_acueducto.png` | 62×53 |
| Estupa | `patrimonio_estupa.png` | 60×67 |
| Pozo escalonado | `patrimonio_pozo_esc.png` | 60×48 |
| Pagoda | `patrimonio_pagoda.png` | 58×82 |
| Sala de exámenes | `patrimonio_examenes.png` | 62×48 |
| Santuario de la Alianza | `patrimonio_santuario.png` | 60×54 |
| Casa de estudio | `patrimonio_casa_estudio.png` | 62×39 |
| Sala de las cien columnas | `patrimonio_apadana.png` | 62×58 |
| Caravasar | `patrimonio_caravasar.png` | 62×38 |
| Gran salón | `patrimonio_gran_salon.png` | 62×59 |
| Arboleda sagrada | `patrimonio_arboleda.png` | 62×70 |
| Templo mayor | `patrimonio_templo_mayor.png` | 60×70 |
| Calmécac | `patrimonio_calmecac.png` | 60×42 |
| Templo del Sol | `patrimonio_templo_sol.png` | 62×64 |
| Depósitos de altura | `patrimonio_qollqa.png` | 62×44 |
| Castillo de tejados | `patrimonio_castillo.png` | 62×77 |
| Santuario del torii | `patrimonio_torii.png` | 62×49 |
| Complejo de la gran cúpula | `patrimonio_gran_cupula.png` | 62×71 |
| Gran bazar | `patrimonio_gran_bazar.png` | 58×40 |

### 7.5 Murallas (3 niveles × 3 = 9)

Tramos de **24×32** que empalman entre sí a izquierda y derecha sin que se note la unión. 1: empalizada de madera. 2: piedra. 3: piedra reforzada, con escudos en color del reino.

| Archivo | Qué es |
|---|---|
| `muralla_1_tramo.png` | nivel 1, tramo entero |
| `muralla_1_rota.png` | nivel 1, tramo roto |
| `muralla_1_puerta.png` | nivel 1, puerta, con el paso libre al centro |
| `muralla_2_tramo.png` | nivel 2, tramo entero |
| `muralla_2_rota.png` | nivel 2, tramo roto |
| `muralla_2_puerta.png` | nivel 2, puerta, con el paso libre al centro |
| `muralla_3_tramo.png` | nivel 3, tramo entero |
| `muralla_3_rota.png` | nivel 3, tramo roto |
| `muralla_3_puerta.png` | nivel 3, puerta, con el paso libre al centro |

### 7.6 Obras y campamentos militares (5)

| Archivo | Qué es | Medida |
|---|---|---|
| `obra_andamio.png` | andamio vacío que se pone sobre un edificio en obra | 60×60 |
| `obra_cimientos.png` | cimientos recién marcados | 56×12 |
| `tienda_militar.png` | tienda de campaña con banderín del reino | 24×24 |
| `empalizada_campamento.png` | estaca con punta, empalma a los lados | 12×20 |
| `torre_campamento.png` | torre de vigía de madera | 18×34 |

## 8. Árboles y plantas

**3 variantes** por árbol, en una tira. El tronco va centrado abajo: el juego lo mece y lo tumba desde la base. Las variantes 1, 2 y 3 de roble, otoño e invierno deben ser el mismo árbol.

| Archivo | Qué es | Medida por variante |
|---|---|---|
| `arbol_roble.png` | frondoso, verde | 37×37 |
| `arbol_roble_otono.png` | el mismo, naranja y amarillo | 37×37 |
| `arbol_roble_invierno.png` | el mismo, sin hojas | 22×22 |
| `arbol_pino.png` | conífera verde | 29×44 |
| `arbol_pino_nieve.png` | el mismo, nevado | 29×44 |
| `arbol_palmera.png` | tronco curvo | 26×28 |
| `arbol_selva.png` | copa ancha y oscura | 37×37 |
| `arbol_acacia.png` | copa plana | 37×40 |
| `arbol_muerto.png` | tronco seco o quemado | 22×22 |

### 8.1 Plantas chicas (8 tiras)

| Archivo | Qué es | Cuadros | Medida |
|---|---|---|---|
| `planta_arbusto.png` | arbusto, y el mismo con frutos | 2 | 18×14 |
| `planta_tocon.png` | tocón de árbol talado | 1 | 12×8 |
| `planta_brote.png` | árbol recién nacido | 1 | 10×12 |
| `planta_flores.png` | flores sueltas: blanca, amarilla, rosa, lila | 4 | 8×8 |
| `planta_pasto.png` | matas de pasto | 3 | 10×8 |
| `planta_junco.png` | juncos de pantano | 2 | 10×16 |
| `planta_cactus.png` | cactus | 2 | 12×20 |
| `planta_cultivo.png` | trigo: sembrado, brote, verde, maduro | 4 | 24×24 |

## 9. Terreno

20 suelos. Cada archivo trae **4 variantes de 24×24** en una tira, que se repiten en cualquier orden **sin que se note la costura**. Poco contraste: encima van miles de cosas. Los colores son los de hoy (base, sombra, luz) y se pueden ajustar, pero que un bioma no se confunda con otro.

| Terreno | Archivo | Base | Sombra | Luz |
|---|---|---|---|---|
| Océano profundo | `suelo_oceano_profundo.png` | `#2f6fd0` | `#2a66c4` | `#3a7bdb` |
| Mar costero | `suelo_mar_costero.png` | `#4a9bea` | `#4392e2` | `#58a8f1` |
| Lago | `suelo_lago.png` | `#4fb0ee` | `#47a6e6` | `#62bdf5` |
| Río | `suelo_rio.png` | `#5bbcf2` | `#50b1ea` | `#74cbf8` |
| Playa | `suelo_playa.png` | `#fbe3a0` | `#f3d78c` | `#fff0bd` |
| Llanura | `suelo_llanura.png` | `#8fd14f` | `#83c645` | `#a0dc5f` |
| Sabana | `suelo_sabana.png` | `#e3c957` | `#d8bc4a` | `#eed770` |
| Bosque | `suelo_bosque.png` | `#66b944` | `#5bad3d` | `#77c652` |
| Selva | `suelo_selva.png` | `#35a04c` | `#2e9445` | `#45b05a` |
| Desierto | `suelo_desierto.png` | `#fccf76` | `#f4c263` | `#ffdd92` |
| Tundra | `suelo_tundra.png` | `#b4cfa8` | `#a8c49c` | `#c3dbb8` |
| Taiga | `suelo_taiga.png` | `#62b387` | `#58a77c` | `#76c398` |
| Nieve | `suelo_nieve.png` | `#f4faff` | `#e3effa` | `#ffffff` |
| Pantano | `suelo_pantano.png` | `#7f9b4a` | `#738f41` | `#8fab58` |
| Colinas | `suelo_colinas.png` | `#b5cc5c` | `#a6be4f` | `#c6da72` |
| Montaña | `suelo_montana.png` | `#a9a5b8` | `#9894aa` | `#bebacb` |
| Cumbre | `suelo_cumbre.png` | `#e6ecf7` | `#cfd8ea` | `#ffffff` |
| Volcán | `suelo_volcan.png` | `#6a4a58` | `#5a3c4a` | `#7e5a69` |
| Lava | `suelo_lava.png` | `#ff7a2e` | `#f0551f` | `#ffd23f` |
| Yermo | `suelo_yermo.png` | `#a78a76` | `#987b68` | `#b89c88` |

### 9.1 Capas sobre el suelo (9 tiras)

| Archivo | Qué es | Cuadros | Detalle |
|---|---|---|---|
| `borde_costa.png` | espuma y orilla entre agua y tierra | 16 | 24×24, un cuadro por cada combinación de lados vecinos (arriba 1, derecha 2, abajo 4, izquierda 8) |
| `borde_acantilado.png` | caída de roca al pie de colinas y montañas | 16 | 24×24, mismo orden |
| `camino.png` | camino de tierra | 16 | 24×24, mismo orden, según por qué lados sigue |
| `labranza.png` | tierra arada | 2 | 24×24: seca y húmeda |
| `nieve_encima.png` | nieve que tapa el suelo en invierno, con transparencia | 4 | 24×24 |
| `ceniza.png` | suelo quemado | 2 | 24×24 |
| `radiacion.png` | suelo contaminado, brillo verdoso | 2 | 24×24 |
| `corrupcion.png` | suelo corrupto, vetas violetas | 2 | 24×24 |
| `olas.png` | brillo del agua, anima en bucle | 4 | 24×24 |

### 9.2 Yacimientos (8, 2 variantes de 24×24)

Roca con la veta a la vista; `agotada` es el hoyo que queda.

`yacimiento_piedra.png`, `yacimiento_hierro.png`, `yacimiento_carbon.png`, `yacimiento_oro.png`, `yacimiento_cobre.png`, `yacimiento_estano.png`, `yacimiento_arcilla.png`, `yacimiento_agotada.png`

## 10. Barcos

**2 cuadros** (balanceo). Vela en color del reino.

| Barco | Archivo | Medida por cuadro |
|---|---|---|
| Barca | `barco_barca.png` | 18×18 |
| Barco mercante | `barco_mercante.png` | 30×24 |
| Galera | `barco_galera.png` | 38×24 |

## 11. Armas y equipo

26 armas. Cada una en **dos tamaños**: `arma_<id>.png` de pie, con el puño en el centro inferior, en lienzo **16×44** (va en la mano de la persona, que mide 22 px: una espada ocupa unos 17 px de alto y una pica unos 40); y `arma_<id>_ficha.png` de **32×32**, en diagonal y con más detalle, para la ficha.

| Arma | `id` | Rasgo |
|---|---|---|
| Garrote | `garrote` | palo grueso |
| Lanza | `lanza` | asta y punta |
| Espada | `espada` | recta, guarda dorada |
| Hacha de guerra | `hacha` | hacha de guerra |
| Maza | `maza` | cabeza pesada |
| Daga | `daga` | hoja corta |
| Pica | `pica` | asta larguísima |
| Alabarda | `alabarda` | hacha y punta en asta larga |
| Arco | `arco` | arco simple |
| Ballesta | `ballesta` | ballesta |
| Lanza de caballería | `lanza_cab` | lanza de caballería, asta a franjas |
| Bastón arcano | `baston` | bastón con cristal celeste |
| Hacha de pico | `hacha_pico` | mesopotámica, hoja como pico |
| Jopesh | `jopesh` | egipcia, hoja en hoz |
| Dori | `dori` | griega, lanza con contrapeso |
| Xifos | `xifos` | griega, hoja en forma de hoja de árbol |
| Gladio | `gladio` | romana, corta y ancha |
| Gada | `gada` | índica, maza esférica |
| Ge | `ge` | china, daga perpendicular en asta |
| Honda | `honda` | honda de cuero |
| Arco recurvo | `arco_recurvo` | persa, puntas hacia afuera |
| Francisca | `francisca` | germánica, hacha arrojadiza |
| Macuahuitl | `macuahuitl` | mexica, madera con filos de obsidiana |
| Maza estrellada | `chaska` | andina, maza estrellada |
| Tachi | `tachi` | japonesa, curva y larga |
| Yatagán | `yatagan` | otomana, curva en S |

Además: `escudo.png` (12×14, color del reino), `flecha.png` (14×4, apuntando a la derecha), `piedra_honda.png` (4×4).

## 12. Recursos

20 recursos. De cada uno: `recurso_<nombre>.png` (**16×16**, para paneles) y `pila_<nombre>.png` (**3 cuadros de 24×20**: poca, media y mucha cantidad apilada en el suelo).

| Recurso | Nombre en archivo | Color de hoy |
|---|---|---|
| Alimento | `alimento` | `#e9c46a` |
| Madera | `madera` | `#8f5f34` |
| Piedra | `piedra` | `#b4b0a8` |
| Mineral de hierro | `mineral_de_hierro` | `#b5603c` |
| Carbón | `carbon` | `#2b2930` |
| Oro | `oro` | `#ffd94a` |
| Herramientas | `herramientas` | `#7f8fa6` |
| Armas | `armas` | `#cfd6df` |
| Ladrillos | `ladrillos` | `#c9714a` |
| Cobre | `cobre` | `#3fa58a` |
| Estaño | `estano` | `#c3ccd6` |
| Arcilla | `arcilla` | `#bd7f56` |
| Tablas | `tablas` | `#d2a56a` |
| Lingotes | `lingotes` | `#9fb0c4` |
| Armaduras | `armaduras` | `#6f7f9c` |
| Cuero | `cuero` | `#8a5230` |
| Lana | `lana` | `#f4efe2` |
| Ropa | `ropa` | `#8e6fc0` |
| Agua | `agua` | `#57b0d6` |
| Pan | `pan` | `#d99a4e` |

## 13. Efectos

Pueden llevar semitransparencia.

| Archivo | Qué es | Cuadros | Medida |
|---|---|---|---|
| `efecto_estandarte.png` | estandarte grande de ciudad, tela del reino flameando | 4 | 26×40 |
| `efecto_bandera.png` | banderín para techos | 4 | 20×18 |
| `efecto_llama.png` | fuego en bucle | 4 | 18×20 |
| `efecto_humo.png` | bocanada que crece y se deshace | 6 | 24×24 |
| `efecto_nube.png` | 4 nubes distintas | 4 | 88×44 |
| `efecto_tajo.png` | arco blanco de un golpe | 3 | 18×22 |
| `efecto_explosion.png` | bola de fuego que pasa a humo | 8 | 64×64 |
| `efecto_rayo.png` | rayo que cae | 4 | 32×128 |
| `efecto_roca.png` | piedra o meteorito, con estela | 2 | 32×32 |
| `efecto_bola_fuego.png` | proyectil mágico de fuego | 4 | 20×16 |
| `efecto_hielo.png` | proyectil mágico de hielo | 4 | 20×16 |
| `efecto_arcano.png` | proyectil mágico violeta | 4 | 20×16 |
| `efecto_milagro.png` | destellos dorados que suben | 6 | 32×48 |
| `efecto_cura.png` | cruces y luces verdes | 6 | 24×32 |
| `efecto_veneno.png` | burbujas verdes | 4 | 24×24 |
| `efecto_polvo.png` | tierra al correr o al cavar | 4 | 16×12 |
| `efecto_tornado.png` | remolino | 6 | 64×112 |
| `efecto_tsunami.png` | cresta de ola | 4 | 48×48 |
| `efecto_lluvia.png` | gotas, repetible | 2 | 48×48 |
| `efecto_nieve.png` | copos, repetible | 2 | 48×48 |
| `efecto_hongo_atomico.png` | explosión atómica | 10 | 128×160 |
| `efecto_globo.png` | globos de estado: charla, sueño, hambre, enojo, amor, rezo | 6 | 14×14 |

## 14. Íconos de la interfaz

**32×32**, fondo transparente, 1 cuadro. Archivo: `icono_<id>.png`. Se muestran también a 16 px, así que la forma tiene que leerse chica.

**Navegación y paneles** (18): `mundo`, `jugar`, `ciudades`, `reinos`, `personas`, `cronica`, `guerras`, `tecnica`, `credos`, `datos`, `normas`, `instituciones`, `nuevo`, `partidas`, `ayuda`, `libro`, `carta`, `vista`

**Categorías de poderes** (9): `terreno`, `vida`, `criaturas`, `dones`, `desastres`, `mitos`, `aventura`, `magia`, `construir`

**Terreno** (13): `subir`, `bajar`, `montana`, `bosque`, `talar`, `fertil`, `calor`, `frio`, `pala`, `camino`, `campo`, `ladrillos`, `borrar`

**Personas** (23): `joven`, `viejo`, `copiar`, `hijos`, `mudar`, `casar`, `coronar`, `general`, `seguir`, `persona`, `cordura`, `locura`, `animo`, `edad`, `energia`, `familia`, `cara`, `habla`, `armar`, `entrenar`, `reclutar`, `criatura`, `arcano`

**Reinos y ciudades** (28): `fundar`, `ampliar`, `nadie`, `abastecer`, `vaciar`, `capital`, `ceder`, `independencia`, `revuelta`, `golpe`, `unir`, `guerra`, `paz`, `alianza`, `romper`, `vasallo`, `liberar`, `tributo`, `comercio`, `amistad`, `rencor`, `asamblea`, `cuartel`, `terminar`, `mejorar`, `reparar`, `estilo`, `barco`

**Dones** (11): `mano`, `iman`, `lluvia`, `bendicion`, `bendecir`, `curacion`, `purificar`, `inmortalidad`, `resurreccion`, `predicar`, `estudio`

**Desastres** (20): `rayo`, `fuego`, `tornado`, `terremoto`, `tsunami`, `inundacion`, `sequia`, `meteorito`, `volcan`, `plaga`, `radiacion`, `corrupcion`, `maldicion`, `acido`, `lava`, `fuerza`, `bomba`, `atomica`, `vacio`, `explosion`

**Vistas del mapa** (15): `natural`, `politica`, `recursos`, `poblacion`, `temperatura`, `religion`, `conflictos`, `cultura`, `fertilidad`, `habitabilidad`, `propiedad`, `nombres`, `noche`, `clima`, `vinculos`

**Objetos sueltos** (12): `espada`, `pez`, `justicia`, `guardia`, `candado`, `oro`, `escudo`, `pan`, `gota`, `casa`, `animal`, `martillo`

**Minas** (7): `mena_piedra`, `mena_hierro`, `mena_carbon`, `mena_oro_m`, `mena_cobre`, `mena_estano`, `mena_arcilla`

## 15. Orden sugerido

Cada tanda sirve por sí sola, así que se puede probar en el juego antes de seguir.

1. **Prueba de estilo:** `cuerpo_humano_hombre`, `ropa_agricultor_humano`, `ropa_soldado_humano`, `animal_oveja`, `casa_roma_1` a `_3`, `edificio_molino`, `arbol_roble`, `suelo_llanura`. Si estas piezas quedan bien juntas, el resto sigue ese molde.
2. **Lo que más se ve:** suelos, árboles, cuerpos, ropa de humano, animales, edificios comunes, efectos `estandarte`, `llama` y `humo`.
3. **Culturas:** casas, edificios propios, patrimonio, murallas.
4. **Guerra y mitos:** armas, barcos, criaturas, guaridas, campamentos.
5. **Terminación:** ropa de elfo, enano y orco, recursos, resto de efectos, íconos.

## 16. Texto listo para pegar en Claude Design

> Necesito sprites en pixel art para un juego de simulación de civilizaciones, vistos en tres cuartos. Te paso `SPRITES.md` con la lista completa, las medidas y los nombres de archivo, y `referencia.png` con el aspecto actual, que sirve sólo para entender qué es cada cosa. Seguí las reglas de la sección 1 al pie de la letra: PNG transparente sin suavizado, 24 px por casillero, tiras horizontales, apoyo abajo al centro, mirando a la derecha y magentas para el color del reino. Empezá por la tanda 1 de la sección 15 y mostrámela junta sobre el suelo de llanura antes de seguir con el resto.
