import { IProduct } from '../../../core/models/iproduct';

export interface ICartItem {
  // Server-side cart line id; empty until the item is synced with the API.
  cartItemId?: string;
  product: IProduct;
  // Selected variant (ProductVariant id) and a short label such as "Silver / 256GB".
  variantId?: string | null;
  variantLabel?: string;
  quantity: number;
}
