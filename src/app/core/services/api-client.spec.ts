import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApiClient } from './api-client';

const API = 'https://smarthub.runasp.net/api/v1';

describe('ApiClient', () => {
  let api: ApiClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ApiClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('unwraps a camelCase envelope', () => {
    let result: unknown;
    api.get<string>('/products').subscribe((v) => (result = v));
    httpMock.expectOne(`${API}/products`).flush({ success: true, message: 'ok', data: 'hello' });
    expect(result).toBe('hello');
  });

  it('unwraps a PascalCase envelope', () => {
    let result: unknown;
    api.get<string>('/products').subscribe((v) => (result = v));
    httpMock.expectOne(`${API}/products`).flush({ Success: true, Message: 'ok', Data: 'hello' });
    expect(result).toBe('hello');
  });

  it('normalizes camelCase payload keys to PascalCase', () => {
    let result: unknown;
    api.get('/products').subscribe((v) => (result = v));
    httpMock.expectOne(`${API}/products`).flush({
      success: true,
      data: { items: [{ id: 'a', name: 'X' }], totalCount: 1 },
    });
    expect(result).toEqual({ Items: [{ Id: 'a', Name: 'X' }], TotalCount: 1 });
  });

  it('keeps PascalCase payload keys unchanged', () => {
    let result: unknown;
    api.get('/products').subscribe((v) => (result = v));
    httpMock.expectOne(`${API}/products`).flush({ Success: true, Data: { Items: [{ Id: 'a' }] } });
    expect(result).toEqual({ Items: [{ Id: 'a' }] });
  });

  it('throws an ApiError when Success is false, preserving backend validation info', () => {
    let error: unknown;
    api.get<string>('/products').subscribe({ error: (e) => (error = e) });
    httpMock
      .expectOne(`${API}/products`)
      .flush({
        Success: false,
        Message: 'Validation failed.',
        Data: null,
        Errors: [{ Code: 'E1', Field: 'Email', Message: 'Invalid email.' }],
      });
    const err = error as { message: string; status: number; errors: unknown[] };
    expect(err.message).toBe('Validation failed.');
    expect(err.status).toBe(200);
    expect(err.errors?.length).toBe(1);
  });

  it('reads the PascalCase auth error shape {Message, StatusCode}', () => {
    let error: unknown;
    api.post<string>('/auth/login', {}).subscribe({ error: (e) => (error = e) });
    httpMock
      .expectOne(`${API}/auth/login`)
      .flush(
        { Details: null, StatusCode: 400, Message: 'Invalid email or password.', Data: null },
        { status: 400, statusText: 'Bad Request' },
      );
    const err = error as { message: string; status: number };
    expect(err.message).toBe('Invalid email or password.');
    expect(err.status).toBe(400);
  });

  it('reads a camelCase error message and maps network failures to status 0', () => {
    let error: unknown;
    api.get<string>('/products').subscribe({ error: (e) => (error = e) });
    httpMock
      .expectOne(`${API}/products`)
      .flush({ success: false, message: 'Not found.', data: null }, { status: 404, statusText: 'Not Found' });
    expect((error as { message: string }).message).toBe('The requested item was not found.');

    let netError: unknown;
    api.get<string>('/products').subscribe({ error: (e) => (netError = e) });
    httpMock.expectOne(`${API}/products`).error(new ProgressEvent('error'));
    const err = netError as { message: string; status: number };
    expect(err.status).toBe(0);
    expect(err.message).toContain('Cannot reach the server');
  });

  it('never puts a token in an error message', () => {
    let error: unknown;
    api.get<string>('/products').subscribe({ error: (e) => (error = e) });
    httpMock
      .expectOne(`${API}/products`)
      .flush({ message: 'Failed.' }, { status: 500, statusText: 'Server Error' });
    expect((error as Error).message).not.toContain('access-');
    expect((error as Error).message).not.toContain('refresh-');
  });

  it('maps 403, 429 (with Retry-After) and 500 to safe messages', () => {
    const cases: Array<[number, string]> = [
      [403, 'permission'],
      [429, 'Too many requests'],
      [500, 'our side'],
    ];
    for (const [status, text] of cases) {
      let error: unknown;
      api.get('/products').subscribe({ error: (e) => (error = e) });
      httpMock
        .expectOne(`${API}/products`)
        .flush({ message: 'internal: ' + status }, { status, statusText: 'x', headers: { 'Retry-After': '30' } });
      const err = error as { message: string; status: number; retryAfterSeconds: number | null };
      expect(err.status).toBe(status);
      expect(err.message).toContain(text);
      expect(err.message).not.toContain('internal');
      expect(err.retryAfterSeconds).toBe(30);
    }
  });
});
