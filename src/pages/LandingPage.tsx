import { ArrowRight, Check, ExternalLink } from 'lucide-react';
import { BrandAvatar, SafeCoverImage } from '../components/BrandAvatar';
import { PLAN_LIST, formatLimit } from '../lib/plans';
import { navigateTo } from '../lib/router';
import { listPublicTenants } from '../lib/store';
import { formatCurrency } from '../lib/time';

export function LandingPage() {
  const tenants = listPublicTenants();

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F1F5F9]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0F17]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
          <button
            type="button"
            onClick={() => navigateTo('/', { tenantSlug: null, preserveTenant: false })}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            ReservaCuba
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm text-[#94A3B8]">
            <a href="#demos" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Demostraciones
            </a>
            <a href="#arquitectura" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Cómo funciona
            </a>
            <a href="#planes" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Planes
            </a>
            <button
              type="button"
              onClick={() => navigateTo('/readme', { tenantSlug: null, preserveTenant: false })}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Guía técnica
            </button>
          </nav>

          <button
            type="button"
            onClick={() => navigateTo('/registro', { tenantSlug: null, preserveTenant: false })}
            className="rounded-lg bg-[#3B82F6] px-4 py-2 text-sm font-medium text-white hover:bg-[#2563EB] transition-colors whitespace-nowrap shrink-0"
          >
            Crear negocio
          </button>
        </div>
      </header>

      <main>
        {/* Hero Split */}
        <section className="mx-auto max-w-6xl px-6 pt-14 pb-16 lg:pt-20 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-wide text-[#94A3B8] mb-4">
                Plataforma SaaS multi-tenant para negocios en Cuba
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.08] max-w-xl">
                Cada negocio con su propio subdominio y agenda en vivo
              </h1>
              <p className="mt-5 text-base leading-relaxed text-[#94A3B8] max-w-lg">
                Gestiona barberías, paladares, salones, clínicas o canchas con branding propio, control estricto de solapamientos, múltiples sucursales y pagos preparados para Transfermóvil y Enzona.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigateTo('/registro', { tenantSlug: null, preserveTenant: false })}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2563EB] transition-colors whitespace-nowrap shrink-0"
                >
                  Registrar mi negocio
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="#demos"
                  className="rounded-lg border border-white/15 px-5 py-2.5 text-sm font-medium text-[#E2E8F0] hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
                >
                  Ver negocios demo
                </a>
              </div>
              <p className="mt-8 text-xs text-[#64748B]">
                Zona horaria América/La Habana · Moneda CUP y USD · Aislamiento por tenant
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[300px] lg:min-h-[390px] overflow-hidden rounded-xl border border-white/[0.08] bg-[#111827]">
                <SafeCoverImage
                  src="/src/assets/images/hero_habana_studio_1798022171787.jpg"
                  alt="Recepción moderna de un estudio en La Habana"
                  fallbackTitle="ReservaCuba — Estudios en La Habana"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17]/80 via-[#0B0F17]/20 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-white">
                      Una sola plataforma, decenas de marcas independientes
                    </p>
                    <p className="mt-1 text-xs text-[#CBD5E1] font-mono">
                      tu-negocio.reservacuba.app
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width 4-column summary strip below hero split */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 border-t border-b border-white/[0.08] divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08]">
            <div className="py-5 pr-6">
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">15 min</p>
              <p className="mt-1 text-xs text-[#94A3B8]">Retención temporal de franjas</p>
            </div>
            <div className="py-5 lg:px-6">
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">CUP / USD</p>
              <p className="mt-1 text-xs text-[#94A3B8]">Configuración de moneda por negocio</p>
            </div>
            <div className="py-5 pr-6 lg:px-6">
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">3 roles</p>
              <p className="mt-1 text-xs text-[#94A3B8]">Propietario, gerente y personal</p>
            </div>
            <div className="py-5 lg:pl-6">
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">2 pasarelas</p>
              <p className="mt-1 text-xs text-[#94A3B8]">Adaptadores Transfermóvil y Enzona</p>
            </div>
          </div>
        </section>

        {/* Demo Tenants Preview */}
        <section id="demos" className="mx-auto max-w-6xl px-6 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Explora negocios reales de demostración
              </h2>
              <p className="mt-2 text-sm text-[#94A3B8] max-w-2xl">
                Cada tarjeta abre una instancia independiente usando <span className="font-mono text-[#CBD5E1]">?tenant=slug</span> con su propio color primario, logotipo, sucursales, servicios y agenda.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {tenants.map((slice) => (
              <article
                key={slice.tenant.id}
                className="group overflow-hidden rounded-xl border border-white/[0.08] bg-[#111827] flex flex-col"
              >
                <div className="relative h-48 overflow-hidden bg-[#161F30]">
                  <SafeCoverImage
                    src={slice.tenant.coverImageUrl}
                    alt={slice.branding.nombreComercial}
                    fallbackTitle={slice.branding.nombreComercial}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111827] via-transparent to-transparent" />
                </div>

                <div className="flex-1 p-6 flex flex-col">
                  <div className="flex items-center gap-3">
                    <BrandAvatar
                      name={slice.branding.nombreComercial}
                      logoUrl={slice.branding.logoUrl}
                    />
                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-semibold text-white truncate">
                        {slice.branding.nombreComercial}
                      </h3>
                      <p className="text-xs text-[#94A3B8] font-mono truncate">
                        {slice.tenant.slug}.reservacuba.app
                      </p>
                    </div>
                  </div>

                  <p className="mt-4 text-sm text-[#94A3B8] leading-relaxed">
                    {slice.branding.textoBienvenida}
                  </p>

                  <p className="mt-4 text-xs text-[#64748B] tabular-nums">
                    {slice.branches.length} sucursales
                    <span className="mx-2" aria-hidden="true">·</span>
                    {slice.services.length} servicios
                    <span className="mx-2" aria-hidden="true">·</span>
                    {slice.resources.length} recursos
                    <span className="mx-2" aria-hidden="true">·</span>
                    {slice.tenant.moneda}
                    <span className="mx-2" aria-hidden="true">·</span>
                    Plan {slice.tenant.plan}
                  </p>

                  <div className="mt-6 pt-5 border-t border-white/[0.08] flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigateTo('/', { tenantSlug: slice.tenant.slug })}
                      className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                      style={{ backgroundColor: slice.branding.colorPrimario }}
                    >
                      Abrir página de reservas
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('/admin', { tenantSlug: slice.tenant.slug })}
                      className="rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-[#E2E8F0] hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
                    >
                      Panel admin
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Architecture & Mechanics */}
        <section id="arquitectura" className="border-t border-white/[0.08] bg-[#0E131D]">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Diseñado para operar sin conflictos de horario
            </h2>
            <p className="mt-2 text-sm text-[#94A3B8] max-w-2xl">
              Motor de reservas transaccional pensado para equipos pequeños y cadenas con varias sedes en Cuba.
            </p>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8">
              <div>
                <p className="text-sm font-semibold text-white">
                  01. Validación atómica de solapamientos
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                  Antes de crear cada reserva se evalúa la intersección real con los intervalos existentes y el tiempo buffer configurado por negocio, evitando reservas dobles.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-white">
                  02. Retención temporal y liberación automática
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                  Las nuevas reservas nacen en estado pendiente durante 15 minutos. Si el pago no se confirma a tiempo, el sistema cancela la retención y libera la franja.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-white">
                  03. Identidad visual dinámica por cliente
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                  Al resolver el subdominio se aplican el color primario, secundario, logotipo y mensaje de bienvenida directamente sobre variables CSS en tiempo de ejecución.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Subscription Plans */}
        <section id="planes" className="mx-auto max-w-6xl px-6 py-16">
          <div className="mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Planes transparentes en moneda nacional
            </h2>
            <p className="mt-2 text-sm text-[#94A3B8] max-w-2xl">
              Sin pasarelas internacionales obligatorias. Todos los límites de sucursales, recursos y reservas mensuales se verifican en la plataforma.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PLAN_LIST.map((plan) => {
              const highlighted = plan.id === 'profesional';
              return (
                <div
                  key={plan.id}
                  className={`rounded-xl p-6 flex flex-col border ${
                    highlighted
                      ? 'bg-[#131C2B] border-[#3B82F6]/60'
                      : 'bg-[#111827] border-white/[0.08]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-lg font-semibold text-white">
                      {plan.nombre}
                    </h3>
                    {highlighted && (
                      <span className="text-xs font-medium text-[#60A5FA]">
                        Más elegido
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#94A3B8]">{plan.subtitulo}</p>

                  <div className="mt-6 pb-6 border-b border-white/[0.08]">
                    <p className="font-mono text-3xl font-semibold text-white tabular-nums">
                      {formatCurrency(plan.precioCupMes, 'CUP')}
                    </p>
                    <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                      al mes · aprox. {formatCurrency(plan.precioUsdRef, 'USD')}
                    </p>
                  </div>

                  <dl className="mt-5 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-[#94A3B8]">Sucursales</dt>
                      <dd className="font-mono text-white tabular-nums">
                        {formatLimit(plan.maxBranches)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#94A3B8]">Recursos</dt>
                      <dd className="font-mono text-white tabular-nums">
                        {formatLimit(plan.maxResources)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#94A3B8]">Reservas / mes</dt>
                      <dd className="font-mono text-white tabular-nums">
                        {formatLimit(plan.maxBookingsMes)}
                      </dd>
                    </div>
                  </dl>

                  <ul className="mt-6 space-y-2.5 flex-1">
                    {plan.caracteristicas.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-xs text-[#CBD5E1]">
                        <Check className="h-3.5 w-3.5 mt-0.5 shrink-0 text-[#10B981]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() =>
                      navigateTo('/registro', {
                        tenantSlug: null,
                        preserveTenant: false,
                        query: { plan: plan.id },
                      })
                    }
                    className={`mt-6 w-full rounded-lg px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      highlighted
                        ? 'bg-[#3B82F6] text-white hover:bg-[#2563EB]'
                        : 'border border-white/15 text-white hover:bg-white/5'
                    }`}
                  >
                    Empezar con {plan.nombre}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.08] py-8">
        <div className="mx-auto max-w-6xl px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#64748B]">
          <p>ReservaCuba · Plataforma multi-tenant de reservas · América/La Habana</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigateTo('/registro', { tenantSlug: null, preserveTenant: false })}
              className="hover:text-white transition-colors"
            >
              Crear negocio
            </button>
            <button
              type="button"
              onClick={() => navigateTo('/readme', { tenantSlug: null, preserveTenant: false })}
              className="hover:text-white transition-colors"
            >
              Guía de despliegue y reglas
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
