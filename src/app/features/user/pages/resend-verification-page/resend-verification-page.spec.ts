import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Auth } from '../../../../core/services/auth';
import { ResendVerificationPage } from './resend-verification-page';

describe('ResendVerificationPage', () => {
  it('prefills the email and submits it', () => {
    const resend = jasmine.createSpy('resend').and.returnValue(of(void 0));
    TestBed.configureTestingModule({
      imports: [ResendVerificationPage],
      providers: [
        provideRouter([]),
        { provide: Auth, useValue: { resendConfirmationEmail: resend } },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (k: string) => (k === 'email' ? 'a@b.com' : null) } } } },
      ],
    });
    const f = TestBed.createComponent(ResendVerificationPage);
    f.detectChanges();
    f.componentInstance.onSubmit();
    expect(resend).toHaveBeenCalledWith('a@b.com');
    expect(f.componentInstance.sent()).toBeTrue();
    f.destroy();
  });

  it('does not submit an invalid email', () => {
    const resend = jasmine.createSpy('resend');
    TestBed.configureTestingModule({
      imports: [ResendVerificationPage],
      providers: [
        provideRouter([]),
        { provide: Auth, useValue: { resendConfirmationEmail: resend } },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => null } } } },
      ],
    });
    const f = TestBed.createComponent(ResendVerificationPage);
    f.detectChanges();
    f.componentInstance.onSubmit();
    expect(resend).not.toHaveBeenCalled();
  });
});
