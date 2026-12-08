<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Jobs\SendOrderNotificationJob;
use App\Mail\OrderNotificationMail;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class OrderWorkflowTest extends TestCase
{
    use RefreshDatabase;

    private Tenant $norte;

    private Tenant $sur;

    private User $adminNorte;

    private User $adminSur;

    private Product $laptopNorte;

    private Product $mouseNorte;

    private Product $phoneSur;

    protected function setUp(): void
    {
        parent::setUp();

        $this->norte = Tenant::create(['name' => 'Tienda Norte Tech', 'slug' => 'tienda_norte']);
        $this->sur = Tenant::create(['name' => 'Tienda Sur Móvil', 'slug' => 'tienda_sur']);

        $this->adminNorte = User::create([
            'tenant_id' => $this->norte->id,
            'role' => 'owner',
            'name' => 'Ana Torres',
            'email' => 'admin@tiendanorte.test',
            'password' => Hash::make('password'),
        ]);

        $this->adminSur = User::create([
            'tenant_id' => $this->sur->id,
            'role' => 'owner',
            'name' => 'Carlos Mendoza',
            'email' => 'admin@tiendasur.test',
            'password' => Hash::make('password'),
        ]);

        $this->laptopNorte = Product::create([
            'tenant_id' => $this->norte->id,
            'name' => 'Laptop Pro 14"',
            'sku' => 'TN-LAP-001',
            'price' => 1150.00,
            'stock' => 5,
        ]);

        $this->mouseNorte = Product::create([
            'tenant_id' => $this->norte->id,
            'name' => 'Mouse Pro',
            'sku' => 'TN-MOU-004',
            'price' => 35.00,
            'stock' => 10,
        ]);

        $this->phoneSur = Product::create([
            'tenant_id' => $this->sur->id,
            'name' => 'Smartphone 5G',
            'sku' => 'TS-PHO-001',
            'price' => 640.00,
            'stock' => 8,
        ]);
    }

    public function test_protected_routes_require_bearer_token(): void
    {
        $this->getJson('/api/me')->assertStatus(401);
        $this->getJson('/api/products')->assertStatus(401);
        $this->getJson('/api/orders')->assertStatus(401);
    }

    public function test_login_and_logout_with_sanctum_token(): void
    {
        $login = $this->postJson('/api/login', [
            'email' => 'admin@tiendanorte.test',
            'password' => 'password',
        ]);

        $login->assertOk()
            ->assertJsonPath('tenant.slug', 'tienda_norte')
            ->assertJsonStructure(['token', 'token_type', 'user', 'tenant']);

        $token = $login->json('token');

        $this->withToken($token)
            ->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('tenant.slug', 'tienda_norte')
            ->assertJsonPath('summary.products_count', 2);

        $this->withToken($token)
            ->postJson('/api/logout')
            ->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_strict_multitenant_isolation_between_stores(): void
    {
        Queue::fake();

        $tokenNorte = $this->adminNorte->createToken('test')->plainTextToken;
        $tokenSur = $this->adminSur->createToken('test')->plainTextToken;

        $orderRes = $this->withToken($tokenNorte)
            ->postJson('/api/orders', [
                'customer_name' => 'Juan Pérez',
                'items' => [
                    ['product_id' => $this->laptopNorte->id, 'quantity' => 1],
                ],
            ])
            ->assertCreated();

        $orderId = $orderRes->json('data.id');

        // Reiniciar guards cacheados en el mismo proceso PHPUnit al cambiar de token
        $this->app['auth']->forgetGuards();

        // Tienda Sur solo ve sus propios productos y 0 pedidos de Tienda Norte
        $this->withToken($tokenSur)
            ->getJson('/api/products')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.sku', 'TS-PHO-001');

        $this->withToken($tokenSur)
            ->getJson('/api/orders')
            ->assertOk()
            ->assertJsonCount(0, 'data');

        // Intentar leer o modificar un pedido ajeno devuelve 404
        $this->withToken($tokenSur)
            ->getJson("/api/orders/{$orderId}")
            ->assertNotFound();

        $this->withToken($tokenSur)
            ->putJson("/api/orders/{$orderId}/status", ['status' => 'pagado'])
            ->assertNotFound();

        // Intentar crear un pedido usando un producto de otro tenant falla con 422
        $this->withToken($tokenSur)
            ->postJson('/api/orders', [
                'customer_name' => 'Intento Cruzado',
                'items' => [
                    ['product_id' => $this->laptopNorte->id, 'quantity' => 1],
                ],
            ])
            ->assertStatus(422);
    }

    public function test_creates_order_atomically_decrements_stock_and_dispatches_job(): void
    {
        Queue::fake();

        $token = $this->adminNorte->createToken('test')->plainTextToken;

        $response = $this->withToken($token)
            ->postJson('/api/orders', [
                'customer_name' => 'Sofía Castro',
                'items' => [
                    ['product_id' => $this->laptopNorte->id, 'quantity' => 2],
                    ['product_id' => $this->mouseNorte->id, 'quantity' => 1],
                ],
            ]);

        $response->assertCreated()
            ->assertJsonPath('data.status', 'pendiente')
            ->assertJsonPath('data.total', 2335)
            ->assertJsonCount(2, 'data.items');

        $this->assertEquals(3, $this->laptopNorte->fresh()->stock);
        $this->assertEquals(9, $this->mouseNorte->fresh()->stock);

        Queue::assertPushed(SendOrderNotificationJob::class, function (SendOrderNotificationJob $job) use ($response): bool {
            return $job->orderId === $response->json('data.id')
                && $job->event === 'order.created';
        });
    }

    public function test_insufficient_stock_rolls_back_transaction_and_does_not_dispatch_job(): void
    {
        Queue::fake();

        $token = $this->adminNorte->createToken('test')->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/orders', [
                'customer_name' => 'Compra Fallida',
                'items' => [
                    ['product_id' => $this->mouseNorte->id, 'quantity' => 2],
                    ['product_id' => $this->laptopNorte->id, 'quantity' => 99],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['items']);

        $this->assertSame(0, Order::count());
        $this->assertSame(0, OrderItem::count());
        $this->assertEquals(10, $this->mouseNorte->fresh()->stock);
        $this->assertEquals(5, $this->laptopNorte->fresh()->stock);

        Queue::assertNothingPushed();
    }

    public function test_state_machine_enforces_valid_transitions_and_cancel_restores_stock(): void
    {
        Queue::fake();

        $token = $this->adminNorte->createToken('test')->plainTextToken;

        $orderId = $this->withToken($token)
            ->postJson('/api/orders', [
                'customer_name' => 'Luis Gómez',
                'items' => [
                    ['product_id' => $this->laptopNorte->id, 'quantity' => 2],
                ],
            ])
            ->assertCreated()
            ->json('data.id');

        $this->assertEquals(3, $this->laptopNorte->fresh()->stock);

        // Salto inválido: pendiente -> enviado debe fallar con 422
        $this->withToken($token)
            ->putJson("/api/orders/{$orderId}/status", ['status' => 'enviado'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['status']);

        // Transición válida: pendiente -> pagado
        $this->withToken($token)
            ->putJson("/api/orders/{$orderId}/status", ['status' => 'pagado'])
            ->assertOk()
            ->assertJsonPath('data.status', 'pagado');

        // Cancelación válida: pagado -> cancelado restaura stock de 3 a 5
        $this->withToken($token)
            ->putJson("/api/orders/{$orderId}/status", ['status' => 'cancelado'])
            ->assertOk()
            ->assertJsonPath('data.status', 'cancelado');

        $this->assertEquals(5, $this->laptopNorte->fresh()->stock);

        // Estado final: cancelado -> pagado debe fallar con 422
        $this->withToken($token)
            ->putJson("/api/orders/{$orderId}/status", ['status' => 'pagado'])
            ->assertStatus(422);
    }

    public function test_notification_job_sends_mailable_and_updates_notified_at(): void
    {
        Mail::fake();

        $order = Order::create([
            'tenant_id' => $this->norte->id,
            'user_id' => $this->adminNorte->id,
            'customer_name' => 'Elena Vargas',
            'customer_email' => 'elena@cliente.test',
            'status' => OrderStatus::Pendiente,
            'total' => 1150.00,
        ]);

        $this->assertNull($order->notified_at);

        (new SendOrderNotificationJob($order->id, 'order.created'))->handle();

        $this->assertNotNull($order->fresh()->notified_at);

        Mail::assertSent(OrderNotificationMail::class, function (OrderNotificationMail $mail) use ($order): bool {
            return $mail->hasTo('elena@cliente.test')
                && $mail->order->id === $order->id
                && $mail->event === 'order.created';
        });
    }

    public function test_notification_job_falls_back_to_store_owner_email_when_customer_email_is_missing(): void
    {
        Mail::fake();

        $order = Order::create([
            'tenant_id' => $this->norte->id,
            'user_id' => $this->adminNorte->id,
            'customer_name' => 'Cliente Mostrador',
            'customer_email' => null,
            'status' => OrderStatus::Pagado,
            'total' => 35.00,
        ]);

        (new SendOrderNotificationJob($order->id, 'order.paid'))->handle();

        $this->assertNotNull($order->fresh()->notified_at);

        Mail::assertSent(OrderNotificationMail::class, function (OrderNotificationMail $mail) use ($order): bool {
            return $mail->hasTo('admin@tiendanorte.test')
                && $mail->order->id === $order->id
                && $mail->event === 'order.paid';
        });
    }
}
