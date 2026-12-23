import { useCallback, useEffect, useState } from 'react';
import { extractTenantSlugFromLocation } from './branding';

export interface RouteLocation {
  pathname: string;
  search: string;
  tenantSlug: string | null;
  tenantSource: 'subdomain' | 'query' | 'none';
}

function readLocation(): RouteLocation {
  const { slug, source } = extractTenantSlugFromLocation();
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
    tenantSlug: slug,
    tenantSource: source,
  };
}

export function buildTenantHref(
  slug: string | null,
  path: string,
  extraParams?: Record<string, string>
): string {
  const params = new URLSearchParams();
  if (slug) params.set('tenant', slug);
  if (extraParams) {
    Object.entries(extraParams).forEach(([k, v]) => params.set(k, v));
  }
  const qs = params.toString();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return qs ? `${normalizedPath}?${qs}` : normalizedPath;
}

export function navigateTo(
  path: string,
  options?: { tenantSlug?: string | null; replace?: boolean; preserveTenant?: boolean; query?: Record<string, string> }
) {
  const current = extractTenantSlugFromLocation();
  let effectiveSlug: string | null = null;

  if (options?.tenantSlug !== undefined) {
    effectiveSlug = options.tenantSlug;
  } else if (options?.preserveTenant !== false && current.source === 'query') {
    effectiveSlug = current.slug;
  }

  const href = buildTenantHref(effectiveSlug, path, options?.query);
  if (options?.replace) {
    window.history.replaceState({}, '', href);
  } else {
    window.history.pushState({}, '', href);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
}

export function useRouter(): RouteLocation & {
  navigate: typeof navigateTo;
} {
  const [loc, setLoc] = useState<RouteLocation>(() => readLocation());

  useEffect(() => {
    const onChange = () => setLoc(readLocation());
    window.addEventListener('popstate', onChange);
    return () => window.removeEventListener('popstate', onChange);
  }, []);

  const navigate = useCallback(navigateTo, []);

  return { ...loc, navigate };
}
