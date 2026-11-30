import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Order } from '../../../checkout/services/order';
import { IOrder } from '../../../checkout/models/iorder';

@Component({
  selector: 'app-orders-page',
  imports: [CommonModule, RouterLink],
  templateUrl: './orders-page.html',
  styleUrl: './orders-page.css',
})
export class OrdersPage implements OnInit {
  orders = signal<IOrder[]>([]);
  loading = signal(true);
  error = signal('');

  private orderService = inject(Order);

  ngOnInit(): void {
    this.orderService.getMyOrders().subscribe({
      next: list => { this.orders.set(list); this.loading.set(false); },
      error: () => { this.error.set('Could not load your orders.'); this.loading.set(false); },
    });
  }
}
