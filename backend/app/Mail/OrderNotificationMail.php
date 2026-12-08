<?php

namespace App\Mail;

use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OrderNotificationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly Order $order,
        public readonly string $event,
    ) {}

    public function envelope(): Envelope
    {
        $storeName = $this->order->tenant?->name ?? 'TechOrders';
        $code = str_pad((string) $this->order->id, 4, '0', STR_PAD_LEFT);

        $subject = match ($this->event) {
            'order.paid' => "[{$storeName}] Pago confirmado — Pedido #{$code}",
            'order.created' => "[{$storeName}] Pedido recibido — Pedido #{$code}",
            default => "[{$storeName}] Actualización de pedido #{$code} ({$this->order->status->value})",
        };

        return new Envelope(
            subject: $subject,
        );
    }

    public function content(): Content
    {
        return new Content(
            text: 'emails.order-notification',
        );
    }
}
