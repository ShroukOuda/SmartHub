import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Auth } from '../services/auth';
import { authGuard } from './auth-guard';

describe('authGuard', () => {
  let authMock: { hasValidSession: jasmine.Spy; clearSession: jasmine.Spy };
  let routerMock: { createUrlTree: jasmine.Spy };

  function runGuard(url: string): unknown {
    return TestBed.runInInjectionContext(() =>
      authGuard({} as never, { url } as never),
    );
  }

  beforeEach(() => {
    authMock = {
      hasValidSession: jasmine.createSpy('hasValidSession'),
      clearSession: jasmine.createSpy('clearSession'),
    };
    routerMock = {
      createUrlTree: jasmine.createSpy('createUrlTree').and.returnValue('login-tree' as never),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: Auth, useValue: authMock },
        { provide: Router, useValue: routerMock },
      ],
    });
  });

  it('allows access when the session is valid', () => {
    authMock.hasValidSession.and.returnValue(true);
    expect(runGuard('/checkout')).toBeTrue();
    expect(routerMock.createUrlTree).not.toHaveBeenCalled();
  });

  it('redirects unauthenticated users to login, preserving a safe return URL', () => {
    authMock.hasValidSession.and.returnValue(false);
    expect(runGuard('/checkout')).toBe('login-tree' as never);
    expect(authMock.clearSession).toHaveBeenCalled();
    expect(routerMock.createUrlTree).toHaveBeenCalledWith(['/user/login'], {
      queryParams: { returnUrl: '/checkout' },
    });
  });

  it('redirects without a return URL when the requested URL is unsafe', () => {
    authMock.hasValidSession.and.returnValue(false);
    runGuard('https://evil.example/phish');
    expect(routerMock.createUrlTree).toHaveBeenCalledWith(['/user/login'], undefined);
  });
});
