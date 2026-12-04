<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RegisterTenantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $merged = [];

        if ($this->has('slug')) {
            $merged['slug'] = strtolower(trim((string) $this->input('slug')));
        }

        if ($this->has('email')) {
            $merged['email'] = strtolower(trim((string) $this->input('email')));
        }

        if ($merged !== []) {
            $this->merge($merged);
        }
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'store_name' => ['required', 'string', 'max:120'],
            'slug' => [
                'required',
                'string',
                'min:3',
                'max:60',
                'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/',
                'unique:tenants,slug',
            ],
            'name' => ['required', 'string', 'max:120'],
            'email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email')->where('role', 'owner'),
            ],
            'password' => ['required', 'string', 'min:6'],
            'logo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'logo_url' => ['nullable', 'url:http,https', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'slug.regex' => 'El subdominio solo puede tener letras minúsculas, números y guiones (ej. mi-tienda).',
            'slug.unique' => 'Ese subdominio ya está registrado por otra tienda.',
            'email.unique' => 'Ese correo ya está registrado como administrador de otra tienda.',
            'logo.image' => 'El logo debe ser una imagen válida (JPG, PNG o WebP).',
            'logo.mimes' => 'El logo debe estar en formato JPG, PNG o WebP.',
            'logo.max' => 'El logo no puede superar los 2 MB.',
            'logo_url.url' => 'Ingresa una URL de logo válida que empiece con http:// o https://.',
        ];
    }
}
