<?php

namespace App\Http\Controllers\Api;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Order\StoreOrderRequest;
use App\Http\Requests\Order\UpdateOrderStatusRequest;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class OrderController extends Controller
{
    public function __construct(
        private readonly OrderService $orderService,
    ) {}

    public function index(): AnonymousResourceCollection
    {
        $orders = Order::query()
            ->with(['items.product', 'user'])
            ->latest()
            ->get();

        return OrderResource::collection($orders);
    }

    public function store(StoreOrderRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $order = $this->orderService->createOrder(
            user: $request->user(),
            customerName: $validated['customer_name'],
            items: $validated['items'],
        );

        return (new OrderResource($order))
            ->response()
            ->setStatusCode(201);
    }

    public function show(int $order): OrderResource
    {
        $found = Order::query()
            ->with(['items.product', 'user'])
            ->findOrFail($order);

        return new OrderResource($found);
    }

    public function updateStatus(UpdateOrderStatusRequest $request, int $order): OrderResource
    {
        $found = Order::query()->findOrFail($order);
        $nextStatus = OrderStatus::from($request->validated('status'));

        $updated = $this->orderService->transitionStatus($found, $nextStatus);

        return new OrderResource($updated);
    }
}
