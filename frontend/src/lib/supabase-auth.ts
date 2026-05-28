const AUTH_TOKEN_SUFFIX = "-auth-token";
const JWT_PART_PATTERN = /^[A-Za-z0-9_-]+$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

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

export function isJwtLikeToken(token: string | null | undefined): token is string {
  if (!token) {
    return false;
  }

  const parts = token.split(".");
  return parts.length === 3 && parts.every((part) => JWT_PART_PATTERN.test(part));
}

export function isSupabaseAuthStorageValueUsable(rawValue: string): boolean {
  try {
    const parsed = JSON.parse(rawValue) as unknown;
    if (!isRecord(parsed)) {
      return false;
    }

    const accessToken = parsed.access_token;
    const refreshToken = parsed.refresh_token;
    const expiresAt = parsed.expires_at;

    return (
      isJwtLikeToken(typeof accessToken === "string" ? accessToken : undefined) &&
      typeof refreshToken === "string" &&
      refreshToken.trim().length > 0 &&
      (typeof expiresAt !== "number" || expiresAt > Math.floor(Date.now() / 1000))
    );
  } catch {
    return false;
  }
}

export function clearInvalidSupabaseAuthStorage(supabaseUrl: string): void {
  if (typeof window === "undefined") {
    return;
  }

  const authStorageKey = getSupabaseAuthStorageKey(supabaseUrl);
  if (!authStorageKey) {
    return;
  }

  for (const storage of [window.localStorage, window.sessionStorage]) {
    let rawValue: string | null = null;
    try {
      rawValue = storage.getItem(authStorageKey);
    } catch {
      continue;
    }

    if (!rawValue || isSupabaseAuthStorageValueUsable(rawValue)) {
      continue;
    }

    try {
      storage.removeItem(authStorageKey);
    } catch {
      // Storage can be unavailable in restrictive browser modes.
    }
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
