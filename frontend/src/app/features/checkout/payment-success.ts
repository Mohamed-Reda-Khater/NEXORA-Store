import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Order } from '../../core/models/order.model';
import { CartService } from '../../core/services/cart.service';
import { PaymentService } from '../../core/services/payment.service';
import { MoneyPipe } from '../../core/pipes/money.pipe';
import { LoadingSpinner } from '../../shared/components/loading-spinner';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';

/**
 * Where Stripe sends the customer after a successful payment. The server asks
 * Stripe for the session and confirms the order, so this page is correct even
 * when the webhook has not arrived yet.
 */
@Component({
  selector: 'app-payment-success-page',
  imports: [RouterLink, MoneyPipe, LoadingSpinner, TPipe],
  template: `
    <div class="container-page pb-16 pt-10">
      <div class="mx-auto max-w-[620px] rounded-[4px] border border-line p-8 text-center">
        @if (loading()) {
          <app-loading-spinner label="Confirming your payment…" />
        } @else if (missingSession()) {
          <h1 class="font-display text-[28px] font-medium leading-tight">{{ ('Payment received' | t) }}</h1>
          <p class="mt-3 text-[15px] text-muted">
            {{ ('This payment link is missing its session. Open your orders to see the status.' | t) }}
          </p>
          <a routerLink="/orders" class="btn-accent mt-6 inline-flex">{{ ('My Orders' | t) }}</a>
        } @else if (order(); as item) {
          @if (item.paymentStatus === 'paid') {
            <span class="badge bg-emerald-50 text-emerald-700 ring-emerald-200">{{ ('Paid' | t) }}</span>
            <h1 class="mt-4 font-display text-[32px] font-medium leading-tight">{{ ('Payment received' | t) }}</h1>
            <p class="mt-3 text-[15px] text-muted">
              {{ 'Thank you. Your order {number} is confirmed.' | t: { number: item.orderNumber } }}
            </p>
          } @else {
            <h1 class="font-display text-[28px] font-medium leading-tight">{{ ('Confirming your payment…' | t) }}</h1>
            <p class="mt-3 text-[15px] text-muted">
              {{
                'We could not confirm this payment yet. If you were charged, the order will show as paid as soon as Stripe confirms it.'
                  | t
              }}
            </p>
          }

          <dl class="mt-6 space-y-2 border-t border-line pt-4 text-[15px]">
            <div class="flex justify-between">
              <dt class="text-muted">{{ ('Total' | t) }}</dt>
              <dd class="font-medium text-ink">{{ item.total | money }}</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-muted">{{ ('Payment method' | t) }}</dt>
              <dd class="text-ink">{{ paymentMethod(item.paymentMethod) }}</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-muted">{{ ('Payment status' | t) }}</dt>
              <dd class="text-ink">{{ paymentStatus(item.paymentStatus) }}</dd>
            </div>
          </dl>

          <div class="mt-6 flex flex-wrap justify-center gap-3">
            <a [routerLink]="['/orders', item._id]" class="btn-accent">{{ ('View Order' | t) }}</a>
            <a routerLink="/products" class="btn-primary">{{ ('Continue Shopping' | t) }}</a>
          </div>
        } @else {
          <h1 class="font-display text-[28px] font-medium leading-tight">{{ ('Order not found' | t) }}</h1>
          <p class="mt-3 text-[15px] text-muted">{{ error() }}</p>
          <a routerLink="/orders" class="btn-accent mt-6 inline-flex">{{ ('My Orders' | t) }}</a>
        }
      </div>
    </div>
  `,
})
export class PaymentSuccessPage {
  private readonly i18n = inject(I18n);
  private readonly payment = inject(PaymentService);
  private readonly cartService = inject(CartService);
  private readonly route = inject(ActivatedRoute);

  protected readonly order = signal<Order | null>(null);
  protected readonly loading = signal(true);
  protected readonly missingSession = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    const sessionId = this.route.snapshot.queryParamMap.get('session_id');
    if (!sessionId) {
      this.missingSession.set(true);
      this.loading.set(false);
      return;
    }

    this.payment.confirmStripeSession(sessionId).subscribe({
      next: ({ order }) => {
        this.order.set(order);
        this.loading.set(false);
        // The server took the paid lines out of the cart.
        this.cartService.load()?.subscribe({ next: () => undefined, error: () => undefined });
      },
      error: (error) => {
        this.error.set(error?.message ?? this.i18n.t('Something went wrong. Please try again.'));
        this.loading.set(false);
      },
    });
  }

  protected paymentMethod(method: string): string {
    return this.i18n.paymentMethodLabel(method);
  }

  protected paymentStatus(status: string): string {
    return this.i18n.paymentStatusLabel(status);
  }
}
