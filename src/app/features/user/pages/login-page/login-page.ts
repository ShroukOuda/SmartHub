import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { switchMap } from 'rxjs';
import { Auth } from '../../../../core/services/auth';
import { Cart } from '../../../cart/services/cart';
import { getSafeReturnUrl } from '../../../../core/security/return-url';

@Component({
  selector: 'app-login-page',
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './login-page.html',
  styleUrl: './login-page.css',
})
export class LoginPage {
  error = signal('');
  info = signal('');
  loading = signal(false);
  needsVerification = signal(false);

  private fb = inject(FormBuilder);
  private auth = inject(Auth);
  private cart = inject(Cart);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  form = this.fb.group({
    email:    ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  constructor() {
    const q = this.route.snapshot.queryParamMap;
    if (q.get('verified')) {
      this.info.set('Email verified. You can sign in now.');
    } else if (q.get('registered')) {
      this.info.set('Account created. Confirm your email if asked, then sign in.');
    }
  }

  invalid(name: 'email' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.needsVerification.set(false);
    // Login, then claim the guest cart BEFORE navigating away, so the
    // claim is not lost by a race with navigation. `claim()` swallows
    // its own errors and always completes, so a failed claim never
    // blocks a successful sign-in.
    this.auth
      .login(this.form.value.email!, this.form.value.password!)
      .pipe(switchMap(() => this.cart.claim()))
      .subscribe({
        next: () => {
          // Only same-origin relative return URLs are honoured; anything
          // else falls back to the home page. This prevents open redirects.
          const returnUrl =
            getSafeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl')) ?? '/';
          this.router.navigateByUrl(returnUrl);
        },
        error: (err) => {
          this.loading.set(false);
          const message: string = err.message || 'Sign in failed. Check your credentials.';
          this.error.set(message);
          this.needsVerification.set(/confirm your email/i.test(message));
        },
      });
  }
}
