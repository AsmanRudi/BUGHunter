import { URL } from 'url';

export class TargetEngine {
  /**
   * Normalizes a target URL input.
   * Strips whitespaces, ensures a valid protocol is present, and rejects invalid pseudo-protocols.
   *
   * @param input - The raw URL string
   * @returns URL object if valid and safe, otherwise null
   */
  public static normalizeTargetUrl(input: string): URL | null {
    try {
      let urlString = input.trim();
      
      // Basic sanity check against control characters
      if (/[\x00-\x1F\x7F]/.test(urlString)) {
        return null;
      }

      if (!urlString.startsWith('http://') && !urlString.startsWith('https://')) {
        // Only default to https if no protocol is provided, prevent javascript:, data:, etc.
        if (urlString.includes('://') || urlString.startsWith('javascript:') || urlString.startsWith('data:')) {
            return null;
        }
        urlString = 'https://' + urlString;
      }

      const parsedUrl = new URL(urlString);
      
      if (!this.validateTargetUrl(parsedUrl)) {
        return null;
      }

      return parsedUrl;
    } catch (e) {
      return null;
    }
  }

  /**
   * Validates that the URL only uses safe protocols for web scanning.
   */
  public static validateTargetUrl(url: URL): boolean {
    const protocol = url.protocol.toLowerCase();
    // Only allow HTTP/HTTPS. Explicitly block javascript:, file:, data:, gopher:, dict:, etc.
    if (protocol !== 'http:' && protocol !== 'https:') {
      return false;
    }

    // Basic protection against obviously bad hostnames
    if (url.hostname === '') {
      return false;
    }

    return true;
  }

  /**
   * Returns a clean representation of the origin: protocol://hostname:port
   * This avoids trailing slashes or path injection issues.
   */
  public static getTargetOrigin(url: URL): string {
    return url.origin; // e.g., https://example.com:8080
  }

  /**
   * Checks if two URLs belong to the exact same origin (protocol, hostname, port).
   */
  public static isSameOrigin(urlA: URL, urlB: URL): boolean {
    return urlA.origin === urlB.origin;
  }
}
