import { isScriptUrlShape } from '@/lib/embed-ids';

const ALLOWED_SCRIPT_HOSTS = new Set(['www.pvuv.ai']);
const ALLOWED_API_HOSTS = new Set(['in.pvuv.ai']);
const SITE_ID_PATTERN = /^[A-Za-z0-9_-]{4,32}$/;

function isAllowedHttpsHost(value: string, hosts: Set<string>): boolean {
  if (!isScriptUrlShape(value) || value.startsWith('/')) return false;
  try {
    return hosts.has(new URL(value).hostname.toLowerCase());
  } catch {
    return false;
  }
}

/** pvuv.ai page-view beacon — cookieless; same SSR-native <script> pattern as Plausible. */
export function Pvuv({
  site,
  src = 'https://www.pvuv.ai/f.js',
  api = 'https://in.pvuv.ai',
}: {
  site: string;
  src?: string;
  api?: string;
}) {
  const siteId = site.trim();
  const scriptSrc = src.trim();
  const apiBase = api.trim();
  if (!SITE_ID_PATTERN.test(siteId)) return null;
  if (!isAllowedHttpsHost(scriptSrc, ALLOWED_SCRIPT_HOSTS)) return null;
  if (!isAllowedHttpsHost(apiBase, ALLOWED_API_HOSTS)) return null;

  return (
    <script
      id="pvuv-loader"
      defer
      src={scriptSrc}
      data-site={siteId}
      data-api={apiBase}
    />
  );
}
