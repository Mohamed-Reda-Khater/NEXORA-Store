import { inject, Pipe, PipeTransform } from '@angular/core';
import { I18n } from '../i18n/i18n.service';

/** Formats an amount for the active language: "EGP 1,440" / "1,440 ج.م". */
@Pipe({ name: 'money', pure: false })
export class MoneyPipe implements PipeTransform {
  private readonly i18n = inject(I18n);

  transform(value: number | null | undefined): string {
    return this.i18n.price(value);
  }
}
