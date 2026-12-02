import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Auth } from '../../../../core/services/auth';
import { VerifyEmailPage } from './verify-email-page';

function setup(query: Record<string, string>, auth: Partial<Auth>) {
  TestBed.configureTestingModule({
    imports: [VerifyEmailPage],
    providers: [
      provideRouter([]),
      { provide: Auth, useValue: auth },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (k: string) => query[k] ?? null } } } },
    ],
  });
  const fixture = TestBed.createComponent(VerifyEmailPage);
  fixture.detectChanges();
  return fixture;
}

describe('VerifyEmailPage', () => {
  it('shows the check-inbox state without a token', () => {
    const f = setup({ email: 'a@b.com' }, {});
    expect(f.componentInstance.status()).toBe('pending');
    expect(f.nativeElement.textContent).toContain('a@b.com');
  });

  it('confirms the email when email and token are present', () => {
    const confirmEmail = jasmine.createSpy('confirmEmail').and.returnValue(of(void 0));
    const f = setup({ email: 'a@b.com', token: 'tok' }, { confirmEmail });
    expect(confirmEmail).toHaveBeenCalledWith('a@b.com', 'tok');
    expect(f.componentInstance.status()).toBe('verified');
  });

  it('resends and starts a cooldown', () => {
    const resendConfirmationEmail = jasmine.createSpy('r').and.returnValue(of(void 0));
    const f = setup({ email: 'a@b.com' }, { resendConfirmationEmail });
    f.componentInstance.resend();
    expect(resendConfirmationEmail).toHaveBeenCalledWith('a@b.com');
    expect(f.componentInstance.cooldown()).toBeGreaterThan(0);
    f.destroy();
  });
});
