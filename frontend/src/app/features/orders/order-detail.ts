import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Order } from '../../core/models/order.model';
import { OrderService } from '../../core/services/order.service';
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
                          — {{ event.note }}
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
              <p class="text-muted">{{ item.shippingAddress.country }}</p>
              <p class="mt-1 text-muted">{{ item.shippingAddress.phone }}</p>
            </div>

            @if (item.customerNote) {
              <div class="rounded-[4px] border border-line p-5 text-[14px]">
                <h2 class="text-[16px] font-medium">{{ ('Your note' | t) }}</h2>
                <p class="mt-2 text-muted">{{ item.customerNote }}</p>
              </div>
            }

            @if (canCancel(item)) {
              <button type="button" class="btn-danger w-full" [disabled]="cancelling()" (click)="cancel(item)">
                {{ cancelling() ? ('Cancelling…' | t) : ('Cancel this order' | t) }}
              </button>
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

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) this.load(id);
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

  protected canCancel(order: Order): boolean {
    return order.status === 'pending' || order.status === 'confirmed';
  }

  protected cancel(order: Order): void {
    if (!confirm(`Cancel order ${order.orderNumber}? This cannot be undone.`)) return;

    this.cancelling.set(true);
    this.orderService.cancel(order._id).subscribe({
      next: (response) => {
        this.cancelling.set(false);
        this.order.set(response.order);
        this.toast.success(this.i18n.t('Order cancelled'));
      },
      error: (error: { message?: string }) => {
        this.cancelling.set(false);
        // The API explains why (a paid order must be refunded, not cancelled);
        // show it instead of failing silently.
        this.toast.error(error?.message ?? this.i18n.t('Something went wrong. Please try again.'));
      },
    });
  }
}
