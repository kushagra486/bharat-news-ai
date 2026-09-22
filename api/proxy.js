// Server-side proxy for the read-only news/sports data providers used by
// BharatNews.ai. Keeps provider API keys out of the browser: the frontend
// calls /api/proxy?provider=X&... and this function attaches the real key
// from an env var before forwarding upstream.
const PROVIDERS = {
  newsapi:   { base: 'https://newsapi.org/v2',             envKey: 'NEWSAPI_KEY',   keyParam: 'apiKey' },
  gnews:     { base: 'https://gnews.io/api/v4',            envKey: 'GNEWS_KEY',     keyParam: 'apikey' },
  newsdata:  { base: 'https://newsdata.io/api/1',           envKey: 'NEWSDATA_KEY',  keyParam: 'apikey' },
  guardian:  { base: 'https://content.guardianapis.com',    envKey: 'GUARDIAN_KEY',  keyParam: 'api-key' },
  worldnews: { base: 'https://api.worldnewsapi.com',        envKey: 'WORLDNEWS_KEY', keyParam: 'api-key' },
  currents:  { base: 'https://api.currentsapi.services/v1', envKey: 'CURRENTS_KEY',  keyParam: 'apiKey' },
  cricapi:   { base: 'https://api.cricapi.com/v1',          envKey: 'CRICAPI_KEY',   keyParam: 'apikey' },
};

const ALLOWED_ORIGINS = new Set([
  'https://kushagra486.github.io',
]);

function setCors(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Vary', 'Origin');
}

module.exports = async function handler(req, res) {
  setCors(req, res);
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  if (req.method !== 'GET') { res.status(405).json({ error: 'method not allowed' }); return; }

  const { provider, path = '', ...rest } = req.query;
  const cfg = PROVIDERS[provider];
  if (!cfg) { res.status(400).json({ error: 'unknown provider: ' + provider }); return; }

  const key = process.env[cfg.envKey];
  if (!key) { res.status(500).json({ error: 'server missing ' + cfg.envKey }); return; }

  const params = new URLSearchParams(rest);
  params.set(cfg.keyParam, key);
  const upstreamPath = Array.isArray(path) ? path.join('/') : path;
  const url = `${cfg.base}/${upstreamPath}?${params.toString()}`;

  try {
    const upstream = await fetch(url);
    const body = await upstream.text();
    res.status(upstream.status);
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
    res.send(body);
  } catch (e) {
    res.status(502).json({ error: 'upstream fetch failed', detail: String(e) });
  }
};
