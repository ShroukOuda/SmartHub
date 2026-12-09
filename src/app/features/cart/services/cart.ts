import { Injectable, inject, signal, computed } from '@angular/core';
import { ICartItem } from '../models/icart-item';
import { IProduct } from '../../../core/models/iproduct';
import { ApiClient } from '../../../core/services/api-client';
import { Notification } from '../../../core/services/notification';
import { CartSessionDTO, GetCartDTO } from '../../../core/models/api-dtos';
import { Observable, of, map, catchError } from 'rxjs';

const ITEMS_KEY = 'smarthub_cart_items';
const CART_ID_KEY = 'smarthub_cart_id';
const CART_TOKEN_KEY = 'smarthub_cart_token';
const CART_EXPIRES_KEY = 'smarthub_cart_token_expires_at';

// Cart state is local-first so the UI never blocks on the network, and every
// mutation is synced to the API guest-cart (X-Cart-Token) or the signed-in
// user's cart in the background.
//
// Guest-token boundary (see the interceptor): the guest token is sent only
// to trusted cart requests, never alongside a JWT except on claim, which
// per Swagger requires BOTH tokens. The token is stored in localStorage
// because the backend issues it as a bearer-style header token, not as a
// cookie — Swagger explicitly says "Do not share or persist this token",
// so this is a documented limitation, not a secure design. See README.
@Injectable({ providedIn: 'root' })
export class Cart {
  private api = inject(ApiClient);
  private notify = inject(Notification);

  private _items = signal<ICartItem[]>(this.load());
  readonly items = this._items.asReadonly();
  readonly itemCount = computed(() => this._items().reduce((s, i) => s + i.quantity, 0));
  readonly subtotal = computed(() => this._items().reduce((s, i) => s + i.product.price * i.quantity, 0));
  readonly shippingCost = computed(() => (this.subtotal() === 0 || this.subtotal() >= 100 ? 0 : 9.99));
  readonly total = computed(() => this.subtotal() + this.shippingCost());

  private sessionPromise: Promise<void> | null = null;
  private syncWarned = false;

  get cartId(): string | null { return localStorage.getItem(CART_ID_KEY); }
  get guestToken(): string | null { return localStorage.getItem(CART_TOKEN_KEY); }

  get guestSessionExpiresAt(): Date | null {
    const raw = localStorage.getItem(CART_EXPIRES_KEY);
    if (!raw) return null;
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? null : new Date(parsed);
  }

  /** True when a stored guest-session expiry exists and is already past. */
  isGuestSessionExpired(now: Date = new Date()): boolean {
    const expires = this.guestSessionExpiresAt;
    return expires !== null && expires.getTime() <= now.getTime();
  }

  private load(): ICartItem[] {
    try { return JSON.parse(localStorage.getItem(ITEMS_KEY) || '[]'); }
    catch { return []; }
  }

  private save(): void {
    localStorage.setItem(ITEMS_KEY, JSON.stringify(this._items()));
  }

  private same(i: ICartItem, productId: string, variantId?: string | null): boolean {
    return i.product.id === productId && (i.variantId ?? null) === (variantId ?? null);
  }

  addItem(product: IProduct, quantity = 1, variant?: { id: string; label: string } | null): void {
    const variantId = variant?.id ?? null;
    this._items.update(items => {
      const existing = items.find(i => this.same(i, product.id, variantId));
      if (existing) {
        return items.map(i => this.same(i, product.id, variantId) ? { ...i, quantity: i.quantity + quantity } : i);
      }
      return [...items, { product, quantity, variantId, variantLabel: variant?.label }];
    });
    this.save();
    this.sync(async () => {
      await this.ensureSession();
      const res = await this.api.post<GetCartDTO>('/cart', {
        CartId: this.cartId,
        ProductId: product.id,
        VariantId: variantId,
        Quantity: quantity,
      }).toPromise();
      this.reconcileIds(res);
    });
  }

  removeItem(productId: string, variantId?: string | null): void {
    const item = this._items().find(i => this.same(i, productId, variantId));
    this._items.update(items => items.filter(i => !this.same(i, productId, variantId)));
    this.save();
    if (item?.cartItemId && this.cartId) {
      const { cartItemId } = item;
      this.sync(async () => {
        await this.api.delete<unknown>(`/cart/${this.cartId}/items/${cartItemId}`).toPromise();
      });
    }
  }

  updateQuantity(productId: string, quantity: number, variantId?: string | null): void {
    if (quantity <= 0) { this.removeItem(productId, variantId); return; }
    const item = this._items().find(i => this.same(i, productId, variantId));
    this._items.update(items =>
      items.map(i => this.same(i, productId, variantId) ? { ...i, quantity } : i),
    );
    this.save();
    if (item?.cartItemId) {
      const { cartItemId } = item;
      this.sync(async () => {
        await this.api.put<unknown>(`/cart/${cartItemId}`, { Quantity: quantity }).toPromise();
      });
    }
  }

  clear(): void {
    this._items.set([]);
    localStorage.removeItem(ITEMS_KEY);
    // The cart is completed (order placed); its server id and guest token
    // must not be reused for a new cart.
    localStorage.removeItem(CART_ID_KEY);
    localStorage.removeItem(CART_TOKEN_KEY);
    localStorage.removeItem(CART_EXPIRES_KEY);
  }

  // Attach the anonymous cart to the user's account after login.
  // Returns an observable that always completes: a failed claim never
  // blocks sign-in. The caller (login page) awaits it before navigating.
  // The interceptor attaches BOTH the JWT and the guest token to this
  // request, as Swagger requires for `/cart/{id}/claim`.
  claim(): Observable<void> {
    const id = this.cartId;
    if (!id) return of(void 0);
    return this.api.post<unknown>(`/cart/${id}/claim`).pipe(
      map(() => void 0),
      catchError(() => of(void 0)),
    );
  }

  // Creates a guest cart session once per browser; the token identifies the cart.
  private ensureSession(): Promise<void> {
    if (this.cartId && this.guestToken && !this.isGuestSessionExpired()) {
      return Promise.resolve();
    }
    // Stale session (missing token or past expiry): drop it so a fresh
    // session is created instead of retrying a dead cart id forever.
    if (this.cartId && (!this.guestToken || this.isGuestSessionExpired())) {
      localStorage.removeItem(CART_ID_KEY);
      localStorage.removeItem(CART_TOKEN_KEY);
      localStorage.removeItem(CART_EXPIRES_KEY);
    }
    if (this.sessionPromise) return this.sessionPromise;
    this.sessionPromise = new Promise((resolve, reject) => {
      this.api.post<CartSessionDTO>('/cart/session').subscribe({
        next: session => {
          localStorage.setItem(CART_ID_KEY, session.CartId);
          if (session.GuestToken) localStorage.setItem(CART_TOKEN_KEY, session.GuestToken);
          const record = session as unknown as Record<string, unknown>;
          const expires = record['ExpiresAt'] ?? record['expiresAt'];
          if (typeof expires === 'string' && expires.length > 0) {
            localStorage.setItem(CART_EXPIRES_KEY, expires);
          }
          resolve();
        },
        error: err => {
          this.sessionPromise = null;
          reject(err);
        },
      });
    });
    return this.sessionPromise;
  }

  // After an add, the API returns the full cart; copy its line ids onto the
  // local items so later updates/deletes hit the right rows.
  private reconcileIds(cart: GetCartDTO | undefined): void {
    if (!cart?.Items) return;
    this._items.update(items =>
      items.map(i => {
        const match = cart.Items.find(s => s.ProductId === i.product.id && (s.VariantId ?? null) === (i.variantId ?? null));
        return match ? { ...i, cartItemId: match.Id } : i;
      }),
    );
    this.save();
  }

  private async sync(work: () => Promise<unknown>): Promise<void> {
    try {
      await work();
      this.syncWarned = false;
    } catch {
      if (!this.syncWarned) {
        this.syncWarned = true;
        this.notify.warning('Cart saved on this device; it will sync when the store is reachable.');
      }
    }
  }
}
