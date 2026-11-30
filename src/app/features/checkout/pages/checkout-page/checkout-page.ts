import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ShippingForm } from '../../components/shipping-form/shipping-form';
import { OrderReview } from '../../components/order-review/order-review';
import { OrderConfirmation } from '../../components/order-confirmation/order-confirmation';
import { Order } from '../../services/order';
import { IAddressInput, IOrder } from '../../models/iorder';

type Step = 'shipping' | 'review' | 'confirmation';

@Component({
  selector: 'app-checkout-page',
  standalone: true,
  imports: [CommonModule, ShippingForm, OrderReview, OrderConfirmation],
  templateUrl: './checkout-page.html',
  styleUrls: ['./checkout-page.css']
})
export class CheckoutPage {
  step = signal<Step>('shipping');
  shipping = signal<IAddressInput | null>(null);
  order = signal<IOrder | null>(null);
  placing = signal(false);
  error = signal('');

  steps: Step[] = ['shipping', 'review', 'confirmation'];
  labels: Record<Step, string> = { shipping: 'Shipping', review: 'Review', confirmation: 'Done' };

  private orderService = inject(Order);

  stepIndex(s: Step) { return this.steps.indexOf(s); }
  currentIndex()     { return this.steps.indexOf(this.step()); }

  onShipping(info: IAddressInput) { this.shipping.set(info); this.step.set('review'); }

  onConfirm() {
    this.placing.set(true);
    this.error.set('');
    this.orderService.placeOrder(this.shipping()!).subscribe({
      next: order => {
        this.order.set(order);
        this.placing.set(false);
        this.step.set('confirmation');
      },
      error: err => {
        this.placing.set(false);
        this.error.set(err.message || 'Could not place the order. Please try again.');
      },
    });
  }

  backToShipping() { this.step.set('shipping'); }
}
