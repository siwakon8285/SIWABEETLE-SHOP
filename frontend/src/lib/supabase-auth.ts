const AUTH_TOKEN_SUFFIX = "-auth-token";

export function isInvalidRefreshTokenError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  const message = error.message.toLowerCase();
  return (
    message.includes("invalid refresh token") ||
    message.includes("refresh token not found")
  );
}

export function getSupabaseAuthStorageKey(supabaseUrl: string): string | null {
  try {
    const projectRef = new URL(supabaseUrl).hostname.split(".")[0];
    return projectRef ? `sb-${projectRef}${AUTH_TOKEN_SUFFIX}` : null;
  } catch {
    return null;
  }
}

export function clearSupabaseAuthStorage(supabaseUrl: string): void {
  if (typeof window === "undefined") {
    return;
  }

  const authStorageKey = getSupabaseAuthStorageKey(supabaseUrl);
  if (!authStorageKey) {
    return;
  }

  try {
    window.localStorage.removeItem(authStorageKey);
  } catch {
    // Storage can be unavailable in restrictive browser modes.
  }

  try {
    window.sessionStorage.removeItem(authStorageKey);
  } catch {
    // Storage can be unavailable in restrictive browser modes.
  }
}
