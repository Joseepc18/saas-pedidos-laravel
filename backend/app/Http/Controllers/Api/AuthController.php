<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Tenant\UpdateTenantRequest;
use App\Models\Order;
use App\Models\Product;
use App\Models\Tenant;
use App\Models\User;
use App\Tenancy\TenantManager;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

class AuthController extends Controller
{
    public function login(LoginRequest $request): JsonResponse
    {
        $credentials = $request->validated();
        $email = strtolower(trim($credentials['email']));
        $slug = isset($credentials['slug']) ? strtolower(trim($credentials['slug'])) : null;

        $targetTenant = null;
        if ($slug) {
            $targetTenant = Tenant::where('slug', $slug)->first();
            if (! $targetTenant) {
                return response()->json([
                    'message' => "La tienda '{$slug}' no existe.",
                ], 404);
            }

            if (! $targetTenant->is_active) {
                return response()->json([
                    'message' => "La tienda '{$targetTenant->name}' se encuentra suspendida.",
                ], 403);
            }
        }

        $allowedRoles = $slug ? ['owner'] : ['super_admin', 'owner'];

        $user = User::with('tenant')
            ->where('email', $email)
            ->whereIn('role', $allowedRoles)
            ->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            return response()->json([
                'message' => 'Credenciales inválidas.',
            ], 401);
        }

        if ($user->isSuperAdmin()) {
            $token = $user->createToken('super-admin-token')->plainTextToken;

            return response()->json([
                'token' => $token,
                'token_type' => 'Bearer',
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role,
                ],
                'tenant' => null,
            ]);
        }

        if (! $user->tenant) {
            return response()->json([
                'message' => 'El usuario no tiene una tienda asociada.',
            ], 403);
        }

        if (! $user->tenant->is_active) {
            return response()->json([
                'message' => "La tienda '{$user->tenant->name}' se encuentra suspendida. Contacta al administrador.",
            ], 403);
        }

        if ($targetTenant && (int) $user->tenant_id !== (int) $targetTenant->id) {
            return response()->json([
                'message' => "Esta cuenta no pertenece a la tienda '{$targetTenant->name}'.",
            ], 403);
        }

        $token = $user->createToken('owner-token')->plainTextToken;

        return response()->json([
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
            ],
            'tenant' => $user->tenant->toPublicArray(),
        ]);
    }

    public function session(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->isSuperAdmin()) {
            return response()->json([
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role,
                ],
                'tenant' => null,
            ]);
        }

        if (! $user->isOwner() || ! $user->tenant) {
            return response()->json([
                'message' => 'Acceso denegado. No tienes permisos para esta sección.',
            ], 403);
        }

        if (! $user->tenant->is_active) {
            return response()->json([
                'message' => 'Esta tienda se encuentra suspendida. Contacta al administrador.',
            ], 403);
        }

        return response()->json([
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
            ],
            'tenant' => $user->tenant->toPublicArray(),
        ]);
    }

    public function me(Request $request, TenantManager $tenantManager): JsonResponse
    {
        $user = $request->user();
        $tenant = $tenantManager->tenant();

        return response()->json([
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
            ],
            'tenant' => $tenant->toPublicArray(),
            'summary' => [
                'products_count' => Product::count(),
                'orders_count' => Order::count(),
            ],
        ]);
    }

    public function updateTenant(UpdateTenantRequest $request, TenantManager $tenantManager): JsonResponse
    {
        $tenant = $tenantManager->tenant();
        $data = $request->validated();
        $updates = [
            'name' => trim($data['name']),
        ];

        $deleteOldLocalLogo = function () use ($tenant): void {
            if ($tenant->logo_path && str_starts_with($tenant->logo_path, '/storage/')) {
                Storage::disk('public')->delete(str_replace('/storage/', '', $tenant->logo_path));
            }
        };

        if ($request->hasFile('logo')) {
            $deleteOldLocalLogo();
            $stored = $request->file('logo')->store('logos', 'public');
            $updates['logo_path'] = '/storage/'.$stored;
        } elseif (! empty($data['logo_url'])) {
            $deleteOldLocalLogo();
            $updates['logo_path'] = trim((string) $data['logo_url']);
        } elseif (! empty($data['remove_logo'])) {
            $deleteOldLocalLogo();
            $updates['logo_path'] = null;
        }

        $tenant->update($updates);

        return response()->json([
            'tenant' => $tenant->fresh()->toPublicArray(),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Sesión cerrada correctamente.',
        ]);
    }
}
