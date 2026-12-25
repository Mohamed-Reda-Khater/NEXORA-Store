import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Product } from '../models/product.model';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class WishlistService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = `${environment.apiUrl}/wishlist`;

  readonly items = signal<Product[]>([]);
  readonly count = computed(() => this.items().length);
  readonly ids = computed(() => new Set(this.items().map((product) => product._id)));

  load(): Observable<{ items: Product[]; count: number }> | null {
    if (!this.auth.isLoggedIn()) {
      this.items.set([]);
      return null;
    }
    return this.http
      .get<{ items: Product[]; count: number }>(this.url)
      .pipe(tap((response) => this.items.set(response.items)));
  }

  add(productId: string): Observable<{ items: Product[]; count: number }> {
    return this.http
      .post<{ items: Product[]; count: number }>(`${this.url}/${productId}`, {})
      .pipe(tap((response) => this.items.set(response.items)));
  }

  remove(productId: string): Observable<{ items: Product[]; count: number }> {
    return this.http
      .delete<{ items: Product[]; count: number }>(`${this.url}/${productId}`)
      .pipe(tap((response) => this.items.set(response.items)));
  }

  has(productId: string): boolean {
    return this.ids().has(productId);
  }

  reset(): void {
    this.items.set([]);
  }
}
