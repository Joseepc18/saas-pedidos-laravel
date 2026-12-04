<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->foreignId('user_id')->nullable()->change();
            $table->string('customer_email')->nullable()->after('customer_name');
            $table->string('payment_method', 32)->default('contra_entrega')->after('status');
            $table->string('payment_reference', 64)->nullable()->after('payment_method');

            $table->index(['tenant_id', 'customer_email']);
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropIndex(['tenant_id', 'customer_email']);
            $table->dropColumn(['customer_email', 'payment_method', 'payment_reference']);
            $table->foreignId('user_id')->nullable(false)->change();
        });
    }
};
