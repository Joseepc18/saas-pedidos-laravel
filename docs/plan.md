# Plan de Implementación y Decisiones de Arquitectura

Este documento describe la arquitectura, las decisiones técnicas clave y el orden de ejecución por fases para el **Sistema SaaS de Procesamiento de Pedidos para Tiendas de Tecnología**.

---

## 1. Arquitectura general

### Entorno local (Docker Compose)

```text
+------------------+     HTTP / JSON      +----------------------------+       SQL (ACID)       +---------------+
|   Frontend SPA   |  + Bearer Token      |     Backend API Laravel    | <--------------------> | PostgreSQL 16 |
|  (React + Vite)  | <------------------> |  Capa 1: Auth (Sanctum)    |                        |  (Tablas +    |
|   Puerto 5173    |                      |  Capa 2: ResolveTenant     |                        |   Cola jobs)  |
+------------------+                      |  Capa 3: EnsureUserRole    |                        +---------------+
                                          |  Controller -> Service     |                                ^
                                          |  Eloquent ORM + Scope      |                                |
                                          +-------------+--------------+                                |
                                                        | dispatch(afterCommit)                         |
                                                        v                                               |
                                          +----------------------------+                                |
                                          |     Queue Worker (Docker)  | -------------------------------+
                                          |   SendOrderNotificationJob | --> OrderNotificationMail (log/SMTP)
                                          +----------------------------+
```

### Entorno de producción (AWS EC2 + Caddy On-Demand TLS)

```text
Cliente HTTPS (*.techorders.codework-studio.com)
        │
        ▼
+-----------------------------------+
|  Caddy 2 (puertos 80 / 443)       | ── On-Demand TLS (/api/internal/caddy-check)
|  - Sirve SPA React estático       |
|  - Proxy /api/* y /storage/*      |
+-----------------+-----------------+
                  │
                  ▼
       [backend] + [queue] ──> [db: PostgreSQL 16]
```

---

## 2. Decisiones técnicas clave

| Decisión | Elección | Justificación |
|---|---|---|
| Estrategia Multitenant | **Base de datos compartida con columna `tenant_id` + Global Scope** | Mantiene un único esquema y un solo pool de conexiones en PostgreSQL, reduce complejidad operativa y garantiza aislamiento automático en cada consulta Eloquent mediante el trait `BelongsToTenant`. |
| Identificación del Tenant | **Desde el usuario autenticado por token (Sanctum)** | En una API desacoplada consumida por un SPA, el cliente no puede falsificar su `tenant_id` en la URL ni en el body: el middleware `ResolveTenant` resuelve el tenant exclusivamente desde el token verificado. |
| Autenticación | **Laravel Sanctum (Bearer Token sin estado)** | Integración nativa con Laravel 13, revocación inmediata por token en base de datos, ideal para SPA y clientes API (Postman/Insomnia) sin depender de cookies/sesiones. |
| Atomicidad e inventario | **`DB::transaction()` + `lockForUpdate()`** | Evita pedidos a medias (cabecera sin ítems o stock sin descontar) y previene condiciones de carrera cuando dos peticiones intentan comprar las últimas unidades al mismo tiempo. |
| Máquina de estados | **PHP Backed Enum `OrderStatus` con método `canTransitionTo()`** | Centraliza las reglas de transición en un único lugar tipado, evitando strings sueltos en controladores y garantizando errores `422` claros ante saltos ilegales. |
| Separación de lógica | **Capa `OrderService` inyectada por Service Container** | Extrae la lógica transaccional del controlador, facilita pruebas unitarias/funcionales y cumple el principio de responsabilidad única. |
| Procesamiento en segundo plano | **Laravel Queues (`database`) + `OrderNotificationMail` (`Mailable`)** | No requiere infraestructura extra (como Redis) para demostrar colas reales: el worker consume de la tabla `jobs` en PostgreSQL, despacha con `afterCommit()` para no notificar pedidos revertidos y envía un `Mailable` real (driver `log` por defecto o `smtp` vía variables de entorno). |
| Capa 3 — Control de acceso (RBAC) | **Middleware `EnsureUserRole` (`role:super_admin` / `role:owner` / `role:customer`) + validación de tenant activo (`is_active`)** | Separa estrictamente la consola central de plataforma (Super Admin), el panel administrativo del dueño por tienda y la tienda pública del cliente final. Impide escalamiento de privilegios, acceso cruzado entre tiendas y operaciones en comercios suspendidos (`403 Forbidden`). |
| Despliegue y TLS multitenant | **AWS EC2 + Docker Compose (`docker-compose.prod.yml`) + Caddy 2 On-Demand TLS + GitHub Actions** | Un solo proxy Caddy sirve el build estático de React, reenvía `/api/*` al backend y emite certificados HTTPS automáticos para cada subdominio validado en `/api/internal/caddy-check`. CI ejecuta pruebas y build antes de desplegar `main`. |
| Cuentas de cliente por subdominio | **`users.role` + índice único compuesto `(tenant_id, email)` + `orders.customer_id`** | Permite que un mismo correo tenga cuentas independientes en distintas tiendas SaaS y garantiza que un cliente autenticado solo consulte pedidos propios (`customer_id = auth()->id()`), sin exponer datos de terceros en endpoints públicos. |
| Recarga reproducible en vivo | **Migraciones + `DatabaseSeeder` idempotente** | Permite borrar toda la base y restaurar un estado de demostración completo (2 tiendas, dueños, clientes, productos y pedidos) con `php artisan migrate:fresh --seed`. |
| Layout responsivo compartido | **`AppShell` + `Sidebar` (admin) y `BottomNav` (tienda pública)** | Centraliza el *drawer* móvil y rail lateral de escritorio en `AppShell` + `Sidebar` para Dueño y Super Admin, mientras la Tienda Pública ofrece navegación inferior tipo app (`BottomNav`) con vistas dedicadas de carrito y cuenta en móvil. |

---

## 3. Esquema relacional (PostgreSQL)

```text
tenants (1) ──< users (N)
tenants (1) ──< products (N)
tenants (1) ──< orders (N) >── users (1)
orders  (1) ──< order_items (N) >── products (1)
```

- **`tenants`**: `id`, `name`, `slug` (unique), `logo_path` (nullable), `is_active` (`boolean`, default `true`), `created_at`, `updated_at`
- **`users`**: `id`, `tenant_id` (FK nullable → `tenants.id`), `role` (`super_admin` | `owner` | `customer`), `name`, `email` *(único compuesto `(tenant_id, email)`)*, `password`, `created_at`, `updated_at`
- **`products`**: `id`, `tenant_id` (FK → `tenants.id`), `name`, `sku`, `price` (`decimal(10,2)`), `stock` (`unsignedInteger`), `image_path` (nullable), `created_at`, `updated_at` *(único compuesto `(tenant_id, sku)`)*
- **`orders`**: `id`, `tenant_id` (FK → `tenants.id`), `user_id` (FK nullable → operador), `customer_id` (FK nullable → cliente), `customer_name`, `customer_email`, `status`, `payment_method`, `payment_reference`, `total` (`decimal(10,2)`), `notified_at` (nullable timestamp), `created_at`, `updated_at`
- **`order_items`**: `id`, `order_id` (FK → `orders.id` cascade), `product_id` (FK → `products.id`), `quantity`, `unit_price` (`decimal(10,2)`), `subtotal` (`decimal(10,2)`), `created_at`, `updated_at`

---

## 4. Máquina de estados del pedido

```text
pendiente ──> pagado ──> procesando ──> enviado (final)
    │            │            │
    └────────────┴────────────┴──> cancelado (final, devuelve stock)
```

---

## 5. Contrato de la API RESTful

| Método | Endpoint | Protección | Descripción |
|---|---|---|---|
| `GET` | `/api/health` | Pública | Estado del servicio y conexión a BD |
| `GET` | `/api/internal/caddy-check` | Interna (Caddy) | Valida si un dominio/subdominio corresponde a una tienda existente para emitir certificado TLS |
| `POST` | `/api/login` | Pública | Autentica `super_admin` (central) y `owner` (central o `/admin` de su subdominio) |
| `GET` | `/api/session` | `auth:sanctum` | Retorna sesión activa (`super_admin` o `owner`) |
| `POST` | `/api/logout` | `auth:sanctum` | Revoca el token actual |
| `GET` | `/api/admin/tenants` | `auth:sanctum`, `role:super_admin` | Lista todas las tiendas con métricas globales de la plataforma |
| `POST` | `/api/admin/tenants` | `auth:sanctum`, `role:super_admin` | Crea una nueva tienda (tenant) con su dueño y logo opcional (`201`) |
| `PUT` | `/api/admin/tenants/{tenant}` | `auth:sanctum`, `role:super_admin` | Edita nombre y logo de cualquier tienda |
| `PATCH` | `/api/admin/tenants/{tenant}/status` | `auth:sanctum`, `role:super_admin` | Activa o suspende una tienda (`is_active`) |
| `GET` | `/api/me` | `auth:sanctum`, `tenant`, `role:owner` | Retorna dueño y tenant autenticado |
| `PUT` | `/api/tenant` | `auth:sanctum`, `tenant`, `role:owner` | Actualiza nombre y logo de la tienda |
| `GET` | `/api/products` | `auth:sanctum`, `tenant`, `role:owner` | Lista productos del tenant actual |
| `POST` | `/api/products` | `auth:sanctum`, `tenant`, `role:owner` | Crea un producto (con imagen opcional o URL) |
| `PUT` | `/api/products/{product}` | `auth:sanctum`, `tenant`, `role:owner` | Edita un producto del tenant actual (`404` si es de otro tenant) |
| `GET` | `/api/customers` | `auth:sanctum`, `tenant`, `role:owner` | Lista clientes del tenant actual con métricas de compra |
| `GET` | `/api/orders` | `auth:sanctum`, `tenant`, `role:owner` | Lista pedidos del tenant actual (con ítems) |
| `POST` | `/api/orders` | `auth:sanctum`, `tenant`, `role:owner` | Crea pedido transaccional desde panel dueño (`201`) |
| `GET` | `/api/orders/{order}` | `auth:sanctum`, `tenant`, `role:owner` | Detalle de un pedido del tenant (`404` si pertenece a otro tenant) |
| `PUT` | `/api/orders/{order}/status` | `auth:sanctum`, `tenant`, `role:owner` | Avanza estado según máquina de estados o cancela devolviendo stock |
| `GET` | `/api/store/{slug}` | `tenant.public` | Catálogo público de la tienda (sin datos de terceros) |
| `POST` | `/api/store/{slug}/register` | `tenant.public` | Registra cuenta de cliente (`role: customer`) para esa tienda |
| `POST` | `/api/store/{slug}/login` | `tenant.public` | Inicia sesión de cliente (`role: customer`) en esa tienda |
| `GET` | `/api/store/{slug}/me` | `auth:sanctum`, `tenant.public`, `role:customer` | Perfil del cliente autenticado en esa tienda |
| `POST` | `/api/store/{slug}/logout` | `auth:sanctum`, `tenant.public`, `role:customer` | Revoca el token del cliente en esa tienda |
| `POST` | `/api/store/{slug}/orders` | `auth:sanctum`, `tenant.public`, `role:customer` | Compra del cliente con pago simulado y transacción SQL (`201`) |
| `GET` | `/api/store/{slug}/my-orders` | `auth:sanctum`, `tenant.public`, `role:customer` | Pedidos propios del cliente autenticado en esa tienda |

---

## 6. Fases de ejecución

1. **Fase 1 — Infraestructura Docker y scaffolding**
   - Crear `docker-compose.yml` (`backend`, `queue`, `frontend`, `db`) y `docker/backend/Dockerfile`.
   - Inicializar Laravel 13 en `backend/`, instalar Sanctum y conectar a PostgreSQL 16.
   - Inicializar React + Vite + Tailwind CSS en `frontend/`.
2. **Fase 2 — Esquema de BD, Migraciones, Modelos y Seeders**
   - Crear las migraciones con claves foráneas e índices.
   - Implementar modelos Eloquent y relaciones.
   - Crear `DatabaseSeeder` con 2 tiendas de tecnología (`Tienda Norte Tech` y `Tienda Sur Móvil`), sus catálogos de electrónica con stock y pedidos iniciales, y validar `migrate:fresh --seed`.
3. **Fase 3 — Seguridad y Multitenancy**
   - Implementar `TenantManager` (singleton), trait `BelongsToTenant` (Global Scope) y middleware `ResolveTenant`.
   - Implementar `AuthController` (`login`, `logout`, `me`) y registrar el alias `tenant` en `bootstrap/app.php`.
4. **Fase 4 — Motor Transaccional y Máquina de Estados**
   - Implementar `OrderStatus`, `OrderService`, Form Requests, API Resources y controladores `ProductController` y `OrderController`.
   - Validar transacciones atómicas, bloqueo de stock y rollback ante errores.
5. **Fase 5 — Colas y Jobs en segundo plano**
   - Implementar `SendOrderNotificationJob` con despacho `afterCommit()`.
   - Verificar ejecución en el contenedor `queue` y actualización de `notified_at`.
6. **Fase 6 — Frontend React, Pruebas y Verificación en vivo**
   - Construir las vistas SPA conectadas a `/api/*` con manejo de token Bearer.
   - Escribir y ejecutar la suite de pruebas automatizadas (`php artisan test`).
   - Probar reinicio completo desde cero (`docker compose down -v` / `migrate:fresh --seed`).
7. **Fases 7 y 8 — Tienda Pública por Subdominio, Cuentas de Cliente y RBAC**
   - Implementar `ResolvePublicTenant`, pago simulado, registro/login de clientes aislado por `(tenant_id, email)` y middleware `EnsureUserRole`.
8. **Fases 9, 10 y 11 — Imágenes, Dashboard Ejecutivo, Clientes y Logos de Tienda**
   - Gestión de imágenes y logos en almacenamiento público (`Storage::disk('public')`), edición de productos, directorio de clientes y métricas por tienda.
9. **Fase 12 — Plataforma de 3 Roles (Super Admin / Dueño / Cliente)**
   - Cerrar registro público de tiendas, implementar `PlatformTenantController`, `tenants.is_active` (suspensión/reactivación) y `SuperAdminPage` con interfaz comercial limpia.
10. **Fase 13 — Producción AWS EC2, Caddy HTTPS, CI/CD y Correo Asíncrono**
    - Refactorizar frontend en `pages/` y `components/`, configurar `docker-compose.prod.yml` + `Caddyfile` (On-Demand TLS) + GitHub Actions (`ci.yml`, `deploy.yml`).
    - Agregar `OrderNotificationMail` (`Mailable`), pruebas unitarias en `tests/Unit/` (`OrderStatusTest`, `OrderServiceTest`), idioma `es` en producción e idempotencia del Super Admin en `DatabaseSeeder`.
11. **Fase 14 — Diseño Responsivo, Navegación Móvil y Layout Modular**
    - Extraer `AppShell` (*drawer* móvil + rail de escritorio) y unificar `Sidebar` en `frontend/src/components/layout/` junto a `TenantContextCard` en `components/tenant/` para Panel del Dueño y Super Admin.
    - Modularizar la Tienda Pública (`BottomNav`, `StorefrontHeader`, `ProductCard`, `CustomerAccountView`) con navegación inferior móvil, grilla de 2 columnas, vistas dedicadas de carrito/cuenta y encuadre `object-contain` para logos.
