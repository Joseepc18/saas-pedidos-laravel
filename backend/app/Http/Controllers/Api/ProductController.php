<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Product\StoreProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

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
}
