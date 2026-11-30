import { Routes } from '@angular/router';
import { cartGuard } from '../../core/guards/cart-guard';
import { authGuard } from '../../core/guards/auth-guard';

export const CHECKOUT_ROUTES: Routes = [
  {
    path: '',
    canActivate: [cartGuard, authGuard],
    loadComponent: () => import('./pages/checkout-page/checkout-page').then(m => m.CheckoutPage)
  }
];
