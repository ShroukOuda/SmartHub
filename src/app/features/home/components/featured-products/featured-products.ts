import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IProduct } from '../../../../core/models/iproduct';
import { ProductCard } from '../../../../shared/components/product-card/product-card';
import { Home } from '../../services/home';

type SectionKind = 'featured' | 'new' | 'best' | 'hot';

@Component({
  selector: 'app-featured-products',
  imports: [CommonModule, RouterLink, ProductCard],
  templateUrl: './featured-products.html',
  styleUrl: './featured-products.css',
})
export class FeaturedProducts implements OnInit {
  @Input() kind: SectionKind = 'featured';
  @Input() title = 'Featured Products';
  @Input() subtitle = 'Hand-picked by our tech experts';

  products = signal<IProduct[]>([]);
  loading = signal(true);
  skeletons = Array.from({ length: 4 });

  private home = inject(Home);

  ngOnInit(): void {
    this.home.getHomepage().subscribe({
      next: data => {
        const byKind: Record<SectionKind, IProduct[]> = {
          featured: data.featured,
          new: data.newArrivals,
          best: data.bestSellers,
          hot: data.hotDeals,
        };
        this.products.set(byKind[this.kind]);
        this.loading.set(false);
      },
      error: () => {
        this.products.set([]);
        this.loading.set(false);
      },
    });
  }
}
