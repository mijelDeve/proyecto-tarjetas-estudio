# Aplicación de tarjetas de estudio

> Especificación para construir el proyecto con Claude Code.
> Lee el documento completo antes de escribir código. Construye **una etapa a la vez** (sección 13) y detente al final de cada una para que la revise.

## Reglas principales

1. **SIN LOGIN.** No hay inicio de sesión, registro, usuarios, contraseñas, roles ni sesiones. La app se abre y se usa. No agregues autenticación, no la propongas y no dejes tablas ni campos `usuarioId` "por si acaso".
2. **Next.js** con TypeScript.
3. **Arquitectura hexagonal + Screaming Architecture.**
4. **Móvil primero.** Una pantalla no está terminada si solo funciona bien en escritorio.
5. **Skills de diseño obligatorias:** Emil Kowalski y Taste Skill.

## 1. Objetivo

Aplicación web para una sola persona que ayuda a recordar a largo plazo mediante tarjetas y **repetición espaciada**: muestra cada tarjeta cerca del momento en que está por olvidarse.

Al abrirla debe responder: *¿qué me toca estudiar hoy y cuánto tiempo tomará?*

Interfaz en español. El uso principal es en el celular, en sesiones cortas.

## 2. Alcance

### Versión 1
- Mazos y submazos
- Tarjetas de pregunta y respuesta, ida y vuelta, y completar espacios
- Texto con formato, imágenes y código
- Sesión de estudio con el algoritmo FSRS, también sin conexión
- Creación rápida, búsqueda, edición y pausa
- Importar y exportar CSV, y copia completa en JSON
- Progreso básico

### Versión 2
- Crear tarjetas desde el sistema de notas
- Borradores con IA, que apruebo antes de guardar
- Audio
- Modo examen con fecha límite
- Importar mazos de Anki
- Ajustar FSRS a mi historial de repasos

### Fuera de alcance
- **Login, cuentas y varios usuarios**
- Mazos públicos o compartidos
- Rankings, puntos, premios y rachas
- App nativa

## 3. Stack

| Área | Elección |
|---|---|
| Framework | Next.js, última versión estable con parches de seguridad, App Router |
| Lenguaje | TypeScript en modo `strict` |
| Estilos | Tailwind CSS, con tokens propios en variables CSS |
| Componentes base | shadcn/ui, adaptados al diseño del proyecto y no con su aspecto por defecto |
| Repetición espaciada | FSRS mediante `ts-fsrs` |
| Base de datos | PostgreSQL 17 |
| ORM | Drizzle |
| Validación | Zod, solo en los bordes |
| Sin conexión | PWA con service worker e IndexedDB |
| Pruebas | Vitest y Playwright, en móvil y escritorio |
| Despliegue | Docker Compose en mi servidor |

Consulta la documentación de la versión instalada de cada librería. No asumas APIs de memoria. No escribas un algoritmo de repetición propio.

## 4. Arquitectura

- **Screaming Architecture:** las carpetas nombran el negocio, no la tecnología.
- **Hexagonal:** el dominio no conoce Next.js, React, Drizzle, IndexedDB ni HTTP. Se comunica mediante puertos, que los adaptadores implementan.

```text
src/
├── app/                          # Rutas delgadas, sin reglas de negocio
│   ├── page.tsx                  # Hoy
│   ├── estudiar/
│   ├── mazos/
│   ├── buscar/
│   ├── progreso/
│   └── ajustes/
│
├── modulos/
│   ├── mazos/
│   │   ├── dominio/
│   │   ├── aplicacion/
│   │   │   └── puertos/
│   │   ├── infraestructura/
│   │   ├── interfaz/
│   │   └── index.ts              # Única API pública del módulo
│   ├── tarjetas/                 # Contenidos, tarjetas e imágenes
│   ├── repaso/                   # El corazón de la app
│   │   ├── dominio/
│   │   │   ├── repaso.ts
│   │   │   ├── estado-de-memoria.ts
│   │   │   ├── armar-sesion.ts
│   │   │   ├── dia-de-estudio.ts
│   │   │   └── errores.ts
│   │   ├── aplicacion/
│   │   │   ├── puertos/          # Programador, RepositorioDeRepasos, etc.
│   │   │   ├── calificar-tarjeta.ts
│   │   │   ├── deshacer-repaso.ts
│   │   │   └── sincronizar-repasos.ts
│   │   ├── infraestructura/      # Adaptadores ts-fsrs, Drizzle e IndexedDB
│   │   └── interfaz/
│   ├── progreso/
│   └── intercambio/              # Importar y exportar
│
├── compartido/                   # Resultado, Reloj, conexión y sistema de diseño
└── composicion/                  # Conecta los puertos con sus adaptadores
```

### Reglas obligatorias
1. Las dependencias apuntan hacia adentro: `infraestructura` e `interfaz` → `aplicacion` → `dominio`.
2. `dominio` es TypeScript puro, sin librerías externas. `ts-fsrs` es un adaptador del puerto `Programador`.
3. Un módulo solo importa de otro a través de su `index.ts`.
4. Rutas y Server Actions validan, llaman a un caso de uso y traducen el resultado. Nada más.
5. Las filas de la base no salen de `infraestructura`.
6. La fecha actual llega por el puerto `Reloj`.
7. Los errores esperados se devuelven como `Resultado`, no como excepciones.
8. ESLint debe hacer fallar la revisión si se incumplen las reglas 1, 2 o 3.

**Sin exceso de abstracción:** crea puertos solo en fronteras reales. Sin buses de eventos, CQRS ni contenedores de inyección de dependencias.

Nombres de negocio en español, sin tildes ni `ñ` en el código.

## 5. Modelo de datos

**Contenido y tarjeta son cosas distintas.** El contenido es lo que escribo; la tarjeta es lo que repaso. Un contenido de ida y vuelta genera dos tarjetas, cada una con su propio avance.

| Entidad | Campos principales |
|---|---|
| Mazo | nombre, mazoPadreId opcional, posición, archivadoEn |
| Contenido | mazoId, tipo, frente, reverso, notaExtra opcional, eliminadoEn |
| Tarjeta | contenidoId, variante, estado (`activa`, `pausada`, `retirada`) |
| Repaso | id, tarjetaId, calificacion, repasadaEn, duracionMs, recibidoEn, anuladoEn opcional |
| EstadoDeMemoria | tarjetaId, datos de FSRS, proximoRepasoEn, ultimoRepasoEn |
| Imagen | contenidoId, nombreOriginal, tipo, tamaño, ruta |
| Ajustes | Una sola fila: límites diarios, retención deseada, hora de cambio de día y zona horaria |

- `contenidoId` + `variante` es único.
- **Repaso es la fuente de verdad.** No se edita ni se borra; deshacer lo marca como anulado.
- **EstadoDeMemoria es derivado:** siempre se puede reconstruir a partir de los repasos.

## 6. Tipos de tarjeta

| Tipo | Ejemplo | Tarjetas |
|---|---|---|
| Pregunta y respuesta | ¿Qué es un puerto? → Una interfaz del dominio | 1 |
| Ida y vuelta | perro ↔ dog | 2 |
| Completar espacios | `La capital de {{1::Perú}} es {{2::Lima}}` | 1 por cada número |

- En la interfaz, un espacio se crea seleccionando el texto y tocando un botón. No obligar a escribir la sintaxis.
- Varios espacios con el mismo número se ocultan juntos.
- El texto se guarda en Markdown y se muestra saneado, sin permitir HTML.

### Al editar
- Corregir texto **conserva** el avance.
- Si se agrega un espacio, nace una tarjeta nueva. Si se quita, su tarjeta pasa a `retirada` y conserva su historial. Si reaparece el mismo número, se reactiva.
- El tipo no se cambia si ya hay repasos: se ofrece duplicar.
- Acción aparte y con confirmación: "Reiniciar avance".

## 7. Reglas de repaso

### Calificación

| Botón | Significado | Tecla |
|---|---|---|
| Otra vez | No la recordé | `1` |
| Difícil | La recordé con mucho esfuerzo | `2` |
| Bien | La recordé | `3` |
| Fácil | Inmediata | `4` |

- Cada botón muestra cuándo volvería a aparecer: `10 min`, `4 d`, `3 sem`.
- "Difícil" cuenta como recordada. Explicarlo la primera vez, porque usarla al fallar distorsiona el algoritmo.
- Retención deseada: 90 %, ajustable entre 80 % y 95 %.
- Desactivar la variación aleatoria de FSRS, para que recalcular el historial dé siempre el mismo resultado.

### Sesión del día
- Zona horaria por defecto `America/Lima`. El día cambia a las **04:00**, no a medianoche.
- Límites por defecto: 10 tarjetas nuevas y 100 repasos por día, ajustables.
- Orden: primero las que están en aprendizaje y ya toca ver, luego repasos y tarjetas nuevas intercaladas.
- Las tarjetas del mismo contenido no aparecen el mismo día, salvo que ya estén en aprendizaje.
- Estudiar un mazo incluye sus submazos.
- Las falladas vuelven dentro de la misma sesión.
- El tiempo estimado usa mi promedio reciente. Sin historial, 15 segundos por tarjeta.
- La duración de cada respuesta se registra con un máximo de 60 segundos.

### Atrasos
- Si hay más repasos que el límite, se muestran primero los que tienen **mayor probabilidad de olvido**.
- El resto queda para los días siguientes sin perder nada.
- Mientras haya atraso, las tarjetas nuevas se pausan. Se avisa y se puede cambiar.
- Mensaje neutral: "Vamos por partes: hoy 100". Nunca culpar por no haber estudiado.

### Deshacer
- Revierte la última calificación, incluso sin conexión, y vuelve a mostrar esa tarjeta.

## 8. Sin conexión y sincronización

- Al tener conexión, se descargan las tarjetas de los próximos 7 días, sus imágenes y sus estados.
- Cada calificación se guarda primero en el dispositivo y después se envía.
- El `id` del repaso se genera en el dispositivo: reenviarlo no crea duplicados.
- El servidor guarda los repasos nuevos y **recalcula el estado reproduciendo el historial por `repasadaEn`**, con `id` como desempate. Así se combinan dos dispositivos sin perder repasos.
- Las anulaciones se sincronizan con la misma regla y pueden llegar antes que su repaso.
- Sin fechas futuras: si la hora del dispositivo está adelantada más de 5 minutos, conservar el repaso, usar la hora de recepción y registrarlo.
- Reintentar al abrir la app, al volver a ella y al recuperar la conexión. No depender de Background Sync.
- El mismo código de dominio calcula la programación en el dispositivo y en el servidor.
- Mostrar cuántos repasos faltan enviar.
- Sin conexión se puede estudiar; crear y editar requieren conexión en la versión 1.

## 9. Pantallas

| Pantalla | Contenido |
|---|---|
| **Hoy** (inicio) | Tarjetas pendientes, tiempo estimado, botón "Estudiar" y mazos con pendientes |
| **Estudiar** | Una tarjeta, sin menús ni distracciones |
| **Mazos** | Lista, submazos y sus tarjetas |
| **Crear o editar** | Formulario rápido con vista previa |
| **Buscar** | Por texto, mazo, tipo y estado |
| **Progreso** | Retención real, repasos por día, carga de los próximos 30 días y tarjetas más falladas |
| **Ajustes** | Límites, retención, horario, tema, importar y exportar |

### Estudiar
- Tocar la tarjeta, o `Espacio`, revela la respuesta. La pregunta sigue visible.
- Los botones de calificación aparecen solo después de revelar, en la parte inferior y en una posición fija.
- Ignorar toques accidentales justo después de revelar.
- Los gestos son opcionales y nunca la única vía.
- Acciones secundarias: editar, pausar y deshacer.
- Se puede salir en cualquier momento sin perder nada.
- Al terminar: cuántas repasé, cuántas recordé y cuándo toca volver. Sin confeti.

### Crear
- "Guardar y crear otra" conserva mazo y tipo, y enfoca el primer campo. `Ctrl/Cmd + Enter` en escritorio.
- Pegar una lista con formato `pregunta ; respuesta`, con vista previa antes de crear.
- Avisar de un posible duplicado sin impedir guardarlo.

### Importar y exportar
- **CSV:** columnas `mazo`, `tipo`, `frente`, `reverso`, `extra`. Admite UTF-8, coma o punto y coma, y saltos de línea entre comillas.
- Antes de importar se muestran las filas válidas, duplicadas y con error. Se importa todo lo confirmado o nada.
- **JSON completo en `.zip`:** contenidos, imágenes, repasos y ajustes. Debe poder importarse en una instalación vacía sin perder el avance.

## 10. Diseño

### Skills

Instálalas antes de crear la interfaz:

```bash
# Emil Kowalski: detalle, componentes y animación
npx skills@latest add emilkowalski/skills

# Taste Skill: dirección visual, sin aspecto genérico
npx skills@latest add https://github.com/Leonxlnx/taste-skill --skill "design-taste-frontend"
```

| Momento | Skill |
|---|---|
| Definir la dirección visual y los tokens | `design-taste-frontend` |
| Construir componentes e interacciones | `emil-design-eng` |
| Revisar las animaciones terminadas | `review-animations` |

`design-taste-frontend` está orientada a landing pages y portafolios. Para esta herramienta diaria usa `VARIANCE` baja, `MOTION` baja y `DENSITY` baja.

Prioridad si hay conflicto: este documento → accesibilidad → `emil-design-eng` → `design-taste-frontend`. Si una skill no se puede instalar, avísame y continúa con estos criterios.

### Criterios
- Antes de programar pantallas, propón paleta, tipografía, espaciado y tokens en `docs/diseno.md` y espera mi aprobación.
- La tarjeta es la protagonista: texto grande, buen contraste y mucho aire.
- Identidad propia, enfocada y tranquila. Un solo color de acento.
- Temas claro y oscuro.
- Los cuatro botones se distinguen por texto y posición, no solo por color.
- Evitar degradados morados, tarjetas dentro de tarjetas, emojis como iconos, sombras excesivas y estética de videojuego.
- Diseñar los estados de carga, vacío, error, sin conexión, "terminaste por hoy" y contenido muy largo.

### Movimiento
- Calificar es una acción que se repite cientos de veces: debe sentirse **instantánea**. Sin giro 3D de la tarjeta.
- Revelar la respuesta puede usar una transición muy breve, menor a 150 ms. El resto, menor a 300 ms.
- Solo `transform` y `opacity`. Ninguna animación al usar el teclado.
- Respetar `prefers-reduced-motion`.

### Móvil y accesibilidad
- Diseñar primero para 375 px. Sin desplazamiento horizontal entre 320 y 1440 px.
- Navegación inferior en móvil y lateral en escritorio. Oculta al estudiar.
- Estudiar se maneja con una sola mano. Botones de calificación de 56 px de alto o más; el resto, 44 × 44 px como mínimo.
- Campos con texto de 16 px o más. Respetar `safe-area-inset` y usar `dvh`.
- Nada depende de `hover`.
- WCAG 2.2 nivel AA, uso completo con teclado y foco visible.
- Al revelar, el lector de pantalla anuncia la respuesta.

## 11. Seguridad sin login

Al no tener login, **la protección es la red**: quien pueda abrir la app puede verla y modificarla.

- Accesible solo desde mi red local o mi VPN. **Nunca publicarla en internet** ni abrir puertos en el router.
- Docker publica el puerto en `127.0.0.1` o en la IP de la VPN, nunca en `0.0.0.0`. Docker puede saltarse el firewall `ufw`.
- Aceptar solo los `Host` configurados y rechazar escrituras cuyo `Origin` no sea el de la app. Así, otra página abierta en mi navegador no puede modificar mis datos.
- Sin CORS abierto.
- No publicar el puerto de PostgreSQL.
- Imágenes: JPG, PNG, WebP y GIF, máximo 10 MB. Verificar el tipo real y no aceptar SVG.
- **La PWA y el estudio sin conexión requieren HTTPS.** No funcionan con `http://IP:puerto` desde el celular. Usar una VPN que ofrezca HTTPS o un dominio que resuelva solo dentro de mi red.

## 12. Servidor y respaldos

- Proyecto de Docker Compose llamado `tarjetas`, con base y volumen de imágenes propios.
- No modificar otros sistemas del servidor.
- Las migraciones se ejecutan antes de iniciar la app. Entregar `.env.example`.
- Incluir la base **y** las imágenes en el sistema de respaldos de la Parte 2 de `PROYECTO.md`.
- Volver a ejecutar `instalar-dbgate.sh` para ver la nueva base.

## 13. Etapas

Al terminar cada etapa: ejecuta las pruebas, muestra capturas en 375 y 1440 px, resume lo hecho y **espera mi aprobación**.

**Etapa 0. Base**
- [ ] Estructura, ESLint, base de datos, Docker y pruebas
- [ ] Skills instaladas y `docs/diseno.md` aprobado
- [ ] App abierta desde mi celular por HTTPS, **sin login** y sin acceso desde internet

**Etapa 1. Mazos y tarjetas**
- [ ] Mazos, los tres tipos de tarjeta, creación rápida y edición

**Etapa 2. Repaso**
- [ ] FSRS, sesión del día, límites, atrasos y deshacer
- [ ] Pantallas Hoy y Estudiar
- [ ] *Pausa: usarla una semana con un mazo real*

**Etapa 3. Sin conexión**
- [ ] PWA, descarga, cola y sincronización entre dos dispositivos

**Etapa 4. Contenido y datos**
- [ ] Imágenes, búsqueda, CSV y copia completa
- [ ] Respaldo restaurado como prueba

**Etapa 5. Progreso**
- [ ] Pantalla de progreso y ajustes finales

## 14. Calidad

### Pruebas mínimas
- **Dominio:** cambio de día a las 04:00, límites, orden, atrasos, tarjetas del mismo contenido y submazos.
- **Historial:** recalcular da el mismo estado; repasos desordenados, repetidos y anulados.
- **Edición:** corregir texto conserva el avance; agregar, quitar y recuperar un espacio.
- **Sin conexión:** sesión completa, cierre a mitad, dos dispositivos y reloj incorrecto.
- **Datos:** CSV con comillas, tildes y errores; exportar e importar la copia completa sin cambios.
- **Red:** `Host` y `Origin` no permitidos se rechazan.
- **Rendimiento:** 10 000 tarjetas y 100 000 repasos; pasar a la siguiente tarjeta en menos de 100 ms.

### Una etapa está terminada cuando
- [ ] Pasan tipos, lint, pruebas y compilación
- [ ] Se respetan las fronteras de arquitectura
- [ ] Funciona en 320, 375, 768 y 1440 px, en ambos temas
- [ ] Se puede usar solo con teclado
- [ ] No existe ningún rastro de login ni de usuarios
- [ ] No hay secretos en el repositorio

## 15. Instrucciones para el agente

1. Empieza por la etapa 0. Presenta un plan breve antes de escribir código.
2. **No agregues login**, aunque una plantilla o librería lo incluya. Elimínalo.
3. No perder repasos ni avance está por encima de cualquier otra consideración.
4. No agregues funciones fuera del alcance. Si crees que falta algo, proponlo.
5. Pregunta cuando una duda afecte los datos, la programación o la red. En lo demás, elige lo más simple y anótalo en `docs/decisiones.md`.
6. No debilites pruebas ni reglas de ESLint para que algo pase.
7. Pide confirmación antes de ejecutar en el servidor cualquier comando que cambie algo.

## 16. Decisiones pendientes

- [ ] Qué estudiaré principalmente. Si son idiomas, evaluar pasar el audio a la versión 1; si es un examen, la fecha límite
- [ ] Cómo tendrá HTTPS dentro de mi red
- [ ] Nombre del producto
