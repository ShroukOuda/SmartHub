// UI-facing product view model. Mapped from the API DTOs (see core/models/mappers.ts).
export interface IProduct {
  id: string;
  name: string;
  price: number;           // effective price (sale price when on sale)
  originalPrice?: number;  // base price, present when on sale
  description: string;
  category: string;        // category name for display
  brand: string;
  images: string[];
  thumbnail: string;
  rating: number;          // 0-5 average; 0 means no ratings yet
  stock: number;
  isNew?: boolean;
  isFeatured?: boolean;
  isHotDeal?: boolean;
  isBestSeller?: boolean;
  isTopRated?: boolean;
  discount?: number;       // percentage
  sku?: string;
}
