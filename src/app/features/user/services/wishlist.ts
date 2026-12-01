import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from '../../../core/services/api-client';
import { GetWishlistDTO } from '../../../core/models/api-dtos';

@Injectable({ providedIn: 'root' })
export class Wishlist {
  private api = inject(ApiClient);

  list(): Observable<GetWishlistDTO[]> {
    return this.api.get<GetWishlistDTO[]>('/wishlist');
  }

  add(productId: string): Observable<unknown> {
    // The backend takes the owner from the JWT; a client-supplied user id
    // is ignored, so only the product id is sent.
    return this.api.post<unknown>('/wishlist', { ProductId: productId });
  }

  remove(wishlistItemId: string): Observable<unknown> {
    return this.api.delete<unknown>(`/wishlist/${wishlistItemId}`);
  }
}
