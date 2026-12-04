<?php

use Illuminate\Http\Request;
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

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');
