import { describe, expect, it } from 'vitest';
import { generateKeyPairSync } from 'crypto';
import { verifyLicense } from './licenseKey';
const { sign } = require('../../../scripts/license.js');

describe('license key', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const pc = 'A1B2-C3D4-E5F6-7890';
  const key: string = sign(privateKey, 'Budi', 'PRO', 12, pc);

  it('accepts a signed, unexpired license on its own computer', () => {
    expect(verifyLicense(key, pc, publicKey)).toMatchObject({ name: 'Budi', type: 'PRO' });
  });

  it('rejects old prefix keys, edits, other signers, other computers and expiry', () => {
    const [, signature] = key.split('.');
    const forged = Buffer.from(JSON.stringify({ name: 'Budi', type: 'ENTERPRISE', machine: pc, expires: '2999-01-01' })).toString('base64url');
    expect(verifyLicense('PRO-1234567', pc, publicKey)).toBeNull();
    expect(verifyLicense(`${forged}.${signature}`, pc, publicKey)).toBeNull();
    expect(verifyLicense(key, pc)).toBeNull(); // signed with a different key than the app's
    expect(verifyLicense(key, pc, publicKey, new Date('2999-01-01'))).toBeNull();
    expect(verifyLicense(key, '0000-0000-0000-0000', publicKey)).toBeNull();
  });
});
