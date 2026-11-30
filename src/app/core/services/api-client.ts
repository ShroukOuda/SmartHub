import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse, ApiError } from '../models/api-response';

type QueryParams = Record<string, string | number | boolean | undefined | null>;

// Thin wrapper around HttpClient that knows the API's response envelope:
// success responses are { Success, Message, Data }, failures carry a Message.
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
      })
      .pipe(
        map(res => this.unwrap(res)),
        catchError(err => throwError(() => this.toApiError(err))),
      );
  }

  private unwrap<T>(res: ApiResponse<T>): T {
    if (res && res.Success === false) {
      throw new ApiError(res.Message || 'Request failed.', 200, res.Errors);
    }
    return res?.Data as T;
  }

  private toApiError(err: unknown): ApiError {
    const httpErr = err as { status?: number; error?: { Message?: string; Errors?: ApiError['errors'] }; message?: string };
    const message =
      httpErr?.error?.Message ||
      (httpErr?.status === 0 ? 'Cannot reach the server. Check your connection.' : null) ||
      httpErr?.message ||
      'Something went wrong. Please try again.';
    return new ApiError(message, httpErr?.status ?? 0, httpErr?.error?.Errors);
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
