import { inject, Pipe, PipeTransform } from '@angular/core';
import { I18n } from './i18n.service';

/** {{ 'Home' | t }} — impure so every instance re-reads when the language changes. */
@Pipe({ name: 't', pure: false })
export class TPipe implements PipeTransform {
  private readonly i18n = inject(I18n);

  transform(key: string | null | undefined, params?: Record<string, string | number>): string {
    return key ? this.i18n.t(key, params) : '';
  }
}
