import { createServer, request } from 'node:http';
import { connect } from 'node:tls';
import { readFile } from 'node:fs/promises';

function port(key, fallback) {
  const value = Number(process.env[key] ?? fallback);
  if (!Number.isInteger(value) || value < 1 || value > 65535) throw new Error(`Invalid ${key}`);
  return value;
}

const uiPort = port('MEOW_PORT', 5174);
const controller = port('MEOW_CONTROLLER_PORT', 9090);
const proxy = port('MEOW_PROXY_PORT', 7890);
const secret = process.env.MEOW_CONTROLLER_SECRET;
const origin = `http://127.0.0.1:${uiPort}`;
const assets = new Map([['/', [new URL('../preview/index.html', import.meta.url), 'text/html; charset=utf-8']]]);
const endpoints = new Set(['/connections', '/proxies', '/rules', '/configs']);

function probe(host) {
  return new Promise((resolve) => {
    const tunnel = request({ hostname: '127.0.0.1', port: proxy, method: 'CONNECT',
      path: `${host}:443`, headers: { Host: `${host}:443` } });
    let connectedToProxy = false;
    tunnel.once('socket', (socket) => socket.once('connect', () => { connectedToProxy = true; }));
    const deadline = setTimeout(() => tunnel.destroy(), 5000);
    tunnel.on('error', () => {
      clearTimeout(deadline);
      resolve(connectedToProxy ? 'unreachable' : 'proxy-unavailable');
    });
    tunnel.on('connect', (response, socket) => {
      clearTimeout(deadline);
      if (response.statusCode !== 200) {
        socket.destroy();
        resolve(response.statusCode === 407 ? 'proxy-unavailable' : 'unreachable');
        return;
      }
      const tls = connect({ socket, servername: host });
      const timer = setTimeout(() => { tls.destroy(); resolve('unreachable'); }, 5000);
      tls.on('error', () => { clearTimeout(timer); resolve('unreachable'); });
      tls.once('secureConnect', () => { clearTimeout(timer); tls.end(); resolve('reachable'); });
    });
    tunnel.end();
  });
}

createServer(async (req, res) => {
  const send = (status, body, type = 'application/json') => {
    res.writeHead(status, {
      'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'self'; frame-ancestors 'none'; form-action 'none'",
    });
    res.end(body);
  };
  if (req.method !== 'GET' || req.headers.host !== `127.0.0.1:${uiPort}`) {
    send(403, '{}');
    return;
  }
  try {
    const url = new URL(req.url, origin);
    const asset = assets.get(url.pathname);
    if (asset) {
      send(200, await readFile(asset[0]), asset[1]);
      return;
    }
    if (req.headers['x-meow-local'] !== '1' ||
        (req.headers.origin && req.headers.origin !== origin) ||
        (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) {
      send(403, '{}');
      return;
    }
    const endpoint = url.pathname.replace(/^\/api\/live/, '');
    if (url.pathname === '/api/live/probe') {
      const host = url.searchParams.get('host') ?? '';
      if (host.length > 253 || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*$/.test(host) ||
          /\.(?:localhost|local|internal|home|lan|arpa|onion)$/.test(host)) {
        send(400, '{}');
        return;
      }
      send(200, JSON.stringify({ status: await probe(host) }));
      return;
    }
    if (!url.pathname.startsWith('/api/live/') || !endpoints.has(endpoint)) {
      send(404, '{}');
      return;
    }
    const upstream = await fetch(`http://127.0.0.1:${controller}${endpoint}`, {
      headers: secret ? { Authorization: `Bearer ${secret}` } : {},
      redirect: 'error', signal: AbortSignal.timeout(5000),
    });
    send(upstream.status, upstream.ok ? await upstream.text() : '{}');
  } catch {
    send(502, '{}');
  }
}).listen(uiPort, '127.0.0.1', () => console.log(`Meow Clash is running at ${origin}/?live`));
