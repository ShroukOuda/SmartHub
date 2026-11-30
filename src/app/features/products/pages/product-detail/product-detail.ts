import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IProduct } from '../../../../core/models/iproduct';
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
    this.productService.getProductById(id).subscribe({
      next: p => {
        this.product.set(p);
        this.selectedImage.set(p.images[0]);
        this.loading.set(false);
      },
      error: () => {
        this.product.set(null);
        this.error.set('Could not load this product.');
        this.loading.set(false);
      },
    });
  }

  addToCart(): void {
    const p = this.product();
    if (p) {
      this.cart.addItem(p, this.quantity());
      this.notify.success(`${p.name} added to cart`);
    }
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

  increment(): void { if (this.quantity() < (this.product()?.stock ?? 1)) this.quantity.update(q => q + 1); }
  decrement(): void { if (this.quantity() > 1) this.quantity.update(q => q - 1); }
}
