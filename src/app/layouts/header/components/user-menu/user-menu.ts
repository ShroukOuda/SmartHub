import { Component, signal, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Auth } from '../../../../core/services/auth';

@Component({
  selector: 'app-user-menu',
  imports: [CommonModule, RouterLink],
  templateUrl: './user-menu.html',
  styleUrl: './user-menu.css',
})
export class UserMenu {
  open = signal(false);
  auth = inject(Auth);
  // Initials are rendered locally: no name or email is sent to a third-party avatar service.
  initials = computed(() => {
    const u = this.auth.currentUser();
    const source = (u?.name || u?.email || '?').trim();
    const parts = source.split(/\s+/).filter(Boolean);
    const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : source.slice(0, 2);
    return letters.toUpperCase();
  });
  toggleOpen(): void { this.open.update(v => !v); }
  logout(): void { this.auth.logout(); this.open.set(false); }
}
