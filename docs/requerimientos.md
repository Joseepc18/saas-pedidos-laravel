# Requerimientos — SaaS de Procesamiento de Pedidos

Especificación funcional, técnica y lista de verificación del proyecto **Sistema SaaS Multitenant de Procesamiento de Pedidos en Línea**.

---

## 1. Objetivo del sistema

Construir un sistema web desacoplado compuesto por una **API RESTful en Laravel 13 + PostgreSQL 16** y un **cliente SPA en React**, orientado a **tiendas de tecnología y electrónica** bajo modelo SaaS multitenant. El sistema procesa flujos transaccionales de pedidos con aislamiento estricto de datos por tienda (*tenant*), control de inventario atómico, máquina de estados validada y notificaciones asíncronas en segundo plano.

---

## 2. Stack tecnológico

| Capa | Tecnología | Detalle |
|---|---|---|
| Backend API | Laravel 13 (PHP 8.4) | API RESTful sin estado, comunicación exclusiva vía JSON |
| Base de datos | PostgreSQL 16 | Integridad referencial, transacciones ACID, bloqueo de filas |
| Autenticación | Laravel Sanctum | Tokens Bearer en header `Authorization` (sin sesiones web) |
| Procesamiento asíncrono | Laravel Queues (`database`) + Laravel Mail | Worker dedicado sobre tabla `jobs` en PostgreSQL + envío de `OrderNotificationMail` (`log` / SMTP) |
| Frontend SPA | React + Vite + Tailwind CSS | Cliente desacoplado que consume `/api/*` |
| Contenedores y despliegue | Docker Compose + Caddy 2 + GitHub Actions | Desarrollo (`backend`, `queue`, `frontend`, `db`, `pgadmin`) y producción AWS EC2 con HTTPS On-Demand TLS |

---

## 3. Requerimientos funcionales (RF)

- **RF-01 — Autenticación por token:** Los usuarios pueden iniciar sesión (`POST /api/login`) con correo y contraseña para obtener un token Bearer, consultar su perfil/tenant activo (`GET /api/me`) y cerrar sesión revocando su token (`POST /api/logout`).
- **RF-02 — Aislamiento multitenant:** Cada empresa (*tenant*) cuenta con sus propios usuarios, productos y pedidos. Ningún usuario autenticado puede consultar, crear ni modificar registros de otro tenant.
- **RF-03 — Gestión de catálogo e inventario:** Cada tenant puede listar sus productos (`GET /api/products`) con precio y stock disponible, y crear nuevos productos (`POST /api/products`).
- **RF-04 — Creación transaccional de pedidos:** Un usuario autenticado puede crear un pedido (`POST /api/orders`) indicando el cliente final y uno o más ítems (`product_id`, `quantity`). El sistema valida stock, descuenta inventario, calcula subtotales y total en servidor y persiste cabecera e ítems dentro de una única transacción SQL. Si algún producto no tiene stock suficiente o pertenece a otro tenant, se revierte toda la operación (rollback).
- **RF-05 — Consulta de pedidos:** El usuario puede listar los pedidos de su tenant (`GET /api/orders`) y consultar el detalle completo de un pedido con sus ítems (`GET /api/orders/{id}`). Consultar un ID de otro tenant devuelve `404`.
- **RF-06 — Máquina de estados del pedido:** El estado de un pedido solo puede avanzar mediante transiciones válidas (`PUT /api/orders/{id}/status`):
  - `pendiente` → `pagado` | `cancelado`
  - `pagado` → `procesando` | `cancelado`
  - `procesando` → `enviado` | `cancelado`
  - `enviado` → *(estado final)*
  - `cancelado` → *(estado final)*
  - Al pasar a `cancelado`, el sistema restaura el stock de todos los ítems dentro de una transacción SQL.
  - Cualquier transición no permitida retorna `422 Unprocessable Entity`.
- **RF-07 — Notificación asíncrona:** Al crear o cambiar el estado de un pedido, la API responde de inmediato sin bloquear al cliente y encola un Job (`SendOrderNotificationJob`) tras confirmar la transacción (`afterCommit()`), que envía un correo mediante `OrderNotificationMail` (`Mailable`, con driver `log` o SMTP), registra la traza en log y actualiza la marca `notified_at` del pedido.
- **RF-08 — Reinicio y recarga de datos en vivo:** El sistema permite eliminar por completo la base de datos y volver a levantar el esquema con datos iniciales consistentes mediante migraciones y seeders idempotentes (`php artisan migrate:fresh --seed`).
- **RF-09 — Interfaz SPA operativa:** El frontend en React ofrece panel administrativo por subdominio (`http://{slug}.localhost:5173/admin`) y tienda pública para clientes (`http://{slug}.localhost:5173/`).
- **RF-10 — Administración de tiendas por Super Admin:** Solo el Super Administrador de plataforma (`role: super_admin`, sin `tenant_id`) puede crear nuevas tiendas (`POST /api/admin/tenants`), consultar métricas globales de todos los comercios (`GET /api/admin/tenants`), editar su identidad y activar o suspender tiendas (`PATCH /api/admin/tenants/{tenant}/status`). El registro público abierto de tiendas queda deshabilitado.
- **RF-11 — Cuentas de cliente por tienda y RBAC:** Los clientes pueden registrarse e iniciar sesión exclusivamente dentro del subdominio de una tienda (`role: customer`), realizar compras con pago simulado y consultar únicamente sus propios pedidos. Un índice único compuesto `(tenant_id, email)` permite cuentas independientes por tienda. El control de acceso basado en roles (`role:owner` / `role:customer`) bloquea cualquier acceso cruzado entre roles o entre tiendas con `403 Forbidden`, y ninguna interfaz pública expone datos de terceros ni accesos administrativos.

---

## 4. Requerimientos no funcionales (RNF)

- **RNF-01 — Arquitectura desacoplada:** Separación estricta entre `backend/` (JSON puro) y `frontend/` (React SPA) con CORS configurado.
- **RNF-02 — Integridad de datos y concurrencia:** Uso de claves foráneas reales en PostgreSQL, tipos numéricos exactos (`decimal(10,2)` para montos) y bloqueo pesimista (`lockForUpdate()`) durante el descuento y devolución de stock.
- **RNF-03 — Separación de responsabilidades:** Validación en Form Requests, reglas de negocio transaccionales en capa de Servicios inyectados mediante el Service Container de Laravel, y serialización de respuestas mediante API Resources.
- **RNF-04 — Seguridad perimetral con Middlewares:** Todas las rutas protegidas pasan por el middleware de autenticación (`auth:sanctum`) y el middleware de contexto multitenant (`ResolveTenant`), devolviendo `401` ante tokens ausentes o inválidos.
- **RNF-05 — Portabilidad y reproducibilidad:** Todo el ecosistema corre en Docker Compose sin requerir PHP, Composer, Node ni PostgreSQL instalados en el host.
- **RNF-06 — Pruebas automatizadas:** Suite de pruebas unitarias (`tests/Unit/`) y de integración (`tests/Feature/`) cubriendo `OrderStatus`, `OrderService`, autenticación, RBAC de 3 roles, aislamiento multitenant, rollback por stock insuficiente, envío de `Mailable`, despacho de Jobs e idempotencia del seeder.
- **RNF-07 — Diseño responsivo y layout modular:** Toda la interfaz SPA (Login, Tienda Pública, Panel del Dueño y Consola Super Admin) se adapta a móvil, tablet y escritorio sin desbordamiento horizontal, mediante componentes de layout compartidos (`AppShell`, `Sidebar` en escritorio, barra de navegación inferior `BottomNav` y hoja inferior en móvil/tablet), catálogo móvil en grilla compacta de 2 columnas (`ProductCard`, `StorefrontHeader`), tablas con desplazamiento horizontal seguro y modales con scroll interno.

---

## 5. Checklist de implementación

### Fase 1 — Infraestructura Docker y base de proyectos
- [x] `docker-compose.yml` con servicios `backend`, `queue`, `frontend` y `db` (PostgreSQL 16 con healthcheck)
- [x] `docker/backend/Dockerfile` con PHP 8.4-cli-alpine, extensiones `pdo_pgsql`, `intl`, `zip` y Composer
- [x] Proyecto Laravel 13 inicializado en `backend/` y conectado a PostgreSQL (`DB_CONNECTION=pgsql`)
- [x] Laravel Sanctum instalado y rutas API (`routes/api.php`) habilitadas
- [x] Proyecto React + Vite + Tailwind CSS inicializado en `frontend/`
- [x] CORS configurado en backend para aceptar peticiones desde el frontend

### Fase 2 — Modelado de datos, Migraciones, Seeders y ORM Eloquent
- [x] Migración `tenants` (`id`, `name`, `slug` único, timestamps)
- [x] Migración agregando `tenant_id` (FK) a `users`
- [x] Migración `products` (`id`, `tenant_id` FK, `name`, `sku`, `price`, `stock`, timestamps)
- [x] Migración `orders` (`id`, `tenant_id` FK, `user_id` FK, `customer_name`, `status`, `total`, `notified_at`, timestamps)
- [x] Migración `order_items` (`id`, `order_id` FK, `product_id` FK, `quantity`, `unit_price`, `subtotal`, timestamps)
- [x] Modelos Eloquent (`Tenant`, `User`, `Product`, `Order`, `OrderItem`) con relaciones `hasMany`/`belongsTo` y casts
- [x] `DatabaseSeeder` idempotente con 2 tiendas de tecnología (`tienda_norte` — Tienda Norte Tech con laptops, monitores, teclados, mouses e impresoras; `tienda_sur` — Tienda Sur Móvil con smartphones, tablets, audífonos, cargadores y smartwatches), usuarios, stock y pedidos de muestra
- [x] Verificado `php artisan migrate:fresh --seed` limpio y repetible

### Fase 3 — Seguridad: Autenticación (Capa 1) y Multitenant (Capa 2)
- [x] `App\Tenancy\TenantManager` registrado como singleton en `AppServiceProvider`
- [x] Trait `App\Models\Concerns\BelongsToTenant` con Global Scope por `tenant_id` y asignación automática en `creating`
- [x] Middleware `App\Http\Middleware\ResolveTenant` extrayendo el tenant del usuario autenticado vía Sanctum
- [x] Controlador `AuthController` con `POST /api/login`, `POST /api/logout` y `GET /api/me`
- [x] Respuestas JSON consistentes para errores `401`, `403`, `404` y `422`

### Fase 4 — Flujo transaccional, Máquina de estados e Inyección de Dependencias
- [x] Enum `App\Enums\OrderStatus` (`pendiente`, `pagado`, `procesando`, `enviado`, `cancelado`) con validación de transiciones permitidas
- [x] Servicio `App\Services\OrderService` inyectado por el Service Container
- [x] Creación de pedido dentro de `DB::transaction` con `lockForUpdate()` sobre productos y descuento de stock
- [x] Cambio de estado validado contra `OrderStatus`; cancelación restaura stock dentro de `DB::transaction`
- [x] Form Requests (`StoreOrderRequest`, `UpdateOrderStatusRequest`, `StoreProductRequest`) y API Resources (`OrderResource`, `ProductResource`)
- [x] Controladores RESTful (`ProductController`, `OrderController`) conectados en `routes/api.php`

### Fase 5 — Background Jobs y Colas
- [x] Job `App\Jobs\SendOrderNotificationJob` implementando `ShouldQueue`
- [x] Configuración `QUEUE_CONNECTION=database` usando la tabla `jobs` en PostgreSQL
- [x] Despacho del Job al confirmar la transacción (`afterCommit()`)
- [x] Servicio `queue` corriendo `php artisan queue:work` en Docker, registrando en log y actualizando `orders.notified_at`

### Fase 6 — Frontend SPA (React) y Pruebas
- [x] Cliente HTTP en `frontend/src/api/` enviando `Authorization: Bearer <token>` y JSON
- [x] Pantalla de Login con selector rápido de credenciales demo (`tienda_norte` / `tienda_sur`)
- [x] Vista de catálogo de productos con stock en vivo y formulario para agregar producto
- [x] Vista de creación de pedido con múltiples ítems y manejo claro de errores de validación/stock
- [x] Listado y detalle de pedidos con botones de transición de estado válidos e indicador de notificación asíncrona
- [x] Feature Tests en Laravel verificando: auth 401, aislamiento entre tenants, creación con descuento de stock, rollback por stock insuficiente, máquina de estados, devolución de stock al cancelar y despacho de Job
- [x] Prueba completa en vivo de `migrate:fresh --seed` y verificación extremo a extremo

### Fase 7 — Subdominios y Tienda Pública para Clientes *(registro público reemplazado por Super Admin en Fase 12)*
- [x] ~~Registro abierto de nuevas tiendas (`POST /api/register-tenant`)~~ *(reemplazado por aprovisionamiento exclusivo desde `POST /api/admin/tenants` en Fase 12)*
- [x] Middleware `ResolvePublicTenant` (`tenant.public`) aislando catálogo y pedidos públicos por slug/subdominio
- [x] Migración de `customer_email`, `payment_method`, `payment_reference` y soporte para pedidos públicos (`user_id` nullable)
- [x] Pago simulado en `OrderService` (tarjeta aprobada → `pagado` + referencia `PAY-*`, tarjeta terminada en `0000` → rechazo `422` sin descontar stock, contra entrega → `pendiente`)
- [x] Tienda pública React en `http://{slug}.localhost:5173` con carrito, pago simulado y seguimiento de pedidos por correo
- [x] Pruebas automatizadas (`StorefrontAndRegistrationTest.php`) cubriendo registro, pago aprobado/rechazado y aislamiento público

### Fase 8 — Cuentas de Cliente por Subdominio, RBAC y Endurecimiento de Seguridad
- [x] Migración agregando `users.role` (`owner` | `customer`), índice único compuesto `(tenant_id, email)` y `orders.customer_id` (FK)
- [x] Middleware `EnsureUserRole` (`role:owner` / `role:customer`) como Capa 3 de seguridad (RBAC)
- [x] Registro y autenticación de clientes aislada por subdominio (`POST /api/store/{slug}/register`, `POST /api/store/{slug}/login`, `GET /api/store/{slug}/me`, `POST /api/store/{slug}/logout`)
- [x] Validación estricta de pertenencia al tenant en login de dueño por subdominio y en rutas de cliente (`403` ante cruce de tiendas o roles)
- [x] Eliminación total de exposición de datos de terceros (`customers` removido de `GET /api/store/{slug}`), sin atajos demo ni accesos al panel del dueño desde la tienda pública
- [x] Pedidos de cliente asociados a `customer_id`: cada cliente solo ve sus propios pedidos en `GET /api/store/{slug}/my-orders`
- [x] Suite de pruebas de seguridad verificando RBAC (`403`), aislamiento entre clientes de la misma tienda, aislamiento entre tiendas y registro de mismo correo en distintos tenants

### Fase 9 — Imágenes de Productos y Almacenamiento Público
- [x] Migración agregando `products.image_path` (solo ruta relativa en PostgreSQL, nunca binarios)
- [x] Subida validada de imágenes (`JPG`, `PNG`, `WebP`, máx. 2 MB) vía `Storage::disk('public')` + soporte opcional de URL externa `http/https` + `php artisan storage:link` automático en `entrypoint.sh`
- [x] 10 imágenes locales de catálogo en `backend/public/images/products/` integradas en `DatabaseSeeder` (100% offline y reproducibles)
- [x] Selector de imagen con vista previa en el modal de producto, miniaturas en el catálogo del dueño y tarjetas visuales en la tienda pública React
- [x] Feature Tests validando subida real (`Storage::fake('public')`), URL externa y rechazo `422` de archivos o URLs no válidos

### Fase 10 — Dashboard Ejecutivo, Directorio de Clientes y Edición de Productos
- [x] Endpoint `PUT /api/products/{product}` con `UpdateProductRequest` para editar nombre, SKU, precio, stock e imagen (archivo o URL) con aislamiento por tenant
- [x] Endpoint `GET /api/customers` (`role:owner`) devolviendo los clientes registrados en el tenant activo con métricas de pedidos, gasto total y último pedido
- [x] Navegación completa en `Sidebar` (`Dashboard`, `Pedidos`, `Catálogo e Inventario`, `Clientes` y tarjeta de estado del sistema PostgreSQL + Queue Worker)
- [x] Vista `DashboardView` con KPIs del tenant, distribución por máquina de estados, alertas de stock bajo y últimos pedidos con estado de cola
- [x] Vista `CustomersView` con búsqueda por nombre o correo y métricas por cliente
- [x] Modal dual Crear/Editar producto en `CatalogView` con botón `Editar` por producto y vista previa de imagen actual
- [x] Feature Tests cubriendo edición de productos (incluyendo aislamiento `404` y RBAC `403`) y directorio aislado de clientes

### Fase 11 — Identidad y Logo por Tienda
- [x] Migración agregando `tenants.logo_path` (ruta relativa o URL `http/https`, opcional)
- [x] Subida opcional de logo (archivo o URL) durante el registro de tienda (`POST /api/register-tenant`) y actualización desde el panel del dueño (`PUT /api/tenant`)
- [x] Logos locales de fábrica para `Tienda Norte Tech` y `Tienda Sur Móvil` en `backend/public/images/logos/`
- [x] Renderizado automático del logo por subdominio en el navbar de la tienda pública, el sidebar y encabezado del panel administrativo
- [x] Feature Tests validando subida de logo al registrar, exposición pública en `/api/store/{slug}`, actualización vía `/api/tenant` y bloqueo RBAC `403` para clientes

### Fase 12 — Panel Super Admin (3 Roles), Suspensión de Tiendas y UI Profesional
- [x] Migración agregando `tenants.is_active` y bloqueo automático (`403`) en `ResolveTenant`, `ResolvePublicTenant` y `AuthController::login` cuando una tienda está suspendida
- [x] Rol `super_admin` (`tenant_id = null`) sembrado idempotentemente en `DatabaseSeeder` (solo si no existe ningún Super Admin previo) con endpoints exclusivos `/api/admin/tenants` (`GET`, `POST`, `PUT`, `PATCH /status`) protegidos por `role:super_admin`
- [x] Cierre del registro público de tiendas (`POST /api/register-tenant` removido) y pantalla dedicada `SuperAdminPage` + `CreateTenantModal` en el dominio central
- [x] Limpieza completa de textos técnicos de desarrollo en el frontend React para presentar una interfaz comercial realista
- [x] Feature Tests validando creación exclusiva por `super_admin`, bloqueo `403` a dueños/clientes y suspensión/reactivación de tiendas

### Fase 13 — Producción AWS EC2, HTTPS Automático, CI/CD, Correo y Pruebas Unitarias
- [x] Refactorización del frontend en `pages/`, `components/` por dominio, `constants/` y `utils/` con soporte de subdominio configurable (`VITE_BASE_DOMAIN` / `APP_BASE_DOMAIN`)
- [x] Stack de producción (`docker-compose.prod.yml`, `docker/backend/Dockerfile.prod`, `docker/caddy/Dockerfile.prod`, `docker/caddy/Caddyfile`) con Caddy On-Demand TLS validado en `/api/internal/caddy-check` y validaciones en español (`APP_LOCALE=es`)
- [x] Pipeline CI/CD en GitHub Actions (`.github/workflows/ci.yml` y `.github/workflows/deploy.yml`) ejecutando PHPUnit y build React antes del despliegue en AWS EC2
- [x] Envío real de correo mediante `App\Mail\OrderNotificationMail` desde `SendOrderNotificationJob` (driver `log` por defecto, SMTP configurable por entorno) verificado con `Mail::fake()`
- [x] Pruebas unitarias en `backend/tests/Unit/` (`OrderStatusTest` y `OrderServiceTest`) e idempotencia verificada del Super Admin en `DatabaseSeederTest`

### Fase 14 — Diseño Responsivo, Navegación Inferior Móvil y Layout Compartido
- [x] Layout responsivo reutilizable `AppShell` (`frontend/src/components/layout/AppShell.jsx`) con barra de búsqueda adaptable, `Sidebar` en escritorio (`>= lg`) y hoja inferior de cuenta/tienda en móvil/tablet (`< lg`)
- [x] Barra de navegación inferior móvil reutilizable `BottomNav` (`frontend/src/components/layout/BottomNav.jsx`) integrada en Tienda Pública (`Inicio`, `Carrito`, `Pedidos`, `Cuenta`), Panel del Dueño (`Inicio`, `Pedidos`, `Catálogo`, `Clientes`, `Tienda`) y Consola Super Admin (`Resumen`, `Tiendas`, `Nueva`, `Cuenta`)
- [x] Navegación lateral unificada en `Sidebar` (`frontend/src/components/layout/Sidebar.jsx`) compartida entre el Panel del Dueño (`TenantContextCard`) y la Consola Super Admin sin duplicación de estructura
- [x] Tienda Pública optimizada para móvil con `StorefrontHeader` compacto en una sola fila, `ProductCard` en grilla de 2 columnas (`aspect-[4/3]` y badges sutiles), vista dedicada de carrito/cuenta (`CustomerAccountView`), encuadre `object-contain` para logos y modales con `max-h-[92vh]` y scroll interno
