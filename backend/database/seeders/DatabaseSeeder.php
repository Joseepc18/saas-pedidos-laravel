<?php

namespace Database\Seeders;

use App\Models\Order;
use App\Models\Product;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Solo crea el super admin de demostración si la plataforma aún no tiene ninguno,
        // para no recrear credenciales por defecto en un entorno que ya las personalizó.
        if (! User::where('role', 'super_admin')->exists()) {
            User::create([
                'tenant_id' => null,
                'role' => 'super_admin',
                'name' => 'Administrador TechOrders',
                'email' => 'superadmin@techorders.test',
                'password' => Hash::make('password'),
            ]);
        }

        $this->seedTenant(
            slug: 'tienda-norte',
            name: 'Tienda Norte Tech',
            logoPath: '/images/logos/tienda-norte.svg',
            adminEmail: 'admin@tiendanorte.test',
            adminName: 'Ana Torres',
            products: [
                ['sku' => 'TN-LAP-001', 'name' => 'Laptop Pro 14"', 'price' => 1150.00, 'stock' => 8, 'image_path' => 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRAtrmoie9Sfd_gMvbxPnVjmWTU_GP1jMHSlT8a_eeK-w&s=10'],
                ['sku' => 'TN-MON-002', 'name' => 'Monitor IPS 24"', 'price' => 225.00, 'stock' => 12, 'image_path' => 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQUpRBG4AnEnRaIcwjlMRplQU5AhMOTrCfDLkb2Jr_wrg&s=10'],
                ['sku' => 'TN-TEC-003', 'name' => 'Teclado Mecánico RGB', 'price' => 85.00, 'stock' => 20, 'image_path' => 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ2pujCZGSJs0FDwCTUXsRbF1q3OV7YgPFirveIvtht_g&s=10'],
                ['sku' => 'TN-MOU-004', 'name' => 'Mouse Inalámbrico Pro', 'price' => 35.00, 'stock' => 30, 'image_path' => 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRIwJB7cuqtROuWlDUs3B2EgUYD2qKCtA-gLkPR3ueiNg&s=10'],
                ['sku' => 'TN-IMP-005', 'name' => 'Impresora Láser WiFi', 'price' => 320.00, 'stock' => 5, 'image_path' => 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRkDpgsan9k6-xC1XM_2q3kcw1awdBTVIQbvI89hIN06A&s=10'],
            ],
            sampleOrders: [
                [
                    'customer_name' => 'Juan Pérez',
                    'customer_email' => 'juan@cliente.test',
                    'status' => 'pendiente',
                    'payment_method' => 'contra_entrega',
                    'payment_reference' => null,
                    'notified_at' => null,
                    'items' => [
                        ['sku' => 'TN-LAP-001', 'quantity' => 1],
                        ['sku' => 'TN-MOU-004', 'quantity' => 1],
                    ],
                ],
                [
                    'customer_name' => 'Sofía Castro',
                    'customer_email' => 'sofia@cliente.test',
                    'status' => 'pagado',
                    'payment_method' => 'tarjeta_simulada',
                    'payment_reference' => 'PAY-NRT8421A',
                    'notified_at' => now()->subHours(2),
                    'items' => [
                        ['sku' => 'TN-MON-002', 'quantity' => 2],
                    ],
                ],
                [
                    'customer_name' => 'Luis Gómez',
                    'customer_email' => 'luis@cliente.test',
                    'status' => 'enviado',
                    'payment_method' => 'tarjeta_simulada',
                    'payment_reference' => 'PAY-NRT3190C',
                    'notified_at' => now()->subDay(),
                    'items' => [
                        ['sku' => 'TN-TEC-003', 'quantity' => 1],
                        ['sku' => 'TN-IMP-005', 'quantity' => 1],
                    ],
                ],
            ],
        );

        $this->seedTenant(
            slug: 'tienda-sur',
            name: 'Tienda Sur Móvil',
            logoPath: '/images/logos/tienda-sur.svg',
            adminEmail: 'admin@tiendasur.test',
            adminName: 'Carlos Mendoza',
            products: [
                ['sku' => 'TS-PHO-001', 'name' => 'Smartphone 5G 256GB', 'price' => 640.00, 'stock' => 10, 'image_path' => 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=800&q=80'],
                ['sku' => 'TS-TAB-002', 'name' => 'Tablet 11" WiFi', 'price' => 390.00, 'stock' => 7, 'image_path' => 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=800&q=80'],
                ['sku' => 'TS-AUD-003', 'name' => 'Audífonos Bluetooth ANC', 'price' => 95.00, 'stock' => 25, 'image_path' => 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80'],
                ['sku' => 'TS-CAR-004', 'name' => 'Cargador Rápido 65W', 'price' => 28.00, 'stock' => 40, 'image_path' => 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=800&q=80'],
                ['sku' => 'TS-WAT-005', 'name' => 'Smartwatch AMOLED', 'price' => 199.00, 'stock' => 9, 'image_path' => 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80'],
            ],
            sampleOrders: [
                [
                    'customer_name' => 'María López',
                    'customer_email' => 'maria@cliente.test',
                    'status' => 'pendiente',
                    'payment_method' => 'contra_entrega',
                    'payment_reference' => null,
                    'notified_at' => null,
                    'items' => [
                        ['sku' => 'TS-PHO-001', 'quantity' => 1],
                        ['sku' => 'TS-CAR-004', 'quantity' => 2],
                    ],
                ],
                [
                    'customer_name' => 'Pedro Mendoza',
                    'customer_email' => 'pedro@cliente.test',
                    'status' => 'procesando',
                    'payment_method' => 'tarjeta_simulada',
                    'payment_reference' => 'PAY-SUR5521F',
                    'notified_at' => now()->subHours(5),
                    'items' => [
                        ['sku' => 'TS-TAB-002', 'quantity' => 1],
                        ['sku' => 'TS-AUD-003', 'quantity' => 1],
                    ],
                ],
                [
                    'customer_name' => 'Elena Vargas',
                    'customer_email' => 'elena@cliente.test',
                    'status' => 'pagado',
                    'payment_method' => 'tarjeta_simulada',
                    'payment_reference' => 'PAY-SUR9012B',
                    'notified_at' => now()->subHours(1),
                    'items' => [
                        ['sku' => 'TS-WAT-005', 'quantity' => 1],
                    ],
                ],
            ],
        );
    }

    /**
     * @param  array<int, array{sku: string, name: string, price: float, stock: int}>  $products
     * @param  array<int, array{customer_name: string, customer_email: string, status: string, payment_method: string, payment_reference: ?string, notified_at: mixed, items: array<int, array{sku: string, quantity: int}>}>  $sampleOrders
     */
    private function seedTenant(
        string $slug,
        string $name,
        string $logoPath,
        string $adminEmail,
        string $adminName,
        array $products,
        array $sampleOrders,
    ): void {
        $tenant = Tenant::firstOrCreate(
            ['slug' => $slug],
            ['name' => $name, 'logo_path' => $logoPath],
        );

        if (! $tenant->logo_path) {
            $tenant->update(['logo_path' => $logoPath]);
        }

        User::firstOrCreate(
            ['tenant_id' => $tenant->id, 'email' => $adminEmail],
            [
                'role' => 'owner',
                'name' => $adminName,
                'password' => Hash::make('password'),
            ],
        );

        $catalogBySku = [];
        foreach ($products as $item) {
            $product = Product::firstOrCreate(
                ['tenant_id' => $tenant->id, 'sku' => $item['sku']],
                [
                    'name' => $item['name'],
                    'price' => $item['price'],
                    'stock' => $item['stock'],
                    'image_path' => $item['image_path'] ?? null,
                ],
            );

            if (! $product->image_path && isset($item['image_path'])) {
                $product->update(['image_path' => $item['image_path']]);
            }

            $catalogBySku[$item['sku']] = $product;
        }

        $customersByEmail = [];
        foreach ($sampleOrders as $orderData) {
            $customersByEmail[$orderData['customer_email']] = User::firstOrCreate(
                ['tenant_id' => $tenant->id, 'email' => $orderData['customer_email']],
                [
                    'role' => 'customer',
                    'name' => $orderData['customer_name'],
                    'password' => Hash::make('password'),
                ],
            );
        }

        if ($tenant->orders()->exists()) {
            return;
        }

        foreach ($sampleOrders as $orderData) {
            $customer = $customersByEmail[$orderData['customer_email']];
            $total = 0;
            $preparedItems = [];

            foreach ($orderData['items'] as $line) {
                $product = $catalogBySku[$line['sku']];
                $subtotal = (float) $product->price * $line['quantity'];
                $total += $subtotal;

                $preparedItems[] = [
                    'product_id' => $product->id,
                    'quantity' => $line['quantity'],
                    'unit_price' => $product->price,
                    'subtotal' => $subtotal,
                ];
            }

            $order = Order::create([
                'tenant_id' => $tenant->id,
                'user_id' => null,
                'customer_id' => $customer->id,
                'customer_name' => $customer->name,
                'customer_email' => $customer->email,
                'status' => $orderData['status'],
                'payment_method' => $orderData['payment_method'],
                'payment_reference' => $orderData['payment_reference'],
                'total' => $total,
                'notified_at' => $orderData['notified_at'],
            ]);

            $order->items()->createMany($preparedItems);
        }
    }
}
