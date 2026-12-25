import { Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';
import { TPipe } from '../../core/i18n/t.pipe';

@Component({
  selector: 'app-toast-host',
  imports: [TPipe],
  template: `
    <div class="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex w-full flex-col items-center gap-2 overflow-hidden px-4 sm:bottom-6">
      @for (toast of toasts(); track toast.id) {
        <div
          class="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border px-4 py-3 text-sm shadow-sm"
          [class.border-emerald-200]="toast.kind === 'success'"
          [class.bg-emerald-50]="toast.kind === 'success'"
          [class.text-emerald-900]="toast.kind === 'success'"
          [class.border-red-200]="toast.kind === 'error'"
          [class.bg-red-50]="toast.kind === 'error'"
          [class.text-red-900]="toast.kind === 'error'"
          [class.border-line]="toast.kind === 'info'"
          [class.bg-white]="toast.kind === 'info'"
          [class.text-ink]="toast.kind === 'info'"
          role="status"
        >
          <span class="min-w-0 flex-1 break-words">{{ toast.message }}</span>
          <button
            type="button"
            class="text-current opacity-60 hover:opacity-100"
            (click)="toastService.dismiss(toast.id)"
            [attr.aria-label]="'Dismiss' | t"
          >
            ✕
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastHost {
  protected readonly toastService = inject(ToastService);
  protected readonly toasts = this.toastService.toasts;
}
