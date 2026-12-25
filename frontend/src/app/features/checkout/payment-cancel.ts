import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Order } from '../../core/models/order.model';
import { CartService } from '../../core/services/cart.service';
import { PaymentService } from '../../core/services/payment.service';
import { LoadingSpinner } from '../../shared/components/loading-spinner';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';

/**
 * Where Stripe sends the customer when they leave the payment page. The order
 * is released, the stock goes back and the cart is untouched, so this page can
 * simply say so and point at the cart.
 */
@Component({
  selector: 'app-payment-cancel-page',
  imports: [RouterLink, LoadingSpinner, TPipe],
  template: `
    <div class="container-page pb-16 pt-10">
      <div class="mx-auto max-w-[620px] rounded-[4px] border border-line p-8 text-center">
        @if (loading()) {
          <app-loading-spinner label="Checking your order…" />
        } @else {
          <h1 class="font-display text-[32px] font-medium leading-tight">{{ ('Payment cancelled' | t) }}</h1>
          <p class="mt-3 text-[15px] text-muted">
            {{ ('No money was taken. Your order is unpaid and your cart is still here.' | t) }}
          </p>
          @if (order(); as item) {
            <p class="mt-2 text-[13px] text-muted">
              {{ 'Order {number}' | t: { number: item.orderNumber } }} ·
              {{ ('Payment status' | t) }}: {{ paymentStatus(item.paymentStatus) }}
            </p>
          }
          <div class="mt-6 flex flex-wrap justify-center gap-3">
            <a routerLink="/cart" class="btn-accent">{{ ('Back to cart' | t) }}</a>
            <a routerLink="/checkout" class="btn-primary">{{ ('Try again' | t) }}</a>
          </div>
        }
      </div>
    </div>
  `,
})
export class PaymentCancelPage {
  private readonly i18n = inject(I18n);
  private readonly payment = inject(PaymentService);
  private readonly cartService = inject(CartService);
  private readonly route = inject(ActivatedRoute);

  protected readonly order = signal<Order | null>(null);
  protected readonly loading = signal(true);

  constructor() {
    const sessionId = this.route.snapshot.queryParamMap.get('session_id');
    if (!sessionId) {
      this.loading.set(false);
      return;
    }

    this.payment.cancelStripeSession(sessionId).subscribe({
      next: ({ order }) => {
        this.order.set(order);
        this.loading.set(false);
        this.cartService.load()?.subscribe({ next: () => undefined, error: () => undefined });
      },
      error: () => this.loading.set(false),
    });
  }

  protected paymentStatus(status: string): string {
    return this.i18n.paymentStatusLabel(status);
  }
}
