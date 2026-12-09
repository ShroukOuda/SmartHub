// UI view models for product variants and options (GET /product-variants, /product-options).
export interface IProductVariant {
  id: string;
  sku: string;
  name: string;
  size?: string;
  color?: string;
  material?: string;
  priceAdjustment: number;
  stock: number;
  inStock: boolean;
}

export interface IProductOptionValue {
  id: string;
  value: string;
  label: string;
  priceValue: number;
  isDefault: boolean;
  imageUrl?: string;
}

export interface IProductOption {
  id: string;
  name: string;
  displayType: string;
  isRequired: boolean;
  priceValue: number;
  values: IProductOptionValue[];
}
