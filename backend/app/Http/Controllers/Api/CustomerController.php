<?php

namespace App\Http\Controllers\Api;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Tenancy\TenantManager;
use Illuminate\Http\JsonResponse;

class CustomerController extends Controller
{
    public function index(TenantManager $tenantManager): JsonResponse
    {
        $tenantId = $tenantManager->id();

        $customers = User::query()
            ->where('tenant_id', $tenantId)
            ->where('role', 'customer')
            ->with(['customerOrders' => function ($query) use ($tenantId) {
                $query->where('tenant_id', $tenantId)->latest();
            }])
            ->orderBy('name')
            ->get()
            ->map(function (User $customer): array {
                $orders = $customer->customerOrders;
                $totalSpent = $orders
                    ->filter(fn ($o) => $o->status !== OrderStatus::Cancelado)
                    ->sum(fn ($o) => (float) $o->total);

                return [
                    'id' => $customer->id,
                    'name' => $customer->name,
                    'email' => $customer->email,
                    'orders_count' => $orders->count(),
                    'total_spent' => round((float) $totalSpent, 2),
                    'last_order_at' => $orders->first()?->created_at?->toIso8601String(),
                    'created_at' => $customer->created_at?->toIso8601String(),
                ];
            })
            ->values();

        return response()->json([
            'data' => $customers,
        ]);
    }
}
