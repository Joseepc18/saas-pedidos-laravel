<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $imageUrl = null;
        if ($this->image_path) {
            $imageUrl = str_starts_with($this->image_path, 'http')
                ? $this->image_path
                : url($this->image_path);
        }

        return [
            'id' => $this->id,
            'name' => $this->name,
            'sku' => $this->sku,
            'price' => (float) $this->price,
            'stock' => (int) $this->stock,
            'image_url' => $imageUrl,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
