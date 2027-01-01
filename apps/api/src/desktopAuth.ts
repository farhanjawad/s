export const SUPPORTED_DESKTOP_VERSIONS = new Set(['0.1.0']);

export type DesktopAuthResult =
  | { ok: true; version: string }
  | { ok: false; status: 401 | 426; error: string };

export function validateDesktopRequest(
  authorization: string | null,
  desktopVersion: string | null,
  expectedBearerToken: string | undefined,
): DesktopAuthResult {
  if (!authorization?.startsWith('Bearer ') || !expectedBearerToken) {
    return { ok: false, status: 401, error: 'Unauthorized desktop client' };
  }
  if (authorization.slice('Bearer '.length) !== expectedBearerToken) {
    return { ok: false, status: 401, error: 'Unauthorized desktop client' };
  }
  if (!desktopVersion) {
    return { ok: false, status: 426, error: 'X-Desktop-Version is required' };
  }
  if (!SUPPORTED_DESKTOP_VERSIONS.has(desktopVersion)) {
    return { ok: false, status: 426, error: 'Unsupported X-Desktop-Version' };
  }
  return { ok: true, version: desktopVersion };
}
