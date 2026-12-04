<?php

namespace App\Http\Middleware;

use App\Tenancy\TenantManager;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ResolveTenant
{
    public function __construct(
        private readonly TenantManager $tenantManager,
    ) {}

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        $tenant = $user?->tenant;

        if (! $tenant) {
            return response()->json([
                'message' => 'El usuario autenticado no tiene una tienda (tenant) asociada.',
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
