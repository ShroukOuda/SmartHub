import { environment } from '../../../environments/environment';
import { IProduct } from './iproduct';
import { ICategory } from './icategory';
import { IBrand } from './ibrand';
import {
  GetProductsDTO,
  GetProductDetailsDTO,
  GetCategoryDTO,
  GetBrandDTO,
  GetProductVariantDTO,
  GetProductOptionDTO,
} from './api-dtos';
import { IProductVariant, IProductOption } from './ivariant';

export const PLACEHOLDER_IMAGE = '/images/placeholder.svg';

// The API stores media as relative paths under the same host.
export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return PLACEHOLDER_IMAGE;
  if (/^https?:\/\//i.test(url)) return url;
  return `${environment.apiOrigin}${url.startsWith('/') ? '' : '/'}${url}`;
}

function mapProductBase(dto: Omit<GetProductsDTO, 'ProductMainImageUrl'>, images: string[], thumbnail: string): IProduct {
  const onSale = dto.IsOnSale && dto.SalePrice > 0 && dto.SalePrice < dto.BasePrice;
  return {
    id: dto.Id,
    name: dto.Name,
    price: onSale ? dto.SalePrice : dto.BasePrice,
    originalPrice: onSale ? dto.BasePrice : undefined,
    description: dto.Description ?? '',
    category: dto.CategoryName,
    brand: dto.BrandName,
    images,
    thumbnail,
    rating: dto.AverageRating ?? 0,
    stock: dto.StockQuantity ?? 0,
    isNew: dto.IsNewArrival,
    isFeatured: dto.IsFeatured,
    isHotDeal: dto.IsHotDeal,
    isBestSeller: dto.IsBestSeller,
    isTopRated: dto.IsTopRated,
    discount: onSale && dto.DiscountPercentage > 0 ? Math.round(dto.DiscountPercentage) : undefined,
    sku: dto.SKU,
  };
}

export function mapProductListItem(dto: GetProductsDTO): IProduct {
  const thumb = resolveMediaUrl(dto.ProductMainImageUrl);
  return mapProductBase(dto, [thumb], thumb);
}

export function mapProductDetails(dto: GetProductDetailsDTO): IProduct {
  const images = (dto.ImageUrls ?? []).map(resolveMediaUrl);
  if (images.length === 0) images.push(PLACEHOLDER_IMAGE);
  return mapProductBase(dto, images, images[0]);
}

const CATEGORY_ICONS: Record<string, string> = {
  laptops: '💻', phones: '📱', audio: '🎧', monitors: '🖥️',
  tablets: '📲', accessories: '🖱️', gaming: '🎮', cameras: '📷',
  wearables: '⌚', smart_home: '🏠', 'smart-home': '🏠', tv: '📺',
};

export function mapCategory(dto: GetCategoryDTO): ICategory {
  return {
    id: dto.Id,
    name: dto.Name,
    slug: dto.Slug,
    description: dto.Description ?? '',
    image: dto.CategoryImage?.length ? resolveMediaUrl(dto.CategoryImage[0]) : undefined,
    icon: CATEGORY_ICONS[dto.Slug] ?? '🛍️',
  };
}

export function mapBrand(dto: GetBrandDTO): IBrand {
  return { id: dto.Id, name: dto.Name, slug: dto.Slug };
}

export function mapVariant(dto: GetProductVariantDTO): IProductVariant {
  const name = dto.VariantName || [dto.Color, dto.Size, dto.Material].filter(Boolean).join(' / ') || dto.Sku;
  return {
    id: dto.Id,
    sku: dto.Sku,
    name,
    size: dto.Size ?? undefined,
    color: dto.Color ?? undefined,
    material: dto.Material ?? undefined,
    priceAdjustment: dto.PriceAdjustment ?? 0,
    stock: dto.StockQuantity ?? 0,
    inStock: (dto.StockQuantity ?? 0) > 0 && dto.Status !== 'Inactive',
  };
}

export function mapOption(dto: GetProductOptionDTO): IProductOption {
  return {
    id: dto.Id,
    name: dto.Name,
    displayType: dto.DisplayType,
    isRequired: dto.IsRequired,
    priceValue: dto.PriceValue ?? 0,
    values: [...(dto.Values ?? [])]
      .sort((a, b) => a.SortOrder - b.SortOrder)
      .map(v => ({
        id: v.Id,
        value: v.Value,
        label: v.Label || v.Value,
        priceValue: v.PriceValue ?? 0,
        isDefault: v.IsDefault,
        imageUrl: v.ImageUrl ? resolveMediaUrl(v.ImageUrl) : undefined,
      })),
  };
}
