# Decisiones

Cambios respecto de `TARJETAS.md` y decisiones tomadas donde la especificación deja margen.

## Acceso y HTTPS (2026-12-23)

**Decisión del usuario:** no se configura HTTPS (ni Tailscale Serve); la app solo necesita estar en el servidor.

- **Cómo se protege (§11):** la app se publica por defecto solo en `127.0.0.1:3700`. En el servidor se pone `APP_BIND` con la IP de la red local o de la VPN (nunca `0.0.0.0`) y se agrega ese nombre o IP a `HOSTS_PERMITIDOS`. `src/proxy.ts` rechaza cualquier otro `Host` (400) y toda escritura cuyo `Origin` no sea el de la app (403). Sin CORS.
- **Consecuencia (§8, §11):** sin HTTPS el navegador no registra el service worker, así que la app **no se instala como PWA ni abre sin conexión**. Lo que sí se podrá mantener en la etapa 3: con la app abierta, cada calificación se guarda primero en IndexedDB (no exige HTTPS) y se envía al volver la conexión. Si más adelante hay HTTPS, el service worker se agrega sin cambiar nada más.
- **Solo con conexión, por ahora (2026-12-23):** el usuario decidió que mientras tanto la app funcione solo con conexión. La etapa 3 (sin conexión y sincronización) queda en pausa hasta que haya HTTPS. El `id` de cada repaso igual se generará en el dispositivo, para que reenviar no duplique.
- **No se publica en internet:** sin login, cualquiera con la dirección podría ver y borrar las tarjetas (§11).

## Puertos

- App: `3700` en desarrollo y en el servidor (3300, 3400, 3500 y 3600 ya están ocupados). E2E: `3701`.
- PostgreSQL: sin puerto publicado en `docker-compose.yml`. En desarrollo, `docker-compose.dev.yml` lo abre en `127.0.0.1:5512`; `pnpm db:up` y `pnpm db:down` ya lo incluyen.

## Base de la etapa 0

- Misma pila y misma configuración de arquitectura que Notas y Proyectos (ESLint con `eslint-plugin-boundaries`), para mantener un solo estilo entre los sistemas. `ts-fsrs` e `idb` también están prohibidos en `aplicacion`: son adaptadores.
- `eslint-plugin-boundaries` avisa que `mode: 'file'` está obsoleto, pero sus reemplazos (`partialMatch`) no clasifican `src/proxy.ts`. Se mantiene, igual que en Notas.
- Sin tablas todavía: la primera migración llega con mazos y tarjetas (etapa 1). La carpeta `drizzle/` existe vacía porque la imagen de Docker la copia.
- Las imágenes se guardarán en el volumen `imagenes`, montado en `/datos/imagenes` (`IMAGENES_DIR`).
- La verificación de red vive en `src/compartido/infraestructura/red.ts` (sin dependencias, con pruebas) y la usa `src/proxy.ts`. `localhost`, `127.0.0.1` y `[::1]` siempre se aceptan: solo llegan desde la propia máquina (healthcheck, desarrollo).

## Diseño

- Las skills `emil-design-eng` y `design-taste-frontend` están instaladas. `review-animations` no existe en el paquete de Emil Kowalski: para revisar las animaciones se usa `improve-animations`, del mismo paquete.
- Tipografía Public Sans (OFL), propuesta por `design-taste-frontend`. Ver `docs/diseno.md`.

## Fuera de este repositorio

- **Respaldos (§12):** el sistema de respaldos de la Parte 2 de `PROYECTO.md` y `instalar-dbgate.sh` no están en este workspace. Al instalarlos: agregar la base `tarjetas` y el volumen `tarjetas_imagenes`, y volver a ejecutar `instalar-dbgate.sh`.

## Etapa 1: mazos y tarjetas

- **Variantes:** pregunta y respuesta → `frente`; ida y vuelta → `ida` y `vuelta`; completar → `espacio-N`. `contenido_id + variante` es único.
- **Completar espacios:** se acepta también la forma de Anki (`{{c1::…}}`) y una pista opcional (`{{1::Perú::país}}`), que se muestra en lugar de `[…]`. Para completar, el reverso es opcional (se muestra al revelar). Los botones «Espacio» y «Mismo espacio» envuelven lo seleccionado; no hace falta escribir la sintaxis.
- **Markdown sin HTML:** `react-markdown` con `remark-gfm` y `skipHtml`. Las imágenes del Markdown se muestran como texto hasta la etapa 4. Los espacios se dibujan como `<span>` mediante enlaces con el protocolo interno `espacio:`; cualquier otra dirección pasa por el filtro seguro de `react-markdown`.
- **Cambiar el tipo:** hasta la etapa 2 no existen repasos, así que el adaptador `HistorialSinRepasos` responde siempre «sin repasos» y el tipo se puede cambiar (sus tarjetas se reemplazan). En la etapa 2 se reemplaza por la consulta real; con repasos, el formulario bloquea el tipo y ofrece «Duplicar con este tipo».
- **Posible duplicado:** se compara el frente normalizado (sin mayúsculas, espacios repetidos ni `*_\`~#>`), guardado en `frente_comparable`. Solo avisa, con un enlace a la otra tarjeta.
- **Pausar:** se pausa el contenido entero (todas sus tarjetas vigentes) desde el mazo. Las retiradas no cambian.
- **Eliminar:** marca `eliminado_en` y pide confirmación. No borra filas, así que los repasos (etapa 2) se conservan. Todavía no hay papelera para recuperarlas: queda propuesto.
- **Archivar un mazo:** oculta el mazo y sus submazos, y no se le pueden agregar tarjetas. Al restaurar un submazo cuyo mazo padre sigue archivado, vuelve al nivel principal.
- **Orden de los mazos:** «Subir» y «Bajar» en el menú del mazo (sin arrastrar). Los ciclos se impiden en el dominio y con un bloqueo de PostgreSQL durante el movimiento.
- **Lista pegada:** se separa en el primer `;` (la respuesta puede tener más). Las líneas con error se muestran y se omiten; las válidas se crean juntas o ninguna. Máximo 500 líneas por vez.
- **Hoy, provisional:** hasta la etapa 2 muestra las tarjetas activas, «Crear tarjeta» y los mazos. Ajustes (con el selector de tema) llega en la etapa 5; mientras tanto el tema sigue al sistema.
- **Corrección heredada de Notas:** el `Dialogo` usaba `asChild` en la descripción aunque no hubiera, y Radix fallaba al abrir un diálogo sin descripción. Corregido aquí; Notas tiene el mismo código.

## Etapa 2: repaso

- **FSRS:** `ts-fsrs` 6.0.1, modelo FSRS-7 (el predeterminado de la versión instalada), detrás del
  puerto `Programador`. Sin variación aleatoria y con los pasos de aprendizaje por defecto de la
  librería (1 min y 10 min; reaprendizaje 10 min). Retención 90 % por defecto, ajustable a 80, 85,
  90 o 95 %. `ts-fsrs` 6 exige Node 24: la imagen de Docker pasa a `node:24-alpine`.
- **Historial:** `repasos` no se edita ni se borra. Deshacer guarda una fila en `anulaciones` (sin
  clave foránea, porque la anulación puede llegar antes que su repaso). «Reiniciar avance» guarda
  una fila en `reinicios`: el estado se calcula solo con los repasos posteriores. En ambos casos el
  historial completo se conserva.
- **Estado de memoria:** tabla derivada. Cada calificación o anulación vuelve a reproducir todo el
  historial vigente de la tarjeta, ordenado por `repasadaEn` con `id` como desempate, dentro de una
  transacción con un bloqueo por tarjeta. Así un repaso repetido, desordenado o anulado da el mismo
  resultado. Hora del dispositivo adelantada más de 5 min: se usa la de recepción y se marca
  `hora_corregida`.
- **Límites:** cuentan los repasos vigentes del día de estudio según la fase que tenía la tarjeta
  al calificarla (`fase_previa`): una nueva gasta del límite de nuevas y una en repaso del de
  repasos. Las de aprendizaje no cuentan, y siempre se muestran.
- **Orden de las nuevas:** las creadas antes salen antes. Al pegar o importar una lista, cada línea
  se guarda 1 ms después de la anterior para que se estudien en el orden de la lista.
- **Falladas en la sesión:** vuelven cuando les toca. Si ya no queda nada más, se adelanta la que
  vuelve dentro de los próximos 20 minutos. Si falta más, la pantalla final lo dice y revisa cada
  15 s si ya toca.
- **Atraso:** el límite de repasos se llena con los de menor probabilidad de recordar. Mientras haya
  atraso, las nuevas se pausan; en Hoy se avisa («Vamos por partes: hoy N») y se puede cambiar con
  «Incluir nuevas igual». La preferencia se guarda en `ajustes.nuevas_con_atraso`.
- **Cambiar la retención** solo afecta a las calificaciones siguientes: no se reprograman las
  tarjetas ya programadas.
- **Calificar** muestra la siguiente tarjeta en el acto. El envío al servidor va en una cola en
  orden que reintenta sin límite hasta lograrlo. Salir espera a que la cola termine, y el
  navegador avisa si se intenta cerrar la pestaña con repasos sin enviar. La cola vive en memoria:
  guardarla en el dispositivo es parte de la etapa 3 (sin conexión, en pausa).
- **«Difícil» explicado la primera vez:** un diálogo antes de registrar la primera «Difícil». Se
  recuerda en el navegador (`localStorage`), no en la base: es una preferencia de pantalla, no un
  dato.
- **Pausar desde Estudiar** pausa el contenido completo (todas sus tarjetas), igual que en la lista
  del mazo.
- **Ajustes:** se adelanta una pantalla mínima con límites, retención, hora de cambio de día y zona
  horaria, porque la especificación los pide ajustables en esta etapa. Tema, importar y exportar
  siguen para sus etapas. En el celular se abre desde Hoy; en escritorio, desde la barra lateral.
- **Tiempo estimado:** promedio de los últimos 200 repasos vigentes. Sin historial, 15 s por
  tarjeta.

### Importar `pregunta::respuesta,` (pedido aparte)

- Vive junto a «Pegar lista», que pasa a llamarse **«Pegar o importar»**. Se puede pegar el texto o
  abrir un archivo `.txt` (UTF-8, hasta 1 MB). Usa la misma vista previa y crea todo o nada.
- Una tarjeta por línea. Se separa en el **primer** `::`. Solo se quita la coma **final** de cada
  línea, así que las comas dentro de la respuesta se conservan («Sucre, y La Paz es sede…»). La
  última línea puede no llevar coma. Una respuesta que termine en coma la pierde: es el costo de
  ese formato.
- El formato se detecta solo (el separador que aparece primero en la mayoría de las líneas) y se
  puede elegir a mano.
- No admite respuestas de varias líneas: cada salto de línea es una tarjeta nueva.
