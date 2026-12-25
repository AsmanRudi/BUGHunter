import axios from 'axios';
import * as https from 'https';
import { ScopeEngine, ScopeRule, ScanMode } from './ScopeEngine';
import { DiscoveredEndpoint, EndpointParam, ScanSession, buildRequest, isRiskyUrl } from './endpoints';

export interface ProbeResponse {
  url: string;
  status: number;
  headers: Record<string, any>;
  body: string;
  elapsedMs: number;
}

export interface ProbeOptions {
  delayMs?: number;
  maxRequests?: number;
  abortSignal?: AbortSignal;
  session?: ScanSession;
  /** A second account on the same target, used to check access control. */
  secondSession?: ScanSession;
}

export type Identity = 'main' | 'second' | 'anonymous';

// Never DELETE: a test request must not remove data.
export const TESTED_METHODS = ['GET', 'POST', 'PUT', 'PATCH'];

const MAX_BODY = 1024 * 1024;
const MAX_DELAY = 10_000;
const httpsAgent = new https.Agent({ rejectUnauthorized: false });

/** The only way active scanners reach the network: enforces scope, rate, request budget and body size. */
export class ProbeClient {
  public requests = 0;
  public blocked = 0;
  public limitReached = false;
  private nextSlot = 0;
  private delayMs: number;

  constructor(
    private rootUrl: string,
    private mode: ScanMode,
    private rules: ScopeRule[],
    private options: ProbeOptions = {}
  ) {
    this.delayMs = options.delayMs ?? 0;
  }

  public isAllowed(url: string): boolean {
    return ScopeEngine.isAllowedTarget(url, this.rootUrl, this.mode, this.rules);
  }

  public async send(
    endpoint: DiscoveredEndpoint,
    param?: EndpointParam,
    value?: string,
    headers: Record<string, string> = {},
    identity: Identity = 'main'
  ): Promise<ProbeResponse> {
    const { url, body } = buildRequest(endpoint, param, value);
    if (!TESTED_METHODS.includes(endpoint.method)) throw new Error(`Metode ${endpoint.method} tidak diuji`);
    await this.reserve(url);

    const session = identity === 'main' ? this.options.session : identity === 'second' ? this.options.secondSession : undefined;
    const started = Date.now();
    const response = await axios.request({
      url,
      method: endpoint.method,
      data: body,
      headers: {
        ...(body !== undefined && { 'Content-Type': endpoint.bodyType === 'json' ? 'application/json' : 'application/x-www-form-urlencoded' }),
        ...(await session?.headers(url)),
        ...headers
      },
      httpsAgent,
      maxRedirects: 0,
      timeout: 15_000,
      signal: this.options.abortSignal,
      responseType: 'stream',
      validateStatus: () => true
    });

    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of response.data) {
      chunks.push(chunk);
      size += chunk.length;
      if (size >= MAX_BODY) break; // leaving the loop destroys the stream
    }

    if ([403, 406, 429].includes(response.status)) this.blocked++;
    if (response.status === 429) this.delayMs = Math.min(Math.max(this.delayMs * 2, 1000), MAX_DELAY);

    const text = Buffer.concat(chunks).toString('utf8');
    return { url, status: response.status, headers: response.headers as any, body: text, elapsedMs: Date.now() - started };
  }

  public get loggedIn() {
    return !!this.options.session?.authenticated;
  }

  public get hasSecondAccount() {
    return !!this.options.secondSession?.authenticated;
  }

  public get canExecute() {
    return !!this.options.session?.execute;
  }

  /** Same guards as send(), for a page loaded in the real browser. */
  public async execute(url: string, expression: string): Promise<unknown> {
    if (!this.options.session?.execute) throw new Error('Browser tidak tersedia');
    await this.reserve(url);
    return this.options.session.execute(url, expression);
  }

  private async reserve(url: string) {
    // Checked on the final URL: a payload in the path may have changed it.
    if (!this.isAllowed(url)) throw new Error('URL di luar scope');
    if (isRiskyUrl(url)) throw new Error('URL berisiko mengubah data atau mengakhiri sesi');
    await this.waitForSlot();
    if (this.requests >= (this.options.maxRequests ?? 5000)) {
      this.limitReached = true;
      throw new Error('Batas jumlah permintaan tercapai');
    }
    this.requests++;
  }

  private async waitForSlot() {
    const now = Date.now();
    const slot = Math.max(now, this.nextSlot);
    this.nextSlot = slot + this.delayMs;
    if (slot > now) await new Promise(resolve => setTimeout(resolve, slot - now));
    this.options.abortSignal?.throwIfAborted();
  }
}
