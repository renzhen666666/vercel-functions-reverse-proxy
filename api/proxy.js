const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
  'content-length'
]);

function normalizePath(pathInput) {
  if (Array.isArray(pathInput)) {
    return pathInput.join('/');
  }

  return pathInput || '';
}

function buildSearchParams(query = {}) {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (key === 'path' || value == null) {
      continue;
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        searchParams.append(key, String(item));
      }
      continue;
    }

    searchParams.append(key, String(value));
  }

  return searchParams;
}

function buildForwardHeaders(req) {
  const headers = new Headers();

  for (const [key, value] of Object.entries(req.headers)) {
    if (!value) {
      continue;
    }

    const lowerKey = key.toLowerCase();
    if (HOP_BY_HOP_HEADERS.has(lowerKey)) {
      continue;
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        headers.append(key, item);
      }
      continue;
    }

    headers.set(key, value);
  }

  const protocol = req.headers['x-forwarded-proto'] || 'https';
  headers.set('x-forwarded-host', req.headers.host || '');
  headers.set('x-forwarded-proto', protocol);

  return headers;
}

async function readBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD') {
    return undefined;
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

function setResponseHeaders(res, upstreamResponse) {
  upstreamResponse.headers.forEach((value, key) => {
    const lowerKey = key.toLowerCase();

    if (HOP_BY_HOP_HEADERS.has(lowerKey)) {
      return;
    }

    if (lowerKey === 'set-cookie') {
      return;
    }

    res.setHeader(key, value);
  });

  if (typeof upstreamResponse.headers.getSetCookie === 'function') {
    const setCookie = upstreamResponse.headers.getSetCookie();
    if (setCookie.length > 0) {
      res.setHeader('set-cookie', setCookie);
    }
  }
}

export default async function handler(req, res) {
  const targetOrigin = process.env.PROXY_TARGET;

  if (!targetOrigin) {
    res.statusCode = 500;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Missing PROXY_TARGET environment variable.' }));
    return;
  }

  try {
    const upstreamBase = new URL(targetOrigin);
    const path = normalizePath(req.query.path);
    const pathname = path ? `/${path}` : '/';

    const searchParams = buildSearchParams(req.query);
    const upstreamUrl = new URL(pathname, upstreamBase);
    upstreamUrl.search = searchParams.toString();

    const headers = buildForwardHeaders(req);
    const body = await readBody(req);

    const upstreamResponse = await fetch(upstreamUrl, {
      method: req.method,
      headers,
      body,
      redirect: 'manual'
    });

    res.statusCode = upstreamResponse.status;
    setResponseHeaders(res, upstreamResponse);

    const responseBuffer = Buffer.from(await upstreamResponse.arrayBuffer());
    res.end(responseBuffer);
  } catch (error) {
    res.statusCode = 502;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: 'Proxy request failed.',
        detail: error instanceof Error ? error.message : String(error)
      })
    );
  }
}
