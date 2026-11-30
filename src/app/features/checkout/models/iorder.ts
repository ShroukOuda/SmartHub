// Address the checkout form collects; maps to AddAddressDTO on the API.
export interface IAddressInput {
  firstName: string;
  lastName: string;
  email: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

// UI view of an order, mapped from GetOrderDTO.
export interface IOrderItem {
  id: string;
  productId: string;
  productName: string;
  variantName?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface IOrder {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus?: string | null;
  shippingStatus?: string | null;
  subTotal: number;
  taxAmount: number;
  shippingCost: number;
  discountAmount: number;
  total: number;
  currency: string;
  createdAt: string;
  items: IOrderItem[];
}
