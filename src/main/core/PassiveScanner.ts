import { HeaderAnalyzer, AnalyzerFinding } from './analyzers/HeaderAnalyzer';
import { CookieAnalyzer } from './analyzers/CookieAnalyzer';
import { TlsAnalyzer } from './analyzers/TlsAnalyzer';
import { TechAnalyzer, TechnologyFinding } from './analyzers/TechAnalyzer';
import { CorsAnalyzer } from './analyzers/CorsAnalyzer';
import { DisclosureAnalyzer } from './analyzers/DisclosureAnalyzer';
import { AxiosResponse } from 'axios';
import { URL } from 'url';

export interface IPassiveAnalyzer {
  analyze(response: AxiosResponse, targetUrl: URL): AnalyzerFinding[];
}

export class PassiveScanner {
  private static analyzers: IPassiveAnalyzer[] = [];
  private static isInitialized = false;

  public static register(analyzer: IPassiveAnalyzer) {
    this.analyzers.push(analyzer);
  }

  public static initialize() {
    if (this.isInitialized) return;
    
    // Register default analyzers via a wrapper if they don't natively implement IPassiveAnalyzer yet.
    this.register({
      analyze: (res, url) => HeaderAnalyzer.analyze(res.headers as any, url.protocol === 'https:')
    });

    this.register({
      analyze: (res) => {
        let setCookieHeaders = res.headers['set-cookie'];
        if (setCookieHeaders && !Array.isArray(setCookieHeaders)) {
            setCookieHeaders = [setCookieHeaders as string];
        }
        return CookieAnalyzer.analyze(setCookieHeaders as string[] | undefined);
      }
    });

    this.register({
      analyze: (res, url) => {
        if (url.protocol === 'https:') {
          const socket = (res.request as any)?.socket;
          if (socket && typeof socket.getPeerCertificate === 'function') {
            const cert = socket.getPeerCertificate();
            return TlsAnalyzer.analyze(cert);
          }
        }
        return [];
      }
    });

    this.register(new CorsAnalyzer());
    this.register(new DisclosureAnalyzer());

    this.isInitialized = true;
  }

  public static analyze(response: AxiosResponse, targetUrl: string): { findings: AnalyzerFinding[], technologies: TechnologyFinding[] } {
    this.initialize();
    
    const parsedUrl = new URL(targetUrl);
    parsedUrl.username = '';
    parsedUrl.password = '';
    const queryKeys = Array.from(parsedUrl.searchParams.keys());
    parsedUrl.search = queryKeys.length
      ? `?${queryKeys.map(key => `${encodeURIComponent(key)}=%5BREDACTED%5D`).join('&')}`
      : '';
    parsedUrl.hash = '';
    const evidenceUrl = parsedUrl.toString();
    const findings: AnalyzerFinding[] = [];

    // Run all registered analyzers
    for (const analyzer of this.analyzers) {
      try {
        const result = analyzer.analyze(response, parsedUrl);
        findings.push(...result.map(finding => ({
          ...finding,
          url: evidenceUrl,
          method: 'GET',
          fingerprintScope: 'TARGET' as const,
          evidence: [
            `URL: ${evidenceUrl}`,
            `HTTP status: ${response.status}`,
            finding.evidence || `Check: ${finding.title}`
          ].join('\n')
        })));
      } catch (e) {
        console.error('Analyzer error:', e);
      }
    }

    // Technology Analysis (kept separate because it returns a different type of result)
    let htmlContent = '';
    if (typeof response.data === 'string') {
      htmlContent = response.data;
    }
    const technologies = TechAnalyzer.analyze(response.headers as any, htmlContent).map(technology => ({
      ...technology,
      evidence: `URL: ${evidenceUrl}\n${technology.evidence}`
    }));

    return { findings, technologies };
  }
}
