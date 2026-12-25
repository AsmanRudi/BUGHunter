const http = require('http');

const PORT = 9999;

const server = http.createServer((req, res) => {
  // Simulate vulnerable headers
  res.setHeader('Server', 'nginx/1.4.0');
  res.setHeader('X-Powered-By', 'Express');
  res.setHeader('Set-Cookie', 'session=12345; Path=/'); // Missing Secure and HttpOnly

  if (req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Dummy Target</title>
        <meta name="generator" content="WordPress 5.8" />
      </head>
      <body>
        <h1>Welcome to the Dummy Target</h1>
        <a href="/login">Login</a>
        <a href="/admin">Admin Panel</a>
        <script src="/app.js"></script>
        <form action="/submit" method="POST">
          <input type="text" name="data" />
          <button type="submit">Submit</button>
        </form>
      </body>
      </html>
    `);
  } else if (req.url === '/login' || req.url === '/admin') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end('<h1>Auth Area</h1>');
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
  }
});

server.listen(PORT, () => {
  console.log(`Dummy server listening on http://localhost:${PORT}`);
});
