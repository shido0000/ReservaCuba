import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, CheckCircle2, Circle, X } from 'lucide-react';
import { AdminLayout } from '../../components/AdminLayout';
import { formatLimit } from '../../lib/plans';
import { navigateTo } from '../../lib/router';
import {
  getTenantUsage,
  sweepExpiredHolds,
  updateTenantCurrencyAndPlan,
} from '../../lib/store';
import {
  BOOKING_STATUS_LABELS,
  DAY_SHORT_ES,
  formatCurrency,
  formatTimeES,
  isSameDay,
  toDateInputValue,
} from '../../lib/time';
import { SessionState, TenantDatabaseSlice } from '../../types/domain';

interface AdminDashboardProps {
  slice: TenantDatabaseSlice;
  session: SessionState;
}

export function AdminDashboard({ slice, session }: AdminDashboardProps) {
  const usage = getTenantUsage(slice.tenant.id);

  const visibleBookings = useMemo(() => {
    if (session.role === 'owner' || session.branchIds.length === 0) {
      return slice.bookings;
    }
    return slice.bookings.filter((b) => session.branchIds.includes(b.branchId));
  }, [slice.bookings, session]);

  const todayBookings = useMemo(() => {
    const today = new Date();
    return visibleBookings
      .filter((b) => isSameDay(b.inicio, today))
      .sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime());
  }, [visibleBookings]);

  const pendingCount = visibleBookings.filter((b) => b.estado === 'pendiente').length;
  const confirmedRevenue = visibleBookings
    .filter((b) => b.estado === 'confirmada' || b.estado === 'completada')
    .reduce((acc, b) => acc + b.monto, 0);

  const chartData = useMemo(() => {
    const days: Array<{ name: string; reservas: number; dateKey: string }> = [];
    for (let i = -5; i <= 1; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const key = toDateInputValue(d);
      const count = visibleBookings.filter(
        (b) => toDateInputValue(new Date(b.inicio)) === key && b.estado !== 'cancelada'
      ).length;
      days.push({
        name: `${DAY_SHORT_ES[d.getDay()]} ${d.getDate()}`,
        reservas: count,
        dateKey: key,
      });
    }
    return days;
  }, [visibleBookings]);

  const onboardingSteps = [
    {
      label: 'Personalizar branding y colores',
      done: Boolean(slice.branding.textoBienvenida !== 'Reserva tu cita' || slice.branding.logoUrl),
      path: '/admin/settings',
    },
    {
      label: 'Crear el primer servicio',
      done: slice.services.length > 0,
      path: '/admin/services',
    },
    {
      label: 'Agregar un recurso o profesional',
      done: slice.resources.length > 0,
      path: '/admin/resources',
    },
    {
      label: 'Configurar horarios semanales',
      done: slice.availabilityRules.some((r) => r.activo),
      path: '/admin/availability',
    },
  ];
  const completedOnboarding = onboardingSteps.filter((s) => s.done).length;
  const showOnboarding =
    !slice.tenant.onboardingCompletado && completedOnboarding < onboardingSteps.length;

  return (
    <AdminLayout
      slice={slice}
      session={session}
      currentPath="/admin"
      title="Resumen operativo"
      subtitle={`Agenda y consumo del plan en zona horaria ${slice.tenant.zonaHoraria}.`}
      actions={
        <button
          type="button"
          onClick={() => sweepExpiredHolds(slice.tenant.id)}
          className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:bg-white/5 transition-colors whitespace-nowrap"
        >
          Liberar retenciones vencidas
        </button>
      }
    >
      {/* Non-blocking Onboarding Wizard */}
      {showOnboarding && (
        <section className="mb-6 rounded-xl border border-white/[0.12] bg-[#111827] p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Puesta en marcha rápida ({completedOnboarding}/{onboardingSteps.length})
              </h2>
              <p className="mt-1 text-xs text-[#94A3B8]">
                Puedes operar desde ya y completar estos pasos en cualquier orden.
              </p>
            </div>
            <button
              type="button"
              aria-label="Ocultar asistente"
              onClick={() =>
                updateTenantCurrencyAndPlan(slice.tenant.id, {
                  onboardingCompletado: true,
                })
              }
              className="p-1 text-[#64748B] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {onboardingSteps.map((step) => (
              <button
                key={step.label}
                type="button"
                onClick={() => navigateTo(step.path, { tenantSlug: slice.tenant.slug })}
                className="flex items-center gap-2.5 rounded-lg border border-white/[0.08] bg-[#0B0F17] px-3.5 py-2.5 text-left text-xs hover:border-white/25 transition-colors"
              >
                {step.done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-[#64748B]" />
                )}
                <span className={step.done ? 'text-[#94A3B8] line-through' : 'text-white'}>
                  {step.label}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 rounded-xl border border-white/[0.08] bg-[#111827] divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08] mb-6">
        <div className="p-5">
          <p className="text-xs text-[#94A3B8]">Reservas de hoy</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {todayBookings.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#94A3B8]">Pendientes de pago</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-amber-400 tabular-nums">
            {pendingCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#94A3B8]">Ingresos confirmados</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {formatCurrency(confirmedRevenue, slice.tenant.moneda)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#94A3B8]">Plan actual</p>
          <p className="mt-2 font-display text-xl font-semibold text-white capitalize">
            {slice.tenant.plan}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 7-Day Booking Volume Chart */}
        <section className="lg:col-span-7 rounded-xl border border-white/[0.08] bg-[#111827] p-5">
          <h2 className="font-display text-base font-semibold text-white">
            Volumen de reservas (últimos 7 días)
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Excluye reservas canceladas o expiradas.
          </p>
          <div className="mt-5 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{
                    backgroundColor: '#0B0F17',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: 8,
                    fontSize: 12,
                    color: '#F1F5F9',
                  }}
                />
                <Bar
                  dataKey="reservas"
                  name="Reservas"
                  fill={slice.branding.colorPrimario || '#3B82F6'}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Plan Quotas */}
        <section className="lg:col-span-5 rounded-xl border border-white/[0.08] bg-[#111827] p-5 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Uso del plan {usage?.plan.nombre}
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Límites activos aplicados automáticamente.
            </p>

            {usage && (
              <div className="mt-5 space-y-4">
                {[
                  {
                    label: 'Sucursales',
                    current: usage.branchesCount,
                    max: usage.plan.maxBranches,
                  },
                  {
                    label: 'Recursos',
                    current: usage.resourcesCount,
                    max: usage.plan.maxResources,
                  },
                  {
                    label: 'Reservas este mes',
                    current: usage.bookingsThisMonth,
                    max: usage.plan.maxBookingsMes,
                  },
                ].map((metric) => {
                  const pct =
                    metric.max === null
                      ? 12
                      : Math.min(100, Math.round((metric.current / metric.max) * 100));
                  return (
                    <div key={metric.label}>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-[#CBD5E1]">{metric.label}</span>
                        <span className="font-mono text-[#94A3B8] tabular-nums">
                          {metric.current} / {formatLimit(metric.max)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor:
                              pct >= 90 ? '#F59E0B' : 'var(--tenant-primary)',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {session.role === 'owner' && (
            <button
              type="button"
              onClick={() =>
                navigateTo('/admin/settings', {
                  tenantSlug: slice.tenant.slug,
                  query: { tab: 'billing' },
                })
              }
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium tenant-text-primary hover:underline w-fit"
            >
              Administrar suscripción y renovación
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </section>
      </div>

      {/* Today's Agenda Table */}
      <section className="mt-6 rounded-xl border border-white/[0.08] bg-[#111827] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4">
          <h2 className="font-display text-base font-semibold text-white">
            Agenda de hoy
          </h2>
          <button
            type="button"
            onClick={() =>
              navigateTo('/admin/bookings', { tenantSlug: slice.tenant.slug })
            }
            className="text-xs font-medium tenant-text-primary hover:underline"
          >
            Ver todas las reservas
          </button>
        </div>

        {todayBookings.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#94A3B8]">
            No hay citas programadas para hoy en tus sucursales asignadas.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-white/[0.08] text-xs text-[#64748B]">
                <tr>
                  <th className="py-3 px-5 text-left font-medium">Hora</th>
                  <th className="py-3 px-4 text-left font-medium">Cliente</th>
                  <th className="py-3 px-4 text-left font-medium">Servicio</th>
                  <th className="py-3 px-4 text-left font-medium">Recurso</th>
                  <th className="py-3 px-4 text-left font-medium">Estado</th>
                  <th className="py-3 px-5 text-right font-medium">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {todayBookings.map((bk) => {
                  const cus = slice.customers.find((c) => c.id === bk.customerId);
                  const srv = slice.services.find((s) => s.id === bk.serviceId);
                  const res = slice.resources.find((r) => r.id === bk.resourceId);
                  return (
                    <tr key={bk.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-5 font-mono text-xs text-white tabular-nums whitespace-nowrap">
                        {formatTimeES(bk.inicio)} – {formatTimeES(bk.fin)}
                      </td>
                      <td className="py-3 px-4 text-white whitespace-nowrap">
                        {cus?.nombre ?? 'Cliente'}
                      </td>
                      <td className="py-3 px-4 text-[#CBD5E1] whitespace-nowrap">
                        {srv?.nombre ?? '—'}
                      </td>
                      <td className="py-3 px-4 text-[#94A3B8] whitespace-nowrap">
                        {res?.nombre ?? '—'}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span
                          className={
                            bk.estado === 'confirmada'
                              ? 'text-emerald-400'
                              : bk.estado === 'pendiente'
                                ? 'text-amber-400'
                                : bk.estado === 'cancelada'
                                  ? 'text-red-400'
                                  : 'text-[#94A3B8]'
                          }
                        >
                          {BOOKING_STATUS_LABELS[bk.estado]}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right font-mono text-xs text-white tabular-nums whitespace-nowrap">
                        {formatCurrency(bk.monto, bk.moneda)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminLayout>
  );
}
