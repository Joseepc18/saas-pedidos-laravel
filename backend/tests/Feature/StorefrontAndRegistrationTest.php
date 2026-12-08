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

    public function test_only_super_admin_can_create_tenant_and_public_storefront_exposes_no_customer_pii(): void
    {
        // El registro público de tiendas está deshabilitado (solo Super Admin)
        $this->postJson('/api/register-tenant', [
            'store_name' => 'Intento Público',
            'slug' => 'intento-publico',
            'name' => 'Anónimo',
            'email' => 'anon@test.com',
            'password' => 'secret123',
        ])->assertStatus(404);

        $this->postJson('/api/admin/tenants', [])->assertStatus(401);

        $superAdmin = User::create([
            'tenant_id' => null,
            'role' => 'super_admin',
            'name' => 'Administrador TechOrders',
            'email' => 'superadmin@techorders.test',
            'password' => Hash::make('password'),
        ]);

        $loginAdmin = $this->postJson('/api/login', [
            'email' => 'superadmin@techorders.test',
            'password' => 'password',
        ])->assertOk()
            ->assertJsonPath('user.role', 'super_admin')
            ->assertJsonPath('tenant', null);

        $adminToken = $loginAdmin->json('token');

        $created = $this->withToken($adminToken)
            ->postJson('/api/admin/tenants', [
                'store_name' => 'CompuStore Quito',
                'slug' => 'compustore-quito',
                'name' => 'José Pérez',
                'email' => 'jose@compustore.test',
                'password' => 'secret123',
            ]);

        $created->assertCreated()
            ->assertJsonPath('data.slug', 'compustore-quito')
            ->assertJsonPath('data.is_active', true)
            ->assertJsonPath('data.owner.email', 'jose@compustore.test');

        // El dueño recién creado inicia sesión y agrega productos a su tienda
        $this->app['auth']->forgetGuards();
        $ownerLogin = $this->postJson('/api/login', [
            'email' => 'jose@compustore.test',
            'password' => 'secret123',
            'slug' => 'compustore-quito',
        ])->assertOk()
            ->assertJsonPath('user.role', 'owner');

        $ownerToken = $ownerLogin->json('token');

        // Un dueño NO puede crear otras tiendas ni ver /api/admin/tenants (403 RBAC)
        $this->withToken($ownerToken)->getJson('/api/admin/tenants')->assertStatus(403);
        $this->withToken($ownerToken)->postJson('/api/admin/tenants', [
            'store_name' => 'Otra Tienda',
            'slug' => 'otra-tienda',
            'name' => 'Hack',
            'email' => 'hack@otra.test',
            'password' => 'secret123',
        ])->assertStatus(403);

        $this->withToken($ownerToken)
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

    public function test_owner_can_update_product_with_image_and_cannot_edit_other_tenant_product(): void
    {
        Storage::fake('public');

        $norte = Tenant::create(['name' => 'Tienda Norte Tech', 'slug' => 'tienda-norte']);
        $sur = Tenant::create(['name' => 'Tienda Sur Móvil', 'slug' => 'tienda-sur']);

        $ownerNorte = User::create([
            'tenant_id' => $norte->id,
            'role' => 'owner',
            'name' => 'Ana Torres',
            'email' => 'admin@tiendanorte.test',
            'password' => Hash::make('password'),
        ]);

        $productNorte = Product::create([
            'tenant_id' => $norte->id,
            'name' => 'Mouse Básico',
            'sku' => 'TN-MOU-010',
            'price' => 25.00,
            'stock' => 5,
        ]);

        $productSur = Product::create([
            'tenant_id' => $sur->id,
            'name' => 'Tablet Sur',
            'sku' => 'TS-TAB-010',
            'price' => 300.00,
            'stock' => 8,
        ]);

        $token = $ownerNorte->createToken('owner')->plainTextToken;
        $tinyPng = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $newImage = UploadedFile::fake()->createWithContent('mouse-pro.png', $tinyPng);

        // Actualización vía POST + _method=PUT (multipart FormData como desde React)
        $updated = $this->withToken($token)
            ->post("/api/products/{$productNorte->id}", [
                '_method' => 'PUT',
                'name' => 'Mouse Pro Editado',
                'sku' => 'TN-MOU-010',
                'price' => 45.50,
                'stock' => 20,
                'image' => $newImage,
            ], ['Accept' => 'application/json']);

        $updated->assertOk()
            ->assertJsonPath('data.name', 'Mouse Pro Editado')
            ->assertJsonPath('data.price', 45.5)
            ->assertJsonPath('data.stock', 20);

        $this->assertStringContainsString('/storage/products/', (string) $updated->json('data.image_url'));

        // Reemplazar imagen por URL externa válida
        $this->withToken($token)
            ->putJson("/api/products/{$productNorte->id}", [
                'name' => 'Mouse Pro URL',
                'sku' => 'TN-MOU-010',
                'price' => 49.99,
                'stock' => 18,
                'image_url' => 'https://example.com/mouse-pro.jpg',
            ])
            ->assertOk()
            ->assertJsonPath('data.image_url', 'https://example.com/mouse-pro.jpg');

        // No puede editar producto de otro tenant (404 por Global Scope)
        $this->withToken($token)
            ->putJson("/api/products/{$productSur->id}", [
                'name' => 'Hackeado',
                'sku' => 'TS-TAB-010',
                'price' => 1.00,
                'stock' => 999,
            ])
            ->assertStatus(404);

        // Un cliente no puede editar productos (403 RBAC)
        $this->app['auth']->forgetGuards();
        $customer = $this->postJson('/api/store/tienda-norte/register', [
            'name' => 'Cliente Test',
            'email' => 'cliente@tiendanorte.test',
            'password' => 'secret123',
        ])->assertCreated();

        $this->withToken($customer->json('token'))
            ->putJson("/api/products/{$productNorte->id}", [
                'name' => 'Intento Cliente',
                'sku' => 'TN-MOU-010',
                'price' => 1.00,
                'stock' => 1,
            ])
            ->assertStatus(403);
    }

    public function test_owner_customers_endpoint_is_isolated_by_tenant_and_blocks_customer_role(): void
    {
        Queue::fake();

        $norte = Tenant::create(['name' => 'Tienda Norte Tech', 'slug' => 'tienda-norte']);
        $sur = Tenant::create(['name' => 'Tienda Sur Móvil', 'slug' => 'tienda-sur']);

        $ownerNorte = User::create([
            'tenant_id' => $norte->id,
            'role' => 'owner',
            'name' => 'Ana Torres',
            'email' => 'admin@tiendanorte.test',
            'password' => Hash::make('password'),
        ]);

        $productNorte = Product::create([
            'tenant_id' => $norte->id,
            'name' => 'Teclado Mecánico',
            'sku' => 'TN-TEC-001',
            'price' => 85.00,
            'stock' => 10,
        ]);

        $customerNorte = $this->postJson('/api/store/tienda-norte/register', [
            'name' => 'Laura Norte',
            'email' => 'laura@cliente.test',
            'password' => 'secret123',
        ])->assertCreated();

        $this->postJson('/api/store/tienda-sur/register', [
            'name' => 'Pedro Sur',
            'email' => 'pedro@cliente.test',
            'password' => 'secret123',
        ])->assertCreated();

        // Laura realiza un pedido de 2 teclados ($170)
        $this->withToken($customerNorte->json('token'))
            ->postJson('/api/store/tienda-norte/orders', [
                'payment_method' => 'tarjeta_simulada',
                'card_number' => '4242 4242 4242 4242',
                'items' => [
                    ['product_id' => $productNorte->id, 'quantity' => 2],
                ],
            ])
            ->assertCreated();

        // Cliente no puede acceder al directorio de clientes del dueño (403)
        $this->withToken($customerNorte->json('token'))
            ->getJson('/api/customers')
            ->assertStatus(403);

        // Dueño de Tienda Norte solo ve a Laura Norte con 1 pedido y $170 gastados (nunca a Pedro Sur)
        $this->app['auth']->forgetGuards();
        $ownerToken = $ownerNorte->createToken('owner')->plainTextToken;

        $this->withToken($ownerToken)
            ->getJson('/api/customers')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.email', 'laura@cliente.test')
            ->assertJsonPath('data.0.orders_count', 1)
            ->assertJsonPath('data.0.total_spent', 170);
    }

    public function test_duplicate_sku_returns_spanish_validation_message_per_tenant(): void
    {
        $norte = Tenant::create(['name' => 'Tienda Norte Tech', 'slug' => 'tienda-norte']);
        $owner = User::create([
            'tenant_id' => $norte->id,
            'role' => 'owner',
            'name' => 'Ana Torres',
            'email' => 'admin@tiendanorte.test',
            'password' => Hash::make('password'),
        ]);

        Product::create([
            'tenant_id' => $norte->id,
            'name' => 'Producto Existente',
            'sku' => 'QA-001',
            'price' => 50.00,
            'stock' => 5,
        ]);

        $token = $owner->createToken('owner')->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/products', [
                'name' => 'Producto Duplicado',
                'sku' => 'QA-001',
                'price' => 60.00,
                'stock' => 3,
            ])
            ->assertStatus(422)
            ->assertJsonPath('errors.sku.0', 'Ya existe un producto con ese SKU en tu tienda.');
    }

    public function test_tenant_can_register_and_update_logo_exposed_on_storefront(): void
    {
        Storage::fake('public');

        $superAdmin = User::create([
            'tenant_id' => null,
            'role' => 'super_admin',
            'name' => 'Admin Plataforma',
            'email' => 'superadmin@techorders.test',
            'password' => Hash::make('password'),
        ]);
        $adminToken = $superAdmin->createToken('super-admin')->plainTextToken;

        $tinyPng = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $logoFile = UploadedFile::fake()->createWithContent('marca.png', $tinyPng);

        $created = $this->withToken($adminToken)
            ->post('/api/admin/tenants', [
                'store_name' => 'ElectroLogo',
                'slug' => 'electro-logo',
                'name' => 'María Dueña',
                'email' => 'maria@electrologo.test',
                'password' => 'secret123',
                'logo' => $logoFile,
            ], ['Accept' => 'application/json']);

        $created->assertCreated();
        $logoUrl = (string) $created->json('data.logo_url');
        $this->assertStringContainsString('/storage/logos/', $logoUrl);

        // El subdominio público expone el logo de la tienda
        $this->getJson('/api/store/electro-logo')
            ->assertOk()
            ->assertJsonPath('tenant.logo_url', $logoUrl);

        // El dueño puede cambiar su logo a una URL externa desde PUT /api/tenant
        $this->app['auth']->forgetGuards();
        $ownerLogin = $this->postJson('/api/login', [
            'email' => 'maria@electrologo.test',
            'password' => 'secret123',
        ])->assertOk();

        $ownerToken = $ownerLogin->json('token');
        $this->withToken($ownerToken)
            ->putJson('/api/tenant', [
                'name' => 'ElectroLogo Pro',
                'logo_url' => 'https://example.com/electro-logo.png',
            ])
            ->assertOk()
            ->assertJsonPath('tenant.name', 'ElectroLogo Pro')
            ->assertJsonPath('tenant.logo_url', 'https://example.com/electro-logo.png');

        // Un cliente no puede modificar el logo de la tienda (403 RBAC)
        $this->app['auth']->forgetGuards();
        $customer = $this->postJson('/api/store/electro-logo/register', [
            'name' => 'Cliente Logo',
            'email' => 'cliente@electrologo.test',
            'password' => 'secret123',
        ])->assertCreated();

        $this->withToken($customer->json('token'))
            ->putJson('/api/tenant', [
                'name' => 'Hack',
                'logo_url' => 'https://evil.test/logo.png',
            ])
            ->assertStatus(403);
    }

    public function test_super_admin_can_list_suspend_and_reactivate_tenants(): void
    {
        $superAdmin = User::create([
            'tenant_id' => null,
            'role' => 'super_admin',
            'name' => 'Admin Plataforma',
            'email' => 'superadmin@techorders.test',
            'password' => Hash::make('password'),
        ]);
        $adminToken = $superAdmin->createToken('super-admin')->plainTextToken;

        $tenant = Tenant::create(['name' => 'Tienda Norte Tech', 'slug' => 'tienda-norte', 'is_active' => true]);
        $owner = User::create([
            'tenant_id' => $tenant->id,
            'role' => 'owner',
            'name' => 'Ana Torres',
            'email' => 'admin@tiendanorte.test',
            'password' => Hash::make('password'),
        ]);
        $ownerToken = $owner->createToken('owner')->plainTextToken;

        // Super Admin lista todas las tiendas, métricas y actividad global reciente
        $this->withToken($adminToken)
            ->getJson('/api/admin/tenants')
            ->assertOk()
            ->assertJsonPath('summary.total_tenants', 1)
            ->assertJsonPath('summary.active_tenants', 1)
            ->assertJsonPath('data.0.slug', 'tienda-norte')
            ->assertJsonStructure(['summary', 'data', 'recent_orders']);

        // Super Admin suspende la tienda
        $this->withToken($adminToken)
            ->patchJson("/api/admin/tenants/{$tenant->id}/status", ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        // La tienda suspendida bloquea tienda pública, login y API del dueño con 403
        $this->getJson('/api/store/tienda-norte')->assertStatus(403);

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/login', [
            'email' => 'admin@tiendanorte.test',
            'password' => 'password',
        ])->assertStatus(403);

        $this->withToken($ownerToken)->getJson('/api/orders')->assertStatus(403);

        // Super Admin reactiva la tienda y vuelve a operar normalmente
        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)
            ->patchJson("/api/admin/tenants/{$tenant->id}/status", ['is_active' => true])
            ->assertOk()
            ->assertJsonPath('data.is_active', true);

        $this->getJson('/api/store/tienda-norte')->assertOk();

        $this->app['auth']->forgetGuards();
        $this->withToken($ownerToken)->getJson('/api/orders')->assertOk();
    }

    public function test_caddy_on_demand_tls_allows_base_domain_and_existing_tenants_only(): void
    {
        config(['app.base_domain' => 'techorders.codework-studio.com']);
        Tenant::create(['name' => 'Tienda Norte Tech', 'slug' => 'tienda-norte']);

        $this->get('/api/internal/caddy-check?domain=techorders.codework-studio.com')
            ->assertOk();

        $this->get('/api/internal/caddy-check?domain=tienda-norte.techorders.codework-studio.com')
            ->assertOk();

        $this->get('/api/internal/caddy-check?domain=no-existe.techorders.codework-studio.com')
            ->assertNotFound();

        $this->get('/api/internal/caddy-check?domain=otro-dominio.com')
            ->assertForbidden();
    }
}
