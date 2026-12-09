import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiClient } from '../../../core/services/api-client';
import { PaginatedResult } from '../../../core/models/api-response';
import { IProduct } from '../../../core/models/iproduct';
import { ICategory } from '../../../core/models/icategory';
import { IBrand } from '../../../core/models/ibrand';
import {
  GetProductsDTO,
  GetProductDetailsDTO,
  GetCategoryDTO,
  GetBrandDTO,
  GetReviewDTO,
  GetProductVariantDTO,
  GetProductOptionDTO,
} from '../../../core/models/api-dtos';
import {
  mapProductListItem,
  mapProductDetails,
  mapCategory,
  mapBrand,
  mapVariant,
  mapOption,
  resolveMediaUrl,
} from '../../../core/models/mappers';
import { IProductVariant, IProductOption } from '../../../core/models/ivariant';
import { IProductFilters } from '../models/iproduct-filters';
import { IReview } from '../models/ireview';

@Injectable({ providedIn: 'root' })
export class Product {
  private api = inject(ApiClient);

  getFiltered(filters: IProductFilters): Observable<PaginatedResult<IProduct>> {
    return this.api
      .get<PaginatedResult<GetProductsDTO>>('/products', {
        Search: filters.search,
        CategoryId: filters.categoryId,
        BrandId: filters.brandId,
        MinPrice: filters.minPrice,
        MaxPrice: filters.maxPrice,
        SortBy: filters.sort ?? 'Newest',
        PageNumber: filters.pageNumber ?? 1,
        PageSize: filters.pageSize ?? 12,
      })
      .pipe(map(result => ({ ...result, Items: result.Items.map(mapProductListItem) })));
  }

  getProductById(id: string): Observable<IProduct> {
    return this.api.get<GetProductDetailsDTO>(`/products/${id}`).pipe(map(mapProductDetails));
  }

  getSimilar(id: string, count = 4): Observable<IProduct[]> {
    return this.api
      .get<PaginatedResult<GetProductsDTO>>(`/products/${id}/similar`, { PageNumber: 1, PageSize: count })
      .pipe(map(result => result.Items.map(mapProductListItem)));
  }

  getCategories(): Observable<ICategory[]> {
    return this.api.get<GetCategoryDTO[]>('/categories').pipe(map(list => list.map(mapCategory)));
  }

  getBrands(): Observable<IBrand[]> {
    return this.api.get<GetBrandDTO[]>('/brands').pipe(map(list => list.map(mapBrand)));
  }

  getReviews(productId: string): Observable<IReview[]> {
    return this.api.get<GetReviewDTO[]>(`/reviews/product/${productId}`).pipe(
      map(list =>
        list.map(r => ({
          id: r.Id,
          author: r.IsVerifiedPurchase ? 'Verified buyer' : 'Customer',
          rating: r.Rating,
          date: r.CreatedAt,
          text: r.Title,
        })),
      ),
    );
  }

  // GET /product-variants/product/{productId}
  getVariants(productId: string): Observable<IProductVariant[]> {
    return this.api
      .get<GetProductVariantDTO[]>(`/product-variants/product/${productId}`)
      .pipe(map(list => (list ?? []).map(mapVariant)));
  }

  // GET /product-variants/{id}
  getVariantById(id: string): Observable<IProductVariant> {
    return this.api.get<GetProductVariantDTO>(`/product-variants/${id}`).pipe(map(mapVariant));
  }

  // GET /product-variants/product/{productId}/sku/{sku}
  getVariantBySku(productId: string, sku: string): Observable<IProductVariant> {
    return this.api
      .get<GetProductVariantDTO>(`/product-variants/product/${productId}/sku/${encodeURIComponent(sku)}`)
      .pipe(map(mapVariant));
  }

  // GET /product-options/product/{productId}
  getOptions(productId: string): Observable<IProductOption[]> {
    return this.api
      .get<GetProductOptionDTO[]>(`/product-options/product/${productId}`)
      .pipe(map(list => (list ?? []).map(mapOption)));
  }

  // GET /product-options/{id}
  getOptionById(id: string): Observable<IProductOption> {
    return this.api.get<GetProductOptionDTO>(`/product-options/${id}`).pipe(map(mapOption));
  }

  // GET /products/{productId}/images
  getImages(productId: string): Observable<string[]> {
    return this.api
      .get<{ ImageUrl?: string }[]>(`/products/${productId}/images`)
      .pipe(map(list => (list ?? []).map(i => resolveMediaUrl(i.ImageUrl)).filter(Boolean)));
  }

  // POST /products/{productId}/subscribe-stock-alert (Customer)
  subscribeStockAlert(productId: string): Observable<unknown> {
    return this.api.post<unknown>(`/products/${productId}/subscribe-stock-alert`);
  }

  // DELETE /products/{productId}/unsubscribe-stock-alert (Customer)
  unsubscribeStockAlert(productId: string): Observable<unknown> {
    return this.api.delete<unknown>(`/products/${productId}/unsubscribe-stock-alert`);
  }

  // GET /categories/{id}
  getCategoryById(id: string): Observable<ICategory> {
    return this.api.get<GetCategoryDTO>(`/categories/${id}`).pipe(map(mapCategory));
  }

  // GET /brands/{id}
  getBrandById(id: string): Observable<IBrand> {
    return this.api.get<GetBrandDTO>(`/brands/${id}`).pipe(map(mapBrand));
  }
}
