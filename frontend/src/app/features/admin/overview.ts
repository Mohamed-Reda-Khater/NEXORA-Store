import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Order } from '../../core/models/order.model';
import { AdminService, AdminStats, LowStockItem, RevenuePoint, StatusCount, TopProduct } from '../../core/services/admin.service';
import { MoneyPipe } from '../../core/pipes/money.pipe';
import { fileUrl, orderStatusClasses } from '../../core/utils';
import { LoadingSpinner } from '../../shared/components/loading-spinner';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';
import { NumPipe, ProductNamePipe } from '../../core/i18n/catalogue.pipes';
import { FmtDatePipe } from '../../core/i18n/fmt-date.pipe';

interface KpiCard {
  label: string;
  value: string;
  change?: number;
  /** True when there was no previous month to compare against. */
  isNew?: boolean;
  hint?: string;
}

interface ChartPoint extends RevenuePoint {
  x: number;
  y: number;
}

@Component({
  selector: 'app-admin-overview-page',
  imports: [DatePipe, RouterLink, MoneyPipe, LoadingSpinner, TPipe, ProductNamePipe, FmtDatePipe, NumPipe],
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="admin-eyebrow">{{ ('Dashboard' | t) }}</p>
        <h1 class="admin-title mt-2">{{ ('Overview' | t) }}</h1>
        <p class="mt-2 text-[13px] text-ink/50">
          {{ today | fmtDate: 'full' }} · {{ 'live from the database' | t }}
        </p>
      </div>
      <div class="flex gap-2">
        <a routerLink="/admin/orders" class="btn-outline btn-sm">{{ ('All orders' | t) }}</a>
        <a routerLink="/admin/products/new" class="btn-accent btn-sm">{{ ('Add product' | t) }}</a>
      </div>
    </div>

    @if (loading()) {
      <app-loading-spinner label="Loading the dashboard…" />
    } @else {
      <div class="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        @for (card of cards(); track card.label) {
          <div class="admin-card px-6 py-5">
            <p class="admin-eyebrow">{{ card.label | t }}</p>
            <p class="mt-4 font-display text-[30px] font-semibold leading-none tracking-[-0.02em]">
              {{ card.value }}
            </p>
            <div class="mt-4 flex items-center gap-2 text-[12px]">
              @if (card.isNew) {
                <span class="inline-flex items-center gap-1 rounded-[3px] bg-ink/5 px-1.5 py-0.5 font-semibold text-ink">
                  <span aria-hidden="true">•</span>
                  {{ ('New' | t) }}
                </span>
                <span class="text-ink/40">{{ ('vs last month' | t) }}</span>
              } @else if (card.change !== undefined) {
                <span
                  class="inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 font-semibold"
                  dir="ltr"
                  [class.bg-ink/5]="card.change > 0"
                  [class.text-ink]="card.change > 0"
                  [class.bg-cream]="card.change === 0"
                  [class.text-ink/50]="card.change === 0"
                  [class.bg-tangerine/10]="card.change < 0"
                  [class.text-tangerine]="card.change < 0"
                >
                  <span aria-hidden="true">{{ card.change > 0 ? '▲' : card.change < 0 ? '▼' : '•' }}</span>
                  <span>{{ card.change > 0 ? '+' : '' }}{{ card.change | num }}%</span>
                </span>
                <span class="text-ink/40">{{ ('vs last month' | t) }}</span>
              } @else {
                <span class="text-ink/40">{{ card.hint | t }}</span>
              }
            </div>
            @if (card.change !== undefined && card.hint) {
              <p class="mt-2 text-[12px] text-ink/40">{{ card.hint | t }}</p>
            }
          </div>
        }
      </div>

      <div class="mt-4 grid items-start gap-4 lg:grid-cols-3">
        <section class="admin-card lg:col-span-2">
          <div class="admin-card-head">
            <div>
              <h2 class="admin-card-title">{{ ('Revenue, last 14 days' | t) }}</h2>
              <p class="mt-1 text-[12px] text-ink/45">{{ ('Excludes cancelled orders' | t) }}</p>
            </div>
            <p class="font-display text-[22px] font-semibold tracking-[-0.02em]">{{ seriesTotal() | money }}</p>
          </div>

          <div class="px-6 pb-5 pt-6">
            <svg
              class="h-[230px] w-full overflow-visible"
              viewBox="0 0 640 220"
              preserveAspectRatio="none"
              role="img"
              [attr.aria-label]="'Revenue for the last 14 days' | t"
            >
              <defs>
                <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#db4444" stop-opacity="0.22" />
                  <stop offset="100%" stop-color="#db4444" stop-opacity="0" />
                </linearGradient>
              </defs>

              @for (line of chart().grid; track line.y) {
                <line x1="0" [attr.y1]="line.y" x2="640" [attr.y2]="line.y" stroke="#e5e5e5" stroke-width="1" stroke-dasharray="3 4" />
                <text x="0" [attr.y]="line.y - 6" fill="#9a9a9a" font-size="10">{{ line.label }}</text>
              }

              @if (chart().dots.length > 1) {
                <path [attr.d]="chart().area" fill="url(#revenue-fill)" />
                <path [attr.d]="chart().line" fill="none" stroke="#db4444" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
                @for (point of chart().dots; track point.date) {
                  <g>
                    <circle [attr.cx]="point.x" [attr.cy]="point.y" r="7" fill="transparent">
                      <title>{{ point.date | fmtDate: 'day' }} · {{ point.total | money }} · {{ '{count} orders' | t: { count: num(point.orders) } }}</title>
                    </circle>
                    <circle [attr.cx]="point.x" [attr.cy]="point.y" r="2.6" fill="#ffffff" stroke="#db4444" stroke-width="2" />
                  </g>
                }
              }
            </svg>

            <div class="mt-3 flex justify-between text-[11px] uppercase tracking-[0.1em] text-ink/35">
              @for (label of axisLabels(); track label) {
                <span>{{ label }}</span>
              }
            </div>
          </div>
        </section>

        <section class="admin-card">
          <div class="admin-card-head">
            <h2 class="admin-card-title">{{ ('Orders by status' | t) }}</h2>
            <a routerLink="/admin/orders" class="admin-link">{{ ('All →' | t) }}</a>
          </div>
          <ul class="space-y-3.5 px-6 py-5">
            @for (row of statusRows(); track row.status) {
              <li>
                <div class="flex items-baseline justify-between text-[13px]">
                  <span class="text-ink/70">{{ label(row.status) }}</span>
                  <span class="font-display text-[15px] font-semibold tabular-nums">{{ row.count | num }}</span>
                </div>
                <div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-cream">
                  <div class="h-full rounded-full" [class]="dot(row.status)" [style.width.%]="share(row.count)"></div>
                </div>
              </li>
            } @empty {
              <li class="text-[13px] text-ink/45">{{ ('No orders yet.' | t) }}</li>
            }
          </ul>
        </section>
      </div>

      <div class="mt-4 grid gap-4 lg:grid-cols-3">
        <section class="admin-card lg:col-span-2">
          <div class="admin-card-head">
            <h2 class="admin-card-title">{{ ('Best sellers' | t) }}</h2>
            <a routerLink="/admin/products" class="admin-link">{{ ('Products →' | t) }}</a>
          </div>
          <table class="admin-table">
            <thead>
              <tr>
                <th>{{ ('Product' | t) }}</th>
                <th class="w-24 whitespace-nowrap text-end">{{ ('Units' | t) }}</th>
                <th class="w-40 whitespace-nowrap text-end">{{ ('Revenue' | t) }}</th>
              </tr>
            </thead>
            <tbody>
              @for (product of topProducts(); track product._id) {
                <tr>
                  <td>
                    <div class="flex items-center gap-3">
                      <img [src]="productImage(product)" [alt]="product | productName" class="h-10 w-10 rounded-[4px] bg-cream object-cover" />
                      <span class="truncate text-[14px]">{{ product | productName }}</span>
                    </div>
                  </td>
                  <td class="admin-num font-normal">{{ product.units | num }}</td>
                  <td class="admin-num whitespace-nowrap">{{ product.revenue | money }}</td>
                </tr>
              } @empty {
                <tr><td colspan="3" class="py-10 text-center text-[13px] text-ink/45">{{ ('No sales yet.' | t) }}</td></tr>
              }
            </tbody>
          </table>
        </section>

        <section class="admin-card h-full">
          <div class="admin-card-head">
            <h2 class="admin-card-title">{{ ('Low stock' | t) }}</h2>
            <span class="admin-eyebrow">{{ ('≤ 3 units' | t) }}</span>
          </div>
          @if (lowStock().length === 0) {
            <p class="px-6 py-5 text-[13px] text-ink/45">{{ ('Everything is stocked above three units.' | t) }}</p>
          } @else {
            <ul class="divide-y divide-line/70">
              @for (item of lowStock(); track item._id) {
                <li class="flex items-center gap-3 px-6 py-3">
                  <img [src]="image(item)" [alt]="item | productName" class="h-10 w-10 rounded-[4px] bg-cream object-cover" />
                  <a [routerLink]="['/admin/products', item._id, 'edit']" class="min-w-0 flex-1 truncate text-[14px] hover:text-tangerine">
                    {{ item | productName }}
                  </a>
                  <span
                    class="shrink-0 rounded-[3px] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide"
                    [class.bg-tangerine/10]="item.stock === 0"
                    [class.text-tangerine]="item.stock === 0"
                    [class.bg-cream]="item.stock > 0"
                    [class.text-ink/50]="item.stock > 0"
                  >
                    {{ item.stock === 0 ? ('Out' | t) : ('{count} left' | t: { count: (item.stock | num) }) }}
                  </span>
                </li>
              }
            </ul>
          }
        </section>
      </div>

      <section class="admin-card mt-4">
        <div class="admin-card-head">
          <h2 class="admin-card-title">{{ ('Latest orders' | t) }}</h2>
          <a routerLink="/admin/orders" class="admin-link">{{ ('All orders →' | t) }}</a>
        </div>
        <table class="admin-table">
          <thead>
            <tr>
              <th>{{ ('Order' | t) }}</th>
              <th>{{ ('Customer' | t) }}</th>
              <th>{{ ('Status' | t) }}</th>
              <th class="w-36 whitespace-nowrap text-end">{{ ('Total' | t) }}</th>
            </tr>
          </thead>
          <tbody>
            @for (order of recentOrders(); track order._id) {
              <tr>
                <td>
                  <a [routerLink]="['/admin/orders', order._id]" class="font-medium hover:text-tangerine">
                    {{ order.orderNumber }}
                  </a>
                  <p class="mt-0.5 text-[11px] uppercase tracking-[0.08em] text-ink/35">{{ order.placedAt | fmtDate: 'dayTime' }}</p>
                </td>
                <td class="text-[14px] text-ink/70">{{ customerName(order) }}</td>
                <td>
                  <span class="badge" [class]="statusClasses(order.status)">{{ statusLabel(order.status) }}</span>
                </td>
                <td class="admin-num whitespace-nowrap">{{ order.total | money }}</td>
              </tr>
            } @empty {
              <tr><td colspan="4" class="py-10 text-center text-[13px] text-ink/45">{{ ('No orders yet.' | t) }}</td></tr>
            }
          </tbody>
        </table>
      </section>
    }
  `,
})
export class AdminOverviewPage {
  private readonly i18n = inject(I18n);
  private readonly admin = inject(AdminService);

  protected readonly today = new Date();
  protected readonly loading = signal(true);
  private readonly stats = signal<AdminStats | null>(null);
  /** Derived, not stored: a language switch must re-format every KPI number. */
  protected readonly cards = computed<KpiCard[]>(() => {
    const stats = this.stats();
    if (!stats) return [];
    return [
      {
        label: 'Revenue this month',
        value: this.i18n.price(stats.revenueThisMonth),
        change: typeof stats.revenueChange === 'number' ? stats.revenueChange : undefined,
        isNew: stats.revenueChange === null,
        hint: this.i18n.t('{amount} all time', { amount: this.i18n.price(stats.revenue) }),
      },
      {
        label: 'Orders',
        value: this.i18n.num(stats.orders),
        change: typeof stats.ordersChange === 'number' ? stats.ordersChange : undefined,
        isNew: stats.ordersChange === null,
        hint: this.i18n.t('{open} open · {month} this month', {
          open: this.i18n.num(stats.openOrders),
          month: this.i18n.num(stats.ordersThisMonth),
        }),
      },
      {
        label: 'Customers',
        value: this.i18n.num(stats.customers),
        change: typeof stats.customersChange === 'number' ? stats.customersChange : undefined,
        isNew: stats.customersChange === null,
        hint: this.i18n.t('{count} new this month', { count: this.i18n.num(stats.newCustomers) }),
      },
      {
        label: 'Average order',
        value: this.i18n.price(stats.averageOrderValue),
        hint: this.i18n.t('{count} products listed', { count: this.i18n.num(stats.products) }),
      },
    ];
  });
  protected readonly series = signal<RevenuePoint[]>([]);
  protected readonly statusRows = signal<StatusCount[]>([]);
  protected readonly topProducts = signal<TopProduct[]>([]);
  protected readonly lowStock = signal<LowStockItem[]>([]);
  protected readonly recentOrders = signal<Order[]>([]);

  protected readonly seriesTotal = computed(() =>
    this.series().reduce((sum, point) => sum + point.total, 0)
  );

  private readonly statusMax = computed(() =>
    Math.max(1, ...this.statusRows().map((row) => row.count))
  );

  /** 640x220 chart geometry, built from the live series. */
  protected readonly chart = computed(() => {
    const points = this.series();
    const width = 640;
    const height = 220;
    const top = 14;

    if (points.length === 0) {
      return { line: '', area: '', dots: [] as ChartPoint[], grid: [] as { y: number; label: string }[] };
    }

    const max = Math.max(1, ...points.map((point) => point.total));
    const step = points.length > 1 ? width / (points.length - 1) : width;
    const dots: ChartPoint[] = points.map((point, index) => ({
      ...point,
      x: Number((index * step).toFixed(1)),
      y: Number((height - (point.total / max) * (height - top)).toFixed(1)),
    }));

    const line = dots
      .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`)
      .join(' ');
    const area = `${line} L${width},${height} L0,${height} Z`;

    const niceMax = niceCeiling(max);
    const grid = [0.75, 0.5, 0.25].map((fraction) => ({
      y: Number((height - fraction * (height - top)).toFixed(1)),
      label: this.i18n.num(niceMax * fraction, { notation: 'compact', maximumFractionDigits: 1 }),
    }));

    return { line, area, dots, grid };
  });

  constructor() {
    this.admin.stats().subscribe({
      next: (response) => {
        const stats = response.stats;
        this.stats.set(stats);

        this.series.set(response.revenueSeries);
        this.statusRows.set(response.statusBreakdown);
        this.topProducts.set(response.topProducts);
        this.lowStock.set(response.lowStock);
        this.recentOrders.set(response.recentOrders);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected readonly axisLabels = computed(() => {
    const points = this.series();
    this.i18n.lang();
    if (points.length === 0) return [];
    const pick = [0, Math.floor(points.length / 2), points.length - 1];
    return [...new Set(pick)].map((index) => this.i18n.date(points[index].date, 'day'));
  });

  protected num(value: number | string): string {
    return this.i18n.num(Number(value));
  }

  protected share(count: number): number {
    return Math.max(4, Math.round((count / this.statusMax()) * 100));
  }

  protected image(item: LowStockItem): string {
    return fileUrl(item.images?.[0]);
  }

  protected productImage(product: TopProduct): string {
    return fileUrl(product.image);
  }

  protected customerName(order: Order): string {
    if (typeof order.user === 'string' || !order.user) return order.shippingAddress.fullName;
    return this.i18n.personName(order.user);
  }

  protected label(status: string): string {
    return this.i18n.statusLabel(status);
  }

  protected statusLabel(status: string): string {
    return this.i18n.statusLabel(status);
  }

  protected statusClasses(status: string): string {
    return orderStatusClasses(status);
  }

  protected dot(status: string): string {
    const map: Record<string, string> = {
      pending: 'bg-saffron',
      confirmed: 'bg-ink/70',
      processing: 'bg-ink/40',
      shipped: 'bg-ink',
      delivered: 'bg-ink',
      cancelled: 'bg-tangerine',
    };
    return map[status] ?? 'bg-ink/20';
  }
}

function niceCeiling(value: number): number {
  const magnitude = Math.pow(10, Math.floor(Math.log10(Math.max(1, value))));
  const scaled = value / magnitude;
  const step = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10;
  return step * magnitude;
}

function compact(value: number): string {
  if (value >= 1000000) return `${Math.round(value / 100000) / 10}M`;
  if (value >= 1000) return `${Math.round(value / 100) / 10}k`;
  return String(Math.round(value));
}
