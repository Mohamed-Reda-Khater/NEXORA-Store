import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { ApiError } from '../models/api.model';
import { tokenStorage } from '../storage';
import { ToastService } from '../services/toast.service';
import { I18n } from '../i18n/i18n.service';
import { ERROR_CODE_MESSAGES } from '../i18n/error-codes';

// Turns every failure into one ApiError shape and handles expired sessions.
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const toast = inject(ToastService);
  const i18n = inject(I18n);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const code = error.error?.error?.code as string | undefined;
      let message = i18n.t('Something went wrong. Please try again.');

      if (error.status === 0) {
        message = i18n.t('Cannot reach the server. Is the API running?');
      } else if (code && ERROR_CODE_MESSAGES[code]) {
        message = i18n.t(ERROR_CODE_MESSAGES[code]);
      } else if (error.error?.error?.message) {
        message = error.error.error.message;
      } else if (error.status === 404) {
        message = i18n.t('We could not find what you were looking for.');
      }

      const apiError: ApiError = {
        status: error.status,
        message,
        code,
        details: error.error?.error?.details ?? [],
      };

      // A 401 from the sign-in screen is a wrong password, not an expired session.
      const isCredentialCheck = req.url.endsWith('/auth/login');
      if (error.status === 401 && !isCredentialCheck) {
        const hadToken = !!tokenStorage.get();
        tokenStorage.clear();
        if (hadToken) {
          toast.error(i18n.t('Your session has expired. Please sign in again.'));
          router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
        }
      }

      if (error.status === 0 || error.status >= 500) {
        toast.error(message);
      }

      return throwError(() => apiError);
    })
  );
};
