# SaaS de Procesamiento de Pedidos (Laravel + PostgreSQL + React)

Sistema SaaS multitenant de arquitectura desacoplada para la gestión de inventario y procesamiento transaccional de pedidos en línea para **tiendas de tecnología y electrónica**.

## Stack

- **Backend:** Laravel 13 (PHP 8.4) — API RESTful JSON + Laravel Sanctum + Queues + Mail
- **Base de datos:** PostgreSQL 16
- **Frontend:** React + Vite + Tailwind CSS (SPA desacoplada)
- **Infraestructura:** Docker & Docker Compose (desarrollo) · AWS EC2 + Caddy HTTPS On-Demand TLS + GitHub Actions CI/CD (producción)

## Características principales

- **Arquitectura API-first desacoplada:** Comunicación exclusiva por JSON entre el SPA en React y la API de Laravel.
- **Autenticación sin estado (Capa 1):** Tokens Bearer con Laravel Sanctum vía header `Authorization`.
- **Aislamiento multitenant (Capa 2):** Middlewares `ResolveTenant` / `ResolvePublicTenant` + `TenantManager` + Global Scope (`BelongsToTenant`) sobre columna `tenant_id`.
- **Control de acceso basado en roles — RBAC (Capa 3):** Middleware `EnsureUserRole` con 3 roles (`role:super_admin` / `role:owner` / `role:customer`) separando el panel central de plataforma, el panel del dueño por tienda y la tienda pública del cliente (`403` ante accesos cruzados o tiendas suspendidas).
- **Transacciones ACID:** Creación y cancelación de pedidos dentro de `DB::transaction` con bloqueo pesimista (`lockForUpdate`) para proteger el inventario.
- **Máquina de estados:** Control estricto de transiciones (`pendiente → pagado → procesando → enviado`, y `cancelado` con devolución de stock).
- **Procesamiento asíncrono:** Notificaciones por correo (`OrderNotificationMail`) y registro en log procesadas en segundo plano por un worker de Laravel Queues sobre PostgreSQL (`afterCommit()`).
- **Reproducibilidad total:** Migraciones con rollback y seeders idempotentes para recrear la base de datos y los datos de prueba con un solo comando.
- **Despliegue continuo y HTTPS por subdominio:** Pipeline CI/CD en GitHub Actions y proxy inverso Caddy con certificados TLS automáticos bajo demanda (`*.techorders.codework-studio.com`).

## Estructura del repositorio

```text
saas-pedidos-laravel/
├── .github/workflows/
│   ├── ci.yml                # Pruebas PHPUnit (Unit + Feature) y build React
│   └── deploy.yml            # Despliegue automático a AWS EC2 tras pasar CI
├── docker-compose.yml        # Desarrollo: backend, queue, frontend, db y pgadmin
├── docker-compose.prod.yml   # Producción: db, backend, queue y caddy (HTTPS)
├── .env.prod.example         # Plantilla de variables de entorno para producción
├── docker/
│   ├── backend/
│   │   ├── Dockerfile        # PHP 8.4 + extensiones PostgreSQL + Composer (dev)
│   │   ├── Dockerfile.prod   # Imagen optimizada de producción
│   │   ├── entrypoint.sh     # Arranque dev (env, vendor, migrate --seed)
│   │   └── entrypoint.prod.sh# Arranque prod (migrate --seed, caches)
│   ├── caddy/
│   │   ├── Dockerfile.prod   # Build multi-stage React + Caddy 2
│   │   └── Caddyfile         # Proxy inverso + On-Demand TLS por subdominio
│   ├── pgadmin/
│   │   └── servers.json      # Servidor PostgreSQL preconfigurado en pgAdmin
│   └── scripts/
│       └── setup-ec2.sh      # Aprovisionamiento inicial del servidor EC2
├── backend/                  # API RESTful en Laravel 13
├── frontend/                 # Cliente SPA en React + Vite (pages/components)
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

- **Consola central (Super Admin / Login de dueños):** `http://localhost:5173`
- **Panel del dueño por subdominio:** `http://{slug}.localhost:5173/admin` *(ej. `http://tienda-norte.localhost:5173/admin`)*
- **Tienda pública por subdominio (Clientes):** `http://{slug}.localhost:5173/` *(ej. `http://tienda-norte.localhost:5173/`, `http://tienda-sur.localhost:5173/`)*
- **Backend API (Laravel):** `http://localhost:8000/api`
- **pgAdmin 4 (PostgreSQL):** `http://localhost:5050` *(servidor preconfigurado `SaaS Pedidos (PostgreSQL 16)`, contraseña BD: `secret`)*

## Despliegue en producción (AWS EC2 + Caddy HTTPS + CI/CD)

La aplicación está preparada para producción mediante `docker-compose.prod.yml` y Caddy con **On-Demand TLS** (emisión automática de certificados Let's Encrypt por cada subdominio activo validado en `/api/internal/caddy-check`):

1. **DNS:** registros `A` apuntando a la IP del servidor para el dominio base y wildcard (`techorders.<dominio>` y `*.techorders.<dominio>`).
2. **Entorno:** copiar `.env.prod.example` a `.env.prod` en el servidor y definir `APP_KEY`, `DB_PASSWORD`, `APP_BASE_DOMAIN`, `CADDY_EMAIL` y opcionalmente `MAIL_MAILER=smtp` con credenciales SMTP (por defecto usa `MAIL_MAILER=log`).
3. **CI/CD:** cada push o Pull Request ejecuta `.github/workflows/ci.yml` (PHPUnit + Vite build). Al fusionar en `main`, `.github/workflows/deploy.yml` reconstruye y reinicia el stack en EC2 vía SSH.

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

## Pruebas automatizadas (Unit + Feature)

```bash
docker compose exec -T backend php artisan test
```

Incluye pruebas unitarias (`tests/Unit/OrderStatusTest.php`, `tests/Unit/OrderServiceTest.php`) y pruebas funcionales de extremo a extremo (`tests/Feature/`).

## Documentación adicional

- Especificación y checklist de avance: [docs/requerimientos.md](docs/requerimientos.md)
- Arquitectura y decisiones técnicas: [docs/plan.md](docs/plan.md)
