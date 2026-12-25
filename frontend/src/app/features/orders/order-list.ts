import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Order } from '../../core/models/order.model';
import { OrderService } from '../../core/services/order.service';
import { MoneyPipe } from '../../core/pipes/money.pipe';
import { orderStatusClasses } from '../../core/utils';
import { EmptyState } from '../../shared/components/empty-state';
import { LoadingSpinner } from '../../shared/components/loading-spinner';
import { Pagination } from '../../shared/components/pagination';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';
import { NumPipe, ProductNamePipe } from '../../core/i18n/catalogue.pipes';
import { FmtDatePipe } from '../../core/i18n/fmt-date.pipe';

@Component({
  selector: 'app-order-list-page',
  imports: [
    DatePipe,
    RouterLink,
    MoneyPipe,
    EmptyState,
    LoadingSpinner,
    Pagination,
    TPipe,
    ProductNamePipe,
    FmtDatePipe,
    NumPipe,
  ],
  template: `
    <div class="container-page pb-16 pt-6">
      <nav class="breadcrumb" [attr.aria-label]="'Breadcrumb' | t">
        <a routerLink="/">{{ ('Home' | t) }}</a>
        <span>/</span>
        <span class="current">{{ ('My Orders' | t) }}</span>
      </nav>

      <div class="mt-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="font-display text-[28px] font-medium leading-tight">{{ ('My Orders' | t) }}</h1>
          <p class="mt-1 text-[14px] text-muted">{{ ('Track what you ordered and where it is.' | t) }}</p>
        </div>
        <a routerLink="/products" class="text-[16px] font-medium text-tangerine hover:underline">{{ ('Continue Shopping' | t) }}</a>
      </div>

      @if (loading()) {
        <app-loading-spinner label="Loading your orders…" />
      } @else if (orders().length === 0) {
        <div class="mt-8">
          <app-empty-state
            [attr.title]="'No orders yet' | t"
            message="When you place an order it will show up here with its status."
            actionLabel="Start shopping"
            actionLink="/products"
          />
        </div>
      } @else {
        <div class="mt-8 space-y-4">
          @for (order of orders(); track order._id) {
            <article class="rounded-[4px] border border-line">
              <div class="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
                <div class="flex flex-wrap items-center gap-3">
                  <a
                    [routerLink]="['/orders', order._id]"
                    class="text-[16px] font-medium hover:text-tangerine hover:underline"
                    >{{ order.orderNumber }}</a
                  >
                  <span class="badge" [class]="statusClasses(order.status)">{{
                    statusLabel(order.status)
                  }}</span>
                  <span class="text-[13px] text-muted">{{ order.placedAt | fmtDate: 'dayTime' }}</span>
                </div>
                <span class="text-[16px] font-medium">{{ order.total | money }}</span>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <div class="flex flex-wrap gap-2 text-[14px] text-muted">
                  @for (item of order.items; track item.product) {
                    <span>{{ item.quantity | num }} × {{ item | productName }}</span>
                  }
                </div>
                <a [routerLink]="['/orders', order._id]" class="btn-accent btn-sm">{{ ('View Order' | t) }}</a>
              </div>
            </article>
          }
        </div>

        <div class="mt-8">
          <app-pagination [page]="page()" [totalPages]="totalPages()" (pageChange)="load($event)" />
        </div>
      }
    </div>
  `,
})
export class OrderListPage {
  private readonly i18n = inject(I18n);
  private readonly orderService = inject(OrderService);

  protected readonly orders = signal<Order[]>([]);
  protected readonly loading = signal(true);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);

  constructor() {
    this.load(1);
  }

  protected load(page: number): void {
    this.loading.set(true);
    this.orderService.list(page, 8).subscribe({
      next: (response) => {
        this.orders.set(response.items);
        this.page.set(response.pagination.page);
        this.totalPages.set(response.pagination.totalPages || 1);
        this.loading.set(false);
      },
      error: () => {
        this.orders.set([]);
        this.loading.set(false);
      },
    });
  }

  protected statusLabel(status: string): string {
    return this.i18n.statusLabel(status);
  }

  protected statusClasses(status: string): string {
    return orderStatusClasses(status);
  }
}
