// Raw DTO shapes returned by the ECommerce API (PascalCase, see ECommerce.Application/DTO).
export interface GetProductsDTO {
  Id: string;
  Name: string;
  Description: string | null;
  BasePrice: number;
  SalePrice: number;
  StockQuantity: number;
  SKU: string;
  CategoryName: string;
  BrandName: string;
  IsOnSale: boolean;
  DiscountPercentage: number;
  IsFeatured: boolean;
  IsNewArrival: boolean;
  IsHotDeal: boolean;
  IsTopRated: boolean;
  IsBestSeller: boolean;
  AverageRating: number;
  ProductMainImageUrl: string | null;
}

export interface GetProductDetailsDTO extends Omit<GetProductsDTO, 'ProductMainImageUrl'> {
  ImageUrls: string[];
  StockStatus: string;
}

export interface GetCategoryDTO {
  Id: string;
  Name: string;
  Description: string;
  Slug: string;
  CategoryImage: string[];
}

export interface GetBrandDTO {
  Id: string;
  Name: string;
  Slug: string;
  Status: string;
}

export interface HomepageDTO {
  FeaturedProducts: GetProductsDTO[];
  NewArrivals: GetProductsDTO[];
  BestSellers: GetProductsDTO[];
  HotDeals: GetProductsDTO[];
}

export interface AuthResultDTO {
  UserId: string;
  FullName: string;
  PhoneNumber: string;
  Email: string;
  AccessToken: string;
  AccessTokenExpiresAt: string;
  RefreshToken: string;
  RefreshTokenExpiresAt: string;
  Roles: string[];
}

export interface CartSessionDTO {
  CartId: string;
  GuestToken: string | null;
  ExpiresAt: string;
}

export interface GetCartItemDTO {
  Id: string;
  ProductId: string;
  ProductName: string;
  VariantId: string | null;
  Quantity: number;
  Price: number;
}

export interface GetCartDTO {
  Id: string;
  UserId: string | null;
  Status: string;
  DiscountAmount: number;
  ExpiresAt: string;
  Items: GetCartItemDTO[];
}

export interface GetWishlistDTO {
  Id: string;
  ProductId: string;
  ProductName: string;
  UserId: string;
  Status: string;
  CreatedAt: string;
}

export interface GetReviewDTO {
  Id: string;
  Rating: number;
  Title: string;
  IsVerifiedPurchase: boolean;
  HelpfulCount: number;
  Status: string;
  ProductId: string;
  UserId: string;
  CreatedAt: string;
}

export interface GetAddressDTO {
  Id: string;
  UserId: string;
  Status: string;
  AddressLine1: string;
  AddressLine2?: string | null;
  City: string;
  State: string;
  PostalCode: string;
  Country: string;
  IsDefault: boolean;
  Type: string;
}

export interface GetOrderItemDTO {
  Id: string;
  ProductName: string;
  VariantName: string;
  Quantity: number;
  UnitPrice: number;
  TotalPrice: number;
  ProductId: string;
  ProductVariantId: string | null;
}

export interface GetOrderDTO {
  Id: string;
  OrderNumber: string;
  OrderType: string;
  OrderStatus: string;
  SubTotal: number;
  TaxAmount: number;
  ShippingCost: number;
  TotalAmount: number;
  DiscountAmount: number;
  CouponCode: string | null;
  ShippingStatus: string | null;
  PaymentStatus: string | null;
  Currency: string;
  CreatedAt: string;
  Items: GetOrderItemDTO[];
}

export interface GetProductVariantDTO {
  Id: string;
  Sku: string;
  VariantName: string;
  Size?: string | null;
  Color?: string | null;
  Material?: string | null;
  PriceAdjustment: number;
  StockQuantity: number;
  StockStatus: string;
  Status: string;
  ProductId: string;
}

export interface GetProductOptionValueDTO {
  Id: string;
  Value: string;
  Label: string;
  PriceValue: number;
  IsDefault: boolean;
  SortOrder: number;
  ImageUrl: string;
  OptionId: string;
}

export interface GetProductOptionDTO {
  Id: string;
  Name: string;
  DisplayType: string;
  Type: string;
  AttributeKey: string;
  IsRequired: boolean;
  PriceValue: number;
  SortOrder: number;
  ProductId: string;
  Values: GetProductOptionValueDTO[];
}
