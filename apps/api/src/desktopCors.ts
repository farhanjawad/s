const ALLOWED_HEADERS = 'authorization, content-type, x-desktop-version';

export function parseDesktopCorsOrigins(value: string | undefined): Set<string> {
  const origins = new Set<string>();
  for (const item of value?.split(',') ?? []) {
    const origin = item.trim();
    if (!origin) continue;

    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error(`Invalid DESKTOP_CORS_ORIGINS entry: ${origin}`);
    }
    const isLoopbackHttp = parsed.protocol === 'http:'
      && (parsed.hostname === 'localhost'
        || parsed.hostname.endsWith('.localhost')
        || parsed.hostname === '127.0.0.1');
    if (parsed.origin !== origin || (parsed.protocol !== 'https:' && !isLoopbackHttp)) {
      throw new Error(`DESKTOP_CORS_ORIGINS must contain exact HTTPS or loopback origins: ${origin}`);
    }
    origins.add(origin);
  }
  return origins;
}

export function desktopCorsHeaders(
  origin: string | undefined,
  allowedOrigins: ReadonlySet<string>,
): Record<string, string> {
  const headers: Record<string, string> = { vary: 'Origin' };
  if (origin && allowedOrigins.has(origin)) {
    headers['access-control-allow-origin'] = origin;
    headers['access-control-allow-methods'] = 'POST, OPTIONS';
    headers['access-control-allow-headers'] = ALLOWED_HEADERS;
    headers['access-control-max-age'] = '600';
  }
  return headers;
}

export function isAllowedDesktopPreflight(
  origin: string | undefined,
  requestedMethod: string | undefined,
  allowedOrigins: ReadonlySet<string>,
): boolean {
  return Boolean(origin && allowedOrigins.has(origin) && requestedMethod === 'POST');
}
