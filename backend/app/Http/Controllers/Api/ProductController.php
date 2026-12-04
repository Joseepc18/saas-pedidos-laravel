<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Product\StoreProductRequest;
use App\Http\Requests\Product\UpdateProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;

class ProductController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        $products = Product::query()
            ->orderBy('name')
            ->get();

        return ProductResource::collection($products);
    }

    public function store(StoreProductRequest $request): JsonResponse
    {
        $data = $request->safe()->except(['image', 'image_url']);

        if ($request->hasFile('image')) {
            $storedPath = $request->file('image')->store('products', 'public');
            $data['image_path'] = '/storage/'.$storedPath;
        } elseif ($imageUrl = $request->validated('image_url')) {
            $data['image_path'] = trim($imageUrl);
        }

        $product = Product::create($data);

        return (new ProductResource($product))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateProductRequest $request, int $product): ProductResource
    {
        $found = Product::query()->findOrFail($product);
        $data = $request->safe()->except(['image', 'image_url']);

        if ($request->hasFile('image')) {
            if ($found->image_path && str_starts_with($found->image_path, '/storage/')) {
                Storage::disk('public')->delete(str_replace('/storage/', '', $found->image_path));
            }
            $storedPath = $request->file('image')->store('products', 'public');
            $data['image_path'] = '/storage/'.$storedPath;
        } elseif ($imageUrl = $request->validated('image_url')) {
            $data['image_path'] = trim($imageUrl);
        }

        $found->update($data);

        return new ProductResource($found->fresh());
    }
}
