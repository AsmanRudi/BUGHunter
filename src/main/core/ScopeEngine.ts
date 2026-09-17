export type ScopeRuleType = 'IN_SCOPE' | 'OUT_OF_SCOPE';
export type ScanMode = 'FULL_TARGET' | 'STRICT_SCOPE';

export interface ScopeRule {
  type: ScopeRuleType;
  pattern: string;
}

import { TargetEngine } from './TargetEngine';

export class ScopeEngine {

  /**
   * Evaluates if a given URL string matches a specific rule pattern.
   * Handles wildcards (e.g., *.example.com) and paths.
   */
  public static matchesPattern(targetUrl: URL, pattern: string): boolean {
    const ruleUrl = TargetEngine.normalizeTargetUrl(pattern);
    if (!ruleUrl) return false;

    // Check hostname
    const targetHost = targetUrl.hostname;
    const ruleHost = ruleUrl.hostname;

    let hostMatches = false;
    if (pattern.startsWith('*.')) {
      // Wildcard match
      const baseDomain = ruleHost.replace('*.', '');
      hostMatches = targetHost === baseDomain || targetHost.endsWith('.' + baseDomain);
    } else {
      // Exact match
      hostMatches = targetHost === ruleHost;
    }

    if (!hostMatches) return false;

    // Check path (if rule specifies a path)
    if (ruleUrl.pathname && ruleUrl.pathname !== '/') {
      return targetUrl.pathname.startsWith(ruleUrl.pathname);
    }

    return true;
  }

  /**
   * Determines if a URL is in scope given a list of rules.
   * Priority:
   * 1. If it matches any OUT_OF_SCOPE rule -> false
   * 2. If it matches any IN_SCOPE rule -> true
   * 3. Default -> false
   */
  public static isUrlInScope(url: string, rules: ScopeRule[]): boolean {
    const targetUrl = TargetEngine.normalizeTargetUrl(url);
    if (!targetUrl) return false; // Invalid URLs are inherently out of scope

    // 1. Check OUT_OF_SCOPE rules first (highest priority)
    const outOfScopeRules = rules.filter(r => r.type === 'OUT_OF_SCOPE');
    for (const rule of outOfScopeRules) {
      if (this.matchesPattern(targetUrl, rule.pattern)) {
        return false;
      }
    }

    // 2. Check IN_SCOPE rules
    const inScopeRules = rules.filter(r => r.type === 'IN_SCOPE');
    for (const rule of inScopeRules) {
      if (this.matchesPattern(targetUrl, rule.pattern)) {
        return true;
      }
    }

    // 3. Default deny
    return false;
  }

  /**
   * Centralized guard to check if a target is allowed to be scanned/crawled.
   */
  public static isAllowedTarget(
    targetUrl: string, 
    rootUrl: string, 
    mode: ScanMode, 
    rules: ScopeRule[]
  ): boolean {
    const parsedTarget = TargetEngine.normalizeTargetUrl(targetUrl);
    if (!parsedTarget) return false;

    if (mode === 'FULL_TARGET') {
      const parsedRoot = TargetEngine.normalizeTargetUrl(rootUrl);
      if (!parsedRoot) return false;
      return TargetEngine.isSameOrigin(parsedTarget, parsedRoot);
    } else {
      return this.isUrlInScope(targetUrl, rules);
    }
  }
}
