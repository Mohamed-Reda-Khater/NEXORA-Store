import { Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Product } from '../../core/models/product.model';
import { AdminService } from '../../core/services/admin.service';
import { ToastService } from '../../core/services/toast.service';
import { fileUrl } from '../../core/utils';
import { MoneyPipe } from '../../core/pipes/money.pipe';
import { Pagination } from '../../shared/components/pagination';
import { LoadingSpinner } from '../../shared/components/loading-spinner';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';
import { ProductNamePipe, CategoryNamePipe, NumPipe } from '../../core/i18n/catalogue.pipes';

@Component({
  selector: 'app-admin-products-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MoneyPipe,
    Pagination,
    LoadingSpinner,
    TPipe,
    ProductNamePipe,
    CategoryNamePipe,
    NumPipe,
  ],
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="admin-eyebrow">{{ ('Catalogue' | t) }}</p>
        <h1 class="admin-title mt-2">{{ ('Products' | t) }}</h1>
        <p class="mt-2 text-[13px] text-ink/50">{{ (total() === 1 ? '{count} product in the catalogue.' : '{count} products in the catalogue.') | t: { count: total() } }}</p>
      </div>
      <div class="flex w-full flex-wrap items-center gap-2 sm:w-auto">
        <form (submit)="search($event)" class="flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
          <input
            type="search"
            class="admin-input w-full min-w-0 sm:w-56"
            [attr.placeholder]="'Search name, SKU, brand' | t"
            [formControl]="searchControl"
            [attr.aria-label]="'Search products' | t"
          />
          <button type="submit" class="btn-outline btn-sm">{{ ('Search' | t) }}</button>
        </form>
        <a routerLink="/admin/products/new" class="btn-accent btn-sm shrink-0">{{ ('New product' | t) }}</a>
      </div>
    </div>

    @if (loading()) {
      <app-loading-spinner label="Loading products…" />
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
              <th>{{ ('Product' | t) }}</th>
              <th>{{ ('Category' | t) }}</th>
              <th>{{ ('Price' | t) }}</th>
              <th>{{ ('Stock' | t) }}</th>
              <th>{{ ('Status' | t) }}</th>
              <th class="text-end">{{ ('Actions' | t) }}</th>
            </tr>
          </thead>
          <tbody>
            @for (product of products(); track product._id) {
              <tr>
                <td>
                  <div class="flex items-center gap-3">
                    <img
                      [src]="image(product)"
                      [alt]="product | productName"
                      class="h-10 w-10 rounded bg-sand object-cover"
                    />
                    <div>
                      <p class="font-medium text-ink">{{ product | productName }}</p>
                      <p class="text-xs text-ink/50">{{ product.sku || ('No SKU' | t) }}</p>
                    </div>
                  </div>
                </td>
                <td>{{ product.category | categoryName }}</td>
                <td>{{ product.price | money }}</td>
                <td [class.text-tangerine]="product.stock === 0">
                  {{ product.stock === 0 ? ('Out of stock' | t) : (product.stock | num) }}
                </td>
                <td>
                  <span
                    class="badge"
                    [class]="
                      product.isActive
                        ? 'bg-stock/10 text-stock ring-stock/20'
                        : 'bg-cream text-ink/50 ring-line'
                    "
                    >{{ product.isActive ? ('Active' | t) : ('Hidden' | t) }}</span
                  >
                </td>
                <td class="text-end">
                  <div class="flex justify-end gap-3 text-sm">
                    <a [routerLink]="['/products', product.slug]" class="text-ink/50 hover:text-ink">{{ ('View' | t) }}</a>
                    <a [routerLink]="['/admin/products', product._id, 'edit']" class="text-ink/60 hover:text-ink">{{ ('Edit' | t) }}</a>
                    <button type="button" class="text-ink/50 hover:text-tangerine" (click)="askRemove(product)">
                      {{ ('Delete' | t) }}
                    </button>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6" class="py-8 text-center text-ink/50">{{ ('No products found.' | t) }}</td>
              </tr>
            }
          </tbody>
        </table>
        </div>

        @if (pendingDelete(); as doomed) {
          <div class="mt-4 rounded-[4px] border border-tangerine/40 bg-tangerine/5 p-4">
            <p class="text-[15px] font-medium">{{ 'Delete "{name}"? This also removes its reviews.' | t: { name: doomed.name } }}</p>
            <p class="mt-1 text-[13px] text-muted">{{ ('This cannot be undone.' | t) }}</p>
            <div class="mt-3 flex gap-2">
              <button type="button" class="btn-danger" (click)="remove(doomed)">{{ ('Delete' | t) }}</button>
              <button type="button" class="btn-outline" (click)="cancelRemove()">{{ ('Cancel' | t) }}</button>
            </div>
          </div>
        }
      </div>

      <div class="mt-6">
        <app-pagination [page]="page()" [totalPages]="totalPages()" (pageChange)="load($event)" />
      </div>
    }
  `,
})
export class AdminProductsPage {
  private readonly i18n = inject(I18n);
  private readonly admin = inject(AdminService);
  private readonly toast = inject(ToastService);

  protected readonly products = signal<Product[]>([]);
  /** The product waiting for a delete confirmation, so the prompt can be Arabic. */
  protected readonly pendingDelete = signal<Product | null>(null);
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
    this.admin.products({ q: this.searchControl.value, page, limit: 10 }).subscribe({
      next: (response) => {
        this.products.set(response.items);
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

  protected image(product: Product): string {
    return fileUrl(product.images[0]);
  }

  protected askRemove(product: Product): void {
    this.pendingDelete.set(product);
  }

  protected cancelRemove(): void {
    this.pendingDelete.set(null);
  }

  protected remove(product?: Product): void {
    const target = product ?? this.pendingDelete();
    if (!target) return;
    this.pendingDelete.set(null);
    this.admin.deleteProduct(target._id).subscribe({
      next: () => {
        this.toast.success(this.i18n.t('Product deleted'));
        this.load(this.page());
      },
      error: () => undefined,
    });
  }
}
