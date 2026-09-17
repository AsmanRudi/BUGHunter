import { StandardFinding } from '../FindingEngine';
import { DiscoveredEndpoint } from '../Crawler';

export interface IActiveScanner {
  /**
   * The unique name of the scanner plugin.
   */
  getName(): string;

  /**
   * Performs an active scan on a specific endpoint.
   * @param endpoint The endpoint discovered during crawling.
   * @param abortSignal Abort signal for real-time cancellation.
   */
  scan(endpoint: DiscoveredEndpoint, abortSignal?: AbortSignal): Promise<StandardFinding[]>;
}
