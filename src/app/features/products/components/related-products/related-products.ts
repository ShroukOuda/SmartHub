import { Component, Input, OnChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Product } from '../../services/product';
import { IProduct } from '../../../../core/models/iproduct';
import { ProductCard } from '../../../../shared/components/product-card/product-card';

@Component({
  selector: 'app-related-products',
  imports: [CommonModule, ProductCard],
  templateUrl: './related-products.html',
  styleUrl: './related-products.css',
})
export class RelatedProducts implements OnChanges {
  @Input({ required: true }) product!: IProduct;
  related: IProduct[] = [];

  private products = inject(Product);

  ngOnChanges(): void {
    this.products.getSimilar(this.product.id).subscribe({
      next: list => { this.related = list.filter(p => p.id !== this.product.id).slice(0, 4); },
      error: () => { this.related = []; },
    });
  }
}
