<?php

namespace App\Jobs;

use App\Mail\OrderNotificationMail;
use App\Models\Order;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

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
            ->with([
                'tenant',
                'items.product' => fn ($query) => $query->withoutGlobalScope('tenant'),
            ])
            ->find($this->orderId);

        if (! $order) {
            return;
        }

        $recipient = $order->customer_email
            ?: $order->tenant?->users()->where('role', 'owner')->value('email');

        if ($recipient) {
            Mail::to($recipient)->send(new OrderNotificationMail($order, $this->event));
        }

        $order->forceFill([
            'notified_at' => now(),
        ])->save();

        Log::info('Notificación de pedido procesada en cola', [
            'event' => $this->event,
            'tenant' => $order->tenant?->slug,
            'order_id' => $order->id,
            'recipient' => $recipient,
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
