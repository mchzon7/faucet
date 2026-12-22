const axios = require('axios');

const cache = new Map();
const CACHE_TTL_MS = 60 * 60 * 1000;

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const raw = (forwarded ? forwarded.split(',')[0] : req.socket.remoteAddress) || '';
  const ip = raw.trim().replace(/^::ffff:/, '');
  return ip === '::1' ? '127.0.0.1' : ip;
}

async function isVpnOrProxy(ip) {
  if (!ip || ip === '127.0.0.1') return false;
  const cached = cache.get(ip);
  if (cached && cached.expiresAt > Date.now()) return cached.blocked;

  const params = { vpn: 1 };
  if (process.env.PROXYCHECK_API_KEY) params.key = process.env.PROXYCHECK_API_KEY;
  const response = await axios.get(`https://proxycheck.io/v2/${encodeURIComponent(ip)}`, {
    params,
    timeout: 2500
  });
  const result = response.data && response.data[ip];
  if (!result || !['ok', 'warning'].includes(response.data.status)) {
    throw new Error(response.data?.message || 'IP reputation lookup unavailable');
  }

  const blocked = String(result.proxy || '').toLowerCase() === 'yes' ||
    ['vpn', 'proxy', 'tor'].includes(String(result.type || '').toLowerCase());
  cache.set(ip, { blocked, expiresAt: Date.now() + CACHE_TTL_MS });
  if (cache.size > 10000) {
    for (const [key, value] of cache) if (value.expiresAt <= Date.now()) cache.delete(key);
  }
  return blocked;
}

module.exports = { getClientIp, isVpnOrProxy };
