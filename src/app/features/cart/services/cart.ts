import { Injectable, inject, signal, computed } from '@angular/core';
import { ICartItem } from '../models/icart-item';
import { IProduct } from '../../../core/models/iproduct';
import { ApiClient } from '../../../core/services/api-client';
import { Notification } from '../../../core/services/notification';
import { CartSessionDTO, GetCartDTO } from '../../../core/models/api-dtos';

const ITEMS_KEY = 'smarthub_cart_items';
const CART_ID_KEY = 'smarthub_cart_id';
const CART_TOKEN_KEY = 'smarthub_cart_token';

// Cart state is local-first so the UI never blocks on the network, and every
// mutation is synced to the API guest-cart (X-Cart-Token) or the signed-in
// user's cart in the background.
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

  private load(): ICartItem[] {
    try { return JSON.parse(localStorage.getItem(ITEMS_KEY) || '[]'); }
    catch { return []; }
  }

  private save(): void {
    localStorage.setItem(ITEMS_KEY, JSON.stringify(this._items()));
  }

  addItem(product: IProduct, quantity = 1): void {
    this._items.update(items => {
      const existing = items.find(i => i.product.id === product.id);
      if (existing) {
        return items.map(i => i.product.id === product.id ? { ...i, quantity: i.quantity + quantity } : i);
      }
      return [...items, { product, quantity }];
    });
    this.save();
    this.sync(async () => {
      await this.ensureSession();
      const res = await this.api.post<GetCartDTO>('/cart', {
        CartId: this.cartId,
        ProductId: product.id,
        VariantId: null,
        Quantity: quantity,
      }).toPromise();
      this.reconcileIds(res);
    });
  }

  removeItem(productId: string): void {
    const item = this._items().find(i => i.product.id === productId);
    this._items.update(items => items.filter(i => i.product.id !== productId));
    this.save();
    if (item?.cartItemId && this.cartId) {
      const { cartItemId } = item;
      this.sync(async () => {
        await this.api.delete<unknown>(`/cart/${this.cartId}/items/${cartItemId}`).toPromise();
      });
    }
  }

  updateQuantity(productId: string, quantity: number): void {
    if (quantity <= 0) { this.removeItem(productId); return; }
    const item = this._items().find(i => i.product.id === productId);
    this._items.update(items =>
      items.map(i => i.product.id === productId ? { ...i, quantity } : i),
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
  }

  // Attach the anonymous cart to the user's account after login.
  claim(): void {
    const id = this.cartId;
    if (!id) return;
    this.api.post<unknown>(`/cart/${id}/claim`).subscribe({ error: () => void 0 });
  }

  // Creates a guest cart session once per browser; the token identifies the cart.
  private ensureSession(): Promise<void> {
    if (this.cartId && localStorage.getItem(CART_TOKEN_KEY)) return Promise.resolve();
    if (this.sessionPromise) return this.sessionPromise;
    this.sessionPromise = new Promise((resolve, reject) => {
      this.api.post<CartSessionDTO>('/cart/session').subscribe({
        next: session => {
          localStorage.setItem(CART_ID_KEY, session.CartId);
          if (session.GuestToken) localStorage.setItem(CART_TOKEN_KEY, session.GuestToken);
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
        const match = cart.Items.find(s => s.ProductId === i.product.id);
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
