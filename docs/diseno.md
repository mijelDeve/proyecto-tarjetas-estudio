# Diseño

> **Estado: aprobado el 2026-12-23.**
> Muestra visual: `docs/muestra/index.html` (ábrela en el navegador; usa el tema del sistema y tiene un botón para cambiarlo). Los textos de la muestra son de ejemplo.

## Dirección

Una mesa de estudio despejada. **La tarjeta es la protagonista** y la interfaz se aparta: al estudiar solo quedan la tarjeta, un contador discreto y, después de revelar, los cuatro botones abajo. Superficies planas, una línea fina para separar y color solo donde significa algo.

- **Hoy responde una pregunta.** Arriba, en grande: «28 tarjetas · unos 7 min». Debajo, un solo botón «Estudiar» y la lista de mazos con pendientes. Nada más compite con eso.
- **Estudiar es una decisión a la vez.** La pregunta arriba, la respuesta aparece debajo de una línea sin que la pregunta se mueva. Los botones de calificar viven en una franja fija, abajo, al alcance del pulgar.
- **Mazos es un índice al lado del contenido.** En escritorio, el árbol de mazos a la izquierda y sus tarjetas a la derecha. En el celular se recorre nivel por nivel, con la ruta para volver.
- **Tranquila, nada de juego.** Sin rachas, puntos, confeti ni felicitaciones. Al terminar: «Repasaste 28 · recordaste 24 · vuelve mañana, 12 tarjetas».
- **Identidad propia.** Distinta de Notas (verde pino y Figtree): aquí, **azul tinta** y **Public Sans**, más sobria y con números muy legibles.
- **Controles de la skill:** `VARIANCE` baja, `MOTION` baja y `DENSITY` baja. Patrón de la skill: «una decisión a la vez» para Estudiar y «la obra llena la pantalla, herramientas debajo en el celular».

## Color

Un solo color de acento, el **azul tinta**: botón principal, el botón «Bien», foco, enlaces y selección. Lo demás son grises neutros, apenas cálidos.

| Token                  | Claro     | Oscuro    | Uso                                                     |
| ---------------------- | --------- | --------- | ------------------------------------------------------- |
| `--lienzo`             | `#F7F7F4` | `#121315` | Fondo de la página                                      |
| `--superficie`         | `#FFFFFF` | `#1A1B1E` | La tarjeta, campos, menús, panel inferior               |
| `--superficie-hundida` | `#EEEEEA` | `#232428` | Bloque de código, espacio por completar, fila activa    |
| `--borde`              | `#E2E2DC` | `#2D2F33` | Separadores de una línea, borde de la tarjeta           |
| `--borde-fuerte`       | `#85857D` | `#75787E` | Bordes de campos y botones secundarios (≥ 3:1)          |
| `--texto`              | `#1A1C1E` | `#E9EAEC` | Texto de las tarjetas y de la interfaz                  |
| `--texto-secundario`   | `#45484C` | `#B4B7BC` | Mazo, intervalos de los botones, metadatos              |
| `--texto-tenue`        | `#62666B` | `#8C9096` | Marcadores de posición y ayudas (≥ 4.5:1)               |
| `--acento`             | `#2A5B94` | `#8FB5E8` | Estudiar, «Bien», enlaces, foco                         |
| `--acento-texto`       | `#FFFFFF` | `#0D1A2B` | Texto sobre el acento                                   |
| `--acento-suave`       | `#E5EDF6` | `#1B2738` | Mazo seleccionado, selección de texto, espacio revelado |
| `--peligro`            | `#B42318` | `#F38A80` | Eliminar, reiniciar avance, error                       |
| `--aviso`              | `#8A5A00` | `#E7B54A` | Sin conexión, repasos por enviar, atraso                |

Contraste medido sobre `--lienzo`, `--superficie` y `--superficie-hundida`: el texto queda entre 4.8:1 y 17:1; los bordes de controles, entre 3.2:1 y 4.2:1; el texto sobre el acento, 6.9:1 (claro) y 8.3:1 (oscuro).

**Los botones de calificar no se distinguen por color** (§10): los cuatro comparten forma y tamaño, en el orden fijo Otra vez · Difícil · Bien · Fácil, cada uno con su nombre, su intervalo («10 min», «4 d») y su tecla. Solo «Bien», la respuesta habitual, va relleno con el acento. «Otra vez» no es rojo: fallar no es un error.

## Tipografía

**Public Sans** (OFL), una sola familia variable para la interfaz y las tarjetas, servida por la propia aplicación. Es neutra, de formas abiertas y con cifras claras, buena para leer de un vistazo. El código usa la monoespaciada del sistema (`ui-monospace`).

| Token           | Tamaño / interlineado   | Peso | Uso                                |
| --------------- | ----------------------- | ---- | ---------------------------------- |
| `tarjeta`       | 26 / 36 (móvil 22 / 31) | 450  | Frente y reverso al estudiar       |
| `tarjeta-largo` | 19 / 29 (móvil 18 / 27) | 400  | Tarjetas de más de 220 caracteres  |
| `cifra`         | 40 / 44 (móvil 34 / 38) | 630  | «28 tarjetas» en Hoy               |
| `titulo`        | 24 / 30 (móvil 21 / 27) | 630  | Título de pantalla                 |
| `interfaz`      | 15 / 22 (móvil 16 / 24) | 450  | Listas, botones, formularios       |
| `meta`          | 13 / 18                 | 450  | Mazo, intervalos, fechas, contador |
| `tecla`         | 12 / 16                 | 560  | Indicación de tecla en escritorio  |

- Los campos usan 16 px o más en el celular, para evitar el zoom de iOS.
- `tabular-nums` en contadores, tiempos e intervalos.
- Mayúscula solo inicial. Sin mayúsculas sostenidas ni etiquetas monoespaciadas decorativas.
- Ancho de lectura de la tarjeta: `34em` como máximo, también en pantallas anchas.
- Una tarjeta larga baja a `tarjeta-largo` en vez de cortarse; si aún no cabe, la tarjeta se desplaza y los botones siguen fijos.

## Espaciado y medidas

Base de 4 px. Escala: `4, 8, 12, 16, 24, 32, 48, 64`.

|                       | Móvil (375 px)              | Escritorio (1440 px)                     |
| --------------------- | --------------------------- | ---------------------------------------- |
| Margen de página      | 16 px                       | 48 px                                    |
| Relleno de la tarjeta | 24 px                       | 48 px                                    |
| Botones de calificar  | 64 px de alto, 4 en fila    | 56 px de alto, 4 en fila bajo la tarjeta |
| Otros controles       | 44 px de alto               | 40 px de alto, área de clic ≥ 44 px      |
| Filas de listas       | 52 px                       | 44 px                                    |
| Navegación            | Inferior, 64 px + safe-area | Lateral, 240 px                          |

- Alturas con `dvh` y márgenes con `env(safe-area-inset-*)`.
- Sin desplazamiento horizontal entre 320 y 1440 px: el texto largo y las URL se parten (`overflow-wrap: anywhere`); el código se desplaza dentro de su bloque.

## Radios

| Token             | Valor | Uso                                    |
| ----------------- | ----- | -------------------------------------- |
| `--radio-control` | 10 px | Botones, campos, filas seleccionadas   |
| `--radio-tarjeta` | 16 px | La tarjeta de estudio                  |
| `--radio-hoja`    | 20 px | Esquinas superiores del panel inferior |

Sin tarjetas dentro de tarjetas: la lista de mazos son filas separadas por una línea; solo la tarjeta de estudio es una superficie con borde.

## Sombras

Planas salvo lo que flota. La tarjeta usa borde, no sombra.

| Token               | Claro                                                            | Oscuro                                    | Uso                           |
| ------------------- | ---------------------------------------------------------------- | ----------------------------------------- | ----------------------------- |
| `--sombra-flotante` | `0 10px 30px rgb(26 28 30 / .10), 0 1px 2px rgb(26 28 30 / .08)` | `0 10px 30px rgb(0 0 0 / .5)` + `--borde` | Menús, panel inferior, avisos |

## Estructura

- **Celular:** navegación inferior con Hoy, Mazos, Crear y Buscar, con icono y texto. Progreso y Ajustes, desde Hoy. Al estudiar, la navegación se oculta.
- **Escritorio (≥ 1024 px):** navegación lateral con Hoy, Mazos, Buscar, Progreso y Ajustes, y el botón «Crear». Al estudiar, también se oculta.
- **Estudiar:** arriba, «Salir» y el contador «12 de 28»; a la derecha, un menú con Editar, Pausar y Deshacer (también `Z`). La tarjeta en el centro. Abajo, la franja fija: «Mostrar respuesta» (`Espacio`) antes de revelar, los cuatro botones después.

## Movimiento

- **Calificar es instantáneo:** la siguiente tarjeta aparece sin transición. Sin giro 3D.
- **Revelar:** la respuesta entra con opacidad y un desplazamiento de 4 px, 120 ms, `cubic-bezier(0.23, 1, 0.32, 1)`. La pregunta no se mueve.
- Paneles y menús: 200–240 ms con la misma curva. Avisos: 180 ms.
- Solo `transform` y `opacity`. **Nada se anima al usar el teclado** (revelar con `Espacio` y calificar con `1`–`4` aparecen sin transición).
- Tras revelar, los botones ignoran toques durante 300 ms, para evitar calificar sin querer.
- Con `prefers-reduced-motion`, todo aparece sin desplazamiento.

## Estados

- **Cargando:** la forma del contenido (líneas tenues), sin spinner de página completa.
- **Vacío:** sin mazos, «Crea tu primer mazo» con el botón. Un mazo sin tarjetas, «Este mazo aún no tiene tarjetas».
- **Terminaste por hoy:** «Terminaste por hoy» con lo repasado, lo recordado y «Mañana: 12 tarjetas · unos 3 min». Sin celebración.
- **Atraso:** aviso neutro en `--aviso`: «Vamos por partes: hoy 100», con «Las tarjetas nuevas están en pausa mientras te pones al día» y el enlace «Cambiar».
- **Sin conexión:** aviso fijo y discreto arriba: «Sin conexión. Tus repasos se enviarán al volver», con el número por enviar.
- **Error:** «No se pudo guardar. Tu repaso sigue en este dispositivo», con «Reintentar». No se cierra solo.
- **Contenido muy largo:** los nombres de mazos se cortan con elipsis en listas; la ruta abrevia los niveles del medio («Idiomas › … › Verbos»); la tarjeta larga se desplaza dentro de su zona.

## Accesibilidad

- Contraste AA en ambos temas (ver Color).
- Foco visible: anillo de 2 px en `--acento` con 2 px de separación.
- Al revelar, la respuesta está en una región `aria-live="polite"` y el lector la anuncia.
- Teclado completo: `Espacio` revela, `1`–`4` califican, `Z` deshace, `Esc` sale. Las teclas se muestran en escritorio, no en el celular.
- Nada depende de `hover`. Los gestos son un extra, nunca la única vía.
