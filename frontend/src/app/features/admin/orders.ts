import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Order } from '../../core/models/order.model';
import { AdminService } from '../../core/services/admin.service';
import { MoneyPipe } from '../../core/pipes/money.pipe';
import { orderStatusClasses } from '../../core/utils';
import { Pagination } from '../../shared/components/pagination';
import { LoadingSpinner } from '../../shared/components/loading-spinner';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';
import { FmtDatePipe } from '../../core/i18n/fmt-date.pipe';
import { NumPipe } from '../../core/i18n/catalogue.pipes';

const TABS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'processing', label: 'Processing' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

@Component({
  selector: 'app-admin-orders-page',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, MoneyPipe, Pagination, LoadingSpinner, TPipe, FmtDatePipe, NumPipe],
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="admin-eyebrow">{{ ('Sales' | t) }}</p>
        <h1 class="admin-title mt-2">{{ ('Orders' | t) }}</h1>
        <p class="mt-2 text-[13px] text-ink/50">{{ (total() === 1 ? '{count} order in total.' : '{count} orders in total.') | t: { count: total() } }}</p>
      </div>

      <form (submit)="search($event)" class="flex w-full min-w-0 items-center gap-2 sm:w-auto">
        <input
          type="search"
          class="admin-input w-full min-w-0 sm:w-80"
          [attr.placeholder]="'Order number, customer name or email' | t"
          [formControl]="searchControl"
          [attr.aria-label]="'Search orders' | t"
        />
        <button type="submit" class="btn-outline btn-sm shrink-0">{{ ('Search' | t) }}</button>
      </form>
    </div>

    <div class="mt-5 flex gap-1 overflow-x-auto border-b border-line">
      @for (tab of tabs; track tab.value) {
        <button
          type="button"
          class="whitespace-nowrap border-b-2 px-3 py-2 text-sm"
          [class.border-ink]="status() === tab.value"
          [class.text-ink]="status() === tab.value"
          [class.border-transparent]="status() !== tab.value"
          [class.text-ink/50]="status() !== tab.value"
          (click)="changeStatus(tab.value)"
        >
          {{ tab.label | t }}
        </button>
      }
    </div>

    @if (loading()) {
      <app-loading-spinner label="Loading orders…" />
    } @else {
      <div class="admin-card mt-6">
        <p class="table-scroll-hint md:hidden">
          <span aria-hidden="true">↔</span>
          {{ 'Scroll the table sideways to see every column' | t }}
        </p>
        <div class="table-scroll">
          <table class="admin-table">
            <thead>
              <tr>
                <th>{{ ('Order' | t) }}</th>
                <th>{{ ('Customer' | t) }}</th>
                <th>{{ ('Date' | t) }}</th>
                <th>{{ ('Items' | t) }}</th>
                <th>{{ ('Status' | t) }}</th>
                <th>{{ ('Payment' | t) }}</th>
                <th class="text-end">{{ ('Total' | t) }}</th>
              </tr>
            </thead>
            <tbody>
              @for (order of orders(); track order._id) {
                <tr>
                  <td class="whitespace-nowrap">
                    <a [routerLink]="['/admin/orders', order._id]" class="font-medium text-ink hover:underline">
                      {{ order.orderNumber }}
                    </a>
                  </td>
                  <td class="min-w-[180px]">
                    <p>{{ customerName(order) }}</p>
                    <p class="text-xs text-ink/50">{{ customerEmail(order) }}</p>
                  </td>
                  <td class="whitespace-nowrap text-ink/50">{{ order.placedAt | fmtDate: 'dayTime' }}</td>
                  <td class="whitespace-nowrap">{{ itemCount(order) | num }}</td>
                  <td class="whitespace-nowrap">
                    <span class="badge" [class]="statusClasses(order.status)">{{
                      statusLabel(order.status)
                    }}</span>
                  </td>
                  <td class="whitespace-nowrap text-xs uppercase text-ink/50">
                    {{ paymentMethod(order.paymentMethod) }} · {{ paymentStatus(order.paymentStatus) }}
                  </td>
                  <td class="whitespace-nowrap text-end">{{ order.total | money }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="py-8 text-center text-ink/50">{{ ('No orders here.' | t) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <div class="mt-6">
        <app-pagination [page]="page()" [totalPages]="totalPages()" (pageChange)="load($event)" />
      </div>
    }
  `,
})
export class AdminOrdersPage {
  private readonly i18n = inject(I18n);
  private readonly admin = inject(AdminService);

  protected readonly tabs = TABS;
  protected readonly orders = signal<Order[]>([]);
  protected readonly loading = signal(true);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);
  protected readonly total = signal(0);
  protected readonly status = signal('all');
  protected readonly searchControl = new FormControl('', { nonNullable: true });

  constructor() {
    this.load(1);
  }

  protected load(page: number): void {
    this.loading.set(true);
    this.admin
      .orders({ status: this.status(), q: this.searchControl.value, page, limit: 12 })
      .subscribe({
        next: (response) => {
          this.orders.set(response.items);
          this.page.set(response.pagination.page);
          this.totalPages.set(response.pagination.totalPages || 1);
          this.total.set(response.pagination.total);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  protected changeStatus(status: string): void {
    this.status.set(status);
    this.load(1);
  }

  protected search(event: Event): void {
    event.preventDefault();
    this.load(1);
  }

  protected customerName(order: Order): string {
    if (typeof order.user === 'string' || !order.user) return order.shippingAddress.fullName;
    return this.i18n.personName(order.user);
  }

  protected customerEmail(order: Order): string {
    if (typeof order.user === 'string' || !order.user) return '';
    return order.user.email;
  }

  protected itemCount(order: Order): number {
    return order.items.reduce((sum, item) => sum + item.quantity, 0);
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
}
