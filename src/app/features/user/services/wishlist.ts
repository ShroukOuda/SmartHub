import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from '../../../core/services/api-client';
import { Auth } from '../../../core/services/auth';
import { GetWishlistDTO } from '../../../core/models/api-dtos';

@Injectable({ providedIn: 'root' })
export class Wishlist {
  private api = inject(ApiClient);
  private auth = inject(Auth);

  list(): Observable<GetWishlistDTO[]> {
    return this.api.get<GetWishlistDTO[]>('/wishlist');
  }

  add(productId: string): Observable<unknown> {
    return this.api.post<unknown>('/wishlist', {
      ProductId: productId,
      UserId: this.auth.currentUser()?.id,
    });
  }

  remove(wishlistItemId: string): Observable<unknown> {
    return this.api.delete<unknown>(`/wishlist/${wishlistItemId}`);
  }
}
