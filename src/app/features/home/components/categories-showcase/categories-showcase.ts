import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Product } from '../../../products/services/product';
import { ICategory } from '../../../../core/models/icategory';

@Component({
  selector: 'app-categories-showcase',
  imports: [CommonModule, RouterLink],
  templateUrl: './categories-showcase.html',
  styleUrl: './categories-showcase.css',
})
export class CategoriesShowcase implements OnInit {
  categories = signal<ICategory[]>([]);
  loading = signal(true);
  private products = inject(Product);

  ngOnInit(): void {
    this.products.getCategories().subscribe({
      next: list => { this.categories.set(list); this.loading.set(false); },
      error: () => { this.categories.set([]); this.loading.set(false); },
    });
  }
}
