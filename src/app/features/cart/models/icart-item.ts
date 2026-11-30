import { IProduct } from '../../../core/models/iproduct';

export interface ICartItem {
  // Server-side cart line id; empty until the item is synced with the API.
  cartItemId?: string;
  product: IProduct;
  quantity: number;
}
