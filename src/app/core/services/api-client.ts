import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable, map, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse, ApiError } from '../models/api-response';
import { safeErrorMessage } from '../security/safe-error';

// The API serializes camelCase (ASP.NET default) but the DTOs here are
// PascalCase. Normalize every object key to PascalCase once, so mappers
// and pages work with either casing.
export function toPascalKeys<T>(value: unknown): T {
  if (Array.isArray(value)) return value.map((v) => toPascalKeys(v)) as unknown as T;
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k.charAt(0).toUpperCase() + k.slice(1)] = toPascalKeys(v);
    }
    return out as T;
  }
  return value as T;
}

type QueryParams = Record<string, string | number | boolean | undefined | null>;

// Thin wrapper around HttpClient that knows the API's response envelope.
// The backend is inconsistent about casing: catalog endpoints observed
// live return camelCase `{data, success, message, errors}`, while the
// auth login error observed live returns PascalCase
// `{Details, StatusCode, Message, Data}`. Both shapes are accepted here;
// anything else falls back to the raw body. Tokens are never included in
// error messages.
@Injectable({ providedIn: 'root' })
export class ApiClient {
  private http = inject(HttpClient);
  private base = environment.apiUrl;

  get<T>(path: string, params?: QueryParams): Observable<T> {
    return this.request<T>('GET', path, undefined, params);
  }

  post<T>(path: string, body?: unknown, params?: QueryParams): Observable<T> {
    return this.request<T>('POST', path, body, params);
  }

  put<T>(path: string, body?: unknown): Observable<T> {
    return this.request<T>('PUT', path, body);
  }

  delete<T>(path: string): Observable<T> {
    return this.request<T>('DELETE', path);
  }

  private request<T>(method: string, path: string, body?: unknown, params?: QueryParams): Observable<T> {
    return this.http
      .request<ApiResponse<T>>(method, `${this.base}${path}`, {
        body,
        params: this.toHttpParams(params),
        // The API takes bare JSON strings ([FromBody] string). Angular sends
        // string bodies as text/plain by default, which ASP.NET rejects (415).
        headers: typeof body === 'string' ? new HttpHeaders({ 'Content-Type': 'application/json' }) : undefined,
      })
      .pipe(
        map((res) => this.unwrap(res)),
        catchError((err) => throwError(() => this.toApiError(err))),
      );
  }

  private unwrap<T>(res: ApiResponse<T>): T {
    if (!res || typeof res !== 'object') {
      throw new ApiError('Request failed.', 200, null);
    }
    const record = res as unknown as Record<string, unknown>;
    const success = record['Success'] ?? record['success'];
    if (success === false) {
      const message =
        (typeof record['Message'] === 'string' ? record['Message'] : null) ??
        (typeof record['message'] === 'string' ? record['message'] : null) ??
        'Request failed.';
      const errors = (record['Errors'] ?? record['errors']) as ApiError['errors'];
      throw new ApiError(message, 200, errors ?? null);
    }
    // Envelope (`Data`/`data`) or, for endpoints that return a bare
    // payload, the body itself.
    const data = record['Data'] ?? record['data'];
    if (data !== undefined) return toPascalKeys<T>(data);
    return toPascalKeys<T>(res);
  }

  private toApiError(err: unknown): ApiError {
    // Errors raised by `unwrap()` (e.g. `Success: false`) are already
    // normalized ApiErrors — re-wrapping them would drop `errors`.
    if (err instanceof ApiError) return err;
    const httpErr = err as {
      status?: number;
      error?: Record<string, unknown>;
      message?: string;
      headers?: { get(name: string): string | null };
    };
    const body = httpErr?.error && typeof httpErr.error === 'object' ? httpErr.error : {};
    const status =
      httpErr?.status ??
      (typeof body['StatusCode'] === 'number' ? body['StatusCode'] : null) ??
      (typeof body['statusCode'] === 'number' ? body['statusCode'] : null) ??
      0;
    const backendMessage =
      (typeof body['Message'] === 'string' ? body['Message'] : null) ??
      (typeof body['message'] === 'string' ? body['message'] : null);
    // Status-aware, UI-safe message: 401/403/404/429/5xx never echo backend
    // text; 400/409 keep a plain backend sentence (the useful part).
    const message = safeErrorMessage(status, backendMessage);
    const retryRaw = httpErr?.headers?.get?.('Retry-After') ?? null;
    const retryAfter = retryRaw !== null && /^\d+$/.test(retryRaw) ? Number(retryRaw) : null;
    const errors = (body['Errors'] ?? body['errors'] ?? null) as ApiError['errors'];
    return new ApiError(message, status, errors, retryAfter);
  }

  private toHttpParams(params?: QueryParams): HttpParams {
    let p = new HttpParams();
    for (const [key, value] of Object.entries(params ?? {})) {
      if (value !== undefined && value !== null && value !== '') {
        p = p.set(key, String(value));
      }
    }
    return p;
  }
}
