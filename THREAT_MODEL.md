# Threat Model

This document outlines the threat model for the BugHunter Local Pro application itself.

## Trust Boundaries
1. **User (Trusted)**: The local user operating the application.
2. **Local System (Trusted)**: The OS and local file system where the DB and evidence are stored.
3. **Target Server (Untrusted)**: The authorized web target being scanned.

## Identified Threats

### 1. Malicious Target Responses
- **Threat**: The target server returns malicious HTML, JavaScript, or massive payloads designed to exploit the desktop application or cause a DoS.
- **Mitigation**: 
  - Electron context isolation prevents RCE from the renderer.
  - Sanitization of all displayed data (e.g., HTTP bodies, headers, findings).
  - Configurable limits on response sizes, timeouts, and crawling depth.

### 2. Cross-Site Scripting (XSS) in UI
- **Threat**: Viewing an HTTP response or finding containing XSS payloads executes in the UI context.
- **Mitigation**: Strict CSP in Electron; React inherently escapes rendering text; raw HTML previews are either disabled or rendered in restricted `iframe` sandboxes without script access.

### 3. Out-of-Scope Scanning (Accidental or Induced)
- **Threat**: A target redirects the scanner to an out-of-scope or unauthorized server, leading to unintentional scanning.
- **Mitigation**: The **ScopeEngine** hooks into every network request and redirect. Any request to a domain/path not explicitly in scope is blocked immediately.

### 4. Local Data Exposure
- **Threat**: Sensitive findings or project scope details are exposed to other unauthorized users on the local machine.
- **Mitigation**: Local data (SQLite db, evidence) is stored in user-specific AppData directories. Sensitive tokens used for authenticated scanning are encrypted at rest where possible.
