import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { TPipe } from '../../core/i18n/t.pipe';
import { MoneyPipe } from '../../core/pipes/money.pipe';
import { NumPipe } from '../../core/i18n/catalogue.pipes';
import { ToastService } from '../../core/services/toast.service';
import { I18n } from '../../core/i18n/i18n.service';

interface AdminReturn {
  id: string;
  _id?: string;
  orderNumber: string;
  reason: string;
  status: string;
  adminNote?: string;
  items: { name: string; quantity: number; lineTotal: number }[];
  user?: { name?: string; email?: string };
  createdAt: string;
}

@Component({
  selector: 'app-admin-returns-page',
  imports: [TPipe, MoneyPipe, NumPipe],
  template: `
    <div class="px-4 py-6 sm:px-8">
      <h1 class="font-display text-[28px] font-medium">{{ ('Returns' | t) }}</h1>
      <p class="mt-1 text-[13px] text-ink/50">{{ items().length | num }} {{ ('requests' | t) }}</p>

      @if (loading()) {
        <p class="mt-6 text-ink/50">{{ ('Loading…' | t) }}</p>
      } @else if (items().length === 0) {
        <p class="mt-6 text-ink/50">{{ ('No return requests yet.' | t) }}</p>
      } @else {
        <div class="mt-6 rounded-[4px] border border-ink/10 bg-white">
          <p class="table-scroll-hint md:hidden">
            <span aria-hidden="true">↔</span>
            {{ 'Scroll the table sideways to see every column' | t }}
          </p>
          <div class="table-scroll">
          <table class="w-full min-w-[820px] text-left text-[13px]">
            <thead class="bg-cream text-[11px] uppercase tracking-wider text-ink/50">
              <tr>
                <th class="px-4 py-3">{{ ('Order' | t) }}</th>
                <th class="px-4 py-3">{{ ('Customer' | t) }}</th>
                <th class="px-4 py-3">{{ ('Reason' | t) }}</th>
                <th class="px-4 py-3">{{ ('Items' | t) }}</th>
                <th class="px-4 py-3">{{ ('Status' | t) }}</th>
                <th class="px-4 py-3">{{ ('Action' | t) }}</th>
              </tr>
            </thead>
            <tbody>
              @for (item of items(); track item.id) {
                <tr class="border-t border-ink/10 align-top">
                  <td class="px-4 py-3 font-medium">{{ item.orderNumber }}</td>
                  <td class="px-4 py-3">
                    {{ item.user?.name || '—' }}
                    <span class="block text-[11px] text-ink/50">{{ item.user?.email }}</span>
                  </td>
                  <td class="max-w-[260px] px-4 py-3">{{ item.reason }}</td>
                  <td class="px-4 py-3">
                    @for (line of item.items; track line.name) {
                      <span class="block">{{ line.quantity | num }} × {{ line.name }}</span>
                    }
                  </td>
                  <td class="px-4 py-3">
                    <span class="rounded-[3px] bg-cream px-2 py-1 text-[11px]">{{ item.status | t }}</span>
                  </td>
                  <td class="px-4 py-3">
                    <div class="flex flex-wrap gap-2">
                      @for (next of nextStates(item.status); track next) {
                        <button
                          type="button"
                          class="rounded-[3px] border border-ink/20 px-2 py-1 text-[11px] hover:border-tangerine hover:text-tangerine"
                          (click)="move(item, next)"
                        >
                          {{ actionLabel(next) }}
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
          </div>
        </div>
      }
    </div>
  `,
})
export class AdminReturnsPage {
  private readonly http = inject(HttpClient);
  protected readonly items = signal<AdminReturn[]>([]);
  protected readonly loading = signal(true);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18n);

  constructor() {
    this.load();
  }

  private load(): void {
    this.http.get<{ items: AdminReturn[] }>(`${environment.apiUrl}/admin/returns`).subscribe({
      next: (response) => {
        // The API sends Mongo documents: _id is the identifier the PATCH needs.
        this.items.set(response.items.map((row) => ({ ...row, id: row.id || row._id || '' })));
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected nextStates(status: string): string[] {
    if (status === 'requested') return ['approved', 'rejected'];
    if (status === 'approved') return ['received', 'rejected'];
    if (status === 'received') return ['refunded'];
    // A rejection is undoable: it goes back to the queue instead of being final.
    if (status === 'rejected') return ['requested'];
    return [];
  }

  /** The button says what the click does, not the status it sets. */
  protected actionLabel(next: string): string {
    return next === 'requested' ? this.i18n.t('Undo rejection') : this.i18n.t(next);
  }

  protected move(item: AdminReturn, status: string): void {
    this.http
      .patch<{ return: AdminReturn }>(`${environment.apiUrl}/admin/returns/${item.id}`, { status })
      .subscribe({
        next: (response) => {
          this.items.update((list) =>
            list.map((row) => (row.id === item.id ? { ...row, status: response.return.status } : row))
          );
          this.toast.success(this.i18n.t('Return updated'));
        },
        error: (error) => this.toast.error(error?.message || this.i18n.t('Could not update the return.')),
      });
  }
}
