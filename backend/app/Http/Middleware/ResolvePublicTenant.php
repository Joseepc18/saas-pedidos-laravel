<?php

namespace App\Http\Middleware;

use App\Models\Tenant;
use App\Tenancy\TenantManager;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ResolvePublicTenant
{
    public function __construct(
        private readonly TenantManager $tenantManager,
    ) {}

    public function handle(Request $request, Closure $next): Response
    {
        $slug = strtolower(trim((string) ($request->route('slug') ?: $request->header('X-Tenant-Slug', ''))));

        if ($slug === '') {
            return response()->json([
                'message' => 'Debe especificar el subdominio (slug) de la tienda.',
            ], 404);
        }

        $tenant = Tenant::where('slug', $slug)->first();

        if (! $tenant) {
            return response()->json([
                'message' => "La tienda '{$slug}' no existe.",
            ], 404);
        }

        if (! $tenant->is_active) {
            return response()->json([
                'message' => "La tienda '{$tenant->name}' no está disponible temporalmente.",
            ], 403);
        }

        $this->tenantManager->setTenant($tenant);

        try {
            return $next($request);
        } finally {
            $this->tenantManager->clear();
        }
    }
}
