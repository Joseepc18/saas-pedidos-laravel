<?php

namespace Tests\Feature;

use App\Jobs\SendOrderNotificationJob;
use App\Models\Order;
use App\Models\Product;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class StorefrontAndRegistrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_can_register_new_tenant_and_public_storefront_exposes_no_customer_pii(): void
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
            ->assertJsonPath('user.role', 'owner')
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
            ->assertJsonPath('products.0.sku', 'CS-SSD-001')
            ->assertJsonMissingPath('customers');
    }

    public function test_customer_registers_pays_simulated_card_and_sees_only_own_orders(): void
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

        $customerA = $this->postJson('/api/store/tienda-norte/register', [
            'name' => 'Juan Pérez',
            'email' => 'juan@cliente.test',
            'password' => 'secret123',
        ])->assertCreated();

        $tokenA = $customerA->json('token');

        $orderRes = $this->withToken($tokenA)
            ->postJson('/api/store/tienda-norte/orders', [
                'payment_method' => 'tarjeta_simulada',
                'card_number' => '4242 4242 4242 4242',
                'items' => [
                    ['product_id' => $product->id, 'quantity' => 2],
                ],
            ]);

        $orderRes->assertCreated()
            ->assertJsonPath('data.status', 'pagado')
            ->assertJsonPath('data.source', 'tienda_publica')
            ->assertJsonPath('data.customer_email', 'juan@cliente.test')
            ->assertJsonPath('data.total', 2300);

        $this->assertStringStartsWith('PAY-', (string) $orderRes->json('data.payment_reference'));
        $this->assertEquals(4, $product->fresh()->stock);

        Queue::assertPushed(SendOrderNotificationJob::class, function (SendOrderNotificationJob $job) use ($orderRes): bool {
            return $job->orderId === $orderRes->json('data.id') && $job->event === 'order.paid';
        });

        // Cliente A ve su propio pedido
        $this->withToken($tokenA)
            ->getJson('/api/store/tienda-norte/my-orders')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        // Cliente B en la misma tienda NO ve los pedidos de Cliente A
        $this->app['auth']->forgetGuards();
        $customerB = $this->postJson('/api/store/tienda-norte/register', [
            'name' => 'Sofía Castro',
            'email' => 'sofia@cliente.test',
            'password' => 'secret123',
        ])->assertCreated();

        $this->withToken($customerB->json('token'))
            ->getJson('/api/store/tienda-norte/my-orders')
            ->assertOk()
            ->assertJsonCount(0, 'data');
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

        $customer = $this->postJson('/api/store/tienda-norte/register', [
            'name' => 'Juan Pérez',
            'email' => 'juan@cliente.test',
            'password' => 'secret123',
        ])->assertCreated();

        $this->withToken($customer->json('token'))
            ->postJson('/api/store/tienda-norte/orders', [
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

    public function test_rbac_blocks_customer_from_owner_routes_and_cross_store_access(): void
    {
        $norte = Tenant::create(['name' => 'Tienda Norte Tech', 'slug' => 'tienda-norte']);
        $sur = Tenant::create(['name' => 'Tienda Sur Móvil', 'slug' => 'tienda-sur']);

        $productSur = Product::create([
            'tenant_id' => $sur->id,
            'name' => 'Smartphone 5G',
            'sku' => 'TS-PHO-001',
            'price' => 640.00,
            'stock' => 10,
        ]);

        // Visitante sin sesión no puede comprar ni ver pedidos
        $this->postJson('/api/store/tienda-norte/orders', [])->assertStatus(401);
        $this->getJson('/api/store/tienda-norte/my-orders')->assertStatus(401);

        $customerNorte = $this->postJson('/api/store/tienda-norte/register', [
            'name' => 'Juan Pérez',
            'email' => 'juan@cliente.test',
            'password' => 'secret123',
        ])->assertCreated();

        $token = $customerNorte->json('token');

        // Un cliente jamás puede acceder a rutas del dueño (403)
        $this->withToken($token)->getJson('/api/me')->assertStatus(403);
        $this->withToken($token)->getJson('/api/orders')->assertStatus(403);
        $this->withToken($token)->postJson('/api/products', [
            'name' => 'Hack',
            'sku' => 'HACK-1',
            'price' => 10,
            'stock' => 1,
        ])->assertStatus(403);

        // Un cliente de Tienda Norte no puede usar su token en Tienda Sur (403)
        $this->withToken($token)->getJson('/api/store/tienda-sur/my-orders')->assertStatus(403);
        $this->withToken($token)->postJson('/api/store/tienda-sur/orders', [
            'payment_method' => 'contra_entrega',
            'items' => [['product_id' => $productSur->id, 'quantity' => 1]],
        ])->assertStatus(403);
    }

    public function test_same_email_can_register_in_multiple_stores_and_owner_cannot_cross_subdomain(): void
    {
        $norte = Tenant::create(['name' => 'Tienda Norte Tech', 'slug' => 'tienda-norte']);
        Tenant::create(['name' => 'Tienda Sur Móvil', 'slug' => 'tienda-sur']);

        User::create([
            'tenant_id' => $norte->id,
            'role' => 'owner',
            'name' => 'Ana Torres',
            'email' => 'admin@tiendanorte.test',
            'password' => Hash::make('password'),
        ]);

        // Mismo correo puede tener cuentas de cliente independientes en dos tiendas
        $this->postJson('/api/store/tienda-norte/register', [
            'name' => 'Juan Norte',
            'email' => 'juan@correo.test',
            'password' => 'secret123',
        ])->assertCreated();

        $this->postJson('/api/store/tienda-sur/register', [
            'name' => 'Juan Sur',
            'email' => 'juan@correo.test',
            'password' => 'secret123',
        ])->assertCreated();

        // Un cliente no puede entrar al login de dueño (401)
        $this->postJson('/api/login', [
            'email' => 'juan@correo.test',
            'password' => 'secret123',
        ])->assertStatus(401);

        // Un dueño de Tienda Norte no puede entrar al /admin de Tienda Sur (403)
        $this->postJson('/api/login', [
            'email' => 'admin@tiendanorte.test',
            'password' => 'password',
            'slug' => 'tienda-sur',
        ])->assertStatus(403);
    }

    public function test_owner_can_upload_product_image_and_rejects_invalid_files(): void
    {
        Storage::fake('public');

        $tenant = Tenant::create(['name' => 'Tienda Norte Tech', 'slug' => 'tienda-norte']);
        $owner = User::create([
            'tenant_id' => $tenant->id,
            'role' => 'owner',
            'name' => 'Ana Torres',
            'email' => 'admin@tiendanorte.test',
            'password' => Hash::make('password'),
        ]);

        $token = $owner->createToken('owner')->plainTextToken;
        $tinyPng = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $validImage = UploadedFile::fake()->createWithContent('laptop.png', $tinyPng);

        $created = $this->withToken($token)
            ->post('/api/products', [
                'name' => 'Laptop Foto',
                'sku' => 'TN-IMG-001',
                'price' => 999.99,
                'stock' => 4,
                'image' => $validImage,
            ], ['Accept' => 'application/json']);

        $created->assertCreated();
        $imageUrl = (string) $created->json('data.image_url');
        $this->assertStringContainsString('/storage/products/', $imageUrl);

        $storedRelativePath = str_replace('/storage/', '', (string) Product::first()->image_path);
        Storage::disk('public')->assertExists($storedRelativePath);

        // Archivo que no es imagen debe rechazarse con 422
        $invalidFile = UploadedFile::fake()->createWithContent('malware.txt', 'not-an-image');
        $this->withToken($token)
            ->post('/api/products', [
                'name' => 'Producto Inválido',
                'sku' => 'TN-IMG-002',
                'price' => 50,
                'stock' => 1,
                'image' => $invalidFile,
            ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['image']);

        // URL externa válida https:// se guarda correctamente y URL insegura se rechaza (422)
        $this->withToken($token)
            ->postJson('/api/products', [
                'name' => 'Monitor URL',
                'sku' => 'TN-IMG-003',
                'price' => 299.99,
                'stock' => 6,
                'image_url' => 'https://example.com/monitor.jpg',
            ])
            ->assertCreated()
            ->assertJsonPath('data.image_url', 'https://example.com/monitor.jpg');

        $this->withToken($token)
            ->postJson('/api/products', [
                'name' => 'URL Insegura',
                'sku' => 'TN-IMG-004',
                'price' => 50,
                'stock' => 1,
                'image_url' => 'javascript:alert(1)',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['image_url']);
    }
}
