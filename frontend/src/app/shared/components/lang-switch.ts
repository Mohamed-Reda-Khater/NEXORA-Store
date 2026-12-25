import { Component, inject } from '@angular/core';
import { I18n } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';

/**
 * The language switch. Two options, the active one filled, the choice
 * persisted by I18n. It reads as a control rather than a text link so it is
 * obvious the whole shop changes language.
 */
@Component({
  selector: 'app-lang-switch',
  imports: [TPipe],
  template: `
    <div class="lang-switch" role="group" [attr.aria-label]="'Language' | t">
      <button
        type="button"
        class="lang-switch__option"
        [class.is-active]="i18n.lang() === 'en'"
        [attr.aria-pressed]="i18n.lang() === 'en'"
        (click)="i18n.set('en')"
      >
        English
      </button>
      <button
        type="button"
        class="lang-switch__option"
        [class.is-active]="i18n.lang() === 'ar'"
        [attr.aria-pressed]="i18n.lang() === 'ar'"
        (click)="i18n.set('ar')"
      >
        العربية
      </button>
    </div>
  `,
})
export class LangSwitch {
  protected readonly i18n = inject(I18n);
}
