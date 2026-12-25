import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Paginated } from '../models/api.model';
import { CheckoutPayload, Order } from '../models/order.model';

export interface CheckoutResponse {
  order: Order;
  payment: {
    method: string;
    label: string;
    instructions: string;
    reference?: string;
    /** Card only: the Stripe-hosted Checkout page to send the browser to. */
    redirectUrl?: string | null;
  };
}

@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/orders`;

  checkout(payload: CheckoutPayload): Observable<CheckoutResponse> {
    return this.http.post<CheckoutResponse>(this.url, payload);
  }

  list(page = 1, limit = 10): Observable<Paginated<Order>> {
    return this.http.get<Paginated<Order>>(this.url, { params: { page, limit } });
  }

  get(id: string): Observable<{ order: Order }> {
    return this.http.get<{ order: Order }>(`${this.url}/${id}`);
  }

  cancel(id: string): Observable<{ order: Order }> {
    return this.http.post<{ order: Order }>(`${this.url}/${id}/cancel`, {});
  }
}
