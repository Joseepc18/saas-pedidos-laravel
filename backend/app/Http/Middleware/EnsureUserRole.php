<?php

namespace App\Http\Middleware;

use App\Tenancy\TenantManager;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserRole
{
    public function __construct(
        private readonly TenantManager $tenantManager,
    ) {}

    public function handle(Request $request, Closure $next, string $role): Response
    {
        $user = $request->user();

        if (! $user || $user->role !== $role) {
            return response()->json([
                'message' => 'Acceso denegado. No tienes permisos para esta sección.',
            ], 403);
        }

        $activeTenantId = $this->tenantManager->id();
        if ($activeTenantId !== null && (int) $user->tenant_id !== $activeTenantId) {
            return response()->json([
                'message' => 'Acceso denegado. Esta cuenta pertenece a otra tienda.',
            ], 403);
        }

        return $next($request);
    }
}
