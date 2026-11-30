import { Component, Input, OnChanges, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StarRating } from '../../../../shared/components/star-rating/star-rating';
import { IReview } from '../../models/ireview';
import { Product } from '../../services/product';

@Component({
  selector: 'app-product-reviews',
  imports: [CommonModule, StarRating],
  templateUrl: './product-reviews.html',
  styleUrl: './product-reviews.css',
})
export class ProductReviews implements OnChanges {
  @Input({ required: true }) productId!: string;
  @Input() rating = 0;

  reviews = signal<IReview[]>([]);
  loading = signal(true);

  private productService = inject(Product);

  ngOnChanges(): void {
    this.loading.set(true);
    this.productService.getReviews(this.productId).subscribe({
      next: list => { this.reviews.set(list); this.loading.set(false); },
      error: () => { this.reviews.set([]); this.loading.set(false); },
    });
  }
}
