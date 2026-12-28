import crypto from 'crypto';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { config } from '../config/env.js';

export type SocialProvider = 'google' | 'apple';

export interface SocialIdentity {
  id: string;
  email: string | null;
  name: string | null;
}

const PROVIDERS: Record<SocialProvider, { keysUrl: string; issuer: [string, ...string[]] }> = {
  google: {
    keysUrl: 'https://www.googleapis.com/oauth2/v3/certs',
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
  },
  apple: {
    keysUrl: 'https://appleid.apple.com/auth/keys',
    issuer: ['https://appleid.apple.com'],
  },
};

const MINUTE = 60 * 1000;
const keyCache: Partial<Record<SocialProvider, { keys: crypto.JsonWebKey[]; fetchedAt: number }>> = {};

// Keys rotate: refresh hourly, or on an unknown key id but at most once a minute so fake tokens can't flood the provider
async function getPublicKey(provider: SocialProvider, kid: string): Promise<crypto.KeyObject | null> {
  const findKey = () => keyCache[provider]?.keys.find((key) => key.kid === kid);
  const age = Date.now() - (keyCache[provider]?.fetchedAt ?? 0);

  if (age > 60 * MINUTE || (age > MINUTE && !findKey())) {
    const response = await fetch(PROVIDERS[provider].keysUrl, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`${provider} sign-in keys request failed with ${response.status}`);
    const { keys } = (await response.json()) as { keys: crypto.JsonWebKey[] };
    keyCache[provider] = { keys, fetchedAt: Date.now() };
  }

  const key = findKey();
  return key ? crypto.createPublicKey({ key, format: 'jwk' }) : null;
}

/** Returns who signed in, or null if the token is not a valid one issued by the provider for this site. */
export async function verifySocialToken(provider: SocialProvider, idToken: string): Promise<SocialIdentity | null> {
  // jsonwebtoken skips the audience check when the audience is empty, so never get that far without one
  const audience = config.socialSignIn[provider];
  if (!audience) return null;

  const kid = jwt.decode(idToken, { complete: true })?.header.kid;
  const publicKey = kid ? await getPublicKey(provider, kid) : null;
  if (!publicKey) return null;

  try {
    const claims = jwt.verify(idToken, publicKey, {
      algorithms: ['RS256'],
      issuer: PROVIDERS[provider].issuer,
      audience,
    }) as JwtPayload;
    return claims.sub ? { id: claims.sub, email: claims.email || null, name: claims.name || null } : null;
  } catch {
    return null;
  }
}
