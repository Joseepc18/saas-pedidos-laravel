<?php

namespace Tests\Unit;

use App\Enums\OrderStatus;
use PHPUnit\Framework\TestCase;

class OrderStatusTest extends TestCase
{
    public function test_values_returns_all_five_order_states(): void
    {
        $this->assertSame(
            ['pendiente', 'pagado', 'procesando', 'enviado', 'cancelado'],
            OrderStatus::values(),
        );
    }

    public function test_pendiente_allows_only_pagado_and_cancelado(): void
    {
        $this->assertSame(
            ['pagado', 'cancelado'],
            OrderStatus::Pendiente->allowedTransitionValues(),
        );

        $this->assertTrue(OrderStatus::Pendiente->canTransitionTo(OrderStatus::Pagado));
        $this->assertTrue(OrderStatus::Pendiente->canTransitionTo(OrderStatus::Cancelado));
        $this->assertFalse(OrderStatus::Pendiente->canTransitionTo(OrderStatus::Procesando));
        $this->assertFalse(OrderStatus::Pendiente->canTransitionTo(OrderStatus::Enviado));
        $this->assertFalse(OrderStatus::Pendiente->canTransitionTo(OrderStatus::Pendiente));
    }

    public function test_pagado_allows_only_procesando_and_cancelado(): void
    {
        $this->assertSame(
            ['procesando', 'cancelado'],
            OrderStatus::Pagado->allowedTransitionValues(),
        );

        $this->assertTrue(OrderStatus::Pagado->canTransitionTo(OrderStatus::Procesando));
        $this->assertTrue(OrderStatus::Pagado->canTransitionTo(OrderStatus::Cancelado));
        $this->assertFalse(OrderStatus::Pagado->canTransitionTo(OrderStatus::Pendiente));
        $this->assertFalse(OrderStatus::Pagado->canTransitionTo(OrderStatus::Enviado));
    }

    public function test_procesando_allows_only_enviado_and_cancelado(): void
    {
        $this->assertSame(
            ['enviado', 'cancelado'],
            OrderStatus::Procesando->allowedTransitionValues(),
        );

        $this->assertTrue(OrderStatus::Procesando->canTransitionTo(OrderStatus::Enviado));
        $this->assertTrue(OrderStatus::Procesando->canTransitionTo(OrderStatus::Cancelado));
        $this->assertFalse(OrderStatus::Procesando->canTransitionTo(OrderStatus::Pagado));
        $this->assertFalse(OrderStatus::Procesando->canTransitionTo(OrderStatus::Pendiente));
    }

    public function test_enviado_and_cancelado_are_terminal_states(): void
    {
        $this->assertSame([], OrderStatus::Enviado->allowedTransitions());
        $this->assertSame([], OrderStatus::Cancelado->allowedTransitions());

        foreach (OrderStatus::cases() as $target) {
            $this->assertFalse(OrderStatus::Enviado->canTransitionTo($target));
            $this->assertFalse(OrderStatus::Cancelado->canTransitionTo($target));
        }
    }
}
