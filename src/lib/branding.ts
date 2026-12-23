import { BrandingSettings } from '../types/domain';

export const DEFAULT_BRANDING: BrandingSettings = {
  logoUrl: '',
  colorPrimario: '#3B82F6',
  colorSecundario: '#10B981',
  nombreComercial: 'ReservaCuba',
  textoBienvenida: 'Reserva tu cita',
};

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  return { r, g, b };
}

export function applyTenantBranding(branding: BrandingSettings | null | undefined) {
  const effective = branding ?? DEFAULT_BRANDING;
  const root = document.documentElement;
  const primary = effective.colorPrimario || DEFAULT_BRANDING.colorPrimario;
  const secondary = effective.colorSecundario || DEFAULT_BRANDING.colorSecundario;

  root.style.setProperty('--tenant-primary', primary);
  root.style.setProperty('--tenant-secondary', secondary);

  const pRgb = hexToRgb(primary);
  if (pRgb) {
    root.style.setProperty(
      '--tenant-primary-soft',
      `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, 0.14)`
    );
  }
  const sRgb = hexToRgb(secondary);
  if (sRgb) {
    root.style.setProperty(
      '--tenant-secondary-soft',
      `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, 0.14)`
    );
  }
}

export function extractTenantSlugFromLocation(): {
  slug: string | null;
  source: 'subdomain' | 'query' | 'none';
} {
  const params = new URLSearchParams(window.location.search);
  const queryTenant = params.get('tenant')?.trim().toLowerCase();
  if (queryTenant) {
    return { slug: queryTenant, source: 'query' };
  }

  const host = window.location.hostname.toLowerCase();
  const isPlatformOrLocal =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.local') ||
    host.endsWith('.run.app') ||
    host.endsWith('.web.app') ||
    host.endsWith('.firebaseapp.com') ||
    host.endsWith('.googleusercontent.com') ||
    host === 'reservacuba.app' ||
    host === 'www.reservacuba.app';

  if (isPlatformOrLocal) {
    return { slug: null, source: 'none' };
  }

  const match = host.match(/^([a-z0-9-]+)\.reservacuba\.app$/);
  if (match && match[1] && match[1] !== 'www') {
    return { slug: match[1], source: 'subdomain' };
  }

  const parts = host.split('.');
  if (parts.length >= 3 && parts[0] !== 'www') {
    return { slug: parts[0], source: 'subdomain' };
  }

  return { slug: null, source: 'none' };
}
