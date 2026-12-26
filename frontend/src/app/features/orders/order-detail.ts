import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Order } from '../../core/models/order.model';
import { OrderService } from '../../core/services/order.service';
import { ReturnRequest, ReturnService } from '../../core/services/return.service';
import { ToastService } from '../../core/services/toast.service';
import { MoneyPipe } from '../../core/pipes/money.pipe';
import { fileUrl, orderStatusClasses } from '../../core/utils';
import { LoadingSpinner } from '../../shared/components/loading-spinner';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';
import { NumPipe, ProductNamePipe } from '../../core/i18n/catalogue.pipes';
import { FmtDatePipe } from '../../core/i18n/fmt-date.pipe';

@Component({
  selector: 'app-order-detail-page',
  imports: [DatePipe, RouterLink, MoneyPipe, LoadingSpinner, TPipe, ProductNamePipe, FmtDatePipe, NumPipe],
  template: `
    <div class="container-page pb-16 pt-6">
      <nav class="breadcrumb" [attr.aria-label]="'Breadcrumb' | t">
        <a routerLink="/">{{ ('Home' | t) }}</a>
        <span>/</span>
        <a routerLink="/orders">{{ ('My Orders' | t) }}</a>
        <span>/</span>
        <span class="current">{{ order()?.orderNumber ?? ('Order' | t) }}</span>
      </nav>

      @if (loading()) {
        <app-loading-spinner label="Loading order…" />
      } @else if (order(); as item) {
        <div class="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 class="mt-6 font-display text-[28px] font-medium leading-tight">{{ ('Order' | t) }} {{ item.orderNumber }}</h1>
            <p class="mt-1 text-[14px] text-muted">
              {{ 'Placed' | t }} {{ item.placedAt | fmtDate: 'dayTime' }}
            </p>
          </div>
          <span class="badge" [class]="statusClasses(item.status)">{{ statusLabel(item.status) }}</span>
        </div>

        <div class="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
          <section>
            <div class="rounded-[4px] border border-line">
              <h2 class="border-b border-line px-5 py-3 text-[16px] font-medium">{{ ('Items' | t) }}</h2>
              <ul class="divide-y divide-line">
                @for (line of item.items; track line.product) {
                  <li class="flex items-center gap-4 px-5 py-4">
                    <img
                      [src]="image(line.image)"
                      [alt]="line | productName"
                      class="h-16 w-16 rounded-md bg-sand object-cover"
                    />
                    <div class="flex-1">
                      <a
                        [routerLink]="['/products', line.slug]"
                        class="text-[15px] font-medium hover:text-tangerine hover:underline"
                        >{{ line | productName }}</a
                      >
                      <p class="mt-0.5 text-[13px] text-muted">
                        {{ line.price | money }} × {{ line.quantity | num }}
                      </p>
                    </div>
                    <p class="text-[15px] font-medium">{{ line.lineTotal | money }}</p>
                  </li>
                }
              </ul>
            </div>

            <div class="mt-6 rounded-[4px] border border-line">
              <h2 class="border-b border-line px-5 py-3 text-[16px] font-medium">{{ ('Progress' | t) }}</h2>
              <ol class="space-y-4 px-5 py-4">
                @for (event of item.statusHistory; track $index) {
                  <li class="flex gap-3">
                    <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent"></span>
                    <div>
                      <p class="text-[15px] font-medium">{{ statusLabel(event.status) }}</p>
                      <p class="text-[13px] text-muted">
                        {{ event.at | fmtDate: 'dayTime' }}
                        @if (event.note) {
                          — {{ historyNote(event.note) }}
                        }
                      </p>
                    </div>
                  </li>
                }
              </ol>
            </div>
          </section>

          <aside class="space-y-6">
            <div class="rounded-[4px] border border-line p-5">
              <h2 class="text-[16px] font-medium">{{ ('Summary' | t) }}</h2>
              <dl class="mt-3 space-y-2 text-[14px]">
                <div class="flex justify-between">
                  <dt class="text-muted">{{ ('Subtotal' | t) }}</dt>
                  <dd class="text-ink">{{ item.subtotal | money }}</dd>
                </div>
                <div class="flex justify-between">
                  <dt class="text-muted">{{ ('Delivery' | t) }}</dt>
                  <dd class="text-ink">{{ item.shippingFee === 0 ? ('Free' | t) : (item.shippingFee | money) }}</dd>
                </div>
                <div class="flex justify-between border-t border-line pt-2 text-[16px] font-medium">
                  <dt class="font-medium text-ink">{{ ('Total' | t) }}</dt>
                  <dd class="font-medium text-ink">{{ item.total | money }}</dd>
                </div>
              </dl>
              <dl class="mt-4 space-y-2 border-t border-line pt-3 text-[13px]">
                <div class="flex justify-between gap-3">
                  <dt class="text-muted">{{ ('Payment method' | t) }}</dt>
                  <dd class="text-ink">{{ paymentMethod(item.paymentMethod) }}</dd>
                </div>
                <div class="flex justify-between gap-3">
                  <dt class="text-muted">{{ ('Payment status' | t) }}</dt>
                  <dd class="text-ink">{{ paymentStatus(item.paymentStatus) }}</dd>
                </div>
              </dl>
            </div>

            <div class="rounded-[4px] border border-line p-5 text-[14px]">
              <h2 class="text-[16px] font-medium">{{ ('Delivery address' | t) }}</h2>
              <p class="mt-2 text-ink">{{ item.shippingAddress.fullName }}</p>
              <p class="text-muted">{{ item.shippingAddress.street }}</p>
              <p class="text-muted">
                {{ item.shippingAddress.city }}
                @if (item.shippingAddress.state) {
                  , {{ item.shippingAddress.state }}
                }
                @if (item.shippingAddress.postalCode) {
                  , {{ item.shippingAddress.postalCode }}
                }
              </p>
              <p class="text-muted">{{ countryLabel(item.shippingAddress.country) }}</p>
              <p class="mt-1 text-muted">{{ item.shippingAddress.phone }}</p>
            </div>

            @if (item.customerNote) {
              <div class="rounded-[4px] border border-line p-5 text-[14px]">
                <h2 class="text-[16px] font-medium">{{ ('Your note' | t) }}</h2>
                <p class="mt-2 text-muted">{{ item.customerNote }}</p>
              </div>
            }

            @if (item.status === 'delivered') {
              <div class="rounded-[4px] border border-line p-5 text-[14px]">
                <h2 class="text-[16px] font-medium">{{ ('Request a return' | t) }}</h2>
                @if (returnRequest(); as existing) {
                  <p class="mt-2 text-muted">
                    {{ ('Return requested' | t) }} &middot; {{ existing.status | t }}
                  </p>
                  <p class="mt-1 text-muted">{{ existing.reason }}</p>
                } @else if (returnable()) {
                  <label class="sr-only" for="return-reason">{{ ('Why are you returning it?' | t) }}</label>
                  <textarea
                    id="return-reason"
                    rows="2"
                    class="input mt-3"
                    [value]="returnReason()"
                    (input)="returnReason.set($any($event.target).value)"
                    [attr.placeholder]="'Why are you returning it?' | t"
                  ></textarea>
                  <button type="button" class="btn-primary mt-3 w-full" [disabled]="returnBusy()" (click)="askReturn(item._id)">
                    {{ ('Send request' | t) }}
                  </button>
                } @else {
                  <p class="mt-2 text-muted">{{ 'The return window for this order has closed.' | t }}</p>
                }
              </div>
            }

            @if (canCancel(item)) {
              @if (confirmCancel()) {
                <div class="rounded-[4px] border border-tangerine/40 bg-tangerine/5 p-3">
                  <p class="text-[14px] font-medium">{{ 'Cancel order {number}?' | t: { number: item.orderNumber } }}</p>
                  <p class="mt-1 text-[13px] text-muted">{{ ('This cannot be undone.' | t) }}</p>
                  <div class="mt-3 flex gap-2">
                    <button type="button" class="btn-danger flex-1" [disabled]="cancelling()" (click)="cancel(item)">
                      {{ cancelling() ? ('Cancelling…' | t) : ('Cancel this order' | t) }}
                    </button>
                    <button type="button" class="btn-outline flex-1" (click)="confirmCancel.set(false)">{{ ('Keep it' | t) }}</button>
                  </div>
                </div>
              } @else {
                <button type="button" class="btn-danger w-full" (click)="confirmCancel.set(true)">
                  {{ ('Cancel this order' | t) }}
                </button>
              }
              @if (cancelError()) {
                <p class="mt-2 rounded-[4px] bg-tangerine/10 px-3 py-2 text-[13px] text-tangerine">{{ cancelError() }}</p>
              }
            }
          </aside>
        </div>
      } @else {
        <div class="py-20 text-center">
          <h1 class="text-2xl text-ink">{{ ('Order not found' | t) }}</h1>
          <a routerLink="/orders" class="btn-primary mt-6">{{ ('Back to orders' | t) }}</a>
        </div>
      }
    </div>
  `,
})
export class OrderDetailPage {
  private readonly i18n = inject(I18n);
  private readonly orderService = inject(OrderService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly order = signal<Order | null>(null);
  protected readonly loading = signal(true);
  protected readonly cancelling = signal(false);
  protected readonly cancelError = signal('');
  /** True while the in-page cancel confirmation is showing. */
  protected readonly confirmCancel = signal(false);
  protected readonly returnRequest = signal<ReturnRequest | null>(null);
  protected readonly returnable = signal(false);
  protected readonly returnReason = signal('');
  protected readonly returnBusy = signal(false);
  private readonly returns = inject(ReturnService);

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.load(id);
      this.loadReturns(id);
    }
  }

  /** Reads the return state for this order, so the panel shows what is true. */
  private loadReturns(id: string): void {
    this.returns.forOrder(id).subscribe({
      next: (response) => {
        this.returnable.set(response.canRequest);
        this.returnRequest.set(response.items[0] ?? null);
      },
      error: () => this.returnable.set(false),
    });
  }

  protected askReturn(orderId: string): void {
    const reason = this.returnReason().trim();
    if (reason.length < 3 || this.returnBusy()) return;
    this.returnBusy.set(true);
    this.returns.request(orderId, reason).subscribe({
      next: (response) => {
        this.returnBusy.set(false);
        this.returnRequest.set(response.return);
        this.toast.success(this.i18n.t('Return requested'));
      },
      error: (error: { message?: string }) => {
        this.returnBusy.set(false);
        this.toast.error(error?.message ?? this.i18n.t('Something went wrong. Please try again.'));
      },
    });
  }

  protected load(id: string): void {
    this.loading.set(true);
    this.orderService.get(id).subscribe({
      next: (response) => {
        this.order.set(response.order);
        this.loading.set(false);
      },
      error: () => {
        this.order.set(null);
        this.loading.set(false);
      },
    });
  }

  protected image(path: string): string {
    return fileUrl(path);
  }

  protected statusLabel(status: string): string {
    return this.i18n.statusLabel(status);
  }

  protected paymentStatus(status: string): string {
    return this.i18n.paymentStatusLabel(status);
  }

  protected paymentMethod(method: string): string {
    return this.i18n.paymentMethodLabel(method);
  }

  protected statusClasses(status: string): string {
    return orderStatusClasses(status);
  }

  protected historyNote(note: string | null | undefined): string {
    return this.i18n.historyNote(note);
  }

  protected countryLabel(country: string | null | undefined): string {
    return this.i18n.countryName(country);
  }

  protected canCancel(order: Order): boolean {
    return order.status === 'pending' || order.status === 'confirmed';
  }

  protected cancel(order: Order): void {
    this.confirmCancel.set(false);
    this.cancelling.set(true);
    this.cancelError.set('');
    this.orderService.cancel(order._id).subscribe({
      next: (response) => {
        this.cancelling.set(false);
        this.order.set(response.order);
        this.toast.success(this.i18n.t('Order cancelled'));
      },
      error: (error: { message?: string }) => {
        this.cancelling.set(false);
        // The API explains why (a paid order must be refunded, not cancelled).
        // Show it inline as well as in a toast, so it is visible even if the
        // toast is missed or the page is scrolled.
        const message = error?.message ?? this.i18n.t('Something went wrong. Please try again.');
        this.cancelError.set(message);
        this.toast.error(message);
      },
    });
  }
}
