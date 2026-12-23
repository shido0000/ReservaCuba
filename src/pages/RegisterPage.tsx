import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { PLAN_LIST } from '../lib/plans';
import { navigateTo } from '../lib/router';
import { isSlugAvailable, provisionTenant } from '../lib/store';
import { formatCurrency } from '../lib/time';
import { normalizeSlug, registrationSchema } from '../lib/validation';
import { CurrencyCode, PlanId } from '../types/domain';

export function RegisterPage() {
  const initialPlan = useMemo<PlanId>(() => {
    const p = new URLSearchParams(window.location.search).get('plan');
    if (p === 'basico' || p === 'profesional' || p === 'empresa') return p;
    return 'profesional';
  }, []);

  const [businessName, setBusinessName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [moneda, setMoneda] = useState<CurrencyCode>('CUP');
  const [plan, setPlan] = useState<PlanId>(initialPlan);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const effectiveSlug = normalizeSlug(slug);
  const slugValidLength = effectiveSlug.length >= 3 && effectiveSlug.length <= 30;
  const slugFree = slugValidLength ? isSlugAvailable(effectiveSlug) : null;

  const handleBusinessNameChange = (value: string) => {
    setBusinessName(value);
    if (!slugTouched) {
      setSlug(normalizeSlug(value));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = registrationSchema.safeParse({
      businessName,
      slug: effectiveSlug,
      ownerName,
      email,
      password,
      moneda,
      plan,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Revisa los datos del formulario.');
      return;
    }

    setSubmitting(true);
    const result = provisionTenant(parsed.data);
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    navigateTo('/admin', {
      tenantSlug: result.tenant.slug,
      query: { onboarding: '1' },
    });
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F1F5F9]">
      <header className="border-b border-white/[0.08]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <button
            type="button"
            onClick={() => navigateTo('/', { tenantSlug: null, preserveTenant: false })}
            className="font-display text-lg font-bold text-white whitespace-nowrap"
          >
            ReservaCuba
          </button>
          <button
            type="button"
            onClick={() => navigateTo('/', { tenantSlug: null, preserveTenant: false })}
            className="inline-flex items-center gap-1.5 text-sm text-[#94A3B8] hover:text-white transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al inicio
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <h1 className="font-display text-3xl font-bold text-white leading-tight">
              Registra tu negocio en ReservaCuba
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
              Creamos automáticamente tu subdominio, la configuración de branding, las reglas de reserva y la sucursal inicial «Sucursal principal».
            </p>

            <div className="mt-8 space-y-4 border-t border-white/[0.08] pt-6 text-sm text-[#CBD5E1]">
              <p>01. Elige un subdominio corto de entre 3 y 30 caracteres.</p>
              <p>02. Entra directo al panel administrativo con un asistente opcional.</p>
              <p>03. Agrega tu primer servicio, recurso y horario semanal cuando estés listo.</p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              className="rounded-xl border border-white/[0.08] bg-[#111827] p-6 sm:p-8 space-y-5"
            >
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200"
                >
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-red-400" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label htmlFor="businessName" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Nombre comercial del negocio
                </label>
                <input
                  id="businessName"
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => handleBusinessNameChange(e.target.value)}
                  placeholder="Ej. Clínica Dental Vedado"
                  className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="slug" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Subdominio deseado
                </label>
                <div className="flex rounded-lg border border-white/10 bg-[#0B0F17] overflow-hidden focus-within:border-[#3B82F6]">
                  <input
                    id="slug"
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(normalizeSlug(e.target.value));
                    }}
                    placeholder="clinica-vedado"
                    className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm font-mono text-white placeholder-[#64748B] focus:outline-none"
                  />
                  <span className="flex items-center border-l border-white/10 bg-white/[0.03] px-3 text-xs font-mono text-[#94A3B8] whitespace-nowrap">
                    .reservacuba.app
                  </span>
                </div>
                {slug.length > 0 && (
                  <p className="mt-1.5 text-xs flex items-center gap-1.5">
                    {!slugValidLength ? (
                      <span className="text-amber-400">
                        Usa entre 3 y 30 caracteres (minúsculas, números y guiones).
                      </span>
                    ) : slugFree ? (
                      <span className="text-emerald-400 inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Subdominio disponible: {effectiveSlug}.reservacuba.app
                      </span>
                    ) : (
                      <span className="text-red-400">
                        Este subdominio ya está registrado. Elige otro.
                      </span>
                    )}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="ownerName" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                    Tu nombre completo
                  </label>
                  <input
                    id="ownerName"
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Ej. Ana Rodríguez"
                    className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="moneda" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                    Moneda principal
                  </label>
                  <select
                    id="moneda"
                    value={moneda}
                    onChange={(e) => setMoneda(e.target.value as CurrencyCode)}
                    className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    <option value="CUP">CUP — Peso cubano</option>
                    <option value="USD">USD — Dólar estadounidense</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="email" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                    Correo del administrador
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@tunegocio.cu"
                    className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="password" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                    Contraseña
                  </label>
                  <input
                    id="password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#CBD5E1] mb-2">
                  Plan inicial
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {PLAN_LIST.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPlan(p.id)}
                      className={`rounded-lg border p-3 text-left transition-colors ${
                        plan === p.id
                          ? 'border-[#3B82F6] bg-[#3B82F6]/10'
                          : 'border-white/10 bg-[#0B0F17] hover:border-white/25'
                      }`}
                    >
                      <p className="text-sm font-semibold text-white">{p.nombre}</p>
                      <p className="mt-1 font-mono text-xs text-[#94A3B8] tabular-nums">
                        {formatCurrency(p.precioCupMes, 'CUP')}/mes
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#3B82F6] px-5 py-3 text-sm font-semibold text-white hover:bg-[#2563EB] transition-colors disabled:opacity-50"
              >
                {submitting ? 'Creando negocio...' : 'Crear negocio y abrir panel'}
                <ArrowRight className="h-4 w-4" />
              </button>

              <p className="text-xs text-[#64748B] text-center">
                Entorno de demostración local: los datos se guardan en el navegador con las mismas reglas multi-tenant.
              </p>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
