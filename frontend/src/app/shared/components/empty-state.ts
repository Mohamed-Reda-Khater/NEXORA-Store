import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TPipe } from '../../core/i18n/t.pipe';

@Component({
  selector: 'app-empty-state',
  imports: [RouterLink, TPipe],
  template: `
    <div class="rounded-3xl border border-line bg-white px-6 py-16 text-center shadow-sm shadow-ink/[0.03]">
      <h2 class="font-display text-[20px] font-semibold tracking-[-0.02em] text-ink">{{ title() | t }}</h2>
      <p class="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-ink/55">{{ message() | t }}</p>
      @if (actionLabel() && actionLink()) {
        <a class="btn-primary mt-6" [routerLink]="actionLink()">{{ actionLabel() | t }}</a>
      }
    </div>
  `,
})
export class EmptyState {
  readonly title = input('Nothing here yet');
  readonly message = input('');
  readonly actionLabel = input<string | null>(null);
  readonly actionLink = input<string | null>(null);
}
