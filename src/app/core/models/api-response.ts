// Matches the backend ApiResponse<T> envelope (ECommerce.Application/DTO/Common).
// The API serializes with PascalCase property names.
export interface ApiErrorItem {
  Code: string;
  Field?: string | null;
  Message: string;
}

export interface ApiResponse<T> {
  Success: boolean;
  Message: string;
  Data: T | null;
  Errors?: ApiErrorItem[] | null;
}

// Matches PaginatedResult<T> (ECommerce.Application/DTO/Pagination).
export interface PaginatedResult<T> {
  Items: T[];
  TotalCount: number;
  PageNumber: number;
  PageSize: number;
}

// Normalized error thrown by ApiClient.
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly errors?: ApiErrorItem[] | null,
    readonly retryAfterSeconds?: number | null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
