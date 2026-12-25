import { Component, computed, input, output } from '@angular/core';
import { TPipe } from '../../core/i18n/t.pipe';
import { NumPipe } from '../../core/i18n/catalogue.pipes';

@Component({
  selector: 'app-pagination',
  imports: [TPipe, NumPipe],
  template: `
    @if (totalPages() > 1) {
      <nav class="flex items-center justify-between gap-4 border-t border-line pt-6" [attr.aria-label]="'Pagination' | t">
        <button
          type="button"
          class="btn-outline btn-sm"
          [disabled]="page() <= 1"
          (click)="pageChange.emit(page() - 1)"
        >
          {{ ('Previous' | t) }}
        </button>
        <div class="flex items-center gap-1">
          @for (item of pages(); track $index) {
            @if (item === 0) {
              <span class="px-2 text-sm text-stone-400">…</span>
            } @else {
              <button
                type="button"
                class="h-8 min-w-8 rounded-md px-2 text-sm text-stone-600 hover:bg-sand"
                [class.bg-ink]="item === page()"
                [class.text-white]="item === page()"
                (click)="pageChange.emit(item)"
              >
                {{ item | num }}
              </button>
            }
          }
        </div>
        <button
          type="button"
          class="btn-outline btn-sm"
          [disabled]="page() >= totalPages()"
          (click)="pageChange.emit(page() + 1)"
        >
          {{ ('Next' | t) }}
        </button>
      </nav>
    }
  `,
})
export class Pagination {
  readonly page = input(1);
  readonly totalPages = input(1);
  readonly pageChange = output<number>();

  protected readonly pages = computed<(number)[]>(() => {
    const total = this.totalPages();
    const current = this.page();
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

    const result: number[] = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    if (start > 2) result.push(0);
    for (let i = start; i <= end; i += 1) result.push(i);
    if (end < total - 1) result.push(0);
    result.push(total);
    return result;
  });
}
