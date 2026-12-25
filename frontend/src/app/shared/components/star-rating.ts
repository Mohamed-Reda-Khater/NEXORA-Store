import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-star-rating',
  template: `
    <span class="inline-flex items-center gap-0.5" [attr.aria-label]="value() + ' out of 5 stars'">
      @for (star of stars; track star) {
        <svg
          viewBox="0 0 20 20"
          class="h-3.5 w-3.5"
          [class.text-saffron]="star <= rounded()"
          [class.text-line]="star > rounded()"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            d="M10 1.6l2.5 5.2 5.7.8-4.1 4 1 5.7L10 14.6l-5.1 2.7 1-5.7-4.1-4 5.7-.8z"
          />
        </svg>
      }
    </span>
  `,
})
export class StarRating {
  readonly value = input(0);
  protected readonly stars = [1, 2, 3, 4, 5];
  protected readonly rounded = computed(() => Math.round(this.value()));
}
