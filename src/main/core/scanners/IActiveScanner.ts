import { StandardFinding } from '../FindingEngine';
import { DiscoveredEndpoint, EndpointParam } from '../endpoints';
import { ProbeClient, ProbeResponse } from '../ProbeClient';

export interface IActiveScanner {
  /** Unique name; stored with findings so a retest can run the same check again. */
  getName(): string;

  /** Run once per parameter, once per GET endpoint, or once per target. */
  readonly level: 'param' | 'endpoint' | 'target';

  /** All traffic must go through the client. `param` is set only for level 'param'. */
  scan(endpoint: DiscoveredEndpoint, client: ProbeClient, param?: EndpointParam): Promise<StandardFinding[]>;
}

export function excerpt(body: string, needle: string): string {
  const at = Math.max(0, body.indexOf(needle));
  return body.slice(Math.max(0, at - 60), at + needle.length + 60).replace(/\s+/g, ' ').trim();
}

/** Builds a finding whose evidence shows only the tested parameter, so other values (tokens, emails) are not stored. */
export function paramFinding(
  endpoint: DiscoveredEndpoint,
  param: EndpointParam,
  payload: string,
  response: ProbeResponse,
  proof: string,
  details: Pick<StandardFinding, 'title' | 'severity' | 'confidence' | 'description' | 'remediation'>
): StandardFinding {
  return {
    ...details,
    status: 'POTENTIAL',
    url: endpoint.url,
    method: endpoint.method,
    parameter: param.name,
    evidence: [
      `URL: ${endpoint.url}`,
      `Method: ${endpoint.method}`,
      `Parameter: ${param.name} (${param.in})`,
      `Payload: ${payload}`,
      `HTTP status: ${response.status}`,
      `Proof: ${proof}`
    ].join('\n')
  };
}
