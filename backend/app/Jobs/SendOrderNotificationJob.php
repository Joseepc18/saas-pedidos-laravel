<?php

namespace App\Jobs;

use App\Models\Order;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

class SendOrderNotificationJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public function __construct(
        public readonly int $orderId,
        public readonly string $event,
    ) {}

    public function handle(): void
    {
        $order = Order::withoutGlobalScope('tenant')
            ->with(['tenant', 'items.product'])
            ->find($this->orderId);

        if (! $order) {
            return;
        }

        $order->forceFill([
            'notified_at' => now(),
        ])->save();

        Log::info('Notificación de pedido procesada en cola', [
            'event' => $this->event,
            'tenant' => $order->tenant?->slug,
            'order_id' => $order->id,
            'customer_name' => $order->customer_name,
            'customer_email' => $order->customer_email,
            'status' => $order->status->value,
            'payment_method' => $order->payment_method,
            'payment_reference' => $order->payment_reference,
            'total' => (float) $order->total,
            'items_count' => $order->items->count(),
            'notified_at' => $order->notified_at?->toIso8601String(),
        ]);
    }
}
