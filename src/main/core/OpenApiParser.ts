import type { DiscoveredEndpoint, EndpointParam } from './endpoints';

export interface ParsedEndpoint extends DiscoveredEndpoint {
  description?: string;
}

const METHODS = ['get', 'post', 'put', 'delete', 'patch', 'options', 'head', 'trace'];

export class OpenApiParser {
  /**
   * Parses an OpenAPI v2 or v3 JSON string and extracts all endpoints and their parameters.
   * @returns Endpoints whose `url` is a path (e.g. /api/users/{id}); the caller adds the target origin.
   */
  public static parse(jsonString: string): ParsedEndpoint[] {
    let spec: any;
    try {
      spec = JSON.parse(jsonString);
    } catch (e) {
      throw new Error('Gagal mem-parsing spesifikasi OpenAPI: Format JSON tidak valid atau struktur tidak dikenali.');
    }
    if (!spec?.paths || typeof spec.paths !== 'object') return [];

    const deref = (node: any): any =>
      typeof node?.$ref === 'string' && node.$ref.startsWith('#/')
        ? node.$ref.slice(2).split('/').reduce((obj: any, key: string) => obj?.[key], spec)
        : node;
    const sample = (schema: any): string =>
      String(schema?.example ?? schema?.default ?? schema?.enum?.[0] ?? (['integer', 'number'].includes(schema?.type) ? 1 : 'test'));

    // Only the path part of the server URL is used: requests always go to the authorized target.
    const server = spec.basePath || spec.servers?.[0]?.url || '';
    const basePath = server.replace(/^https?:\/\/[^/]+/i, '').replace(/\/$/, '');

    const endpoints: ParsedEndpoint[] = [];
    for (const [path, item] of Object.entries<any>(spec.paths)) {
      for (const [method, details] of Object.entries<any>(item || {})) {
        if (!METHODS.includes(method.toLowerCase())) continue;

        const params: EndpointParam[] = [];
        let bodyType: 'json' | undefined;
        const addBody = (schema: any) => {
          for (const [name, property] of Object.entries<any>(deref(schema)?.properties || {})) {
            params.push({ name, value: sample(deref(property)), in: 'body' });
          }
        };

        for (const raw of [...(item.parameters || []), ...(details?.parameters || [])]) {
          const p = deref(raw);
          if (p?.in === 'query' || p?.in === 'path') params.push({ name: p.name, value: sample(p.schema || p), in: p.in });
          else if (p?.in === 'formData') params.push({ name: p.name, value: sample(p), in: 'body' });
          else if (p?.in === 'body') { addBody(p.schema); bodyType = 'json'; }
        }
        const content = deref(details?.requestBody)?.content;
        if (content?.['application/json']) { addBody(content['application/json'].schema); bodyType = 'json'; }
        else if (content?.['application/x-www-form-urlencoded']) addBody(content['application/x-www-form-urlencoded'].schema);

        for (const [, name] of path.matchAll(/\{([^{}/]+)\}/g)) {
          if (!params.some(p => p.in === 'path' && p.name === name)) params.push({ name, value: '1', in: 'path' });
        }

        endpoints.push({
          method: method.toUpperCase(),
          url: basePath + path,
          source: 'OpenAPI',
          params,
          bodyType,
          description: details?.summary || details?.description || ''
        });
      }
    }
    return endpoints;
  }
}
