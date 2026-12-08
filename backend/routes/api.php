<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PlatformTenantController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\StorefrontAuthController;
use App\Http\Controllers\Api\StorefrontController;
use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

Route::get('/health', function () {
    try {
        DB::connection()->getPdo();
        $database = DB::connection()->getDriverName().' (conectado)';
        $statusCode = 200;
    } catch (\Throwable) {
        $database = 'desconectado';
        $statusCode = 503;
    }

    return response()->json([
        'status' => $statusCode === 200 ? 'ok' : 'degraded',
        'app' => config('app.name'),
        'database' => $database,
    ], $statusCode);
});

// Validación interna para emisión automática de certificados HTTPS (Caddy On-Demand TLS)
Route::get('/internal/caddy-check', function (Request $request) {
    $domain = strtolower(trim((string) $request->query('domain', '')));
    $baseDomain = strtolower(trim((string) config('app.base_domain', '')));

    if ($domain === '' || $baseDomain === '') {
        return response('Forbidden', 403);
    }

    if ($domain === $baseDomain) {
        return response('OK', 200);
    }

    $suffix = '.'.$baseDomain;
    if (! str_ends_with($domain, $suffix)) {
        return response('Forbidden', 403);
    }

    $slug = substr($domain, 0, -strlen($suffix));
    if ($slug === '' || str_contains($slug, '.')) {
        return response('Forbidden', 403);
    }

    return Tenant::where('slug', $slug)->exists()
        ? response('OK', 200)
        : response('Not Found', 404);
});

// Autenticación de administradores de plataforma (super_admin) y dueños de tienda (owner)
Route::post('/login', [AuthController::class, 'login']);

// Tienda pública por subdominio / slug para clientes finales
Route::prefix('/store/{slug}')->middleware('tenant.public')->group(function () {
    Route::get('/', [StorefrontController::class, 'show']);
    Route::post('/register', [StorefrontAuthController::class, 'register']);
    Route::post('/login', [StorefrontAuthController::class, 'login']);

    Route::middleware(['auth:sanctum', 'role:customer'])->group(function () {
        Route::get('/me', [StorefrontAuthController::class, 'me']);
        Route::post('/logout', [StorefrontAuthController::class, 'logout']);
        Route::post('/orders', [StorefrontController::class, 'placeOrder']);
        Route::get('/my-orders', [StorefrontController::class, 'myOrders']);
    });
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/session', [AuthController::class, 'session']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // Panel de plataforma exclusivo para Super Administrador (RBAC: super_admin)
    Route::prefix('/admin')->middleware('role:super_admin')->group(function () {
        Route::get('/tenants', [PlatformTenantController::class, 'index']);
        Route::post('/tenants', [PlatformTenantController::class, 'store']);
        Route::put('/tenants/{tenant}', [PlatformTenantController::class, 'update']);
        Route::patch('/tenants/{tenant}/status', [PlatformTenantController::class, 'updateStatus']);
    });

    // Panel administrativo exclusivo para dueños de tienda (RBAC: owner)
    Route::middleware(['tenant', 'role:owner'])->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::put('/tenant', [AuthController::class, 'updateTenant']);

        Route::get('/products', [ProductController::class, 'index']);
        Route::post('/products', [ProductController::class, 'store']);
        Route::put('/products/{product}', [ProductController::class, 'update']);

        Route::get('/customers', [CustomerController::class, 'index']);

        Route::get('/orders', [OrderController::class, 'index']);
        Route::post('/orders', [OrderController::class, 'store']);
        Route::get('/orders/{order}', [OrderController::class, 'show']);
        Route::put('/orders/{order}/status', [OrderController::class, 'updateStatus']);
    });
});
