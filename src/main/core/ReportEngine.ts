export class ReportEngine {
  /**
   * Redacts sensitive information from evidence strings.
   * Matches Bearer tokens, passwords, and sensitive cookies.
   */
  public static redactEvidence(evidence: string | null | undefined): string {
    if (!evidence) return '';
    
    let redacted = evidence;

    // Redact Bearer tokens
    redacted = redacted.replace(/(Authorization:\s*Bearer\s+)[A-Za-z0-9\-\._~\+\/]+/gi, '$1[REDACTED]');
    
    // Redact Basic Auth
    redacted = redacted.replace(/(Authorization:\s*Basic\s+)[A-Za-z0-9\+\/]+={0,2}/gi, '$1[REDACTED]');

    // Redact Cookie values (match "Cookie: name=value" or "Set-Cookie: name=value")
    // This is a naive regex that redacts anything after the equal sign in a cookie string until a semicolon or newline.
    redacted = redacted.replace(/((?:Set-Cookie|Cookie):\s*[^=\n]+?=)[^;\n]+/gi, '$1[REDACTED]');

    // Redact password parameters in URLs or bodies (e.g. password=secret)
    redacted = redacted.replace(/([?&](?:password|passwd|pwd|secret|token)=)[^&\n\s]+/gi, '$1[REDACTED]');
    
    return redacted;
  }
}
