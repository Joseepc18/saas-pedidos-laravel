<?php

namespace App\Http\Controllers\Api;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateTenantStatusRequest;
use App\Http\Requests\Auth\RegisterTenantRequest;
use App\Http\Requests\Tenant\UpdateTenantRequest;
use App\Models\Order;
use App\Models\Product;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

class PlatformTenantController extends Controller
{
    public function index(): JsonResponse
    {
        $tenants = Tenant::query()
            ->with(['users' => function ($query) {
                $query->where('role', 'owner')->orderBy('id');
            }])
            ->latest()
            ->get();

        $productCounts = Product::withoutGlobalScope('tenant')
            ->selectRaw('tenant_id, COUNT(*) as cnt')
            ->groupBy('tenant_id')
            ->pluck('cnt', 'tenant_id');

        $customerCounts = User::query()
            ->where('role', 'customer')
            ->selectRaw('tenant_id, COUNT(*) as cnt')
            ->groupBy('tenant_id')
            ->pluck('cnt', 'tenant_id');

        $orderStats = Order::withoutGlobalScope('tenant')
            ->selectRaw("tenant_id, COUNT(*) as orders_count, COALESCE(SUM(CASE WHEN status != ? THEN total ELSE 0 END), 0) as revenue", [OrderStatus::Cancelado->value])
            ->groupBy('tenant_id')
            ->get()
            ->keyBy('tenant_id');

        $rows = $tenants->map(function (Tenant $tenant) use ($productCounts, $customerCounts, $orderStats): array {
            return $this->formatTenantRow(
                $tenant,
                (int) ($productCounts[$tenant->id] ?? 0),
                (int) ($customerCounts[$tenant->id] ?? 0),
                (int) ($orderStats->get($tenant->id)?->orders_count ?? 0),
                round((float) ($orderStats->get($tenant->id)?->revenue ?? 0), 2),
            );
        })->values();

        $recentOrders = Order::withoutGlobalScope('tenant')
            ->with('tenant:id,name,slug')
            ->latest()
            ->limit(8)
            ->get()
            ->map(static fn (Order $order): array => [
                'id' => $order->id,
                'tenant_id' => $order->tenant_id,
                'tenant_name' => $order->tenant?->name,
                'tenant_slug' => $order->tenant?->slug,
                'customer_name' => $order->customer_name,
                'status' => $order->status->value,
                'payment_method' => $order->payment_method,
                'total' => round((float) $order->total, 2),
                'created_at' => $order->created_at?->toIso8601String(),
            ])
            ->values();

        return response()->json([
            'summary' => [
                'total_tenants' => $rows->count(),
                'active_tenants' => $rows->where('is_active', true)->count(),
                'suspended_tenants' => $rows->where('is_active', false)->count(),
                'total_products' => $rows->sum('products_count'),
                'total_orders' => $rows->sum('orders_count'),
                'total_customers' => $rows->sum('customers_count'),
                'total_revenue' => round((float) $rows->sum('revenue'), 2),
            ],
            'data' => $rows,
            'recent_orders' => $recentOrders,
        ]);
    }

    public function store(RegisterTenantRequest $request): JsonResponse
    {
        $data = $request->validated();
        $logoPath = null;

        if ($request->hasFile('logo')) {
            $stored = $request->file('logo')->store('logos', 'public');
            $logoPath = '/storage/'.$stored;
        } elseif (! empty($data['logo_url'])) {
            $logoPath = trim((string) $data['logo_url']);
        }

        [$tenant] = DB::transaction(function () use ($data, $logoPath): array {
            $tenant = Tenant::create([
                'name' => trim($data['store_name']),
                'slug' => $data['slug'],
                'logo_path' => $logoPath,
                'is_active' => true,
            ]);

            $owner = User::create([
                'tenant_id' => $tenant->id,
                'role' => 'owner',
                'name' => trim($data['name']),
                'email' => $data['email'],
                'password' => Hash::make($data['password']),
            ]);

            return [$tenant, $owner];
        });

        $tenant->load(['users' => fn ($q) => $q->where('role', 'owner')->orderBy('id')]);

        return response()->json([
            'data' => $this->formatTenantRow($tenant, 0, 0, 0, 0.0),
        ], 201);
    }

    public function update(UpdateTenantRequest $request, Tenant $tenant): JsonResponse
    {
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
        $fresh = $tenant->fresh();
        $fresh->load(['users' => fn ($q) => $q->where('role', 'owner')->orderBy('id')]);

        return response()->json([
            'data' => $this->loadMetricsAndFormat($fresh),
        ]);
    }

    public function updateStatus(UpdateTenantStatusRequest $request, Tenant $tenant): JsonResponse
    {
        $tenant->update([
            'is_active' => (bool) $request->validated('is_active'),
        ]);

        $fresh = $tenant->fresh();
        $fresh->load(['users' => fn ($q) => $q->where('role', 'owner')->orderBy('id')]);

        return response()->json([
            'data' => $this->loadMetricsAndFormat($fresh),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function loadMetricsAndFormat(Tenant $tenant): array
    {
        $productsCount = Product::withoutGlobalScope('tenant')
            ->where('tenant_id', $tenant->id)
            ->count();

        $customersCount = User::query()
            ->where('tenant_id', $tenant->id)
            ->where('role', 'customer')
            ->count();

        $ordersCount = Order::withoutGlobalScope('tenant')
            ->where('tenant_id', $tenant->id)
            ->count();

        $revenue = (float) Order::withoutGlobalScope('tenant')
            ->where('tenant_id', $tenant->id)
            ->where('status', '!=', OrderStatus::Cancelado->value)
            ->sum('total');

        return $this->formatTenantRow(
            $tenant,
            $productsCount,
            $customersCount,
            $ordersCount,
            round($revenue, 2),
        );
    }

    /**
     * @return array<string, mixed>
     */
    private function formatTenantRow(
        Tenant $tenant,
        int $productsCount,
        int $customersCount,
        int $ordersCount,
        float $revenue,
    ): array {
        $owner = $tenant->users->first();

        return [
            'id' => $tenant->id,
            'name' => $tenant->name,
            'slug' => $tenant->slug,
            'logo_url' => $tenant->logoUrl(),
            'is_active' => (bool) ($tenant->is_active ?? true),
            'owner' => $owner ? [
                'id' => $owner->id,
                'name' => $owner->name,
                'email' => $owner->email,
            ] : null,
            'products_count' => $productsCount,
            'orders_count' => $ordersCount,
            'customers_count' => $customersCount,
            'revenue' => $revenue,
            'created_at' => $tenant->created_at?->toIso8601String(),
        ];
    }
}
