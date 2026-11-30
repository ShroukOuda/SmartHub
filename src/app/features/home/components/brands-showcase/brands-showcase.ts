import { Component, OnInit, inject, signal } from '@angular/core';
import { Product } from '../../../products/services/product';
import { IBrand } from '../../../../core/models/ibrand';

@Component({
  selector: 'app-brands-showcase',
  imports: [],
  templateUrl: './brands-showcase.html',
  styleUrl: './brands-showcase.css',
})
export class BrandsShowcase implements OnInit {
  brands = signal<IBrand[]>([]);
  private products = inject(Product);

  ngOnInit(): void {
    this.products.getBrands().subscribe({
      next: list => this.brands.set(list),
      error: () => this.brands.set([]),
    });
  }
}
