import { createPublicKey, verify, KeyObject } from 'crypto';

// Matches the private key used by scripts/license.js. Safe to publish.
const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA0qHbmv/1AObn+AYwzmXX9o/7z4TVcxmautoccoQiEEs=
-----END PUBLIC KEY-----`;

export interface License {
  name: string;
  type: 'PRO' | 'ENTERPRISE';
  machine: string;
  expires: string;
}

/** Returns the license only if the seller signed it for this computer and it has not expired. */
export function verifyLicense(key: string, machine: string, publicKey: string | KeyObject = PUBLIC_KEY, now = new Date()): License | null {
  try {
    const [payload, signature, extra] = key.trim().split('.');
    if (!payload || !signature || extra !== undefined) return null;
    const data = Buffer.from(payload, 'base64url');
    const pub = typeof publicKey === 'string' ? createPublicKey(publicKey) : publicKey;
    if (!verify(null, data, pub, Buffer.from(signature, 'base64url'))) return null;
    const license: License = JSON.parse(data.toString('utf8'));
    return license.machine === machine && new Date(license.expires) > now ? license : null;
  } catch {
    return null;
  }
}
