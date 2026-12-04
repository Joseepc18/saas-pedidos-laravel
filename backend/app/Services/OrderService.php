<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Jobs\SendOrderNotificationJob;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class OrderService
{
    /**
     * @param  array<int, array{product_id: int, quantity: int}>  $items
     */
    public function createOrder(
        ?User $user,
        string $customerName,
        array $items,
        ?string $customerEmail = null,
        string $paymentMethod = 'contra_entrega',
        ?string $cardNumber = null,
        ?User $customer = null,
    ): Order {
        $initialStatus = OrderStatus::Pendiente;
        $paymentReference = null;

        if ($paymentMethod === 'tarjeta_simulada') {
            $digits = preg_replace('/\D+/', '', (string) $cardNumber);

            if (strlen($digits) < 12) {
                throw ValidationException::withMessages([
                    'card_number' => ['Ingresa un número de tarjeta simulada válido (mínimo 12 dígitos).'],
                ]);
            }

            if (str_ends_with($digits, '0000')) {
                throw ValidationException::withMessages([
                    'card_number' => ['Pago simulado rechazado por la pasarela (tarjeta terminada en 0000). No se descontó stock.'],
                ]);
            }

            $initialStatus = OrderStatus::Pagado;
            $paymentReference = 'PAY-'.strtoupper(Str::random(8));
        }

        $quantitiesByProduct = [];
        foreach ($items as $item) {
            $productId = (int) $item['product_id'];
            $quantity = (int) $item['quantity'];
            $quantitiesByProduct[$productId] = ($quantitiesByProduct[$productId] ?? 0) + $quantity;
        }

        ksort($quantitiesByProduct);
        $productIds = array_keys($quantitiesByProduct);

        return DB::transaction(function () use (
            $user,
            $customer,
            $customerName,
            $customerEmail,
            $paymentMethod,
            $paymentReference,
            $initialStatus,
            $productIds,
            $quantitiesByProduct,
        ): Order {
            $products = Product::query()
                ->whereIn('id', $productIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $orderItemsPayload = [];
            $total = 0.0;

            foreach ($quantitiesByProduct as $productId => $quantity) {
                $product = $products->get($productId);

                if (! $product) {
                    throw ValidationException::withMessages([
                        'items' => ["El producto #{$productId} no existe en el catálogo de esta tienda."],
                    ]);
                }

                if ($product->stock < $quantity) {
                    throw ValidationException::withMessages([
                        'items' => [
                            "Stock insuficiente para {$product->name}. Disponible: {$product->stock}, solicitado: {$quantity}.",
                        ],
                    ]);
                }

                $unitPrice = (float) $product->price;
                $subtotal = round($unitPrice * $quantity, 2);
                $total = round($total + $subtotal, 2);

                $orderItemsPayload[] = [
                    'product_id' => $product->id,
                    'quantity' => $quantity,
                    'unit_price' => $unitPrice,
                    'subtotal' => $subtotal,
                ];
            }

            $order = Order::create([
                'user_id' => $user?->id,
                'customer_id' => $customer?->id,
                'customer_name' => $customerName,
                'customer_email' => $customerEmail,
                'status' => $initialStatus,
                'payment_method' => $paymentMethod,
                'payment_reference' => $paymentReference,
                'total' => $total,
            ]);

            $order->items()->createMany($orderItemsPayload);

            foreach ($quantitiesByProduct as $productId => $quantity) {
                $products->get($productId)->decrement('stock', $quantity);
            }

            $event = $initialStatus === OrderStatus::Pagado ? 'order.paid' : 'order.created';
            SendOrderNotificationJob::dispatch($order->id, $event)->afterCommit();

            return $order->load(['items.product', 'user']);
        });
    }

    public function transitionStatus(Order $order, OrderStatus $nextStatus): Order
    {
        return DB::transaction(function () use ($order, $nextStatus): Order {
            $lockedOrder = Order::query()
                ->with('items')
                ->whereKey($order->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (! $lockedOrder->status->canTransitionTo($nextStatus)) {
                $allowed = implode(', ', $lockedOrder->status->allowedTransitionValues()) ?: 'ninguna (estado final)';

                throw ValidationException::withMessages([
                    'status' => [
                        "Transición no permitida de '{$lockedOrder->status->value}' a '{$nextStatus->value}'. Transiciones válidas: {$allowed}.",
                    ],
                ]);
            }

            if ($nextStatus === OrderStatus::Cancelado) {
                $productIds = $lockedOrder->items
                    ->pluck('product_id')
                    ->unique()
                    ->sort()
                    ->values()
                    ->all();

                $products = Product::query()
                    ->whereIn('id', $productIds)
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id');

                foreach ($lockedOrder->items as $item) {
                    if ($product = $products->get($item->product_id)) {
                        $product->increment('stock', $item->quantity);
                    }
                }
            }

            $lockedOrder->update(['status' => $nextStatus]);

            SendOrderNotificationJob::dispatch(
                $lockedOrder->id,
                "order.status.{$nextStatus->value}",
            )->afterCommit();

            return $lockedOrder->load(['items.product', 'user']);
        });
    }
}
