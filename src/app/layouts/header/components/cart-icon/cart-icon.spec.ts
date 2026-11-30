import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { CartIcon } from './cart-icon';

describe('CartIcon', () => {
  let component: CartIcon;
  let fixture: ComponentFixture<CartIcon>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CartIcon],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CartIcon);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
