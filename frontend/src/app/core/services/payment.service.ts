import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Order } from '../models/order.model';

export interface PaymentMethodOption {
  method: string;
  label: string;
}

/**
 * Payment methods and the two pages the Stripe-hosted Checkout returns to.
 * Card details are never handled here: Stripe owns that page.
 */
@Injectable({ providedIn: 'root' })
export class PaymentService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** Which methods the store can take right now. Card is absent when Stripe is not configured. */
  methods(): Observable<{ items: PaymentMethodOption[] }> {
    return this.http.get<{ items: PaymentMethodOption[] }>(`${this.api}/payment-methods`);
  }

  /** Asks the server to check the session with Stripe and confirm the order. */
  confirmStripeSession(sessionId: string): Observable<{ order: Order }> {
    return this.http.get<{ order: Order }>(`${this.api}/payments/stripe/success`, {
      params: { session_id: sessionId },
    });
  }

  /** The customer pressed back on Stripe: the order stays unpaid and the stock returns. */
  cancelStripeSession(sessionId: string): Observable<{ order: Order }> {
    return this.http.get<{ order: Order }>(`${this.api}/payments/stripe/cancel`, {
      params: { session_id: sessionId },
    });
  }
}
