import { HttpInterceptorFn } from '@angular/common/http';
import { tokenStorage } from '../storage';

// Attaches the JWT to every API request that has one.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = tokenStorage.get();
  if (!token) return next(req);

  return next(
    req.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
    })
  );
};
