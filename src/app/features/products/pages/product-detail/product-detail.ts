import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IProduct } from '../../../../core/models/iproduct';
import { IProductVariant, IProductOption } from '../../../../core/models/ivariant';
import { forkJoin, of, catchError } from 'rxjs';
import { Product } from '../../services/product';
import { Cart } from '../../../cart/services/cart';
import { Notification } from '../../../../core/services/notification';
import { Auth } from '../../../../core/services/auth';
import { Wishlist } from '../../../user/services/wishlist';
import { StarRating } from '../../../../shared/components/star-rating/star-rating';
import { ProductReviews } from '../../components/product-reviews/product-reviews';
import { RelatedProducts } from '../../components/related-products/related-products';

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, StarRating, ProductReviews, RelatedProducts],
  templateUrl: './product-detail.html',
  styleUrls: ['./product-detail.css']
})
export class ProductDetail implements OnInit {
  product = signal<IProduct | null>(null);
  selectedImage = signal<string>('');
  quantity = signal(1);
  loading = signal(true);
  error = signal('');
  variants = signal<IProductVariant[]>([]);
  options = signal<IProductOption[]>([]);
  selectedVariantId = signal<string | null>(null);
  selectedOptions = signal<Record<string, string>>({}); // optionId -> valueId
  alertOn = signal(false);

  selectedVariant = computed(() => this.variants().find(v => v.id === this.selectedVariantId()) ?? null);

  // Base price + variant adjustment + option surcharges.
  unitPrice = computed(() => {
    const p = this.product();
    if (!p) return 0;
    let price = p.price + (this.selectedVariant()?.priceAdjustment ?? 0);
    for (const o of this.options()) {
      price += o.priceValue;
      const v = o.values.find(x => x.id === this.selectedOptions()[o.id]);
      if (v) price += v.priceValue;
    }
    return Math.max(price, 0);
  });

  availableStock = computed(() => {
    const p = this.product();
    const v = this.selectedVariant();
    return v ? v.stock : (p?.stock ?? 0);
  });

  missingRequired = computed(() =>
    this.options().filter(o => o.isRequired && !this.selectedOptions()[o.id]).map(o => o.name),
  );

  private route = inject(ActivatedRoute);
  private productService = inject(Product);
  private cart = inject(Cart);
  private notify = inject(Notification);
  auth = inject(Auth);
  private wishlist = inject(Wishlist);

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (!id) { this.error.set('Product not found.'); this.loading.set(false); return; }
      this.load(id);
    });
  }

  private load(id: string): void {
    this.loading.set(true);
    this.error.set('');
    this.variants.set([]);
    this.options.set([]);
    this.selectedVariantId.set(null);
    this.selectedOptions.set({});
    this.quantity.set(1);
    forkJoin({
      product: this.productService.getProductById(id),
      variants: this.productService.getVariants(id).pipe(catchError(() => of([] as IProductVariant[]))),
      options: this.productService.getOptions(id).pipe(catchError(() => of([] as IProductOption[]))),
    }).subscribe({
      next: ({ product: p, variants, options }) => {
        this.product.set(p);
        this.selectedImage.set(p.images[0]);
        this.variants.set(variants);
        this.options.set(options);
        const firstInStock = variants.find(v => v.inStock) ?? variants[0];
        this.selectedVariantId.set(firstInStock?.id ?? null);
        const defaults: Record<string, string> = {};
        for (const o of options) {
          const d = o.values.find(v => v.isDefault);
          if (d) defaults[o.id] = d.id;
        }
        this.selectedOptions.set(defaults);
        this.loading.set(false);
      },
      error: () => {
        this.product.set(null);
        this.error.set('Could not load this product.');
        this.loading.set(false);
      },
    });
  }

  selectVariant(v: IProductVariant): void {
    this.selectedVariantId.set(v.id);
    this.quantity.set(1);
  }

  selectOption(optionId: string, valueId: string): void {
    this.selectedOptions.update(m => ({ ...m, [optionId]: valueId }));
  }

  addToCart(): void {
    const p = this.product();
    if (!p) return;
    const missing = this.missingRequired();
    if (missing.length) {
      this.notify.info(`Choose: ${missing.join(', ')}`);
      return;
    }
    const v = this.selectedVariant();
    const parts: string[] = [];
    if (v) parts.push(v.name);
    for (const o of this.options()) {
      const val = o.values.find(x => x.id === this.selectedOptions()[o.id]);
      if (val) parts.push(`${o.name}: ${val.label}`);
    }
    const priced: IProduct = { ...p, price: this.unitPrice() };
    this.cart.addItem(priced, this.quantity(), v ? { id: v.id, label: parts.join(' / ') } : null);
    this.notify.success(`${p.name} added to cart`);
  }

  toggleStockAlert(): void {
    const p = this.product();
    if (!p) return;
    if (!this.auth.isLoggedIn()) { this.notify.info('Sign in to get a back-in-stock alert'); return; }
    const req = this.alertOn()
      ? this.productService.unsubscribeStockAlert(p.id)
      : this.productService.subscribeStockAlert(p.id);
    req.subscribe({
      next: () => {
        this.alertOn.update(x => !x);
        this.notify.success(this.alertOn() ? 'We will tell you when it is back' : 'Stock alert removed');
      },
      error: err => this.notify.error(err.message || 'Could not update the stock alert'),
    });
  }

  addToWishlist(): void {
    const p = this.product();
    if (!p) return;
    if (!this.auth.isLoggedIn()) {
      this.notify.info('Sign in to save items to your wishlist');
      return;
    }
    this.wishlist.add(p.id).subscribe({
      next: () => this.notify.success(`${p.name} saved to wishlist`),
      error: err => this.notify.error(err.message || 'Could not add to wishlist'),
    });
  }

  increment(): void { if (this.quantity() < this.availableStock()) this.quantity.update(q => q + 1); }
  decrement(): void { if (this.quantity() > 1) this.quantity.update(q => q - 1); }
}
