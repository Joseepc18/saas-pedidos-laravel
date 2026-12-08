<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class DatabaseSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeder_is_idempotent_and_creates_a_single_demo_super_admin(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->seed(DatabaseSeeder::class);

        $this->assertSame(1, User::where('role', 'super_admin')->count());
    }

    public function test_seeder_does_not_recreate_default_super_admin_when_credentials_were_customized(): void
    {
        User::create([
            'tenant_id' => null,
            'role' => 'super_admin',
            'name' => 'Administrador Real',
            'email' => 'admin@empresa.com',
            'password' => Hash::make('clave-segura-123'),
        ]);

        $this->seed(DatabaseSeeder::class);

        $this->assertSame(1, User::where('role', 'super_admin')->count());
        $this->assertNull(User::where('email', 'superadmin@techorders.test')->first());
    }
}
