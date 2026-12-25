import { Component, input } from '@angular/core';

@Component({
  selector: 'app-loading-spinner',
  template: `
    <div class="flex items-center justify-center gap-3 py-12 text-sm text-stone-500" role="status">
      <span
        class="h-5 w-5 animate-spin rounded-full border-2 border-stone-300 border-t-ink"
        aria-hidden="true"
      ></span>
      <span>{{ label() }}</span>
    </div>
  `,
})
export class LoadingSpinner {
  readonly label = input('Loading…');
}
