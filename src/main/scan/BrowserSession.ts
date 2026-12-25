import { BrowserWindow, session, type Session } from 'electron';
import { DiscoveredEndpoint, ScanSession, isRiskyUrl, parseEndpoint } from '../core/endpoints';

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];
const RENDER_TIMEOUT = 15_000;

/**
 * An isolated, in-memory browser profile for one target. The user logs in by hand in a real window
 * (no password is stored), and the same profile renders JavaScript pages.
 */
export class BrowserSession implements ScanSession {
  public authenticated = false;
  private profile: Session;
  private authorization = new Map<string, string>(); // origin -> Authorization header
  private renders = new Map<number, DiscoveredEndpoint[]>(); // webContents id -> requests seen
  public isAllowed: (url: string) => boolean = () => false;

  constructor(targetId: string) { // one instance per target and account
    this.profile = session.fromPartition(`scan-${targetId}`);
    this.profile.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
    this.profile.on('will-download', event => event.preventDefault());

    this.profile.webRequest.onBeforeSendHeaders((details, callback) => {
      const value = details.requestHeaders['Authorization'] || details.requestHeaders['authorization'];
      if (value && this.isAllowed(details.url)) this.authorization.set(new URL(details.url).origin, value);
      callback({ requestHeaders: details.requestHeaders });
    });

    // While rendering, the page may load assets but must not change data or call out of scope.
    this.profile.webRequest.onBeforeRequest((details, callback) => {
      const seen = this.renders.get(details.webContentsId!);
      if (!seen || !/^https?:/.test(details.url)) return callback({});

      const inScope = this.isAllowed(details.url);
      const safe = SAFE_METHODS.includes(details.method);
      const isData = details.resourceType === 'xhr' || details.resourceType === 'mainFrame';
      if (inScope && (isData || !safe)) seen.push(toEndpoint(details));

      const blocked = !safe || (inScope ? isRiskyUrl(details.url) : isData || details.resourceType === 'subFrame');
      callback({ cancel: blocked });
    });
  }

  private window(show: boolean) {
    const win = new BrowserWindow({
      show,
      width: 1100,
      height: 800,
      webPreferences: { session: this.profile, sandbox: true, contextIsolation: true, nodeIntegration: false }
    });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    return win;
  }

  /** Opens a window on the target and resolves when the user closes it. */
  public async login(url: string): Promise<boolean> {
    const win = this.window(true);
    win.setTitle('Login ke target, lalu tutup jendela ini');
    win.on('page-title-updated', event => event.preventDefault());
    const closed = new Promise<void>(resolve => win.on('closed', () => resolve()));
    win.loadURL(url).catch(() => {});
    await closed;
    this.authenticated = this.authorization.size > 0 || (await this.profile.cookies.get({ url })).length > 0;
    return this.authenticated;
  }

  public async headers(url: string): Promise<Record<string, string>> {
    const headers: Record<string, string> = {};
    const cookies = await this.profile.cookies.get({ url });
    if (cookies.length) headers.Cookie = cookies.map(c => `${c.name}=${c.value}`).join('; ');
    const authorization = this.authorization.get(new URL(url).origin);
    if (authorization) headers.Authorization = authorization;
    return headers;
  }

  public async execute(url: string, expression: string): Promise<unknown> {
    const win = this.window(false);
    const id = win.webContents.id;
    this.renders.set(id, []); // same request blocking as render()
    try {
      await Promise.race([win.loadURL(url).catch(() => {}), delay(RENDER_TIMEOUT)]);
      await delay(500);
      return await Promise.race([win.webContents.executeJavaScript(expression), delay(5000)]);
    } finally {
      this.renders.delete(id);
      win.destroy();
    }
  }

  public async render(url: string): Promise<{ html: string; requests: DiscoveredEndpoint[] }> {
    const win = this.window(false);
    const id = win.webContents.id;
    const requests: DiscoveredEndpoint[] = [];
    this.renders.set(id, requests);
    try {
      await Promise.race([win.loadURL(url).catch(() => {}), delay(RENDER_TIMEOUT)]);
      await delay(1500); // let client-side code finish its requests
      const html: string = await Promise.race([
        win.webContents.executeJavaScript('document.documentElement.outerHTML'),
        delay(5000).then(() => '')
      ]);
      return { html, requests };
    } finally {
      this.renders.delete(id);
      win.destroy();
    }
  }

  public async clear() {
    this.authorization.clear();
    this.authenticated = false;
    await this.profile.clearStorageData();
  }
}

const delay = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/** Turns a request made by page JavaScript into an endpoint, including its form or JSON fields. */
function toEndpoint(details: { url: string; method: string; uploadData?: { bytes: Buffer }[] }): DiscoveredEndpoint {
  const endpoint = parseEndpoint(details.url, details.url, details.method, 'Browser (JavaScript)');
  const body = details.uploadData?.[0]?.bytes?.toString('utf8');
  if (!body || body.length > 10_000) return endpoint;
  try {
    const json = JSON.parse(body);
    if (json && typeof json === 'object' && !Array.isArray(json)) {
      endpoint.bodyType = 'json';
      for (const [name, value] of Object.entries(json)) {
        if (typeof value !== 'object') endpoint.params!.push({ name, value: String(value), in: 'body' });
      }
    }
  } catch {
    if (/^[^=&\s{<-]+=/.test(body)) {
      for (const [name, value] of new URLSearchParams(body)) endpoint.params!.push({ name, value, in: 'body' });
    }
  }
  return endpoint;
}
