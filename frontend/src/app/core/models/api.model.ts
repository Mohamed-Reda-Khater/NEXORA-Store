export interface ApiFieldError {
  field: string;
  message: string;
}

export interface ApiError {
  status: number;
  message: string;
  /** Stable code from the API (EMAIL_NOT_VERIFIED, OTP_INVALID, ...), when it sends one. */
  code?: string;
  details: ApiFieldError[];
}

export interface Paginated<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext?: boolean;
    hasPrev?: boolean;
  };
}
