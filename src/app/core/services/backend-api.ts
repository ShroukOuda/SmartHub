import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from './api-client';
import { GetAddressDTO, GetCartDTO, GetOrderDTO, GetReviewDTO } from '../models/api-dtos';

// Typed wrappers for the customer-facing backend endpoints that have no
// dedicated feature service yet. Admin controllers are intentionally not
// called from the storefront. Paths are relative to environment.apiUrl.
export type Json = Record<string, unknown>;

export interface CouponResultDTO { Code: string; Subtotal: number; DiscountAmount: number; TotalAfterDiscount: number }
export interface AddressInput {
  AddressLine1: string; AddressLine2?: string | null; City: string; State: string;
  PostalCode: string; Country: string; IsDefault: boolean; Type: string;
}
export interface ReturnRequestInput {
  OrderId: string; Description?: string;
  Items: { OrderItemId: string; Quantity: number; Reason: string }[];
}

@Injectable({ providedIn: 'root' })
export class BackendApi {
  private api = inject(ApiClient);

  // --- auth (AuthenticationController)
  forgotPassword(email: string): Observable<unknown> { return this.api.post('/auth/forgot-password', JSON.stringify(email)); }
  resetPassword(dto: { Email: string; Token: string; NewPassword: string; ConfirmPassword: string }): Observable<unknown> {
    return this.api.post('/auth/reset-password', dto);
  }
  logoutAll(): Observable<unknown> { return this.api.post('/auth/logout-all'); }

  // --- addresses
  getAddresses(): Observable<GetAddressDTO[]> { return this.api.get('/addresses'); }
  getAddress(id: string): Observable<GetAddressDTO> { return this.api.get(`/addresses/${id}`); }
  addAddress(dto: AddressInput): Observable<GetAddressDTO> { return this.api.post('/addresses', dto); }
  updateAddress(id: string, dto: AddressInput): Observable<GetAddressDTO> { return this.api.put(`/addresses/${id}`, dto); }
  deleteAddress(id: string): Observable<unknown> { return this.api.delete(`/addresses/${id}`); }

  // --- cart
  getCart(): Observable<GetCartDTO> { return this.api.get('/cart'); }
  deleteCart(id: string): Observable<unknown> { return this.api.delete(`/cart/${id}`); }

  // --- coupons
  validateCoupon(cartId: string, code: string): Observable<CouponResultDTO> { return this.api.post('/coupons/validate', { CartId: cartId, Code: code }); }
  applyCoupon(cartId: string, code: string): Observable<CouponResultDTO> { return this.api.post('/coupons/apply', { CartId: cartId, Code: code }); }

  // --- notifications
  getNotifications(page = 1, size = 20): Observable<unknown> { return this.api.get('/notifications', { PageNumber: page, PageSize: size }); }
  getUnreadNotifications(page = 1, size = 20): Observable<unknown> { return this.api.get('/notifications/unread', { PageNumber: page, PageSize: size }); }
  getUnreadCount(): Observable<number> { return this.api.get('/notifications/unread-count'); }
  markNotificationRead(id: string): Observable<unknown> { return this.api.post(`/notifications/${id}/read`); }
  markAllNotificationsRead(): Observable<unknown> { return this.api.post('/notifications/read-all'); }
  getNotificationPreferences(): Observable<Json[]> { return this.api.get('/notifications/preferences'); }
  turnOffAllNotifications(): Observable<unknown> { return this.api.post('/notifications/preferences/turn-off-all'); }

  // --- orders
  cancelOrder(id: string): Observable<unknown> { return this.api.delete(`/orders/${id}`); }
  getOrder(id: string): Observable<GetOrderDTO> { return this.api.get(`/orders/${id}`); }

  // --- payments
  createCheckoutSession(orderId: string): Observable<{ CheckoutSessionUrl?: string; PaymentId: string; Status: string }> {
    return this.api.post('/payments/checkout-session', { OrderId: orderId });
  }
  getPaymentsForOrder(orderId: string): Observable<Json[]> { return this.api.get(`/payments/order/${orderId}`); }
  getPayment(id: string): Observable<Json> { return this.api.get(`/payments/${id}`); }

  // --- returns
  getReturns(): Observable<Json[]> { return this.api.get('/returns'); }
  getReturn(id: string): Observable<Json> { return this.api.get(`/returns/${id}`); }
  createReturn(dto: ReturnRequestInput): Observable<Json> { return this.api.post('/returns', dto); }
  cancelReturn(id: string): Observable<unknown> { return this.api.put(`/returns/${id}/cancel`); }

  // --- shipping
  getShipments(): Observable<Json[]> { return this.api.get('/shipping'); }
  getShipment(id: string): Observable<Json> { return this.api.get(`/shipping/${id}`); }
  getShipmentForOrder(orderId: string): Observable<Json> { return this.api.get(`/shipping/order/${orderId}`); }

  // --- reviews
  getReview(id: string): Observable<GetReviewDTO> { return this.api.get(`/reviews/${id}`); }
  addReview(dto: { Rating: number; Title: string; ProductId: string; OrderId: string }): Observable<GetReviewDTO> { return this.api.post('/reviews', dto); }
  deleteReview(id: string): Observable<unknown> { return this.api.delete(`/reviews/${id}`); }

  // --- user sessions
  getActiveSessions(): Observable<Json[]> { return this.api.get('/user-sessions/active'); }
  getAllSessions(): Observable<Json[]> { return this.api.get('/user-sessions/all'); }
  revokeSession(id: string): Observable<unknown> { return this.api.delete(`/user-sessions/${id}`); }
  revokeAllSessions(): Observable<unknown> { return this.api.delete('/user-sessions/revoke-all'); }
}
