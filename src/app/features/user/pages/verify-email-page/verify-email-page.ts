import { Component, OnDestroy, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Auth } from '../../../../core/services/auth';

type Status = 'pending' | 'verifying' | 'verified' | 'failed';

const RESEND_COOLDOWN_SECONDS = 30;

/**
 * Two states in one route:
 *  - with ?email=&token= it confirms the address with the backend;
 *  - with only ?email= (right after sign up) it tells the user to check their inbox.
 */
@Component({
  selector: 'app-verify-email-page',
  imports: [RouterLink],
  templateUrl: './verify-email-page.html',
  styleUrl: './verify-email-page.css',
})
export class VerifyEmailPage implements OnDestroy {
  private auth = inject(Auth);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  status = signal<Status>('pending');
  email = signal('');
  error = signal('');
  resendMessage = signal('');
  resendError = signal('');
  resending = signal(false);
  cooldown = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    const q = this.route.snapshot.queryParamMap;
    const email = q.get('email') ?? '';
    const token = q.get('token') ?? '';
    this.email.set(email);
    if (email && token) {
      this.status.set('verifying');
      this.auth.confirmEmail(email, token).subscribe({
        next: () => this.status.set('verified'),
        error: (err) => {
          this.error.set(err?.message || 'We could not verify your email. The link may have expired.');
          this.status.set('failed');
        },
      });
    }
  }

  resend(): void {
    const email = this.email();
    if (!email || this.resending() || this.cooldown() > 0) return;
    this.resending.set(true);
    this.resendMessage.set('');
    this.resendError.set('');
    this.auth.resendConfirmationEmail(email).subscribe({
      next: () => {
        this.resending.set(false);
        this.resendMessage.set('A new verification email is on its way.');
        this.startCooldown();
      },
      error: (err) => {
        this.resending.set(false);
        this.resendError.set(err?.message || 'Could not resend the email. Try again later.');
      },
    });
  }

  goToLogin(): void {
    this.router.navigate(['/user/login'], { queryParams: { verified: 1 } });
  }

  private startCooldown(): void {
    this.cooldown.set(RESEND_COOLDOWN_SECONDS);
    this.clearTimer();
    this.timer = setInterval(() => {
      const next = this.cooldown() - 1;
      this.cooldown.set(next);
      if (next <= 0) this.clearTimer();
    }, 1000);
  }

  private clearTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  ngOnDestroy(): void {
    this.clearTimer();
  }
}
