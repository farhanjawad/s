export type DesktopScope = 'print' | 'omr';

export type DesktopTokenClaims = {
  scopes: readonly string[];
};

export type DesktopTokenVerifier = (
  token: string,
) => Promise<DesktopTokenClaims> | DesktopTokenClaims;

export async function validateDesktopBearerToken(
  bearerToken: string,
  requiredScope: DesktopScope,
  verify: DesktopTokenVerifier,
): Promise<boolean> {
  const token = bearerToken.trim();
  if (!token || !token.toLowerCase().startsWith('bearer ')) {
    return false;
  }
  const rawToken = token.slice(7).trim();
  if (!rawToken) {
    return false;
  }
  const claims = await verify(rawToken);
  return claims.scopes.some(scope => scope.trim().toLowerCase() === requiredScope);
}
