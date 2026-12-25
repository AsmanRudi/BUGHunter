import { IActiveScanner, paramFinding } from './IActiveScanner';

// .invalid is reserved and never resolves; redirects are inspected, never followed.
const HOST = 'bughunter.invalid';
const NAMES = /url|uri|redir|next|return|dest|continue|goto|target|back|callback|link|forward/i;

export const OpenRedirectScanner: IActiveScanner = {
  getName: () => 'Open Redirect',
  level: 'param',
  async scan(endpoint, client, param) {
    if (!NAMES.test(param!.name) && !/^(https?:)?\//.test(param!.value)) return [];
    for (const payload of [`https://${HOST}/`, `//${HOST}/`]) {
      const response = await client.send(endpoint, param, payload);
      const location = response.headers.location;
      if (response.status < 300 || response.status >= 400 || !location) continue;
      if (!URL.canParse(location, response.url) || new URL(location, response.url).hostname !== HOST) continue;
      return [paramFinding(endpoint, param!, payload, response, `Location: ${location}`, {
        title: 'Open Redirect',
        severity: 'MEDIUM',
        confidence: 'CERTAIN',
        description: 'This parameter can redirect visitors to any external site, which helps phishing and can leak tokens in login flows.',
        remediation: 'Accept only relative paths or destinations from an allowlist.'
      })];
    }
    return [];
  }
};
