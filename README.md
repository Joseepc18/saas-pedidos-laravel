# SaaS de Procesamiento de Pedidos (Laravel + PostgreSQL + React)

Sistema SaaS multitenant de arquitectura desacoplada para la gestión de inventario y procesamiento transaccional de pedidos en línea para **tiendas de tecnología y electrónica**.

## Stack

- **Backend:** Laravel 13 (PHP 8.4) — API RESTful JSON + Laravel Sanctum + Queues
- **Base de datos:** PostgreSQL 16
- **Frontend:** React + Vite + Tailwind CSS (SPA desacoplada)
- **Infraestructura:** Docker & Docker Compose

## Características principales

- **Arquitectura API-first desacoplada:** Comunicación exclusiva por JSON entre el SPA en React y la API de Laravel.
- **Autenticación sin estado (Capa 1):** Tokens Bearer con Laravel Sanctum vía header `Authorization`.
- **Aislamiento multitenant (Capa 2):** Middlewares `ResolveTenant` / `ResolvePublicTenant` + `TenantManager` + Global Scope (`BelongsToTenant`) sobre columna `tenant_id`.
- **Control de acceso basado en roles — RBAC (Capa 3):** Middleware `EnsureUserRole` con 3 roles (`role:super_admin` / `role:owner` / `role:customer`) separando el panel central de plataforma, el panel del dueño por tienda y la tienda pública del cliente (`403` ante accesos cruzados o tiendas suspendidas).
- **Transacciones ACID:** Creación y cancelación de pedidos dentro de `DB::transaction` con bloqueo pesimista (`lockForUpdate`) para proteger el inventario.
- **Máquina de estados:** Control estricto de transiciones (`pendiente → pagado → procesando → enviado`, y `cancelado` con devolución de stock).
- **Procesamiento asíncrono:** Notificaciones procesadas en segundo plano por un worker de Laravel Queues sobre PostgreSQL.
- **Reproducibilidad total:** Migraciones y seeders idempotentes para recrear la base de datos y los datos de prueba con un solo comando.

## Estructura del repositorio

```text
saas-pedidos-laravel/
├── docker-compose.yml        # Servicios backend, queue, frontend, db y pgadmin
├── docker/
│   ├── backend/
│   │   ├── Dockerfile        # PHP 8.4 + extensiones PostgreSQL + Composer
│   │   └── entrypoint.sh     # Arranque automático (env, vendor, migrate --seed)
│   └── pgadmin/
│       └── servers.json      # Servidor PostgreSQL preconfigurado en pgAdmin
├── backend/                  # API RESTful en Laravel 13
├── frontend/                 # Cliente SPA en React + Vite
├── docs/
│   ├── requerimientos.md     # Especificación funcional, técnica y checklist
│   └── plan.md               # Arquitectura, decisiones técnicas y plan por fases
└── README.md
```

## Puesta en marcha (un solo comando)

> Requisitos: Docker Desktop activo y puertos `8000`, `5173`, `5432` y `5050` disponibles.

```bash
docker compose up -d --build
```

Al iniciar, el contenedor `backend` configura `.env`, instala dependencias si faltan y ejecuta automáticamente `php artisan migrate --seed --force` sobre PostgreSQL.

- **Dominio central (Login / Registro de tiendas):** `http://localhost:5173`
- **Panel del dueño por subdominio:** `http://{slug}.localhost:5173/admin` *(ej. `http://tienda-norte.localhost:5173/admin`)*
- **Tienda pública por subdominio (Clientes):** `http://{slug}.localhost:5173/` *(ej. `http://tienda-norte.localhost:5173/`, `http://tienda-sur.localhost:5173/`)*
- **Backend API (Laravel):** `http://localhost:8000/api`
- **pgAdmin 4 (PostgreSQL):** `http://localhost:5050` *(servidor preconfigurado `SaaS Pedidos (PostgreSQL 16)`, contraseña BD: `secret`)*

## Borrar datos y recargar desde cero

Opción rápida (en 2 segundos, sin reiniciar contenedores):

```bash
docker compose exec -T backend php artisan migrate:fresh --seed
```

Opción completa (borrando incluso el volumen de PostgreSQL y levantando todo automático):

```bash
docker compose down -v && docker compose up -d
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

## Pruebas automatizadas

```bash
docker compose exec -T backend php artisan test
```

## Documentación adicional

- Especificación y checklist de avance: [docs/requerimientos.md](docs/requerimientos.md)
- Arquitectura y decisiones técnicas: [docs/plan.md](docs/plan.md)
