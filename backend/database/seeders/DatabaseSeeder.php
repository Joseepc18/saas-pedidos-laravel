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
        $this->seedTenant(
            slug: 'tienda_norte',
            name: 'Tienda Norte Tech',
            adminEmail: 'admin@tiendanorte.test',
            adminName: 'Ana Torres',
            products: [
                ['sku' => 'TN-LAP-001', 'name' => 'Laptop Pro 14"', 'price' => 1150.00, 'stock' => 8],
                ['sku' => 'TN-MON-002', 'name' => 'Monitor IPS 24"', 'price' => 225.00, 'stock' => 12],
                ['sku' => 'TN-TEC-003', 'name' => 'Teclado Mecánico RGB', 'price' => 85.00, 'stock' => 20],
                ['sku' => 'TN-MOU-004', 'name' => 'Mouse Inalámbrico Pro', 'price' => 35.00, 'stock' => 30],
                ['sku' => 'TN-IMP-005', 'name' => 'Impresora Láser WiFi', 'price' => 320.00, 'stock' => 5],
            ],
            sampleOrders: [
                [
                    'customer_name' => 'Juan Pérez',
                    'status' => 'pendiente',
                    'notified_at' => null,
                    'items' => [
                        ['sku' => 'TN-LAP-001', 'quantity' => 1],
                        ['sku' => 'TN-MOU-004', 'quantity' => 1],
                    ],
                ],
                [
                    'customer_name' => 'Sofía Castro',
                    'status' => 'pagado',
                    'notified_at' => now()->subHours(2),
                    'items' => [
                        ['sku' => 'TN-MON-002', 'quantity' => 2],
                    ],
                ],
                [
                    'customer_name' => 'Luis Gómez',
                    'status' => 'enviado',
                    'notified_at' => now()->subDay(),
                    'items' => [
                        ['sku' => 'TN-TEC-003', 'quantity' => 1],
                        ['sku' => 'TN-IMP-005', 'quantity' => 1],
                    ],
                ],
            ],
        );

        $this->seedTenant(
            slug: 'tienda_sur',
            name: 'Tienda Sur Móvil',
            adminEmail: 'admin@tiendasur.test',
            adminName: 'Carlos Mendoza',
            products: [
                ['sku' => 'TS-PHO-001', 'name' => 'Smartphone 5G 256GB', 'price' => 640.00, 'stock' => 10],
                ['sku' => 'TS-TAB-002', 'name' => 'Tablet 11" WiFi', 'price' => 390.00, 'stock' => 7],
                ['sku' => 'TS-AUD-003', 'name' => 'Audífonos Bluetooth ANC', 'price' => 95.00, 'stock' => 25],
                ['sku' => 'TS-CAR-004', 'name' => 'Cargador Rápido 65W', 'price' => 28.00, 'stock' => 40],
                ['sku' => 'TS-WAT-005', 'name' => 'Smartwatch AMOLED', 'price' => 199.00, 'stock' => 9],
            ],
            sampleOrders: [
                [
                    'customer_name' => 'María López',
                    'status' => 'pendiente',
                    'notified_at' => null,
                    'items' => [
                        ['sku' => 'TS-PHO-001', 'quantity' => 1],
                        ['sku' => 'TS-CAR-004', 'quantity' => 2],
                    ],
                ],
                [
                    'customer_name' => 'Pedro Mendoza',
                    'status' => 'procesando',
                    'notified_at' => now()->subHours(5),
                    'items' => [
                        ['sku' => 'TS-TAB-002', 'quantity' => 1],
                        ['sku' => 'TS-AUD-003', 'quantity' => 1],
                    ],
                ],
                [
                    'customer_name' => 'Elena Vargas',
                    'status' => 'pagado',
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
     * @param  array<int, array{customer_name: string, status: string, notified_at: mixed, items: array<int, array{sku: string, quantity: int}>}>  $sampleOrders
     */
    private function seedTenant(
        string $slug,
        string $name,
        string $adminEmail,
        string $adminName,
        array $products,
        array $sampleOrders,
    ): void {
        $tenant = Tenant::firstOrCreate(['slug' => $slug], ['name' => $name]);

        $admin = User::firstOrCreate(
            ['email' => $adminEmail],
            [
                'tenant_id' => $tenant->id,
                'name' => $adminName,
                'password' => Hash::make('password'),
            ],
        );

        $catalogBySku = [];
        foreach ($products as $item) {
            $catalogBySku[$item['sku']] = Product::firstOrCreate(
                ['tenant_id' => $tenant->id, 'sku' => $item['sku']],
                [
                    'name' => $item['name'],
                    'price' => $item['price'],
                    'stock' => $item['stock'],
                ],
            );
        }

        if ($tenant->orders()->exists()) {
            return;
        }

        foreach ($sampleOrders as $orderData) {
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
                'user_id' => $admin->id,
                'customer_name' => $orderData['customer_name'],
                'status' => $orderData['status'],
                'total' => $total,
                'notified_at' => $orderData['notified_at'],
            ]);

            $order->items()->createMany($preparedItems);
        }
    }
}
