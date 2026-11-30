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
} from '../../../core/models/api-dtos';
import {
  mapProductListItem,
  mapProductDetails,
  mapCategory,
  mapBrand,
} from '../../../core/models/mappers';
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
}
