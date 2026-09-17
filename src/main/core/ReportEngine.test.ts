import { describe, it, expect } from 'vitest';
import { ReportEngine } from './ReportEngine';

describe('ReportEngine Redaction', () => {
  it('should redact Bearer tokens', () => {
    const evidence = 'GET /api HTTP/1.1\nAuthorization: Bearer eyJhbGciOiJIUzI1NiIsInR5c.eyJzdWIiOiIxMjM.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
    const redacted = ReportEngine.redactEvidence(evidence);
    expect(redacted).toContain('Authorization: Bearer [REDACTED]');
    expect(redacted).not.toContain('eyJhbGciOi');
  });

  it('should redact Basic Auth', () => {
    const evidence = 'Authorization: Basic YWRtaW46cGFzc3dvcmQ=';
    const redacted = ReportEngine.redactEvidence(evidence);
    expect(redacted).toContain('Authorization: Basic [REDACTED]');
    expect(redacted).not.toContain('YWRtaW46');
  });

  it('should redact Cookies', () => {
    const evidence = 'Set-Cookie: session_id=abc123xyz; Path=/; HttpOnly\nCookie: mycookie=secretvalue;';
    const redacted = ReportEngine.redactEvidence(evidence);
    expect(redacted).toContain('Set-Cookie: session_id=[REDACTED]; Path=/; HttpOnly');
    expect(redacted).toContain('Cookie: mycookie=[REDACTED];');
    expect(redacted).not.toContain('abc123xyz');
    expect(redacted).not.toContain('secretvalue');
  });

  it('should redact password parameters', () => {
    const evidence = 'POST /login?user=admin&password=supersecretpassword HTTP/1.1';
    const redacted = ReportEngine.redactEvidence(evidence);
    expect(redacted).toContain('password=[REDACTED]');
    expect(redacted).not.toContain('supersecretpassword');
  });
});
