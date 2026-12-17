# SaaS de Procesamiento de Pedidos (Laravel + PostgreSQL + React)

Sistema SaaS multitenant de arquitectura desacoplada para la gestión de inventario y procesamiento transaccional de pedidos en línea para **tiendas de tecnología y electrónica**.

## Stack

- **Backend:** Laravel 13 (PHP 8.4) — API RESTful JSON + Laravel Sanctum + Queues + Mail
- **Base de datos:** PostgreSQL 16
- **Frontend:** React + Vite + Tailwind CSS (SPA desacoplada)
- **Infraestructura:** Docker & Docker Compose (perfil endurecido y perfil de desarrollo) · GitHub Actions (CI de pruebas)

## Características principales

- **Arquitectura API-first desacoplada:** Comunicación exclusiva por JSON entre el SPA en React y la API de Laravel.
- **Autenticación sin estado (Capa 1):** Tokens Bearer con Laravel Sanctum vía header `Authorization`.
- **Aislamiento multitenant (Capa 2):** Middlewares `ResolveTenant` / `ResolvePublicTenant` + `TenantManager` + Global Scope (`BelongsToTenant`) sobre columna `tenant_id`.
- **Control de acceso basado en roles — RBAC (Capa 3):** Middleware `EnsureUserRole` con 3 roles (`role:super_admin` / `role:owner` / `role:customer`) separando el panel central de plataforma, el panel del dueño por tienda y la tienda pública del cliente (`403` ante accesos cruzados o tiendas suspendidas).
- **Transacciones ACID:** Creación y cancelación de pedidos dentro de `DB::transaction` con bloqueo pesimista (`lockForUpdate`) para proteger el inventario.
- **Máquina de estados:** Control estricto de transiciones (`pendiente → pagado → procesando → enviado`, y `cancelado` con devolución de stock).
- **Procesamiento asíncrono:** Notificaciones por correo (`OrderNotificationMail`) y registro en log procesadas en segundo plano por un worker de Laravel Queues sobre PostgreSQL (`afterCommit()`).
- **Reproducibilidad total:** Migraciones con rollback y seeders idempotentes para recrear la base de datos y los datos de prueba con un solo comando.
- **Integración continua:** Pipeline en GitHub Actions que ejecuta PHPUnit y el build de React en cada push y Pull Request.

## Estructura del repositorio

```text
saas-pedidos-laravel/
├── .github/workflows/
│   └── ci.yml                # Pruebas PHPUnit (Unit + Feature) y build React
├── compose.yaml              # Perfil endurecido: web, api, worker, db y redis
├── compose.dev.yaml          # Desarrollo: backend, queue, frontend, db y pgadmin
├── Dockerfile                # Multi-etapa (builder / app / web), sin root
├── .env.example              # Plantilla de variables del perfil endurecido
├── docker/
│   ├── app/                  # php.ini, php-fpm, entrypoint y healthcheck de la imagen endurecida
│   ├── backend/
│   │   ├── Dockerfile        # PHP 8.4 + extensiones PostgreSQL + Composer (dev)
│   │   └── entrypoint.sh     # Arranque dev (env, vendor, migrate --seed)
│   ├── nginx/
│   │   └── default.conf      # nginx sin privilegios (FastCGI hacia php-fpm)
│   ├── pgadmin/
│   │   └── servers.json      # Servidor PostgreSQL preconfigurado en pgAdmin
│   └── scripts/
│       └── e2e-smoke.sh      # Prueba E2E del stack desplegado
├── backend/                  # API RESTful en Laravel 13
├── frontend/                 # Cliente SPA en React + Vite (pages/components)
├── docs/
│   ├── requerimientos.md     # Especificación funcional, técnica y checklist
│   └── plan.md               # Arquitectura, decisiones técnicas y plan por fases
└── README.md
```

## Despliegue endurecido del backend (Docker Compose)

Perfil por defecto (`compose.yaml`): API Laravel, worker de colas, PostgreSQL y Redis en una red aislada, con imagen multi-etapa sin `root`, secretos fuera del repositorio, volúmenes nombrados, healthchecks y reinicio automático.

### Arquitectura de red y puertos

```text
                Host (localhost)
                       |
                  :8000 (unico puerto publicado)
                       |
   red "edge"  +-------v-------+
               |  web (nginx   |
               |  unprivileged)|
               +-------+-------+
                       | FastCGI :9000
   red "private" (bridge, DNS por nombre de servicio)
     +-----------------+------------------+
     |                 |                  |
 +---v---+       +-----v----+      +------v-----+
 |  api  |------>|    db    |<-----|   worker   |
 |php-fpm|       |PostgreSQL|      |queue:work  |
 +---+---+       |  :5432   |      +------+-----+
     |           +----------+             |
     |           +----------+             |
     +---------->|  redis   |<------------+
                 |  :6379   |
                 +----------+
  db y redis: solo "expose" (sin ports:), inaccesibles desde el host
```

| Servicio | Imagen | Usuario | Puerto en el host | Volumen |
|---|---|---|---|---|
| `web` | `nginx-unprivileged` (target `web`) | `nginx` (no root) | `8000` → 8080 | `app_storage` (solo lectura) |
| `api` | Dockerfile target `app` (php-fpm) | `appuser` (uid 10001) | ninguno (`expose 9000`) | `app_storage` |
| `worker` | misma imagen que `api` | `appuser` (uid 10001) | ninguno | `app_storage` |
| `db` | `postgres:16-alpine` | `postgres` | ninguno (`expose 5432`) | `pgdata` |
| `redis` | `redis:7-alpine` | `redis` | ninguno (`expose 6379`) | `redisdata` |

### Despliegue en una máquina limpia

> Requisitos: Docker Engine / Docker Desktop con Compose v2 y el puerto `8000` libre.

```bash
git clone https://github.com/Joseepc18/saas-pedidos-laravel.git
cd saas-pedidos-laravel
cp .env.example .env                # PowerShell: Copy-Item .env.example .env
docker compose up -d --build
docker compose ps                   # esperar estado healthy en db, redis, api, worker y web
sh docker/scripts/e2e-smoke.sh      # prueba E2E: login, POST /api/orders, PUT /api/orders/{id}/status
```

`.env.example` trae valores de **demo** para validar en local (`APP_KEY`, contraseñas de BD y Redis). Para cualquier otro entorno, cámbialos antes de levantar. El archivo `.env` real nunca se versiona.

La API ejecuta `php artisan migrate --force` (y el seeder si `RUN_SEED=true`) al arrancar. Endpoints útiles:

- Salud: `http://localhost:8000/api/health`
- Login (dueño de tienda / super admin): `POST http://localhost:8000/api/login`
- Pedidos del tenant (Bearer token): `POST /api/orders` y `PUT /api/orders/{id}/status`

### Verificaciones rápidas

```bash
docker compose exec api sh -c "whoami && id"       # appuser, uid=10001 (no root)
docker compose exec worker sh -c "whoami && id"
docker compose exec api php artisan migrate:status
docker compose logs -f worker                      # worker activo
docker compose stats --no-stream
docker compose down && docker compose up -d        # los datos persisten (volúmenes nombrados)
docker compose down -v                             # BORRA los volúmenes (datos incluidos)
```

Comprobar que los puertos de datos están cerrados desde el host: `nc -zv localhost 5432` y `nc -zv localhost 6379` deben fallar (PowerShell: `Test-NetConnection localhost -Port 5432`).

## Entorno de desarrollo (hot-reload)

Perfil con bind mounts, frontend Vite y pgAdmin. **No** es el perfil endurecido.

> Requisitos: puertos `8000`, `5173`, `5432` y `5050` disponibles.

```bash
docker compose -f compose.dev.yaml up -d --build
```

Al iniciar, el contenedor `backend` configura `.env`, instala dependencias si faltan y ejecuta automáticamente `php artisan migrate --seed --force` sobre PostgreSQL.

- **Consola central (Super Admin / Login de dueños):** `http://localhost:5173`
- **Panel del dueño por subdominio:** `http://{slug}.localhost:5173/admin` *(ej. `http://tienda-norte.localhost:5173/admin`)*
- **Tienda pública por subdominio (Clientes):** `http://{slug}.localhost:5173/` *(ej. `http://tienda-norte.localhost:5173/`, `http://tienda-sur.localhost:5173/`)*
- **Backend API (Laravel):** `http://localhost:8000/api`
- **pgAdmin 4 (PostgreSQL):** `http://localhost:5050` *(servidor preconfigurado `SaaS Pedidos (PostgreSQL 16)`, contraseña BD: `secret`)*

## Borrar datos y recargar desde cero

Opción rápida (en 2 segundos, sin reiniciar contenedores):

```bash
docker compose -f compose.dev.yaml exec -T backend php artisan migrate:fresh --seed
```

Opción completa (borrando incluso el volumen de PostgreSQL y levantando todo automático):

```bash
docker compose -f compose.dev.yaml down -v && docker compose -f compose.dev.yaml up -d
```

## Credenciales de demostración (Seeder)

### Super Administrador de Plataforma (dominio central)

| Rol | Correo | Contraseña | Acceso |
|---|---|---|---|
| Super Admin (`super_admin`) | `superadmin@techorders.test` | `password` | Consola central: crear, editar, suspender y supervisar tiendas |

### Dueños de tienda (`/admin` o dominio central)

| Tenant | Subdominio | Catálogo inicial | Correo | Contraseña |
|---|---|---|---|---|
| Tienda Norte Tech | `tienda-norte.localhost:5173/admin` | Laptops, monitores, teclados, mouses, impresoras | `admin@tiendanorte.test` | `password` |
| Tienda Sur Móvil | `tienda-sur.localhost:5173/admin` | Smartphones, tablets, audífonos, cargadores, smartwatches | `admin@tiendasur.test` | `password` |

### Clientes de ejemplo (en la tienda pública de cada subdominio)

| Tienda | Clientes sembrados (contraseña: `password`) |
|---|---|
| `http://tienda-norte.localhost:5173` | `juan@cliente.test`, `sofia@cliente.test`, `luis@cliente.test` |
| `http://tienda-sur.localhost:5173` | `maria@cliente.test`, `pedro@cliente.test`, `elena@cliente.test` |

*(Cualquier visitante también puede crear su propia cuenta de cliente aislada para cada tienda desde "Crear cuenta").*

### Pago simulado en la tienda pública

- **Tarjeta aprobada:** cualquier número de 16 dígitos (ej. `4242 4242 4242 4242`) → crea el pedido en estado `pagado` con referencia `PAY-XXXXXXXX` y descuenta stock.
- **Tarjeta rechazada:** terminada en `0000` (ej. `4242 4242 4242 0000`) → devuelve `422` sin crear pedido ni descontar stock.
- **Pago contra entrega:** crea el pedido en estado `pendiente`.

## Pruebas automatizadas (Unit + Feature)

```bash
docker compose -f compose.dev.yaml exec -T backend php artisan test
```

Incluye pruebas unitarias (`tests/Unit/OrderStatusTest.php`, `tests/Unit/OrderServiceTest.php`) y pruebas funcionales de extremo a extremo (`tests/Feature/`).

## Documentación adicional

- Especificación y checklist de avance: [docs/requerimientos.md](docs/requerimientos.md)
- Arquitectura y decisiones técnicas: [docs/plan.md](docs/plan.md)
