import { ArrowLeft } from 'lucide-react';
import { navigateTo } from '../lib/router';

interface TenantNotFoundProps {
  slug: string;
}

export function TenantNotFound({ slug }: TenantNotFoundProps) {
  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F1F5F9] flex flex-col items-center justify-center px-6 text-center">
      <p className="font-mono text-sm text-[#64748B]">Error 404</p>
      <h1 className="mt-3 font-display text-3xl sm:text-4xl font-bold text-white">
        Negocio no encontrado
      </h1>
      <p className="mt-3 max-w-md text-sm text-[#94A3B8] leading-relaxed">
        No existe ningún negocio registrado bajo el subdominio{' '}
        <span className="font-mono text-white">{slug}.reservacuba.app</span>.
        Verifica la dirección o registra este nombre para tu marca.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => navigateTo('/', { tenantSlug: null, preserveTenant: false })}
          className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/5 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Ir a ReservaCuba
        </button>
        <button
          type="button"
          onClick={() =>
            navigateTo('/registro', { tenantSlug: null, preserveTenant: false })
          }
          className="rounded-lg bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#2563EB] transition-colors"
        >
          Registrar este subdominio
        </button>
      </div>
    </div>
  );
}
