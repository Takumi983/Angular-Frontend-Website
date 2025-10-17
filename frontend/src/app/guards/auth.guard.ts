import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';

/**
 * Read the current user from localStorage.
 * Looks for either "ckp_user" or "user" and returns its "user" field if present.
 */
function getCurrentUser(): { userId?: string; fullname?: string; role?: string } | null {
  try {
    const raw = localStorage.getItem('ckp_user') ?? localStorage.getItem('user');
    if (!raw) return null;
    const parsed: any = JSON.parse(raw);
    const u = parsed?.user ?? parsed;
    return u ?? null;
  } catch {
    return null;
  }
}

// Auth & Role guard
export const authGuard: CanActivateFn = (route, state): boolean | UrlTree => {
  const router = inject(Router);
  const user = getCurrentUser();

  // Authentication check 
  if (!user?.userId) {
    // Redirect to login with a returnUrl to navigate back after login
    return router.createUrlTree(['/users-00000001/login'], {
      queryParams: { returnUrl: state.url }
    });
  }

  // Optional role check (only when data.roles is provided on the route)
  const needRoles = (route.data?.['roles'] as string[] | undefined) ?? [];
  if (needRoles.length) {
    const required = needRoles.map(r => r.toLowerCase());
    const current = String(user.role || '').toLowerCase();
    if (!required.includes(current)) {
      // Insufficient permissions -> send to dashboard with a flag
      return router.createUrlTree(['/00000001/dashboard'], {
        queryParams: { denied: '1' }
      });
    }
  }

  // Allowed
  return true;
};
