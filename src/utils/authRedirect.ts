import { ROUTES } from '@/constants/routes';
import { getRefreshToken, getToken } from './storage';
import { resolveLandingRoute } from './landingRoute';

/** Full navigation after login — reliable vs client `router.replace` on /login. */
export function redirectAfterLogin(): void {
  if (typeof window === 'undefined') {
    return;
  }
  if (!getToken() || !getRefreshToken()) {
    window.location.replace(ROUTES.LOGIN);
    return;
  }
  const target = resolveLandingRoute();
  if (window.location.pathname !== target) {
    window.location.replace(target);
  }
}
