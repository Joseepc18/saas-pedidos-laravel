<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Storefront\CustomerRegisterRequest;
use App\Models\User;
use App\Tenancy\TenantManager;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class StorefrontAuthController extends Controller
{
    public function register(CustomerRegisterRequest $request, TenantManager $tenantManager): JsonResponse
    {
        $tenant = $tenantManager->tenant();
        $data = $request->validated();

        $customer = User::create([
            'tenant_id' => $tenant->id,
            'role' => 'customer',
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => Hash::make($data['password']),
        ]);

        $token = $customer->createToken('storefront-token')->plainTextToken;

        return response()->json([
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => [
                'id' => $customer->id,
                'name' => $customer->name,
                'email' => $customer->email,
                'role' => $customer->role,
            ],
            'tenant' => [
                'id' => $tenant->id,
                'name' => $tenant->name,
                'slug' => $tenant->slug,
            ],
        ], 201);
    }

    public function login(LoginRequest $request, TenantManager $tenantManager): JsonResponse
    {
        $tenant = $tenantManager->tenant();
        $credentials = $request->validated();

        $customer = User::query()
            ->where('tenant_id', $tenant->id)
            ->where('role', 'customer')
            ->where('email', strtolower(trim($credentials['email'])))
            ->first();

        if (! $customer || ! Hash::check($credentials['password'], $customer->password)) {
            return response()->json([
                'message' => 'Credenciales inválidas para esta tienda.',
            ], 401);
        }

        $token = $customer->createToken('storefront-token')->plainTextToken;

        return response()->json([
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => [
                'id' => $customer->id,
                'name' => $customer->name,
                'email' => $customer->email,
                'role' => $customer->role,
            ],
            'tenant' => [
                'id' => $tenant->id,
                'name' => $tenant->name,
                'slug' => $tenant->slug,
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
