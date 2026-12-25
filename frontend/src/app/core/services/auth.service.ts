import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthResponse, MessageResponse, RegisterResponse, User } from '../models/user.model';
import { tokenStorage } from '../storage';
import { fileUrl } from '../utils';
import { I18n } from '../i18n/i18n.service';

/** Shown in the header and the account page until the customer uploads a picture. */
export const DEFAULT_AVATAR = '/images/avatar-default.svg';

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  phone?: string;
}

/** PATCH /auth/password answers with a fresh token, because old sessions are retired. */
export interface PasswordChangeResponse {
  message?: string;
  token?: string;
  user?: User;
}

/** What deleting the account would remove, shown in the confirmation dialog. */
export interface DeletionSummary {
  orders: number;
  orderItems: number;
  reviews: number;
  cartItems: number;
  wishlistItems: number;
  addresses: number;
  tokens: number;
}

export interface ProfilePayload {
  name?: string;
  /** Optional Arabic name; an empty string clears it. */
  nameAr?: string;
  email?: string;
  phone?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);
  private readonly url = `${environment.apiUrl}/auth`;

  readonly user = signal<User | null>(tokenStorage.getUser<User>());
  readonly isLoggedIn = computed(() => this.user() !== null);
  readonly isAdmin = computed(() => this.user()?.role === 'admin');
  /** The whole name, in the language being read: Arabic name in Arabic mode. */
  readonly fullName = computed(() => this.i18n.personName(this.user()));
  readonly displayName = computed(() => this.fullName().trim().split(/\s+/)[0] ?? '');
  readonly avatarUrl = computed(() => {
    const path = this.user()?.avatarUrl;
    return path ? fileUrl(path) : DEFAULT_AVATAR;
  });

  token(): string | null {
    return tokenStorage.get();
  }

  login(credentials: { email: string; password: string }): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.url}/login`, credentials)
      .pipe(tap((response) => this.applySession(response)));
  }

  /** Creates the account and sends the code. No session until it is confirmed. */
  register(payload: RegisterPayload): Observable<RegisterResponse> {
    return this.http.post<RegisterResponse>(`${this.url}/register`, payload);
  }

  verifyEmail(payload: { email: string; code: string }): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.url}/verify-email`, payload)
      .pipe(tap((response) => this.applySession(response)));
  }

  resendOtp(email: string): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.url}/resend-otp`, { email });
  }

  forgotPassword(email: string): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.url}/forgot-password`, { email });
  }

  resetPassword(payload: { token: string; password: string }): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.url}/reset-password`, payload)
      .pipe(tap((response) => this.applySession(response)));
  }

  /** The Google consent URL, so the caller can show an error instead of navigating blind. */
  googleUrl(): Observable<{ url: string }> {
    return this.http.get<{ url: string }>(`${this.url}/google`, { params: { format: 'json' } });
  }

  /** Used by the Google callback page: keep the token, then load the profile. */
  adoptToken(token: string): Observable<{ user: User }> {
    tokenStorage.set(token);
    return this.loadProfile();
  }

  loadProfile(): Observable<{ user: User }> {
    return this.http
      .get<{ user: User }>(`${this.url}/me`)
      .pipe(tap((response) => this.setUser(response.user)));
  }

  updateProfile(payload: ProfilePayload): Observable<{ user: User; requiresVerification?: boolean; email?: string }> {
    return this.http
      .patch<{ user: User; requiresVerification?: boolean; email?: string }>(`${this.url}/me`, payload)
      .pipe(tap((response) => this.setUser(response.user)));
  }

  /** Counts what closing the account would delete. */
  deletionSummary(): Observable<{ summary: DeletionSummary }> {
    return this.http.get<{ summary: DeletionSummary }>(`${this.url}/me/deletion-summary`);
  }

  /**
   * Closes the signed-in customer's own account. The API checks the password
   * again and removes everything that belongs to the account.
   */
  deleteAccount(password?: string): Observable<{ message: string; removed: DeletionSummary }> {
    return this.http.delete<{ message: string; removed: DeletionSummary }>(`${this.url}/me`, {
      body: { password: password ?? '' },
    });
  }

  /** Sends the chosen picture to the API; the response carries the updated user. */
  uploadAvatar(file: File): Observable<{ user: User }> {
    const body = new FormData();
    body.append('avatar', file);
    return this.http
      .post<{ user: User }>(`${this.url}/me/avatar`, body)
      .pipe(tap((response) => this.setUser(response.user)));
  }

  changePassword(payload: { currentPassword?: string; newPassword: string }): Observable<PasswordChangeResponse> {
    return this.http
      .patch<PasswordChangeResponse>(`${this.url}/password`, payload)
      .pipe(
        tap((response) => {
          // The API retires old sessions and hands back a fresh token.
          if (response?.token) tokenStorage.set(response.token);
          if (response?.user) this.setUser(response.user);
        })
      );
  }

  setUser(user: User): void {
    tokenStorage.setUser(user);
    this.user.set(user);
  }

  logout(redirectTo: string | null = '/'): void {
    tokenStorage.clear();
    this.user.set(null);
    if (redirectTo !== null) this.router.navigateByUrl(redirectTo);
  }

  private applySession(response: AuthResponse): void {
    tokenStorage.set(response.token);
    this.setUser(response.user);
  }
}
