import axios, { AxiosResponse } from 'axios';
import { ScopeEngine, ScopeRule, ScanMode } from './ScopeEngine';
import { AnalyzerFinding } from './analyzers/HeaderAnalyzer';
import { TechnologyFinding } from './analyzers/TechAnalyzer';
import { PassiveScanner } from './PassiveScanner';
import { Crawler, DiscoveredEndpoint } from './Crawler';
import * as https from 'https';

export interface ScanResult {
  url: string;
  status: number;
  findings: AnalyzerFinding[];
  technologies: TechnologyFinding[];
  endpoints: DiscoveredEndpoint[];
}

export class HttpEngine {
  private scopeRules: ScopeRule[];
  private projectId: string;
  private scanMode: ScanMode;

  constructor(projectId: string, scanMode: ScanMode, scopeRules: ScopeRule[]) {
    this.projectId = projectId;
    this.scanMode = scanMode;
    this.scopeRules = scopeRules;
  }

  public async scanTarget(targetUrl: string): Promise<ScanResult> {
    if (!ScopeEngine.isAllowedTarget(targetUrl, targetUrl, this.scanMode, this.scopeRules)) {
      throw new Error(`Target ${targetUrl} is NOT ALLOWED by Scope Guard (${this.scanMode}).`);
    }

    const httpsAgent = new https.Agent({
      rejectUnauthorized: false, // Don't fail the request on invalid certs, we want to analyze them!
    });

    const findings: AnalyzerFinding[] = [];
    let response: AxiosResponse;

    try {
      response = await axios.get(targetUrl, {
        httpsAgent,
        maxRedirects: 0, // Handle redirects manually if needed for scope checking, but for passive scan we'll just check the immediate response
        validateStatus: () => true, // Don't throw on 4xx/5xx
        timeout: 10000
      });
    } catch (e: any) {
      throw new Error(`Failed to connect to target: ${e.message}`);
    }

    // 1. Passive Analysis (Headers, Cookies, TLS, CORS, etc.)
    const scanResult = PassiveScanner.analyze(response, targetUrl);
    findings.push(...scanResult.findings);
    const techFindings = scanResult.technologies;

    // 5. Crawler / Endpoint Discovery (Recursive)
    const endpoints = await Crawler.crawl(targetUrl, this.scanMode, this.scopeRules, 2, 50);

    return {
      url: targetUrl,
      status: response.status,
      findings,
      technologies: techFindings,
      endpoints
    };
  }
}
