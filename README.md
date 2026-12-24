# Tarjetas

Tarjetas de estudio con repetición espaciada (FSRS), para una sola persona y **sin login**. Especificación: `TARJETAS.md`. Decisiones: `docs/decisiones.md`. Diseño: `docs/diseno.md`.

## Desarrollo

Requiere Node 22+, pnpm y Docker.

```sh
cp .env.example .env
pnpm install
pnpm db:up          # PostgreSQL 17 en 127.0.0.1:5512 (con las bases _test y _e2e)
pnpm db:migrate
pnpm dev            # http://127.0.0.1:3700
```

| Comando                 | Qué hace                                                                   |
| ----------------------- | -------------------------------------------------------------------------- |
| `pnpm check`            | Tipos, lint (incluye las fronteras de arquitectura), pruebas y compilación |
| `pnpm test`             | Pruebas unitarias                                                          |
| `pnpm test:integration` | Pruebas contra la base `tarjetas_test`                                     |
| `pnpm test:e2e`         | Compila y corre Playwright en móvil y escritorio                           |
| `pnpm db:generate`      | Genera una migración a partir de los esquemas                              |

## Servidor

```sh
cp .env.example .env   # define POSTGRES_PASSWORD, APP_BIND y HOSTS_PERMITIDOS
docker compose up -d --build
```

Proyecto de Compose `tarjetas`, con su base y el volumen `imagenes`. Las migraciones se aplican al arrancar la app. La app se publica solo en `APP_BIND` (por defecto `127.0.0.1`), nunca en `0.0.0.0`, y la base no publica puerto. **No la publiques en internet:** no tiene login (TARJETAS.md §11).
