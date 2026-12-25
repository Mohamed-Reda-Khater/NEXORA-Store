import { Component, computed, HostListener, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { Product, ProductFacets } from '../../core/models/product.model';
import { ProductService } from '../../core/services/product.service';
import { I18n } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { LoadingSpinner } from '../../shared/components/loading-spinner';
import { Pagination } from '../../shared/components/pagination';
import { ProductCard } from '../../shared/components/product-card';
import { FilterPanel, FilterState } from './filter-panel';

interface PageInfo {
  page: number;
  totalPages: number;
  total: number;
}

interface Chip {
  key: 'q' | 'category' | 'price' | 'inStock';
  label: string;
}

const SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
  { value: 'name', label: 'Name A–Z' },
];

@Component({
  selector: 'app-shop-page',
  imports: [RouterLink, ProductCard, Pagination, LoadingSpinner, FilterPanel, TPipe],
  template: `
    <div class="container-page py-10">
      <header class="border-b border-line pb-6">
        <p class="eyebrow">{{ ('The collection' | t) }}</p>
        <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 class="font-display text-[2.25rem] font-semibold leading-none tracking-[-0.04em] sm:text-[2.75rem]">
              {{ heading() }}
            </h1>
            <p class="mt-2 text-[14px] text-ink/55">{{ 'Chosen objects for every day' | t }}</p>
          </div>

          <div class="flex items-center gap-3">
            <button type="button" class="btn-outline btn-sm lg:hidden" (click)="sheetOpen.set(true)">
              <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path d="M4 7h16M7 12h10M10 17h4" stroke-linecap="round" />
              </svg>
              {{ ('Filters' | t) }}
              @if (activeCount() > 0) {
                <span class="filter-count">{{ activeCount() }}</span>
              }
            </button>
          </div>
        </div>
      </header>

      <!-- Toolbar: result count on the start edge, sort on the end edge, both aligned with the panel. -->
      <div class="shop-toolbar">
        <p class="shop-toolbar__count">
          <span class="shop-toolbar__number">{{ countLabel() }}</span>
          @if (searchTerm()) {
            <span class="shop-toolbar__term">{{ ' matching “{term}”' | t: { term: searchTerm() } }}</span>
          }
        </p>

        <div class="sort-control" [class.is-open]="sortOpen()">
          <span class="sort-control__label" id="sort-label">{{ 'Sort by' | t }}</span>
          <button
            type="button"
            class="sort-control__button"
            aria-haspopup="listbox"
            [attr.aria-expanded]="sortOpen()"
            aria-labelledby="sort-label"
            (click)="sortOpen.set(!sortOpen())"
          >
            <span>{{ currentSortLabel() }}</span>
            <svg viewBox="0 0 24 24" class="sort-control__chevron h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path d="M6 9l6 6 6-6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>

          @if (sortOpen()) {
            <ul class="sort-menu" role="listbox" [attr.aria-labelledby]="'sort-label'">
              @for (option of sorts; track option.value) {
                <li>
                  <button
                    type="button"
                    role="option"
                    class="sort-menu__option"
                    [class.is-selected]="sort() === option.value"
                    [attr.aria-selected]="sort() === option.value"
                    (click)="pickSort(option.value)"
                  >
                    <span>{{ option.label | t }}</span>
                    @if (sort() === option.value) {
                      <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
                        <path d="M5 13l4 4L19 7" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>
                    }
                  </button>
                </li>
              }
            </ul>
          }
        </div>
      </div>

      @if (chips().length > 0) {
        <div class="mt-4 flex flex-wrap items-center justify-start gap-2">
          @for (chip of chips(); track chip.key) {
            <span class="chip">
              {{ chip.label }}
              <button type="button" class="chip__x" [attr.aria-label]="'Remove filter' | t" (click)="removeChip(chip.key)">
                <svg viewBox="0 0 24 24" class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" stroke-linecap="round" />
                </svg>
              </button>
            </span>
          }
          <button type="button" class="chip chip--clear" (click)="clearFilters()">
            {{ 'Clear all' | t }}
          </button>
        </div>
      }

      <div class="mt-8 grid gap-10 lg:grid-cols-[300px_1fr]">
        <aside class="hidden lg:sticky lg:top-24 lg:block lg:self-start">
          <app-filter-panel
            [facets]="facets()"
            [state]="filters()"
            [bounds]="bounds()"
            (changed)="apply($event)"
            (clearAll)="clearFilters()"
          />
        </aside>

        <section>
          @if (loading()) {
            <app-loading-spinner [label]="'Loading products…' | t" />
          } @else if (items().length === 0) {
            <div class="empty-filter">
              <div class="empty-filter__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="1.6">
                  <path d="M4 6h16M7 12h10M10 18h4" stroke-linecap="round" />
                </svg>
              </div>
              <h2 class="empty-filter__title">{{ ('No products match those filters' | t) }}</h2>
              <p class="empty-filter__text">{{ ('Try a wider price range, another category, or clear everything and start again.' | t) }}</p>
              <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button type="button" class="btn-primary btn-sm" (click)="clearFilters()">
                  {{ ('Clear all filters' | t) }}
                </button>
                @for (suggestion of suggestions(); track suggestion.slug) {
                  <button type="button" class="btn-outline btn-sm" (click)="apply({ category: suggestion.slug })">
                    {{ suggestion.label }}
                  </button>
                }
              </div>
            </div>
          } @else {
            <div class="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3">
              @for (product of items(); track product._id) {
                <app-product-card [product]="product" />
              }
            </div>

            <div class="mt-10">
              <app-pagination
                [page]="pageInfo()?.page ?? 1"
                [totalPages]="pageInfo()?.totalPages ?? 1"
                (pageChange)="changePage($event)"
              />
            </div>
          }
        </section>
      </div>
    </div>

    @if (sheetOpen()) {
      <div class="filter-sheet lg:hidden" role="dialog" aria-modal="true" [attr.aria-label]="'Filters' | t">
        <button type="button" class="filter-sheet__scrim" [attr.aria-label]="'Close' | t" (click)="sheetOpen.set(false)"></button>
        <div class="filter-sheet__panel">
          <app-filter-panel
            [facets]="facets()"
            [state]="filters()"
            [bounds]="bounds()"
            (changed)="apply($event)"
            (clearAll)="clearFilters()"
          />
          <div class="filter-sheet__foot">
            <button type="button" class="btn-primary w-full" (click)="sheetOpen.set(false)">
              {{ showResultsLabel() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ShopPage {
  private readonly productService = inject(ProductService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);

  protected readonly sorts = SORTS;
  protected readonly items = signal<Product[]>([]);
  protected readonly facets = signal<ProductFacets | null>(null);
  protected readonly pageInfo = signal<PageInfo | null>(null);
  protected readonly loading = signal(true);
  protected readonly searchTerm = signal('');
  protected readonly sheetOpen = signal(false);
  protected readonly filters = signal<FilterState>({
    category: '',
    minPrice: null,
    maxPrice: null,
    inStock: false,
  });
  protected readonly sort = signal('newest');
  protected readonly sortOpen = signal(false);

  protected readonly currentSortLabel = computed(() => {
    const match = SORTS.find((option) => option.value === this.sort());
    return this.i18n.t(match ? match.label : SORTS[0].label);
  });

  @HostListener('document:click', ['$event'])
  protected closeSortOnOutsideClick(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (this.sortOpen() && !target?.closest('.sort-control')) this.sortOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  protected closeSortOnEscape(): void {
    this.sortOpen.set(false);
  }

  protected pickSort(value: string): void {
    this.sortOpen.set(false);
    if (value === this.sort()) return;
    this.sort.set(value);
    this.navigate(this.filters());
  }
  private priceTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly bounds = computed(() => {
    const price = this.facets()?.price;
    if (!price || (!price.min && !price.max)) return { min: 0, max: 20000 };
    return { min: price.min, max: price.max };
  });

  protected readonly heading = computed(() => {
    const slug = this.filters().category;
    if (!slug) return this.i18n.t('All products');
    const match = this.facets()?.categories.find((category) => category.slug === slug);
    return match ? this.i18n.categoryName(match) : this.i18n.t('All products');
  });

  protected readonly countLabel = computed(() => {
    const total = this.pageInfo()?.total ?? 0;
    return this.i18n.plural(total, 'pieces');
  });

  protected readonly showResultsLabel = computed(() => {
    const total = this.pageInfo()?.total ?? 0;
    return this.i18n.t('Show {count}', { count: this.i18n.plural(total, 'pieces') });
  });

  protected readonly activeCount = computed(() => {
    const state = this.filters();
    let count = 0;
    if (state.category) count += 1;
    if (state.inStock) count += 1;
    if (state.minPrice !== null || state.maxPrice !== null) count += 1;
    return count;
  });

  protected readonly chips = computed<Chip[]>(() => {
    const state = this.filters();
    const chips: Chip[] = [];
    if (this.searchTerm()) {
      chips.push({ key: 'q', label: this.i18n.t('Search: {term}', { term: this.searchTerm() }) });
    }
    if (state.category) {
      const match = this.facets()?.categories.find((category) => category.slug === state.category);
      const name = match ? this.i18n.categoryName(match) : state.category;
      chips.push({ key: 'category', label: this.i18n.t('Category: {name}', { name }) });
    }
    if (state.minPrice !== null || state.maxPrice !== null) {
      chips.push({ key: 'price', label: this.priceChipLabel(state) });
    }
    if (state.inStock) {
      chips.push({ key: 'inStock', label: this.i18n.t('In stock only') });
    }
    return chips;
  });

  protected readonly suggestions = computed(() =>
    (this.facets()?.categories ?? [])
      .filter((category) => category.count > 0 && category.slug !== this.filters().category)
      .slice(0, 2)
      .map((category) => ({ slug: category.slug, label: this.i18n.categoryName(category) }))
  );

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.filters.set({
        category: params.get('category') ?? '',
        minPrice: params.get('minPrice') ? Number(params.get('minPrice')) : null,
        maxPrice: params.get('maxPrice') ? Number(params.get('maxPrice')) : null,
        inStock: params.get('inStock') === 'true',
      });
      this.sort.set(params.get('sort') ?? 'newest');
      this.searchTerm.set(params.get('q') ?? '');
      this.load(Number(params.get('page') ?? 1));
    });
  }

  protected apply(change: Partial<FilterState>): void {
    const next: FilterState = { ...this.filters(), ...change };
    // Dragging the price handles fires fast; wait for the drag to settle.
    if ('minPrice' in change || 'maxPrice' in change) {
      if (this.priceTimer) clearTimeout(this.priceTimer);
      this.priceTimer = setTimeout(() => this.navigate(next), 320);
      this.filters.set(next);
      return;
    }
    this.navigate(next);
  }

  protected removeChip(key: Chip['key']): void {
    if (key === 'q') {
      this.navigate(this.filters(), { dropSearch: true });
      return;
    }
    if (key === 'price') {
      this.navigate({ ...this.filters(), minPrice: null, maxPrice: null });
      return;
    }
    if (key === 'category') {
      this.navigate({ ...this.filters(), category: '' });
      return;
    }
    this.navigate({ ...this.filters(), inStock: false });
  }

  protected changePage(page: number): void {
    this.navigate(this.filters(), { page });
  }

  protected clearFilters(): void {
    this.router.navigate(['/products']);
  }

  private navigate(state: FilterState, options: { page?: number; dropSearch?: boolean } = {}): void {
    this.router.navigate(['/products'], { queryParams: this.buildParams(state, options) });
  }

  private priceChipLabel(state: FilterState): string {
    if (state.minPrice !== null && state.maxPrice !== null) {
      return `${this.i18n.price(state.minPrice)} – ${this.i18n.price(state.maxPrice)}`;
    }
    if (state.minPrice !== null) {
      return this.i18n.t('From {price}', { price: this.i18n.price(state.minPrice) });
    }
    return this.i18n.t('Up to {price}', { price: this.i18n.price(state.maxPrice) });
  }

  private load(page: number): void {
    this.loading.set(true);
    const state = this.filters();

    this.productService
      .list({
        q: this.searchTerm(),
        category: state.category,
        minPrice: state.minPrice,
        maxPrice: state.maxPrice,
        inStock: state.inStock,
        sort: this.sort(),
        page,
        limit: 12,
      })
      .subscribe({
        next: (response) => {
          this.items.set(response.items);
          this.pageInfo.set(response.pagination);
          this.loading.set(false);
        },
        error: () => {
          this.items.set([]);
          this.loading.set(false);
        },
      });

    this.productService
      .facets({
        q: this.searchTerm(),
        category: state.category,
        minPrice: state.minPrice,
        maxPrice: state.maxPrice,
        inStock: state.inStock,
      })
      .subscribe({
        next: (facets) => this.facets.set(facets),
        error: () => undefined,
      });
  }

  private buildParams(state: FilterState, options: { page?: number; dropSearch?: boolean } = {}): Params {
    const params: Params = {};

    if (!options.dropSearch && this.searchTerm()) params['q'] = this.searchTerm();
    if (state.category) params['category'] = state.category;
    if (state.minPrice !== null) params['minPrice'] = state.minPrice;
    if (state.maxPrice !== null) params['maxPrice'] = state.maxPrice;
    if (state.inStock) params['inStock'] = 'true';
    if (this.sort() !== 'newest') params['sort'] = this.sort();
    if (options.page && options.page > 1) params['page'] = options.page;

    return params;
  }
}
