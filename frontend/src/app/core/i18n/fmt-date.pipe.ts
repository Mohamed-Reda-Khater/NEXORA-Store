import { inject, Pipe, PipeTransform } from '@angular/core';
import { DateStyle, I18n } from './i18n.service';

/** Locale-aware date: {{ order.placedAt | fmtDate: 'dayTime' }}. */
@Pipe({ name: 'fmtDate', pure: false })
export class FmtDatePipe implements PipeTransform {
  private readonly i18n = inject(I18n);

  transform(value: string | Date | null | undefined, style: DateStyle = 'day'): string {
    return this.i18n.date(value, style);
  }
}
