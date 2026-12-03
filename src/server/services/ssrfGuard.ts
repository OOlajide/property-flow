import dns from 'node:dns/promises';
import net from 'node:net';

function isPrivateOrLoopbackIP(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    return (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe80') ||
      normalized.startsWith('::ffff:127.') ||
      normalized.startsWith('::ffff:10.') ||
      normalized.startsWith('::ffff:192.168.')
    );
  }
  return true;
}

export async function validatePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http and https URLs are permitted.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Local and internal hostnames are blocked.');
  }

  if (net.isIP(host)) {
    if (isPrivateOrLoopbackIP(host)) {
      throw new Error('Private and loopback IP addresses are blocked.');
    }
    return parsed;
  }

  try {
    const records = await dns.lookup(host, { all: true });
    if (!records || records.length === 0) {
      throw new Error('Unable to resolve target domain.');
    }
    for (const rec of records) {
      if (isPrivateOrLoopbackIP(rec.address)) {
        throw new Error('Target domain resolves to a restricted private IP address.');
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('blocked')) throw err;
    if (err instanceof Error && err.message.includes('restricted')) throw err;
    throw new Error('Could not verify target domain safety.');
  }

  return parsed;
}

export async function isRobotsAllowed(targetUrl: URL): Promise<boolean> {
  try {
    const robotsUrl = `${targetUrl.protocol}//${targetUrl.host}/robots.txt`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const resp = await fetch(robotsUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'PropertyFlowResearchBot/1.0 (+public-market-research)' },
    });
    clearTimeout(timer);
    if (!resp.ok) return true;
    const text = await resp.text();
    const lines = text.split(/\r?\n/).map((l) => l.trim());
    let inGlobalSection = false;
    for (const line of lines) {
      const lower = line.toLowerCase();
      if (lower.startsWith('user-agent:')) {
        const agent = lower.slice('user-agent:'.length).trim();
        inGlobalSection = agent === '*';
      } else if (inGlobalSection && lower.startsWith('disallow:')) {
        const path = line.slice('disallow:'.length).trim();
        if (path === '/' || (path && targetUrl.pathname.startsWith(path))) {
          return false;
        }
      }
    }
    return true;
  } catch {
    return true;
  }
}
