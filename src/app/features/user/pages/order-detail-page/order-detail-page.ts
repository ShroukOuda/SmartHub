import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Order } from '../../../checkout/services/order';
import { IOrder } from '../../../checkout/models/iorder';

@Component({
  selector: 'app-order-detail-page',
  imports: [CommonModule, RouterLink],
  templateUrl: './order-detail-page.html',
  styleUrl: './order-detail-page.css',
})
export class OrderDetailPage implements OnInit {
  order = signal<IOrder | null>(null);
  loading = signal(true);
  error = signal('');

  private route = inject(ActivatedRoute);
  private orderService = inject(Order);

  ngOnInit(): void {
    this.route.paramMap.subscribe(p => {
      const id = p.get('id');
      if (!id) { this.error.set('Order not found.'); this.loading.set(false); return; }
      this.orderService.getOrderById(id).subscribe({
        next: o => { this.order.set(o); this.loading.set(false); },
        error: () => { this.error.set('Could not load this order.'); this.loading.set(false); },
      });
    });
  }
}
