<?php

namespace App\Http\Requests\Tenant;

use Illuminate\Foundation\Http\FormRequest;

class UpdateTenantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'logo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'logo_url' => ['nullable', 'url:http,https', 'max:500'],
            'remove_logo' => ['nullable', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'El nombre de la tienda es obligatorio.',
            'logo.image' => 'El logo debe ser una imagen válida (JPG, PNG o WebP).',
            'logo.mimes' => 'El logo debe estar en formato JPG, PNG o WebP.',
            'logo.max' => 'El logo no puede superar los 2 MB.',
            'logo_url.url' => 'Ingresa una URL válida que empiece con http:// o https://.',
        ];
    }
}
