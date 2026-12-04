<?php

use App\Http\Controllers\Api\AuthController;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

Route::get('/health', function () {
    try {
        DB::connection()->getPdo();
        $database = DB::connection()->getDriverName().' (conectado)';
        $statusCode = 200;
    } catch (\Throwable) {
        $database = 'desconectado';
        $statusCode = 503;
    }

    return response()->json([
        'status' => $statusCode === 200 ? 'ok' : 'degraded',
        'app' => config('app.name'),
        'database' => $database,
    ], $statusCode);
});

Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::middleware('tenant')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
    });
});
