import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { CartItem } from './cart-item';

describe('CartItem', () => {
  let component: CartItem;
  let fixture: ComponentFixture<CartItem>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CartItem],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CartItem);
    component = fixture.componentInstance;
    // `item` is a required @Input the template reads on first render.
    component.item = {
      product: {
        id: 'p1',
        name: 'Test Product',
        price: 10,
        description: '',
        category: 'Cat',
        brand: 'Brand',
        images: [],
        thumbnail: '',
        rating: 0,
        stock: 1,
      },
      quantity: 1,
    };
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
