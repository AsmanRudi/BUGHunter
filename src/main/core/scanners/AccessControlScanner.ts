import { IActiveScanner } from './IActiveScanner';
import { buildRequest } from '../endpoints';

const OBJECT_REF = /\/\d+(\/|$|\?)|[?&][^=]*id=|[?&][^=]+=\d+(&|$)|[0-9a-f]{8}-[0-9a-f]{4}-/i;
const PRIVATE_AREA = /admin|account|profile|user|order|invoice|setting|private|dashboard|akun|profil|pesanan/i;

/**
 * Compares what the logged-in user, a second user and a visitor receive. Only a person knows who
 * may see what, so every result is TENTATIVE.
 */
export const AccessControlScanner: IActiveScanner = {
  getName: () => 'Access Control',
  level: 'endpoint',
  async scan(endpoint, client) {
    if (!client.loggedIn) return [];
    const { url } = buildRequest(endpoint);
    const hasObject = OBJECT_REF.test(url);
    if (!hasObject && !PRIVATE_AREA.test(url)) return [];

    const get = (identity: 'main' | 'second' | 'anonymous') => client.send(endpoint, undefined, undefined, {}, identity);
    const mine = await get('main');
    if (mine.status !== 200 || mine.body.length < 2) return [];
    const same = (other: typeof mine) => other.status === 200 && other.body === mine.body;
    const visitor = await get('anonymous');

    const report = (title: string, description: string, who: string) => [{
      title,
      severity: 'HIGH',
      confidence: 'TENTATIVE',
      status: 'POTENTIAL',
      description: `${description} Verify manually that this data should not be visible to them.`,
      remediation: 'Check on the server, for every request, that the current user is allowed to read this object.',
      url: endpoint.url,
      method: endpoint.method,
      evidence: `URL: ${endpoint.url}\nHTTP status: 200\nProof: ${who} received exactly the same response as the logged-in user`
    }];

    if (same(visitor)) {
      // HTML is often the same empty app shell for everyone, so only data responses count here.
      return /json|csv|pdf/i.test(String(mine.headers['content-type']))
        ? report('Possible Missing Authentication', 'Data requested by a logged-in user is also returned without login.', 'a visitor without login')
        : [];
    }
    if (hasObject && client.hasSecondAccount && same(await get('second'))) {
      return report('Possible IDOR (Broken Object Access)', 'A second account can read the same object as the first account.', 'the second account');
    }
    return [];
  }
};
