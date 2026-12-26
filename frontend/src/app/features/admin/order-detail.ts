import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Order, OrderStatus } from '../../core/models/order.model';
import { AdminService } from '../../core/services/admin.service';
import { ToastService } from '../../core/services/toast.service';
import { fileUrl, orderStatusClasses } from '../../core/utils';
import { MoneyPipe } from '../../core/pipes/money.pipe';
import { LoadingSpinner } from '../../shared/components/loading-spinner';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';
import { NumPipe, ProductNamePipe } from '../../core/i18n/catalogue.pipes';
import { FmtDatePipe } from '../../core/i18n/fmt-date.pipe';

@Component({
  selector: 'app-admin-order-detail-page',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    MoneyPipe,
    LoadingSpinner,
    TPipe,
    ProductNamePipe,
    FmtDatePipe,
    NumPipe,
  ],
  template: `
    <a routerLink="/admin/orders" class="text-sm text-ink/60 hover:text-ink">{{ ('← Back to orders' | t) }}</a>

    @if (loading()) {
      <app-loading-spinner [label]="'Loading order…' | t" />
    } @else if (order(); as item) {
      <div class="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 class="admin-title mt-2">{{ 'Order {number}' | t: { number: item.orderNumber } }}</h1>
          <p class="mt-1 text-sm text-ink/60">
            {{ 'Placed' | t }} {{ item.placedAt | fmtDate: 'dayTime' }} ·
            {{ paymentMethod(item.paymentMethod) }} ·
            {{ paymentStatus(item.paymentStatus) }}
          </p>
        </div>
        <span class="badge" [class]="statusClasses(item.status)">{{ statusLabel(item.status) }}</span>
      </div>

      <div class="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div class="space-y-6">
          <section class="admin-card overflow-x-auto">
            <h2 class="border-b border-line px-5 py-3 text-base text-ink">{{ ('Items' | t) }}</h2>
            <table class="admin-table">
              <thead>
                <tr>
                  <th>{{ ('Product' | t) }}</th>
                  <th>{{ ('Price' | t) }}</th>
                  <th>{{ ('Qty' | t) }}</th>
                  <th class="text-end">{{ ('Total' | t) }}</th>
                </tr>
              </thead>
              <tbody>
                @for (line of item.items; track line.product) {
                  <tr>
                    <td>
                      <div class="flex items-center gap-3">
                        <img [src]="image(line.image)" [alt]="line | productName" class="h-10 w-10 rounded bg-sand object-cover" />
                        <a [routerLink]="['/products', line.slug]" class="font-medium text-ink hover:underline">{{ line | productName }}</a>
                      </div>
                    </td>
                    <td>{{ line.price | money }}</td>
                    <td>{{ line.quantity | num }}</td>
                    <td class="text-end">{{ line.lineTotal | money }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </section>

          <section class="admin-card p-6">
            <h2 class="text-base text-ink">{{ ('Status history' | t) }}</h2>
            <ol class="mt-3 space-y-3">
              @for (event of item.statusHistory; track $index) {
                <li class="flex gap-3 text-sm">
                  <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent"></span>
                  <div>
                    <p class="text-ink">{{ statusLabel(event.status) }}</p>
                    <p class="text-xs text-ink/50">
                      {{ event.at | fmtDate: 'dayTime' }}
                      @if (event.note) {
                        — {{ historyNote(event.note) }}
                      }
                    </p>
                  </div>
                </li>
              }
            </ol>
          </section>
        </div>

        <aside class="space-y-6">
          <section class="admin-card p-6">
            <h2 class="text-base text-ink">{{ ('Update status' | t) }}</h2>
            <form [formGroup]="statusForm" (ngSubmit)="updateStatus(item)" class="mt-3 space-y-3">
              <div>
                <label class="label" for="status">{{ ('New status' | t) }}</label>
                <select id="status" class="input" formControlName="status">
                  @for (option of statuses; track option) {
                    <option [value]="option">{{ statusLabel(option) }}</option>
                  }
                </select>
              </div>
              <div>
                <label class="label" for="note">{{ ('Note (optional)' | t) }}</label>
                <input id="note" class="input" formControlName="note" [attr.placeholder]="'Handed to courier' | t" />
              </div>
              <button type="submit" class="btn-accent w-full" [disabled]="saving()">
                {{ saving() ? ('Saving…' | t) : ('Update order' | t) }}
              </button>
              @if (confirmingRefund()) {
                <div class="rounded-[4px] border border-tangerine/40 bg-tangerine/5 p-3">
                  <p class="text-[13px] font-medium text-ink">
                    {{ 'Cancel this order and refund {amount} through Stripe?' | t: { amount: (refundAmount() | money) } }}
                  </p>
                  <p class="mt-1 text-[12px] text-ink/60">
                    {{ 'The money goes back to the card the customer paid with. This cannot be undone.' | t }}
                  </p>
                  <div class="mt-3 flex flex-wrap gap-2">
                    <button type="button" class="btn-danger btn-sm" [disabled]="saving()" (click)="updateStatus(item)">
                      {{ 'Refund and cancel' | t }}
                    </button>
                    <button type="button" class="btn-outline btn-sm" [disabled]="saving()" (click)="cancelRefund()">
                      {{ ('Keep it' | t) }}
                    </button>
                  </div>
                </div>
              }
              <p class="text-xs text-ink/50">
                {{ ('Marking a cash-on-delivery order as delivered records the payment.' | t) }}
              </p>
            </form>
          </section>

          <section class="admin-card p-6 text-[14px]">
            <h2 class="text-base text-ink">{{ ('Customer' | t) }}</h2>
            <p class="mt-2 text-ink">{{ customerName(item) }}</p>
            <p class="text-ink/60">{{ customerEmail(item) }}</p>

            <h3 class="mt-4 text-sm font-medium text-ink">{{ ('Delivery address' | t) }}</h3>
            <p class="mt-1 text-ink/75">{{ item.shippingAddress.fullName }}</p>
            <p class="text-ink/60">{{ item.shippingAddress.street }}</p>
            <p class="text-ink/60">
              {{ item.shippingAddress.city }}
              @if (item.shippingAddress.state) {
                , {{ item.shippingAddress.state }}
              }
            </p>
            <p class="text-ink/60">{{ countryLabel(item.shippingAddress.country) }}</p>
            <p class="mt-1 text-ink/50">{{ item.shippingAddress.phone }}</p>

            @if (item.customerNote) {
              <h3 class="mt-4 text-sm font-medium text-ink">{{ ('Customer note' | t) }}</h3>
              <p class="mt-1 text-ink/60">{{ item.customerNote }}</p>
            }
          </section>

          <section class="admin-card p-6">
            <h2 class="text-base text-ink">{{ ('Totals' | t) }}</h2>
            <dl class="mt-3 space-y-2 text-sm">
              <div class="flex justify-between">
                <dt class="text-ink/60">{{ ('Subtotal' | t) }}</dt>
                <dd class="text-ink">{{ item.subtotal | money }}</dd>
              </div>
              <div class="flex justify-between">
                <dt class="text-ink/60">{{ ('Delivery' | t) }}</dt>
                <dd class="text-ink">{{ item.shippingFee === 0 ? ('Free' | t) : (item.shippingFee | money) }}</dd>
              </div>
              <div class="flex justify-between border-t border-line pt-2 text-base">
                <dt class="font-medium text-ink">{{ ('Total' | t) }}</dt>
                <dd class="font-medium text-ink">{{ item.total | money }}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    } @else {
      <div class="py-20 text-center">
        <h1 class="admin-title mt-2">{{ ('Order not found' | t) }}</h1>
        <a routerLink="/admin/orders" class="btn-accent mt-6">{{ ('Back to orders' | t) }}</a>
      </div>
    }
  `,
})
export class AdminOrderDetailPage {
  private readonly i18n = inject(I18n);
  private readonly admin = inject(AdminService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  protected readonly order = signal<Order | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  /** True while a refund still needs the admin's second click. */
  protected readonly confirmingRefund = signal(false);
  protected readonly refundAmount = signal(0);
  protected readonly statuses: OrderStatus[] = [
    'pending',
    'confirmed',
    'processing',
    'shipped',
    'delivered',
    'cancelled',
  ];

  protected readonly statusForm = this.fb.group({
    status: ['pending'],
    note: [''],
  });

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) this.load(id);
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

  protected cancelRefund(): void {
    this.confirmingRefund.set(false);
  }

  protected customerName(order: Order): string {
    if (typeof order.user === 'string' || !order.user) return order.shippingAddress.fullName;
    return this.i18n.personName(order.user);
  }

  protected customerEmail(order: Order): string {
    if (typeof order.user === 'string' || !order.user) return '';
    return order.user.email;
  }

  protected updateStatus(order: Order): void {
    const value = this.statusForm.getRawValue();
    const nextStatus = (value.status ?? 'pending') as OrderStatus;

    // Cancelling a paid card order sends real money back through Stripe, so it
    // waits for a second, explicit click.
    const needsRefund =
      nextStatus === 'cancelled' &&
      order.status !== 'cancelled' &&
      order.paymentMethod === 'card' &&
      order.paymentStatus === 'paid';
    if (needsRefund && !this.confirmingRefund()) {
      this.refundAmount.set(order.total);
      this.confirmingRefund.set(true);
      return;
    }

    this.confirmingRefund.set(false);
    this.saving.set(true);

    this.admin
      .updateOrderStatus(order._id, nextStatus, value.note ?? '')
      .subscribe({
        next: (response) => {
          this.saving.set(false);
          this.order.set(response.order);
          this.statusForm.patchValue({ status: response.order.status, note: '' });
          this.toast.success(this.i18n.t('Order updated'));
        },
        error: (error) => {
          this.saving.set(false);
          this.toast.error(error?.message ?? this.i18n.t('Could not update the order'));
        },
      });
  }

  private load(id: string): void {
    this.loading.set(true);
    this.admin.order(id).subscribe({
      next: (response) => {
        this.order.set(response.order);
        this.statusForm.patchValue({ status: response.order.status });
        this.loading.set(false);
      },
      error: () => {
        this.order.set(null);
        this.loading.set(false);
      },
    });
  }
}
