import * as cheerio from 'cheerio';

export interface TechnologyFinding {
  name: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  evidence: string;
}

export class TechAnalyzer {
  public static analyze(headers: Record<string, string | string[] | undefined>, htmlContent: string): TechnologyFinding[] {
    const technologies: TechnologyFinding[] = [];
    
    // 1. Header Analysis
    const serverHeader = headers['server'] || headers['Server'];
    if (serverHeader) {
      if (typeof serverHeader === 'string') {
        if (serverHeader.toLowerCase().includes('nginx')) {
          technologies.push({ name: 'Nginx', confidence: 'HIGH', evidence: `Server Header: ${serverHeader}` });
        } else if (serverHeader.toLowerCase().includes('apache')) {
          technologies.push({ name: 'Apache', confidence: 'HIGH', evidence: `Server Header: ${serverHeader}` });
        } else if (serverHeader.toLowerCase().includes('cloudflare')) {
          technologies.push({ name: 'Cloudflare', confidence: 'HIGH', evidence: `Server Header: ${serverHeader}` });
        }
      }
    }

    const xPoweredBy = headers['x-powered-by'] || headers['X-Powered-By'];
    if (xPoweredBy) {
      if (typeof xPoweredBy === 'string') {
        if (xPoweredBy.toLowerCase().includes('express')) {
          technologies.push({ name: 'Express.js', confidence: 'HIGH', evidence: `X-Powered-By: ${xPoweredBy}` });
        } else if (xPoweredBy.toLowerCase().includes('php')) {
          technologies.push({ name: 'PHP', confidence: 'HIGH', evidence: `X-Powered-By: ${xPoweredBy}` });
        } else if (xPoweredBy.toLowerCase().includes('next.js')) {
           technologies.push({ name: 'Next.js', confidence: 'HIGH', evidence: `X-Powered-By: ${xPoweredBy}` });
        }
      }
    }

    // 2. HTML Analysis
    if (htmlContent) {
      try {
        const $ = cheerio.load(htmlContent);
        
        // Generator meta tag
        const generator = $('meta[name="generator"]').attr('content');
        if (generator) {
          if (generator.toLowerCase().includes('wordpress')) {
            technologies.push({ name: 'WordPress', confidence: 'HIGH', evidence: `Meta Generator: ${generator}` });
          } else {
             technologies.push({ name: generator, confidence: 'MEDIUM', evidence: `Meta Generator: ${generator}` });
          }
        }

        // Framework indicators in DOM
        if ($('#__next').length > 0) {
          if (!technologies.some(t => t.name === 'Next.js')) {
            technologies.push({ name: 'Next.js', confidence: 'HIGH', evidence: `Found div#__next in HTML` });
          }
        }
        
        if ($('#___gatsby').length > 0) {
          technologies.push({ name: 'Gatsby', confidence: 'HIGH', evidence: `Found div#___gatsby in HTML` });
        }

        // Script tag analysis
        let hasReact = false;
        $('script').each((_, el) => {
          const src = $(el).attr('src') || '';
          const content = $(el).html() || '';
          if (src.includes('react') || src.includes('react-dom')) {
            hasReact = true;
          }
          if (content.includes('__REACT_DEVTOOLS_GLOBAL_HOOK__')) {
             hasReact = true;
          }
        });

        if (hasReact) {
          technologies.push({ name: 'React', confidence: 'MEDIUM', evidence: `Found React indicators in scripts` });
        }
      } catch (e) {
        // Ignore parsing errors
      }
    }

    return technologies;
  }
}
