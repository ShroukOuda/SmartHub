import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { Product } from '../../services/product';
import { IProductFilters, ProductSort } from '../../models/iproduct-filters';
import { IProduct } from '../../../../core/models/iproduct';
import { ICategory } from '../../../../core/models/icategory';
import { IBrand } from '../../../../core/models/ibrand';
import { ProductCard } from '../../../../shared/components/product-card/product-card';
import { ProductFilters } from '../../components/product-filters/product-filters';
import { ProductSorting } from '../../components/product-sorting/product-sorting';

const PAGE_SIZE = 12;

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [CommonModule, ProductCard, ProductFilters, ProductSorting],
  templateUrl: './product-list.html',
  styleUrls: ['./product-list.css']
})
export class ProductList implements OnInit {
  products = signal<IProduct[]>([]);
  filters = signal<IProductFilters>({});
  loading = signal(true);
  error = signal('');
  totalCount = signal(0);
  pageNumber = signal(1);
  totalPages = signal(1);
  skeletons = Array.from({ length: 8 });

  categories = signal<ICategory[]>([]);
  brands = signal<IBrand[]>([]);

  constructor(private productService: Product, private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.productService.getCategories().subscribe({
      next: list => this.categories.set(list),
      error: () => this.categories.set([]),
    });
    this.productService.getBrands().subscribe({
      next: list => this.brands.set(list),
      error: () => this.brands.set([]),
    });

    this.route.queryParams.subscribe(params => {
      const init: IProductFilters = { ...this.filters() };
      init.search = params['search'] || undefined;
      init.categoryId = params['categoryId'] || undefined;
      init.brandId = params['brandId'] || undefined;
      this.filters.set(init);
      this.pageNumber.set(1);
      this.load();
    });
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.productService
      .getFiltered({ ...this.filters(), pageNumber: this.pageNumber(), pageSize: PAGE_SIZE })
      .subscribe({
        next: result => {
          this.products.set(result.Items);
          this.totalCount.set(result.TotalCount);
          this.totalPages.set(Math.max(1, Math.ceil(result.TotalCount / result.PageSize)));
          this.loading.set(false);
        },
        error: () => {
          this.products.set([]);
          this.error.set('Could not load products. The store may be waking up — try again.');
          this.loading.set(false);
        },
      });
  }

  onFiltersChange(f: IProductFilters): void {
    this.filters.set(f);
    this.pageNumber.set(1);
    this.load();
  }

  onSortChange(s: string): void {
    this.filters.update(f => ({ ...f, sort: s as ProductSort }));
    this.pageNumber.set(1);
    this.load();
  }

  goToPage(p: number): void {
    if (p < 1 || p > this.totalPages()) return;
    this.pageNumber.set(p);
    this.load();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  pages(): number[] {
    return Array.from({ length: this.totalPages() }, (_, i) => i + 1);
  }
}
