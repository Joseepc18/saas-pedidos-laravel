<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Storefront\StorefrontOrderRequest;
use App\Http\Resources\OrderResource;
use App\Http\Resources\ProductResource;
use App\Models\Order;
use App\Models\Product;
use App\Services\OrderService;
use App\Tenancy\TenantManager;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class StorefrontController extends Controller
{
    public function __construct(
        private readonly OrderService $orderService,
    ) {}

    public function show(TenantManager $tenantManager): JsonResponse
    {
        $tenant = $tenantManager->tenant();

        $products = Product::query()
            ->orderBy('name')
            ->get();

        $customers = Order::query()
            ->whereNotNull('customer_email')
            ->select('customer_name', 'customer_email')
            ->distinct()
            ->orderBy('customer_name')
            ->limit(10)
            ->get()
            ->map(fn ($row) => [
                'name' => $row->customer_name,
                'email' => $row->customer_email,
            ])
            ->values();

        return response()->json([
            'tenant' => [
                'id' => $tenant->id,
                'name' => $tenant->name,
                'slug' => $tenant->slug,
            ],
            'products' => ProductResource::collection($products),
            'customers' => $customers,
        ]);
    }

    public function placeOrder(StorefrontOrderRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $order = $this->orderService->createOrder(
            user: null,
            customerName: $validated['customer_name'],
            items: $validated['items'],
            customerEmail: strtolower(trim($validated['customer_email'])),
            paymentMethod: $validated['payment_method'],
            cardNumber: $validated['card_number'] ?? null,
        );

        return (new OrderResource($order))
            ->response()
            ->setStatusCode(201);
    }

    public function trackOrders(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        $orders = Order::query()
            ->with(['items.product'])
            ->where('customer_email', strtolower(trim($validated['email'])))
            ->latest()
            ->get();

        return OrderResource::collection($orders);
    }
}
