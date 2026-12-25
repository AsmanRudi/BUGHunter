import axios, { AxiosResponse } from 'axios';
import { ScopeEngine, ScopeRule, ScanMode } from './ScopeEngine';
import { AnalyzerFinding } from './analyzers/HeaderAnalyzer';
import { TechnologyFinding } from './analyzers/TechAnalyzer';
import { PassiveScanner } from './PassiveScanner';
import { Crawler, DiscoveredEndpoint } from './Crawler';
import * as https from 'https';
import type { ScanSession } from './endpoints';

export interface ScanResult {
  url: string;
  status: number;
  findings: AnalyzerFinding[];
  technologies: TechnologyFinding[];
  endpoints: DiscoveredEndpoint[];
}

export interface ScanTargetOptions {
  session?: ScanSession;
  delayMs?: number;
  abortSignal?: AbortSignal;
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

  public async scanTarget(targetUrl: string, options: ScanTargetOptions = {}): Promise<ScanResult> {
    const { session, delayMs, abortSignal } = options;
    if (!ScopeEngine.isAllowedTarget(targetUrl, targetUrl, this.scanMode, this.scopeRules)) {
      throw new Error(`Target ${targetUrl} is NOT ALLOWED by Scope Guard (${this.scanMode}).`);
    }

    const httpsAgent = new https.Agent({
      rejectUnauthorized: false, // Don't fail the request on invalid certs, we want to analyze them!
    });

    const findings: AnalyzerFinding[] = [];
    const technologiesByName = new Map<string, TechnologyFinding>();
    let response: AxiosResponse;

    try {
      const headers = await session?.headers(targetUrl);
      response = await axios.get(targetUrl, {
        httpsAgent,
        signal: abortSignal,
        ...(headers && { headers }),
        maxRedirects: 0, // Handle redirects manually if needed for scope checking, but for passive scan we'll just check the immediate response
        validateStatus: () => true, // Don't throw on 4xx/5xx
        timeout: 10000
      });
    } catch (e: any) {
      throw new Error(`Failed to connect to target: ${e.message}`);
    }

    const analyzeResponse = (pageResponse: AxiosResponse, url: string) => {
      const scanResult = PassiveScanner.analyze(pageResponse, url);
      findings.push(...scanResult.findings);

      for (const technology of scanResult.technologies) {
        const existing = technologiesByName.get(technology.name);
        if (!existing) {
          technologiesByName.set(technology.name, technology);
        } else if (!existing.evidence.includes(technology.evidence)) {
          existing.evidence += `\n---\n${technology.evidence}`;
        }
      }
    };

    // Crawl is bounded and every fetched response is passively analyzed in-scope.
    const endpoints = await Crawler.crawl(
      targetUrl,
      this.scanMode,
      this.scopeRules,
      3,
      200,
      session?.render ? 2 : 5,
      abortSignal,
      analyzeResponse,
      response,
      { session, delayMs }
    );

    return {
      url: targetUrl,
      status: response.status,
      findings,
      technologies: Array.from(technologiesByName.values()),
      endpoints
    };
  }
}
