import { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../environments/environment';

const sessionStorageKey = 'user_session';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(environment.authApiUrl)) {
    return next(request);
  }

  const rawSession = localStorage.getItem(sessionStorageKey) ?? sessionStorage.getItem(sessionStorageKey);
  if (!rawSession) {
    return next(request);
  }

  try {
    const session = JSON.parse(rawSession) as { accessToken?: string };
    if (!session.accessToken) {
      return next(request);
    }

    return next(request.clone({
      setHeaders: { Authorization: `Bearer ${session.accessToken}` }
    }));
  } catch {
    return next(request);
  }
};
