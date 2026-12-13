import type { Me, TokenStore } from '@/shared/api';

const TOKEN_KEY = 'docflow.token';
const USER_KEY = 'docflow.user';

/**
 * The access token lives in sessionStorage: it survives a reload but not closing the tab,
 * which suits a shared office computer. A real product would prefer an httpOnly cookie.
 */
export const tokenStore: TokenStore = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (token) => (token ? sessionStorage.setItem(TOKEN_KEY, token) : sessionStorage.removeItem(TOKEN_KEY)),
};

export function savedUser(): Me | null {
  const raw = sessionStorage.getItem(USER_KEY);
  try {
    return raw && tokenStore.get() ? (JSON.parse(raw) as Me) : null;
  } catch {
    return null;
  }
}

export function saveUser(user: Me | null): void {
  if (user) sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  else sessionStorage.removeItem(USER_KEY);
}
