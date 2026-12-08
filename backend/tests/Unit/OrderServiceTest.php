<?php

namespace Tests\Unit;

use App\Enums\OrderStatus;
use App\Jobs\SendOrderNotificationJob;
use App\Models\Product;
use App\Models\Tenant;
use App\Models\User;
use App\Services\OrderService;
use App\Tenancy\TenantManager;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Queue;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class OrderServiceTest extends TestCase
{
    use RefreshDatabase;

    private OrderService $service;

    private Tenant $tenant;

    private User $owner;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();

        $this->service = $this->app->make(OrderService::class);

        $this->tenant = Tenant::create([
            'name' => 'Tienda Unit Test',
            'slug' => 'tienda_unit',
        ]);

        $this->owner = User::create([
            'tenant_id' => $this->tenant->id,
            'role' => 'owner',
            'name' => 'Dueño Unit',
            'email' => 'owner@unit.test',
            'password' => Hash::make('password'),
        ]);

        $this->app->make(TenantManager::class)->setTenant($this->tenant);

        $this->product = Product::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Monitor 27" 4K',
            'sku' => 'UNIT-MON-001',
            'price' => 320.50,
            'stock' => 6,
        ]);
    }

    public function test_rejects_simulated_card_with_fewer_than_12_digits(): void
    {
        Queue::fake();

        try {
            $this->service->createOrder(
                user: $this->owner,
                customerName: 'Cliente Tarjeta Corta',
                items: [['product_id' => $this->product->id, 'quantity' => 1]],
                customerEmail: 'cliente@unit.test',
                paymentMethod: 'tarjeta_simulada',
                cardNumber: '4242-4242',
            );

            $this->fail('Se esperaba ValidationException por tarjeta con menos de 12 dígitos.');
        } catch (ValidationException $exception) {
            $this->assertArrayHasKey('card_number', $exception->errors());
        }

        $this->assertSame(6, $this->product->fresh()->stock);
        Queue::assertNothingPushed();
    }

    public function test_rejects_simulated_card_ending_in_0000_without_decrementing_stock(): void
    {
        Queue::fake();

        try {
            $this->service->createOrder(
                user: $this->owner,
                customerName: 'Cliente Rechazado',
                items: [['product_id' => $this->product->id, 'quantity' => 2]],
                customerEmail: 'rechazo@unit.test',
                paymentMethod: 'tarjeta_simulada',
                cardNumber: '4242 4242 4242 0000',
            );

            $this->fail('Se esperaba ValidationException por tarjeta terminada en 0000.');
        } catch (ValidationException $exception) {
            $this->assertArrayHasKey('card_number', $exception->errors());
        }

        $this->assertSame(6, $this->product->fresh()->stock);
        Queue::assertNothingPushed();
    }

    public function test_aggregates_duplicate_product_items_and_calculates_server_total(): void
    {
        Queue::fake();

        $order = $this->service->createOrder(
            user: $this->owner,
            customerName: 'Cliente Duplicados',
            items: [
                ['product_id' => $this->product->id, 'quantity' => 1],
                ['product_id' => $this->product->id, 'quantity' => 2],
            ],
            customerEmail: 'dup@unit.test',
            paymentMethod: 'tarjeta_simulada',
            cardNumber: '4242 4242 4242 4242',
        );

        $this->assertSame(OrderStatus::Pagado, $order->status);
        $this->assertStringStartsWith('PAY-', (string) $order->payment_reference);
        $this->assertCount(1, $order->items);
        $this->assertSame(3, $order->items->first()->quantity);
        $this->assertEquals(961.50, (float) $order->total);
        $this->assertSame(3, $this->product->fresh()->stock);

        Queue::assertPushed(SendOrderNotificationJob::class, fn (SendOrderNotificationJob $job) => $job->orderId === $order->id && $job->event === 'order.paid');
    }

    public function test_transition_to_cancelado_restores_stock_and_blocks_invalid_transition(): void
    {
        Queue::fake();

        $order = $this->service->createOrder(
            user: $this->owner,
            customerName: 'Cliente Cancelación',
            items: [['product_id' => $this->product->id, 'quantity' => 2]],
        );

        $this->assertSame(4, $this->product->fresh()->stock);

        $cancelled = $this->service->transitionStatus($order, OrderStatus::Cancelado);

        $this->assertSame(OrderStatus::Cancelado, $cancelled->status);
        $this->assertSame(6, $this->product->fresh()->stock);

        try {
            $this->service->transitionStatus($cancelled, OrderStatus::Pagado);
            $this->fail('Se esperaba ValidationException al transicionar desde un estado final.');
        } catch (ValidationException $exception) {
            $this->assertArrayHasKey('status', $exception->errors());
        }
    }
}
