import { Component, computed, input, output } from '@angular/core';
import { MoneyPipe } from '../../core/pipes/money.pipe';
import { ProductFacets } from '../../core/models/product.model';
import { I18n } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { NumPipe } from '../../core/i18n/catalogue.pipes';
import { inject } from '@angular/core';

export interface FilterState {
  category: string;
  minPrice: number | null;
  maxPrice: number | null;
  inStock: boolean;
}

/**
 * The filter panel: availability, category with live counts, and a price
 * range. It only reports what the visitor picked; the shop page owns the URL
 * and the request.
 */
@Component({
  selector: 'app-filter-panel',
  imports: [TPipe, MoneyPipe, NumPipe],
  template: `
    <div class="filter-panel">
      <div class="filter-panel__head">
        <h2 class="filter-panel__title">{{ ('Filters' | t) }}</h2>
        @if (activeCount() > 0) {
          <button type="button" class="filter-panel__clear" (click)="clearAll.emit()">
            {{ ('Clear all' | t) }}
          </button>
        }
      </div>

      <section class="filter-group">
        <h3 class="filter-group__title">{{ ('Availability' | t) }}</h3>
        <button
          type="button"
          class="filter-option"
          [class.is-active]="state().inStock"
          [attr.aria-pressed]="state().inStock"
          (click)="toggleStock()"
        >
          <span class="filter-option__mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="3">
              <path d="M5 13l4 4L19 7" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </span>
          <span class="filter-option__label">{{ ('In stock only' | t) }}</span>
          @if (facets(); as data) {
            <span class="filter-option__count">{{ data.inStockCount | num }}</span>
          }
        </button>
      </section>

      <section class="filter-group">
        <h3 class="filter-group__title">{{ ('Category' | t) }}</h3>
        <ul class="space-y-0.5">
          <li>
            <button
              type="button"
              class="filter-option"
              [class.is-active]="!state().category"
              [attr.aria-pressed]="!state().category"
              (click)="pickCategory('')"
            >
              <span class="filter-option__label">{{ ('All products' | t) }}</span>
              @if (facets(); as data) {
                <span class="filter-option__count">{{ data.total | num }}</span>
              }
            </button>
          </li>
          @for (category of categories(); track category.slug) {
            <li>
              <button
                type="button"
                class="filter-option"
                [class.is-active]="state().category === category.slug"
                [attr.aria-pressed]="state().category === category.slug"
                (click)="pickCategory(category.slug)"
              >
                <span class="filter-option__label">{{ category.label }}</span>
                <span class="filter-option__count">{{ category.count | num }}</span>
              </button>
            </li>
          }
        </ul>
      </section>

      <section class="filter-group">
        <h3 class="filter-group__title">{{ ('Price' | t) }}</h3>
        <p class="filter-range__readout">{{ rangeLabel() }}</p>
        <div class="range-dual">
          <div class="range-dual__track"></div>
          <div
            class="range-dual__fill"
            [style.inset-inline-start.%]="fillStart()"
            [style.width.%]="fillWidth()"
          ></div>
          <input
            type="range"
            [min]="low()"
            [max]="high()"
            [step]="step()"
            [value]="lowerValue()"
            [attr.aria-label]="'Minimum price' | t"
            (input)="onLower($event)"
          />
          <input
            type="range"
            [min]="low()"
            [max]="high()"
            [step]="step()"
            [value]="upperValue()"
            [attr.aria-label]="'Maximum price' | t"
            (input)="onUpper($event)"
          />
        </div>
        <div class="mt-3 flex items-center gap-2">
          <input
            type="number"
            class="input py-2 text-[14px]"
            [min]="low()"
            [max]="high()"
            [value]="lowerValue()"
            [attr.placeholder]="'Min' | t"
            [attr.aria-label]="'Minimum price' | t"
            (change)="onLowerInput($event)"
          />
          <span class="text-ink/30">–</span>
          <input
            type="number"
            class="input py-2 text-[14px]"
            [min]="low()"
            [max]="high()"
            [value]="upperValue()"
            [attr.placeholder]="'Max' | t"
            [attr.aria-label]="'Maximum price' | t"
            (change)="onUpperInput($event)"
          />
        </div>
      </section>
    </div>
  `,
})
export class FilterPanel {
  private readonly i18n = inject(I18n);

  readonly facets = input<ProductFacets | null>(null);
  readonly state = input.required<FilterState>();
  readonly bounds = input<{ min: number; max: number }>({ min: 0, max: 0 });

  readonly changed = output<Partial<FilterState>>();
  readonly clearAll = output<void>();

  protected readonly low = computed(() => Math.floor((this.bounds().min || 0) / 100) * 100);
  protected readonly high = computed(() => Math.ceil((this.bounds().max || 0) / 100) * 100);
  protected readonly step = computed(() => (this.high() - this.low() > 20000 ? 500 : 100));

  protected readonly categories = computed(() =>
    (this.facets()?.categories ?? []).map((category) => ({
      slug: category.slug,
      count: category.count,
      label: this.i18n.categoryName(category),
    }))
  );

  protected readonly activeCount = computed(() => {
    const state = this.state();
    let count = 0;
    if (state.category) count += 1;
    if (state.inStock) count += 1;
    if (state.minPrice !== null || state.maxPrice !== null) count += 1;
    return count;
  });

  protected readonly lowerValue = computed(() => this.state().minPrice ?? this.low());
  protected readonly upperValue = computed(() => this.state().maxPrice ?? this.high());

  protected readonly fillStart = computed(() => {
    const span = this.high() - this.low() || 1;
    return Math.min(100, Math.max(0, ((this.lowerValue() - this.low()) / span) * 100));
  });

  protected readonly fillWidth = computed(() => {
    const span = this.high() - this.low() || 1;
    const width = ((this.upperValue() - this.lowerValue()) / span) * 100;
    return Math.min(100 - this.fillStart(), Math.max(0, width));
  });

  protected readonly rangeLabel = computed(() => {
    const state = this.state();
    if (state.minPrice === null && state.maxPrice === null) return this.i18n.t('Any price');
    if (state.minPrice !== null && state.maxPrice === null) {
      return this.i18n.t('From {price}', { price: this.i18n.price(state.minPrice) });
    }
    if (state.minPrice === null && state.maxPrice !== null) {
      return this.i18n.t('Up to {price}', { price: this.i18n.price(state.maxPrice) });
    }
    return `${this.i18n.price(state.minPrice)} – ${this.i18n.price(state.maxPrice)}`;
  });

  protected pickCategory(slug: string): void {
    this.changed.emit({ category: slug });
  }

  protected toggleStock(): void {
    this.changed.emit({ inStock: !this.state().inStock });
  }

  protected onLower(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    const max = this.upperValue();
    this.changed.emit({ minPrice: value >= max ? max : value });
  }

  protected onUpper(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    const min = this.lowerValue();
    this.changed.emit({ maxPrice: value <= min ? min : value });
  }

  protected onLowerInput(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    const value = raw === '' ? null : Math.max(0, Number(raw));
    this.changed.emit({ minPrice: value });
  }

  protected onUpperInput(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    const value = raw === '' ? null : Math.max(0, Number(raw));
    this.changed.emit({ maxPrice: value });
  }
}
