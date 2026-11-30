// Sort values match the API's ProductSortBy enum (serialized as strings).
export type ProductSort =
  | 'Newest' | 'Oldest' | 'PriceAsc' | 'PriceDesc'
  | 'Rating' | 'BestSeller' | 'NameAsc' | 'NameDesc';

export interface IProductFilters {
  search?: string;
  categoryId?: string;
  brandId?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: ProductSort;
  pageNumber?: number;
  pageSize?: number;
}
