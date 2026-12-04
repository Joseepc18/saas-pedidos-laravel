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

        return response()->json([
            'tenant' => [
                'id' => $tenant->id,
                'name' => $tenant->name,
                'slug' => $tenant->slug,
            ],
            'products' => ProductResource::collection($products),
        ]);
    }

    public function placeOrder(StorefrontOrderRequest $request): JsonResponse
    {
        $customer = $request->user();
        $validated = $request->validated();

        $order = $this->orderService->createOrder(
            user: null,
            customerName: $customer->name,
            items: $validated['items'],
            customerEmail: $customer->email,
            paymentMethod: $validated['payment_method'],
            cardNumber: $validated['card_number'] ?? null,
            customer: $customer,
        );

        return (new OrderResource($order))
            ->response()
            ->setStatusCode(201);
    }

    public function myOrders(Request $request): AnonymousResourceCollection
    {
        $orders = Order::query()
            ->with(['items.product'])
            ->where('customer_id', $request->user()->id)
            ->latest()
            ->get();

        return OrderResource::collection($orders);
    }
}
