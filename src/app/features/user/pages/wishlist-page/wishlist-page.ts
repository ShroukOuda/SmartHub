import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Wishlist } from '../../services/wishlist';
import { Notification } from '../../../../core/services/notification';
import { GetWishlistDTO } from '../../../../core/models/api-dtos';

@Component({
  selector: 'app-wishlist-page',
  imports: [CommonModule, RouterLink],
  templateUrl: './wishlist-page.html',
  styleUrl: './wishlist-page.css',
})
export class WishlistPage implements OnInit {
  items = signal<GetWishlistDTO[]>([]);
  loading = signal(true);
  error = signal('');

  private wishlist = inject(Wishlist);
  private notify = inject(Notification);

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.wishlist.list().subscribe({
      next: list => { this.items.set(list); this.loading.set(false); },
      error: () => { this.error.set('Could not load your wishlist.'); this.loading.set(false); },
    });
  }

  remove(id: string): void {
    this.wishlist.remove(id).subscribe({
      next: () => this.items.update(list => list.filter(i => i.Id !== id)),
      error: () => this.notify.error('Could not remove the item.'),
    });
  }
}
