import * as cheerio from 'cheerio';
import { randomInt } from 'crypto';
import { IActiveScanner, excerpt, paramFinding } from './IActiveScanner';

export const XssScanner: IActiveScanner = {
  getName: () => 'Reflected XSS',
  level: 'param',
  async scan(endpoint, client, param) {
    const tag = `bhx${randomInt(1e8, 1e9)}`;
    const payload = `${tag}"'><${tag}>`;
    const response = await client.send(endpoint, param, payload);
    if (!/html/i.test(String(response.headers['content-type'] || 'text/html'))) return [];

    const remediation = 'Encode output for its HTML, attribute or JavaScript context, and add a strict Content-Security-Policy as a second layer.';
    const $ = cheerio.load(response.body);
    // Parsing proves the input became a real element, not text inside a comment, <title> or <textarea>.
    if ($(tag).length > 0) {
      return [paramFinding(endpoint, param!, payload, response, excerpt(response.body, `<${tag}>`), {
        title: 'Reflected Cross-Site Scripting (XSS)',
        severity: 'HIGH',
        confidence: 'CERTAIN',
        description: 'Input from this parameter is placed in the HTML response without encoding and creates a new element. An attacker can run JavaScript in the browser of a victim who opens a crafted link or page.',
        remediation
      })];
    }
    const breakout = `${tag}"'`;
    if ($('script').toArray().some(el => $(el).text().includes(breakout))) {
      return [paramFinding(endpoint, param!, payload, response, excerpt(response.body, breakout), {
        title: 'Possible XSS in JavaScript Context',
        severity: 'MEDIUM',
        confidence: 'TENTATIVE',
        description: 'Input is placed inside a script block with its quotes unescaped, which may allow breaking out of a JavaScript string. Needs manual verification.',
        remediation
      })];
    }
    return [];
  }
};
