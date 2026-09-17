import { safeStorage } from 'electron';

export class CryptoEngine {
  /**
   * Encrypts a plain text string using OS-level DPAPI / Keychain.
   * Returns a base64 encoded string of the encrypted buffer.
   */
  public static encrypt(text: string): string | null {
    if (!safeStorage.isEncryptionAvailable()) {
      console.warn('safeStorage is not available on this system. Falling back to plain text.');
      return text;
    }
    try {
      const buffer = safeStorage.encryptString(text);
      return buffer.toString('base64');
    } catch (e) {
      console.error('Encryption failed:', e);
      return null;
    }
  }

  /**
   * Decrypts a base64 encoded string using OS-level DPAPI / Keychain.
   */
  public static decrypt(base64Str: string): string | null {
    if (!safeStorage.isEncryptionAvailable()) {
      return base64Str; // Assume it was stored as plaintext
    }
    try {
      const buffer = Buffer.from(base64Str, 'base64');
      return safeStorage.decryptString(buffer);
    } catch (e) {
      console.error('Decryption failed:', e);
      return null;
    }
  }
}
