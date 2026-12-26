import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { AdminService, CustomerRow } from '../../core/services/admin.service';
import { MoneyPipe } from '../../core/pipes/money.pipe';
import { Pagination } from '../../shared/components/pagination';
import { LoadingSpinner } from '../../shared/components/loading-spinner';
import { TPipe } from '../../core/i18n/t.pipe';
import { FmtDatePipe } from '../../core/i18n/fmt-date.pipe';
import { NumPipe, PersonNamePipe } from '../../core/i18n/catalogue.pipes';
import { I18n } from '../../core/i18n/i18n.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-admin-customers-page',
  imports: [DatePipe, ReactiveFormsModule, MoneyPipe, Pagination, LoadingSpinner, TPipe, FmtDatePipe, NumPipe, PersonNamePipe],
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="admin-eyebrow">{{ ('People' | t) }}</p>
        <h1 class="admin-title mt-2">{{ ('Customers' | t) }}</h1>
        <p class="mt-2 text-[13px] text-ink/50">{{ total() | num }} {{ (total() === 1 ? 'registered customer' : 'registered customers') | t }}</p>
      </div>

      <form (submit)="search($event)" class="flex items-center gap-2">
        <input
          type="search"
          class="admin-input w-56"
          [attr.placeholder]="'Search name or email' | t"
          [formControl]="searchControl"
          [attr.aria-label]="'Search customers' | t"
        />
        <button type="submit" class="btn-outline btn-sm">{{ ('Search' | t) }}</button>
      </form>
    </div>

    @if (loading()) {
      <app-loading-spinner label="Loading customers…" />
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
              <th>{{ ('Name' | t) }}</th>
              <th>{{ ('Email' | t) }}</th>
              <th>{{ ('Phone' | t) }}</th>
              <th>{{ ('Joined' | t) }}</th>
              <th>{{ ('Orders' | t) }}</th>
              <th class="text-end">{{ ('Spent' | t) }}</th>
              <th class="text-end">{{ ('Actions' | t) }}</th>
            </tr>
          </thead>
          <tbody>
            @for (customer of customers(); track customer._id) {
              <tr>
                <td class="font-medium text-ink">{{ customer | personName }}</td>
                <td class="text-ink/60">{{ customer.email }}</td>
                <td class="text-ink/60">{{ customer.phone || '—' }}</td>
                <td class="text-ink/50">{{ customer.createdAt | fmtDate: 'day' }}</td>
                <td>{{ customer.orderCount | num }}</td>
                <td class="text-end">{{ customer.totalSpent | money }}</td>
                <td class="text-end">
                  <button type="button" class="text-ink/50 hover:text-tangerine" (click)="askDelete(customer)">
                    {{ ('Delete' | t) }}
                  </button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7" class="py-8 text-center text-ink/50">{{ ('No customers found.' | t) }}</td>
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

    @if (pending(); as customer) {
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4" role="dialog" aria-modal="true">
        <div class="w-full max-w-[520px] rounded-[4px] bg-white p-6 shadow-xl">
          <h2 class="font-display text-[20px] font-semibold text-ink">
            {{ 'Delete {name}?' | t: { name: (customer | personName) } }}
          </h2>
          <p class="mt-2 text-[13px] text-ink/60">
            {{ 'The account and everything saved on it are removed for good:' | t }}
          </p>

          <ul class="mt-3 space-y-1 rounded-[4px] bg-cream px-4 py-3 text-[13px] text-ink/80">
            <li>{{ 'Orders: {count} (with all their items)' | t: { count: customer.orderCount } }}</li>
            <li>{{ 'Reviews: {count}' | t: { count: customer.reviewCount ?? 0 } }}</li>
            <li>{{ 'Cart lines: {count}' | t: { count: customer.cartItems ?? 0 } }}</li>
            <li>{{ 'Wishlist items: {count}' | t: { count: customer.wishlistCount ?? 0 } }}</li>
          </ul>

          <p class="mt-3 text-[13px] text-ink/60">
            {{ 'The email {email} will be free to register again. This cannot be undone.' | t: { email: customer.email } }}
          </p>

          <label class="label mt-4 block" for="delete-confirm">{{
            'Type {email} to confirm.' | t: { email: customer.email }
          }}</label>
          <input
            id="delete-confirm"
            class="admin-input w-full"
            dir="ltr"
            autocomplete="off"
            [value]="confirmText()"
            (input)="onConfirmInput($event)"
          />
          @if (confirmText().length > 0 && !matches(customer)) {
            <p class="field-error">{{ 'The address does not match. Type it exactly.' | t }}</p>
          }

          <div class="mt-5 flex flex-wrap items-center justify-end gap-3">
            <button type="button" class="btn-outline btn-sm" (click)="cancelDelete()" [disabled]="deleting()">
              {{ ('Cancel' | t) }}
            </button>
            <button
              type="button"
              class="btn-accent btn-sm"
              [disabled]="!matches(customer) || deleting()"
              (click)="confirmDelete(customer)"
            >
              {{ deleting() ? ('Deleting…' | t) : ('Delete customer' | t) }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class AdminCustomersPage {
  private readonly admin = inject(AdminService);
  private readonly i18n = inject(I18n);
  private readonly toast = inject(ToastService);

  protected readonly customers = signal<CustomerRow[]>([]);
  /** The customer the confirmation dialog is open for. */
  protected readonly pending = signal<CustomerRow | null>(null);
  protected readonly confirmText = signal('');
  protected readonly deleting = signal(false);
  protected readonly loading = signal(true);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);
  protected readonly total = signal(0);
  protected readonly searchControl = new FormControl('', { nonNullable: true });

  constructor() {
    this.load(1);
  }

  protected load(page: number): void {
    this.loading.set(true);
    this.admin.customers({ q: this.searchControl.value, page, limit: 12 }).subscribe({
      next: (response) => {
        this.customers.set(response.items);
        this.page.set(response.pagination.page);
        this.totalPages.set(response.pagination.totalPages || 1);
        this.total.set(response.pagination.total);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected search(event: Event): void {
    event.preventDefault();
    this.load(1);
  }

  protected askDelete(customer: CustomerRow): void {
    this.confirmText.set('');
    this.pending.set(customer);
  }

  protected cancelDelete(): void {
    if (this.deleting()) return;
    this.pending.set(null);
    this.confirmText.set('');
  }

  protected onConfirmInput(event: Event): void {
    this.confirmText.set((event.target as HTMLInputElement).value);
  }

  /** The typed address has to match, ignoring case and stray spaces. */
  protected matches(customer: CustomerRow): boolean {
    return this.confirmText().trim().toLowerCase() === customer.email.trim().toLowerCase();
  }

  protected confirmDelete(customer: CustomerRow): void {
    if (!this.matches(customer) || this.deleting()) return;
    this.deleting.set(true);

    this.admin.deleteCustomer(customer._id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.pending.set(null);
        this.confirmText.set('');
        this.toast.success(this.i18n.t('Customer deleted'));
        // Reloading keeps the page number honest when the last row of a page goes.
        this.load(this.page());
      },
      error: () => this.deleting.set(false),
    });
  }
}
