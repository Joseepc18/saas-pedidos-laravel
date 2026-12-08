<?php

$baseDomain = trim((string) env('APP_BASE_DOMAIN', ''));
$dynamicPatterns = [];

if ($baseDomain !== '' && $baseDomain !== 'localhost') {
    $escaped = preg_quote($baseDomain, '/');
    $dynamicPatterns[] = "/^https?:\/\/([a-z0-9-]+\.)?{$escaped}$/";
}

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => array_filter([
        env('FRONTEND_URL', 'http://localhost:5173'),
        'http://127.0.0.1:5173',
        $baseDomain !== '' && $baseDomain !== 'localhost' ? "https://{$baseDomain}" : null,
    ]),

    'allowed_origins_patterns' => array_merge([
        '/^http:\/\/([a-z0-9-]+\.)?localhost:5173$/',
        '/^http:\/\/([a-z0-9-]+\.)?127\.0\.0\.1:5173$/',
    ], $dynamicPatterns),

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,
];
