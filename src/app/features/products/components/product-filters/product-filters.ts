import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IProductFilters } from '../../models/iproduct-filters';
import { ICategory } from '../../../../core/models/icategory';
import { IBrand } from '../../../../core/models/ibrand';

@Component({
  selector: 'app-product-filters',
  imports: [CommonModule, FormsModule],
  templateUrl: './product-filters.html',
  styleUrl: './product-filters.css',
})
export class ProductFilters {
  @Input() filters: IProductFilters = {};
  @Input() categories: ICategory[] = [];
  @Input() brands: IBrand[] = [];
  @Output() filtersChange = new EventEmitter<IProductFilters>();

  // The API filters by a single category / brand, so toggles behave like radios.
  toggleCategory(id: string) {
    this.emit({ categoryId: this.filters.categoryId === id ? undefined : id });
  }

  toggleBrand(id: string) {
    this.emit({ brandId: this.filters.brandId === id ? undefined : id });
  }

  setMin(v: number) { this.emit({ minPrice: v || undefined }); }
  setMax(v: number) { this.emit({ maxPrice: v || undefined }); }
  reset() { this.filtersChange.emit({ search: this.filters.search }); }

  private emit(patch: Partial<IProductFilters>) {
    this.filtersChange.emit({ ...this.filters, ...patch });
  }
}
