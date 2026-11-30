import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { CategoriesShowcase } from './categories-showcase';

describe('CategoriesShowcase', () => {
  let component: CategoriesShowcase;
  let fixture: ComponentFixture<CategoriesShowcase>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CategoriesShowcase],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CategoriesShowcase);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
