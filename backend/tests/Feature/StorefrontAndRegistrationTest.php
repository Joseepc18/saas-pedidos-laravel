<?php

namespace Tests\Feature;

use App\Jobs\SendOrderNotificationJob;
use App\Models\Order;
use App\Models\Product;
use App\Models\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class StorefrontAndRegistrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_can_register_new_tenant_and_access_public_storefront(): void
    {
        $register = $this->postJson('/api/register-tenant', [
            'store_name' => 'CompuStore Quito',
            'slug' => 'compustore-quito',
            'name' => 'José Pérez',
            'email' => 'jose@compustore.test',
            'password' => 'secret123',
        ]);

        $register->assertCreated()
            ->assertJsonPath('tenant.slug', 'compustore-quito')
            ->assertJsonStructure(['token', 'user', 'tenant']);

        $token = $register->json('token');

        $this->withToken($token)
            ->postJson('/api/products', [
                'name' => 'SSD NVMe 1TB',
                'sku' => 'CS-SSD-001',
                'price' => 119.99,
                'stock' => 15,
            ])
            ->assertCreated();

        $this->getJson('/api/store/compustore-quito')
            ->assertOk()
            ->assertJsonPath('tenant.name', 'CompuStore Quito')
            ->assertJsonCount(1, 'products')
            ->assertJsonPath('products.0.sku', 'CS-SSD-001');
    }

    public function test_storefront_simulated_card_payment_approves_order_and_decrements_stock(): void
    {
        Queue::fake();

        $tenant = Tenant::create(['name' => 'Tienda Norte Tech', 'slug' => 'tienda-norte']);
        $product = Product::create([
            'tenant_id' => $tenant->id,
            'name' => 'Laptop Pro 14"',
            'sku' => 'TN-LAP-001',
            'price' => 1150.00,
            'stock' => 6,
        ]);

        $res = $this->postJson('/api/store/tienda-norte/orders', [
            'customer_name' => 'Juan Pérez',
            'customer_email' => 'juan@cliente.test',
            'payment_method' => 'tarjeta_simulada',
            'card_number' => '4242 4242 4242 4242',
            'items' => [
                ['product_id' => $product->id, 'quantity' => 2],
            ],
        ]);

        $res->assertCreated()
            ->assertJsonPath('data.status', 'pagado')
            ->assertJsonPath('data.source', 'tienda_publica')
            ->assertJsonPath('data.payment_method', 'tarjeta_simulada')
            ->assertJsonPath('data.total', 2300);

        $this->assertStringStartsWith('PAY-', (string) $res->json('data.payment_reference'));
        $this->assertEquals(4, $product->fresh()->stock);

        Queue::assertPushed(SendOrderNotificationJob::class, function (SendOrderNotificationJob $job) use ($res): bool {
            return $job->orderId === $res->json('data.id') && $job->event === 'order.paid';
        });

        $this->getJson('/api/store/tienda-norte/orders?email=juan@cliente.test')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.status', 'pagado');
    }

    public function test_storefront_rejected_card_does_not_create_order_or_decrement_stock(): void
    {
        Queue::fake();

        $tenant = Tenant::create(['name' => 'Tienda Norte Tech', 'slug' => 'tienda-norte']);
        $product = Product::create([
            'tenant_id' => $tenant->id,
            'name' => 'Laptop Pro 14"',
            'sku' => 'TN-LAP-001',
            'price' => 1150.00,
            'stock' => 6,
        ]);

        $this->postJson('/api/store/tienda-norte/orders', [
            'customer_name' => 'Juan Pérez',
            'customer_email' => 'juan@cliente.test',
            'payment_method' => 'tarjeta_simulada',
            'card_number' => '4242 4242 4242 0000',
            'items' => [
                ['product_id' => $product->id, 'quantity' => 2],
            ],
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['card_number']);

        $this->assertSame(0, Order::count());
        $this->assertEquals(6, $product->fresh()->stock);
        Queue::assertNothingPushed();
    }

    public function test_storefront_returns_404_for_unknown_slug_and_isolates_customer_tracking(): void
    {
        $norte = Tenant::create(['name' => 'Tienda Norte Tech', 'slug' => 'tienda-norte']);
        Tenant::create(['name' => 'Tienda Sur Móvil', 'slug' => 'tienda-sur']);

        $product = Product::create([
            'tenant_id' => $norte->id,
            'name' => 'Mouse Pro',
            'sku' => 'TN-MOU-004',
            'price' => 35.00,
            'stock' => 10,
        ]);

        $this->postJson('/api/store/tienda-norte/orders', [
            'customer_name' => 'Juan Pérez',
            'customer_email' => 'juan@cliente.test',
            'payment_method' => 'contra_entrega',
            'items' => [
                ['product_id' => $product->id, 'quantity' => 1],
            ],
        ])->assertCreated();

        $this->getJson('/api/store/no-existe')->assertNotFound();

        $this->getJson('/api/store/tienda-sur/orders?email=juan@cliente.test')
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }
}
