<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterTenantRequest;
use App\Models\Order;
use App\Models\Product;
use App\Models\Tenant;
use App\Models\User;
use App\Tenancy\TenantManager;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function registerTenant(RegisterTenantRequest $request): JsonResponse
    {
        $data = $request->validated();

        [$tenant, $user] = DB::transaction(function () use ($data): array {
            $tenant = Tenant::create([
                'name' => $data['store_name'],
                'slug' => $data['slug'],
            ]);

            $user = User::create([
                'tenant_id' => $tenant->id,
                'role' => 'owner',
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => Hash::make($data['password']),
            ]);

            return [$tenant, $user];
        });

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
            'tenant' => [
                'id' => $tenant->id,
                'name' => $tenant->name,
                'slug' => $tenant->slug,
            ],
        ], 201);
    }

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
        }

        $user = User::with('tenant')
            ->where('email', $email)
            ->where('role', 'owner')
            ->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            return response()->json([
                'message' => 'Credenciales inválidas.',
            ], 401);
        }

        if (! $user->tenant) {
            return response()->json([
                'message' => 'El usuario no tiene una tienda (tenant) asociada.',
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
            'tenant' => [
                'id' => $user->tenant->id,
                'name' => $user->tenant->name,
                'slug' => $user->tenant->slug,
            ],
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
            'tenant' => [
                'id' => $tenant->id,
                'name' => $tenant->name,
                'slug' => $tenant->slug,
            ],
            'summary' => [
                'products_count' => Product::count(),
                'orders_count' => Order::count(),
            ],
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
