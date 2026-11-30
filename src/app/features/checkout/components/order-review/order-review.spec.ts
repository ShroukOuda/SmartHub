import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { OrderReview } from './order-review';

describe('OrderReview', () => {
  let component: OrderReview;
  let fixture: ComponentFixture<OrderReview>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderReview],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    })
    .compileComponents();

    fixture = TestBed.createComponent(OrderReview);
    component = fixture.componentInstance;
    // `shipping` is a required @Input the template reads on first render.
    component.shipping = {
      firstName: 'Test',
      lastName: 'User',
      email: 'test@example.com',
      addressLine1: '1 Main St',
      city: 'Cairo',
      state: 'Cairo',
      postalCode: '11511',
      country: 'Egypt',
    };
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
