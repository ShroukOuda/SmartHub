import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { CartSummary } from './cart-summary';

describe('CartSummary', () => {
  let component: CartSummary;
  let fixture: ComponentFixture<CartSummary>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CartSummary],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CartSummary);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
