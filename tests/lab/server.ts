// Deliberately vulnerable web app for measuring the scanner. Binds to 127.0.0.1 only; never deploy it.
import * as http from 'http';
import { DatabaseSync } from 'node:sqlite';

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export async function startLab() {
  const db = new DatabaseSync(':memory:');
  db.exec("CREATE TABLE item (id INTEGER, name TEXT); INSERT INTO item VALUES (1, 'apple'), (2, 'banana')");
  const names = (sql: string, ...args: string[]) => db.prepare(sql).all(...args).map((r: any) => r.name).join(',');
  const hits: { method: string; url: string; cookie?: string }[] = [];
  const state = { fixed: false };

  const server = http.createServer((req, res) => {
    const url = new URL(req.url!, 'http://lab');
    let raw = '';
    req.on('data', chunk => (raw += chunk));
    req.on('end', () => {
      hits.push({ method: req.method!, url: req.url!, cookie: req.headers.cookie });
      const q = (name: string) => url.searchParams.get(name) ?? new URLSearchParams(raw).get(name) ?? '';
      const send = (body: string, status = 200, headers: Record<string, string> = {}) => {
        // Node throws on CR/LF in a header value, which payloads deliberately contain.
        const safe = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k, v.replace(/[\r\n]/g, '')]));
        res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', ...safe });
        res.end(body);
      };

      switch (url.pathname) {
        case '/':
          return send(`<a href="/search?q=a">s</a><a href="/safe/search?q=a">s2</a>
            <a href="/item?id=1">i</a><a href="/safe/item?id=1">i2</a>
            <a href="/go?next=/home">g</a><a href="/safe/go?next=/home">g2</a>
            <a href="/read?file=a.txt">r</a><a href="/safe/read?file=a.txt">r2</a>
            <a href="/render?name=bob">t</a><a href="/api">api</a><a href="/dynamic?q=a">d</a>
            <a href="/logout">out</a><a href="/item/delete?id=1">del</a>
            <form action="/comment" method="post"><input name="text" value="hi"><button>Kirim</button></form>
            <form action="/password" method="post"><input type="password" name="a"><input type="password" name="b"></form>`);
        case '/search':
          return send(`<p>Hasil untuk ${state.fixed ? esc(q('q')) : q('q')}</p>`);
        case '/safe/search':
          return send(`<!-- ${q('q').replace(/-->/g, '')} --><textarea>${esc(q('q'))}</textarea>`);
        case '/item':
          try {
            return send(`<p>${names(`SELECT name FROM item WHERE id = ${q('id')}`)}</p>`);
          } catch (e: any) {
            return send(`SQLITE_ERROR: ${esc(e.message)}`, 500);
          }
        case '/safe/item':
          return send(`<p>${esc(q('id'))}: ${names('SELECT name FROM item WHERE id = ?', q('id'))}</p>`);
        case '/go':
          return send('', 302, { Location: q('next') });
        case '/safe/go':
          return send('', 302, { Location: q('next').startsWith('/') && !q('next').startsWith('//') ? q('next') : '/' });
        case '/read':
          return send(q('file').includes('etc/passwd') ? 'root:x:0:0:root:/root:/bin/sh' : 'isi berkas');
        case '/safe/read':
          return send('isi berkas');
        case '/render':
          return send(`Halo ${esc(q('name')).replace(/\{\{(\d+)\*(\d+)\}\}/g, (_, a, b) => String(a * b))}`);
        case '/api':
          return send('{}', 200, {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': req.headers.origin || '',
            'Access-Control-Allow-Credentials': 'true'
          });
        case '/dynamic':
          return send(`<p>${Math.random()}</p>`);
        case '/comment':
          return send(`<div>${q('text')}</div>`);
        case '/ping': // simulated shell
          return setTimeout(
            () => send(q('host').includes('echo $((1337*7331))') ? '9801547' : 'pong'),
            0
          );
        case '/blind': { // simulated database delay
          const seconds = Number(q('id').match(/AND SLEEP\((\d+)\)$/)?.[1] ?? 0);
          return setTimeout(() => send('ok'), seconds * 1000);
        }
        case '/fetch':
          return send(q('url') === 'file:///etc/passwd' ? 'root:x:0:0:root' : 'fetched');
        case '/redirect-header':
          // Node refuses CR/LF in headers, so the split a weak server would do is simulated.
          return send('ok', 200, q('lang').includes('\r\n') ? { 'X-Bughunter-Test': 'injected' } : {});
        case '/api/orders/7': // checks login, but not ownership
          return /user=/.test(req.headers.cookie || '')
            ? send('{"total":10}', 200, { 'Content-Type': 'application/json' })
            : send('', 401);
        case '/api/account/me': // returns each user their own data
          return /user=/.test(req.headers.cookie || '')
            ? send(`{"me":"${req.headers.cookie}"}`, 200, { 'Content-Type': 'application/json' })
            : send('', 401);
        case '/api/users': // no login check at all
          return send('[{"email":"a@b.c"}]', 200, { 'Content-Type': 'application/json' });
        case '/error':
          return send('Traceback (most recent call last):\n  File "x.py"', 500);
        case '/.env':
          return send('DB_PASSWORD=rahasia\n', 200, { 'Content-Type': 'text/plain' });
        case '/private':
          return req.headers.cookie === 'sid=ok'
            ? send('<a href="/search?q=private">x</a>')
            : send('', 302, { Location: '/login' });
        default:
          // Like many single-page apps: every unknown path returns 200 with the shell page.
          return send('<!doctype html><div id="app"></div>');
      }
    });
  });

  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${(server.address() as any).port}`;
  return { origin, hits, state, close: () => server.close() };
}
