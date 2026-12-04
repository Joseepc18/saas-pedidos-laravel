# Plan de Implementación y Decisiones de Arquitectura

Este documento describe la arquitectura, las decisiones técnicas clave y el orden de ejecución por fases para el **Sistema SaaS de Procesamiento de Pedidos para Tiendas de Tecnología**.

---

## 1. Arquitectura general

```text
+------------------+     HTTP / JSON      +----------------------------+       SQL (ACID)       +---------------+
|   Frontend SPA   |  + Bearer Token      |     Backend API Laravel    | <--------------------> | PostgreSQL 16 |
|  (React + Vite)  | <------------------> |  Middleware Auth (Sanctum) |                        |  (Tablas +    |
|   Puerto 5173    |                      |  Middleware ResolveTenant  |                        |   Cola jobs)  |
+------------------+                      |  Controller -> Service     |                        +---------------+
                                          |  Eloquent ORM + Scope      |                                ^
                                          +-------------+--------------+                                |
                                                        | dispatch(afterCommit)                         |
                                                        v                                               |
                                          +----------------------------+                                |
                                          |     Queue Worker (Docker)  | -------------------------------+
                                          |   SendOrderNotificationJob |
                                          +----------------------------+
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
| Procesamiento en segundo plano | **Laravel Queues con driver `database` en PostgreSQL** | No requiere infraestructura extra (como Redis) para demostrar colas reales: el worker consume directamente de la tabla `jobs` de PostgreSQL y despacha `afterCommit()` para no notificar pedidos revertidos. |
| Recarga reproducible en vivo | **Migraciones + `DatabaseSeeder` idempotente** | Permite borrar toda la base y restaurar un estado de demostración completo (2 tiendas, usuarios, productos y pedidos) con `php artisan migrate:fresh --seed`. |

---

## 3. Esquema relacional (PostgreSQL)

```text
tenants (1) ──< users (N)
tenants (1) ──< products (N)
tenants (1) ──< orders (N) >── users (1)
orders  (1) ──< order_items (N) >── products (1)
```

- **`tenants`**: `id`, `name`, `slug` (unique), `created_at`, `updated_at`
- **`users`**: `id`, `tenant_id` (FK → `tenants.id`), `name`, `email` (unique), `password`, `created_at`, `updated_at`
- **`products`**: `id`, `tenant_id` (FK → `tenants.id`), `name`, `sku`, `price` (`decimal(10,2)`), `stock` (`unsignedInteger`), `created_at`, `updated_at` *(único compuesto `(tenant_id, sku)`)*
- **`orders`**: `id`, `tenant_id` (FK → `tenants.id`), `user_id` (FK → `users.id`), `customer_name`, `status`, `total` (`decimal(10,2)`), `notified_at` (nullable timestamp), `created_at`, `updated_at`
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
| `POST` | `/api/login` | Pública | Valida credenciales y emite token Bearer + datos del tenant |
| `POST` | `/api/logout` | `auth:sanctum` | Revoca el token actual |
| `GET` | `/api/me` | `auth:sanctum`, `tenant` | Retorna usuario y tenant autenticado |
| `GET` | `/api/products` | `auth:sanctum`, `tenant` | Lista productos del tenant actual |
| `POST` | `/api/products` | `auth:sanctum`, `tenant` | Crea un producto en el tenant actual |
| `GET` | `/api/orders` | `auth:sanctum`, `tenant` | Lista pedidos del tenant actual (con ítems) |
| `POST` | `/api/orders` | `auth:sanctum`, `tenant` | Crea pedido transaccional, descuenta stock y encola notificación (`201`) |
| `GET` | `/api/orders/{order}` | `auth:sanctum`, `tenant` | Detalle de un pedido del tenant (`404` si pertenece a otro tenant) |
| `PUT` | `/api/orders/{order}/status` | `auth:sanctum`, `tenant` | Avanza estado según máquina de estados o cancela devolviendo stock |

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
   - Escribir y ejecutar la suite de Feature Tests (`php artisan test`).
   - Probar reinicio completo desde cero (`docker compose down -v` / `migrate:fresh --seed`).
