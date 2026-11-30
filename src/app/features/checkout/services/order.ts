import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, switchMap, tap } from 'rxjs';
import { ApiClient } from '../../../core/services/api-client';
import { GetOrderDTO, GetAddressDTO } from '../../../core/models/api-dtos';
import { IOrder, IAddressInput } from '../models/iorder';
import { Cart } from '../../cart/services/cart';

export function mapOrder(dto: GetOrderDTO): IOrder {
  return {
    id: dto.Id,
    orderNumber: dto.OrderNumber,
    status: dto.OrderStatus,
    paymentStatus: dto.PaymentStatus,
    shippingStatus: dto.ShippingStatus,
    subTotal: dto.SubTotal,
    taxAmount: dto.TaxAmount,
    shippingCost: dto.ShippingCost,
    discountAmount: dto.DiscountAmount,
    total: dto.TotalAmount,
    currency: dto.Currency || 'USD',
    createdAt: dto.CreatedAt,
    items: (dto.Items ?? []).map(i => ({
      id: i.Id,
      productId: i.ProductId,
      productName: i.ProductName,
      variantName: i.VariantName || undefined,
      quantity: i.Quantity,
      unitPrice: i.UnitPrice,
      totalPrice: i.TotalPrice,
    })),
  };
}

@Injectable({ providedIn: 'root' })
export class Order {
  private api = inject(ApiClient);
  private cart = inject(Cart);

  readonly lastOrder = signal<IOrder | null>(null);

  getMyOrders(): Observable<IOrder[]> {
    return this.api.get<GetOrderDTO[]>('/orders').pipe(map(list => list.map(mapOrder)));
  }

  getOrderById(id: string): Observable<IOrder> {
    return this.api.get<GetOrderDTO>(`/orders/${id}`).pipe(map(mapOrder));
  }

  // Creates the shipping address, then the order from the current cart.
  placeOrder(address: IAddressInput): Observable<IOrder> {
    const cartId = this.cart.cartId;
    return this.api
      .post<GetAddressDTO>('/addresses', {
        AddressLine1: address.addressLine1,
        AddressLine2: address.addressLine2 || null,
        City: address.city,
        State: address.state,
        PostalCode: address.postalCode,
        Country: address.country,
        IsDefault: false,
        Type: 'Shipping',
      })
      .pipe(
        switchMap(saved =>
          this.api.post<GetOrderDTO>('/orders', {
            CartId: cartId,
            ShippingAddressId: saved.Id,
            BillingAddressId: saved.Id,
          }),
        ),
        map(mapOrder),
        tap(order => {
          this.lastOrder.set(order);
          this.cart.clear();
        }),
      );
  }
}
