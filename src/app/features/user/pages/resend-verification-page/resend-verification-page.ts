import { Component, OnDestroy, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Auth } from '../../../../core/services/auth';

const RESEND_COOLDOWN_SECONDS = 30;

@Component({
  selector: 'app-resend-verification-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './resend-verification-page.html',
  styleUrl: './resend-verification-page.css',
})
export class ResendVerificationPage implements OnDestroy {
  private fb = inject(FormBuilder);
  private auth = inject(Auth);
  private route = inject(ActivatedRoute);

  loading = signal(false);
  sent = signal(false);
  error = signal('');
  cooldown = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;

  form = this.fb.group({
    email: [this.route.snapshot.queryParamMap.get('email') ?? '', [Validators.required, Validators.email]],
  });

  invalid(): boolean {
    const c = this.form.controls.email;
    return c.invalid && (c.touched || c.dirty);
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.loading() || this.cooldown() > 0) return;
    this.loading.set(true);
    this.error.set('');
    this.auth.resendConfirmationEmail(this.form.value.email!).subscribe({
      next: () => {
        this.loading.set(false);
        this.sent.set(true);
        this.startCooldown();
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err?.message || 'Could not resend the email. Try again later.');
      },
    });
  }

  private startCooldown(): void {
    this.cooldown.set(RESEND_COOLDOWN_SECONDS);
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => {
      const next = this.cooldown() - 1;
      this.cooldown.set(next);
      if (next <= 0 && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    }, 1000);
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }
}
