Hola {{ $order->customer_name }},

Te confirmamos una actualización en tu pedido #{{ str_pad((string) $order->id, 4, '0', STR_PAD_LEFT) }} en {{ $order->tenant?->name ?? 'TechOrders' }}.

Estado actual: {{ ucfirst($order->status->value) }}
Evento: {{ $event }}
Método de pago: {{ $order->payment_method === 'tarjeta_simulada' ? 'Tarjeta' : 'Contra entrega' }}
@if ($order->payment_reference)
Referencia de pago: {{ $order->payment_reference }}
@endif

Detalle de productos:
@foreach ($order->items as $item)
- {{ $item->product?->name ?? "Producto #{$item->product_id}" }} x{{ $item->quantity }} — ${{ number_format((float) $item->subtotal, 2) }}
@endforeach

Total: ${{ number_format((float) $order->total, 2) }}

Gracias por tu compra.
{{ $order->tenant?->name ?? 'TechOrders' }}
