/**
 * Validation utilities for IPC Handlers.
 * In a production setting, this prevents malformed payloads from the Renderer
 * from causing unexpected behavior or security issues in the Main process.
 */

export class IPCValidator {
  /**
   * Validates if a string is a valid UUIDv4.
   */
  public static isUUID(id: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(id);
  }

  /**
   * Validates an ID and throws if invalid.
   */
  public static assertUUID(id: string, fieldName: string = 'ID'): void {
    if (!this.isUUID(id)) {
      throw new Error(`[SECURITY] Invalid format for ${fieldName}. Expected UUID.`);
    }
  }

  /**
   * Validates if a string is a valid URL.
   */
  public static isURL(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  public static assertURL(url: string): void {
    if (!this.isURL(url)) {
      throw new Error(`[SECURITY] Invalid URL format provided via IPC.`);
    }
  }
}
