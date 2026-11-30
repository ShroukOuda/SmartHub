import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiClient } from '../../../core/services/api-client';
import { IProduct } from '../../../core/models/iproduct';
import { HomepageDTO } from '../../../core/models/api-dtos';
import { mapProductListItem } from '../../../core/models/mappers';

export interface HomepageData {
  featured: IProduct[];
  newArrivals: IProduct[];
  bestSellers: IProduct[];
  hotDeals: IProduct[];
}

@Injectable({ providedIn: 'root' })
export class Home {
  private api = inject(ApiClient);

  getHomepage(): Observable<HomepageData> {
    return this.api.get<HomepageDTO>('/homepage').pipe(
      map(dto => ({
        featured: (dto.FeaturedProducts ?? []).map(mapProductListItem),
        newArrivals: (dto.NewArrivals ?? []).map(mapProductListItem),
        bestSellers: (dto.BestSellers ?? []).map(mapProductListItem),
        hotDeals: (dto.HotDeals ?? []).map(mapProductListItem),
      })),
    );
  }
}
