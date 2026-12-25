import { DiscoveredEndpoint, EndpointParam } from '../endpoints';
import { ProbeClient } from '../ProbeClient';

const SECONDS = 5;

/**
 * Confirms a server-side delay controlled by the payload: slow with 5 seconds,
 * fast with 0 seconds, and slow again. One slow answer alone proves nothing.
 */
export async function delayedBy(
  endpoint: DiscoveredEndpoint,
  client: ProbeClient,
  param: EndpointParam,
  templates: string[]
) {
  let base: number | undefined;
  for (const template of templates) {
    const send = (seconds: number) => {
      const payload = param.value + template.split('{s}').join(String(seconds)).split('{n}').join(String(seconds + 1));
      return client.send(endpoint, param, payload).then(response => ({ payload, response }));
    };
    base ??= (await client.send(endpoint)).elapsedMs;
    const slow = (ms: number) => ms >= base! + SECONDS * 900;
    const first = await send(SECONDS);
    if (!slow(first.response.elapsedMs)) continue;
    const zero = await send(0);
    if (slow(zero.response.elapsedMs)) continue;
    const again = await send(SECONDS);
    if (!slow(again.response.elapsedMs)) continue;
    return {
      ...first,
      proof: `Response time: normal ${base} ms, delay 0 ${zero.response.elapsedMs} ms, delay ${SECONDS}s ${first.response.elapsedMs} ms and ${again.response.elapsedMs} ms`
    };
  }
  return null;
}
