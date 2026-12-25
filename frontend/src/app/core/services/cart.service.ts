import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Cart } from '../models/cart.model';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = `${environment.apiUrl}/cart`;

  readonly cart = signal<Cart | null>(null);
  readonly itemCount = computed(() => this.cart()?.itemCount ?? 0);
  readonly subtotal = computed(() => this.cart()?.subtotal ?? 0);

  load(): Observable<Cart> | null {
    if (!this.auth.isLoggedIn()) {
      this.cart.set(null);
      return null;
    }
    return this.http.get<Cart>(this.url).pipe(tap((cart) => this.cart.set(cart)));
  }

  add(productId: string, quantity = 1): Observable<Cart> {
    return this.http
      .post<Cart>(`${this.url}/items`, { productId, quantity })
      .pipe(tap((cart) => this.cart.set(cart)));
  }

  updateQuantity(productId: string, quantity: number): Observable<Cart> {
    return this.http
      .patch<Cart>(`${this.url}/items/${productId}`, { quantity })
      .pipe(tap((cart) => this.cart.set(cart)));
  }

  remove(productId: string): Observable<Cart> {
    return this.http
      .delete<Cart>(`${this.url}/items/${productId}`)
      .pipe(tap((cart) => this.cart.set(cart)));
  }

  clear(): Observable<Cart> {
    return this.http.delete<Cart>(this.url).pipe(tap((cart) => this.cart.set(cart)));
  }

  reset(): void {
    this.cart.set(null);
  }
}
