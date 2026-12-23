import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  MapPin,
} from 'lucide-react';
import { BrandAvatar, SafeCoverImage } from '../components/BrandAvatar';
import { QrCodeSvg } from '../components/QrCodeSvg';
import { getPaymentAdapter, PaymentInitResponse } from '../lib/payments';
import { navigateTo } from '../lib/router';
import {
  confirmBookingPayment,
  createBookingAtomic,
  queryAvailableSlots,
} from '../lib/store';
import {
  RESOURCE_TYPE_LABELS,
  formatCountdown,
  formatCurrency,
  formatDateES,
  formatTimeES,
  toDateInputValue,
} from '../lib/time';
import { customerSchema } from '../lib/validation';
import { Booking, TenantDatabaseSlice } from '../types/domain';

interface PublicBookingPageProps {
  slice: TenantDatabaseSlice;
}

type Step = 1 | 2 | 3 | 4 | 5;

const STEP_LABELS: Array<{ num: Step; label: string }> = [
  { num: 1, label: 'Servicio' },
  { num: 2, label: 'Sucursal y recurso' },
  { num: 3, label: 'Fecha y hora' },
  { num: 4, label: 'Tus datos' },
  { num: 5, label: 'Confirmación' },
];

export function PublicBookingPage({ slice }: PublicBookingPageProps) {
  const activeBranches = useMemo(
    () => slice.branches.filter((b) => b.activa),
    [slice.branches]
  );
  const activeServices = useMemo(
    () => slice.services.filter((s) => s.activo),
    [slice.services]
  );

  const [step, setStep] = useState<Step>(1);
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [serviceId, setServiceId] = useState<string>('');
  const [branchId, setBranchId] = useState<string>(activeBranches[0]?.id ?? '');
  const [resourceId, setResourceId] = useState<string>('');
  const [dateStr, setDateStr] = useState<string>(() => toDateInputValue(new Date()));
  const [selectedSlotIso, setSelectedSlotIso] = useState<string>('');

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [notes, setNotes] = useState('');

  const [formError, setFormError] = useState<string | null>(null);
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);
  const [selectedGateway, setSelectedGateway] = useState<'transfermovil' | 'enzona'>(
    slice.integrations.pasarelaActiva === 'enzona' ? 'enzona' : 'transfermovil'
  );
  const [paymentSession, setPaymentSession] = useState<PaymentInitResponse | null>(null);
  const [paying, setPaying] = useState(false);
  const [paySecondsLeft, setPaySecondsLeft] = useState<number>(0);
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    if (!createdBooking || createdBooking.estado !== 'pendiente') return;
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [createdBooking]);

  const filteredServices = useMemo(() => {
    if (branchFilter === 'all') return activeServices;
    return activeServices.filter(
      (s) => s.branchId === null || s.branchId === branchFilter
    );
  }, [activeServices, branchFilter]);

  const selectedService = activeServices.find((s) => s.id === serviceId) ?? null;

  const eligibleBranches = useMemo(() => {
    if (!selectedService || selectedService.branchId === null) return activeBranches;
    return activeBranches.filter((b) => b.id === selectedService.branchId);
  }, [activeBranches, selectedService]);

  const eligibleResources = useMemo(() => {
    return slice.resources.filter(
      (r) => r.activo && r.branchId === branchId
    );
  }, [slice.resources, branchId]);

  const selectedBranch = activeBranches.find((b) => b.id === branchId) ?? null;
  const selectedResource = slice.resources.find((r) => r.id === resourceId) ?? null;

  const availableSlots = useMemo(() => {
    if (!selectedService || !resourceId || !dateStr) return [];
    return queryAvailableSlots({
      tenantId: slice.tenant.id,
      resourceId,
      serviceId: selectedService.id,
      dateStr,
    });
  }, [slice.tenant.id, slice.bookings, slice.availabilityRules, selectedService, resourceId, dateStr]);

  const selectedSlot = availableSlots.find((s) => s.inicio === selectedSlotIso) ?? null;

  const maxDateInput = useMemo(() => {
    const d = new Date(Date.now() + slice.rules.ventanaReservaDias * 86_400_000);
    return toDateInputValue(d);
  }, [slice.rules.ventanaReservaDias]);

  const minDateInput = useMemo(() => toDateInputValue(new Date()), []);

  const handleSelectService = (id: string) => {
    setServiceId(id);
    setFormError(null);
    const srv = activeServices.find((s) => s.id === id);
    const nextBranches =
      srv && srv.branchId
        ? activeBranches.filter((b) => b.id === srv.branchId)
        : activeBranches;
    const nextBranchId = nextBranches[0]?.id ?? '';
    setBranchId(nextBranchId);
    const branchResources = slice.resources.filter(
      (r) => r.activo && r.branchId === nextBranchId
    );
    setResourceId(branchResources[0]?.id ?? '');
    setSelectedSlotIso('');
    setStep(2);
  };

  const handleBranchChange = (nextId: string) => {
    setBranchId(nextId);
    const res = slice.resources.filter((r) => r.activo && r.branchId === nextId);
    setResourceId(res[0]?.id ?? '');
    setSelectedSlotIso('');
  };

  const handleAdvanceToConfirm = () => {
    setFormError(null);
    const parsed = customerSchema.safeParse({
      nombre: customerName,
      telefono: customerPhone,
      email: customerEmail,
      notas: notes,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Revisa tus datos.');
      return;
    }
    setStep(5);
  };

  const handleCreateBooking = async () => {
    setFormError(null);
    if (!selectedService || !selectedBranch || !selectedResource || !selectedSlotIso) {
      setFormError('Completa todos los pasos antes de confirmar.');
      return;
    }

    const res = createBookingAtomic({
      tenantId: slice.tenant.id,
      branchId: selectedBranch.id,
      serviceId: selectedService.id,
      resourceId: selectedResource.id,
      inicioIso: selectedSlotIso,
      customer: {
        nombre: customerName,
        telefono: customerPhone,
        email: customerEmail,
        notas: notes,
      },
      metodoPago: slice.rules.requierePago ? selectedGateway : 'presencial',
    });

    if (!res.ok) {
      setFormError(res.error);
      if (res.error.includes('disponible')) {
        setSelectedSlotIso('');
        setStep(3);
      }
      return;
    }

    setCreatedBooking(res.booking);

    if (slice.rules.requierePago && slice.integrations.pasarelaActiva !== 'ninguna') {
      const adapter = getPaymentAdapter(selectedGateway);
      const init = await adapter.initiatePayment({
        bookingId: res.booking.id,
        tenantId: slice.tenant.id,
        amount: res.booking.monto,
        currency: res.booking.moneda,
        description: `${selectedService.nombre} — ${slice.branding.nombreComercial}`,
        customerPhone,
        settings: slice.integrations,
      });
      setPaymentSession(init);
    }
  };

  const handleSimulateGatewayPayment = async (gatewayOverride?: 'transfermovil' | 'enzona') => {
    if (!createdBooking) return;
    const gw = gatewayOverride ?? selectedGateway;
    setSelectedGateway(gw);
    setFormError(null);
    setPaying(true);

    let session = paymentSession;
    if (!session || session.gateway !== gw) {
      const adapter = getPaymentAdapter(gw);
      session = await adapter.initiatePayment({
        bookingId: createdBooking.id,
        tenantId: slice.tenant.id,
        amount: createdBooking.monto,
        currency: createdBooking.moneda,
        description: `${selectedService?.nombre ?? 'Reserva'} — ${slice.branding.nombreComercial}`,
        customerPhone,
        settings: slice.integrations,
      });
      setPaymentSession(session);
    }

    if (slice.integrations.mockPayment) {
      setPaySecondsLeft(3);
      const tick = window.setInterval(() => {
        setPaySecondsLeft((prev) => (prev > 1 ? prev - 1 : 0));
      }, 1000);

      window.setTimeout(async () => {
        window.clearInterval(tick);
        const adapter = getPaymentAdapter(gw);
        const verification = await adapter.verifyPayment(session!.reference, true);
        if (verification.status === 'paid') {
          const confirmRes = confirmBookingPayment(
            slice.tenant.id,
            createdBooking.id,
            verification.reference,
            gw
          );
          if (confirmRes.ok) {
            setCreatedBooking(confirmRes.booking);
          } else {
            setFormError(confirmRes.error);
          }
        }
        setPaying(false);
        setPaySecondsLeft(0);
      }, 3000);
    } else {
      setPaying(false);
    }
  };

  const canChooseGateway = slice.integrations.pasarelaActiva === 'ambas';

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F1F5F9]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0F17]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-8 px-6">
          <button
            type="button"
            onClick={() => navigateTo('/', { tenantSlug: slice.tenant.slug })}
            className="inline-flex items-center gap-2.5 min-w-0 shrink-0"
          >
            <BrandAvatar
              name={slice.branding.nombreComercial}
              logoUrl={slice.branding.logoUrl}
              size="sm"
            />
            <span className="font-display text-base font-bold text-white truncate max-w-[200px] whitespace-nowrap">
              {slice.branding.nombreComercial}
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm text-[#94A3B8]">
            <button
              type="button"
              onClick={() => {
                setCreatedBooking(null);
                setPaymentSession(null);
                setStep(1);
              }}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Reservar
            </button>
            <button
              type="button"
              onClick={() => navigateTo('/', { tenantSlug: null, preserveTenant: false })}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Plataforma
            </button>
          </nav>

          <button
            type="button"
            onClick={() => navigateTo('/admin', { tenantSlug: slice.tenant.slug })}
            className="rounded-lg border border-white/15 px-3.5 py-1.5 text-xs font-medium text-[#E2E8F0] hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
          >
            Panel admin
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8 sm:py-10">
        {/* Compact Brand Hero */}
        {!createdBooking && (
          <div className="mb-8 rounded-xl border border-white/[0.08] bg-[#111827] overflow-hidden grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-8 p-6 sm:p-8 flex flex-col justify-center">
              <p className="text-xs text-[#94A3B8]">
                {slice.tenant.categoria ?? 'Reservas en línea'}
                <span className="mx-2" aria-hidden="true">·</span>
                {activeBranches.length} {activeBranches.length === 1 ? 'sucursal' : 'sucursales'}
                <span className="mx-2" aria-hidden="true">·</span>
                {slice.tenant.moneda}
              </p>
              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-white">
                {slice.branding.nombreComercial}
              </h1>
              <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed max-w-xl">
                {slice.branding.textoBienvenida}
              </p>
            </div>
            <div className="md:col-span-4 relative min-h-[150px] bg-[#161F30]">
              <SafeCoverImage
                src={slice.tenant.coverImageUrl}
                alt={slice.branding.nombreComercial}
                fallbackTitle={slice.branding.nombreComercial}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        )}

        {/* Stepper */}
        {!createdBooking && (
          <ol className="mb-8 grid grid-cols-5 gap-2 border-b border-white/[0.08] pb-4">
            {STEP_LABELS.map((item) => {
              const active = step === item.num;
              const done = step > item.num;
              return (
                <li key={item.num}>
                  <button
                    type="button"
                    disabled={!done && item.num !== step}
                    onClick={() => done && setStep(item.num)}
                    className={`w-full text-left transition-colors ${
                      active
                        ? 'text-white'
                        : done
                          ? 'text-[#94A3B8] hover:text-white cursor-pointer'
                          : 'text-[#475569] cursor-default'
                    }`}
                  >
                    <span
                      className={`block h-0.5 w-full mb-2.5 rounded-full ${
                        active || done ? '' : 'bg-white/10'
                      }`}
                      style={
                        active || done
                          ? { backgroundColor: 'var(--tenant-primary)' }
                          : undefined
                      }
                    />
                    <span className="text-xs font-medium block truncate">
                      <span className="font-mono mr-1.5">{item.num}.</span>
                      <span className="hidden sm:inline">{item.label}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}

        {formError && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-200"
          >
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-red-400" />
            <span>{formError}</span>
          </div>
        )}

        {/* Empty tenant fallback */}
        {activeServices.length === 0 ? (
          <div className="rounded-xl border border-white/[0.08] bg-[#111827] p-10 text-center">
            <h2 className="font-display text-xl font-semibold text-white">
              Agenda en preparación
            </h2>
            <p className="mt-2 text-sm text-[#94A3B8] max-w-md mx-auto">
              Este negocio aún está configurando sus servicios y horarios disponibles. Si eres administrador, entra al panel para crear el primer servicio.
            </p>
            <button
              type="button"
              onClick={() => navigateTo('/admin', { tenantSlug: slice.tenant.slug })}
              className="tenant-btn-primary mt-6 rounded-lg px-5 py-2.5 text-sm font-semibold"
            >
              Configurar desde el panel
            </button>
          </div>
        ) : createdBooking ? (
          /* Booking Created / Payment / Confirmed Screen */
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="rounded-xl border border-white/[0.08] bg-[#111827] p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#94A3B8] font-mono">
                    Reserva #{createdBooking.id.toUpperCase()}
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-white">
                    {createdBooking.estado === 'confirmada'
                      ? 'Reserva confirmada'
                      : 'Franja retenida temporalmente'}
                  </h2>
                </div>
                {createdBooking.estado === 'confirmada' ? (
                  <CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-400" />
                ) : (
                  <Clock className="h-7 w-7 shrink-0 text-amber-400" />
                )}
              </div>

              <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-b border-white/[0.08] py-5 text-sm">
                <div>
                  <dt className="text-xs text-[#64748B]">Servicio</dt>
                  <dd className="mt-1 font-medium text-white">{selectedService?.nombre}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">Sucursal y recurso</dt>
                  <dd className="mt-1 font-medium text-white">
                    {selectedBranch?.nombre} · {selectedResource?.nombre}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">Fecha y hora</dt>
                  <dd className="mt-1 font-mono text-white tabular-nums">
                    {formatDateES(createdBooking.inicio)} · {formatTimeES(createdBooking.inicio)}–{formatTimeES(createdBooking.fin)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">Importe total</dt>
                  <dd className="mt-1 font-mono font-semibold text-white tabular-nums">
                    {formatCurrency(createdBooking.monto, createdBooking.moneda)}
                  </dd>
                </div>
                {createdBooking.pagoRef && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-[#64748B]">Referencia de pago</dt>
                    <dd className="mt-1 font-mono text-emerald-400">{createdBooking.pagoRef}</dd>
                  </div>
                )}
              </dl>

              {createdBooking.estado === 'pendiente' && (
                <div className="mt-6 space-y-5">
                  <div className="flex items-center justify-between gap-4 rounded-lg bg-amber-500/10 border border-amber-500/20 px-4 py-3 text-sm">
                    <span className="text-amber-200">
                      Tu franja se libera automáticamente si expira el tiempo de retención.
                    </span>
                    <span className="font-mono font-semibold text-amber-300 tabular-nums shrink-0">
                      {formatCountdown(createdBooking.holdExpira, nowMs)}
                    </span>
                  </div>

                  {slice.rules.requierePago && slice.integrations.pasarelaActiva !== 'ninguna' && (
                    <div className="space-y-4">
                      {canChooseGateway && (
                        <div className="flex items-center gap-2 p-1 rounded-lg bg-[#0B0F17] border border-white/[0.08] w-fit">
                          <button
                            type="button"
                            onClick={() => setSelectedGateway('transfermovil')}
                            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                              selectedGateway === 'transfermovil'
                                ? 'bg-white/10 text-white'
                                : 'text-[#94A3B8] hover:text-white'
                            }`}
                          >
                            Transfermóvil
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedGateway('enzona')}
                            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                              selectedGateway === 'enzona'
                                ? 'bg-white/10 text-white'
                                : 'text-[#94A3B8] hover:text-white'
                            }`}
                          >
                            Enzona
                          </button>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row items-center gap-6 rounded-xl border border-white/[0.08] bg-[#0B0F17] p-5">
                        {paymentSession && (
                          <QrCodeSvg
                            payload={paymentSession.qrPayload}
                            size={140}
                            label={`QR ${selectedGateway}`}
                          />
                        )}
                        <div className="flex-1 space-y-3 text-sm">
                          <p className="font-semibold text-white">
                            {selectedGateway === 'enzona'
                              ? 'Pago en línea con Enzona'
                              : 'Bulevar MiTransfer — Transfermóvil'}
                          </p>
                          <p className="text-xs text-[#94A3B8] leading-relaxed">
                            {paymentSession?.instructions ??
                              'Haz clic para confirmar el pago mediante la pasarela seleccionada.'}
                          </p>
                          {paymentSession && (
                            <p className="text-xs text-[#CBD5E1] font-mono">
                              Ref: {paymentSession.reference}
                            </p>
                          )}
                          <button
                            type="button"
                            disabled={paying}
                            onClick={() => handleSimulateGatewayPayment(selectedGateway)}
                            className="tenant-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold"
                          >
                            {paying ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Verificando pago ({paySecondsLeft}s)...
                              </>
                            ) : (
                              <>
                                <CreditCard className="h-4 w-4" />
                                {slice.integrations.mockPayment
                                  ? `Simular pago con ${selectedGateway === 'enzona' ? 'Enzona' : 'Transfermóvil'}`
                                  : 'Verificar pago'}
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    navigateTo(`/gestionar/${createdBooking.id}`, {
                      tenantSlug: slice.tenant.slug,
                    })
                  }
                  className="rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/5 transition-colors"
                >
                  Gestionar o cancelar reserva
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreatedBooking(null);
                    setPaymentSession(null);
                    setSelectedSlotIso('');
                    setStep(1);
                  }}
                  className="text-sm text-[#94A3B8] hover:text-white px-2 py-2 transition-colors"
                >
                  Hacer otra reserva
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Booking Wizard Steps */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8">
              {/* STEP 1: SERVICE */}
              {step === 1 && (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h2 className="font-display text-xl font-semibold text-white">
                      Elige el servicio
                    </h2>
                    {activeBranches.length > 1 && (
                      <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111827] border border-white/[0.08] overflow-x-auto">
                        <button
                          type="button"
                          onClick={() => setBranchFilter('all')}
                          className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                            branchFilter === 'all'
                              ? 'bg-white/10 text-white'
                              : 'text-[#94A3B8] hover:text-white'
                          }`}
                        >
                          Todas las sedes
                        </button>
                        {activeBranches.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setBranchFilter(b.id)}
                            className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                              branchFilter === b.id
                                ? 'bg-white/10 text-white'
                                : 'text-[#94A3B8] hover:text-white'
                            }`}
                          >
                            {b.nombre}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="divide-y divide-white/[0.08] rounded-xl border border-white/[0.08] bg-[#111827]">
                    {filteredServices.map((srv) => {
                      const scopeLabel = srv.branchId
                        ? activeBranches.find((b) => b.id === srv.branchId)?.nombre ?? 'Sucursal'
                        : 'Todas las sucursales';
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => handleSelectService(srv.id)}
                          className="w-full p-5 text-left hover:bg-white/[0.03] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="min-w-0">
                            <p className="font-display text-base font-semibold text-white">
                              {srv.nombre}
                            </p>
                            {srv.descripcion && (
                              <p className="mt-1 text-sm text-[#94A3B8] leading-relaxed">
                                {srv.descripcion}
                              </p>
                            )}
                            <p className="mt-2 text-xs text-[#64748B] tabular-nums">
                              {srv.duracionMin} min
                              <span className="mx-2" aria-hidden="true">·</span>
                              {scopeLabel}
                            </p>
                          </div>
                          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                            <span className="font-mono text-base font-semibold text-white tabular-nums">
                              {formatCurrency(srv.precio, srv.moneda)}
                            </span>
                            <span className="text-xs font-medium tenant-text-primary inline-flex items-center gap-1">
                              Seleccionar
                              <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 2: BRANCH & RESOURCE */}
              {step === 2 && (
                <div className="space-y-6 rounded-xl border border-white/[0.08] bg-[#111827] p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-semibold text-white">
                      Sucursal y recurso
                    </h2>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex items-center gap-1 text-xs text-[#94A3B8] hover:text-white"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Cambiar servicio
                    </button>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-[#CBD5E1] mb-2.5">
                      Selecciona sucursal
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {eligibleBranches.map((b) => {
                        const selected = b.id === branchId;
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => handleBranchChange(b.id)}
                            className={`rounded-lg border p-4 text-left transition-colors ${
                              selected
                                ? 'tenant-border-active tenant-surface-soft'
                                : 'border-white/10 bg-[#0B0F17] hover:border-white/25'
                            }`}
                          >
                            <p className="text-sm font-semibold text-white">{b.nombre}</p>
                            <p className="mt-1 text-xs text-[#94A3B8] flex items-center gap-1.5">
                              <MapPin className="h-3 w-3 shrink-0" />
                              <span className="truncate">{b.direccion}</span>
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-[#CBD5E1] mb-2.5">
                      Selecciona profesional, mesa o sala
                    </p>
                    {eligibleResources.length === 0 ? (
                      <p className="text-sm text-amber-300">
                        No hay recursos activos asignados a esta sucursal.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {eligibleResources.map((r) => {
                          const selected = r.id === resourceId;
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => {
                                setResourceId(r.id);
                                setSelectedSlotIso('');
                              }}
                              className={`rounded-lg border p-4 text-left transition-colors ${
                                selected
                                  ? 'tenant-border-active tenant-surface-soft'
                                  : 'border-white/10 bg-[#0B0F17] hover:border-white/25'
                              }`}
                            >
                              <p className="text-sm font-semibold text-white">{r.nombre}</p>
                              <p className="mt-1 text-xs text-[#94A3B8] tabular-nums">
                                {RESOURCE_TYPE_LABELS[r.tipo] ?? r.tipo}
                                <span className="mx-2" aria-hidden="true">·</span>
                                Capacidad: {r.capacidad}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      disabled={!branchId || !resourceId}
                      onClick={() => setStep(3)}
                      className="tenant-btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold"
                    >
                      Elegir fecha y hora
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: DATE & TIME SLOT */}
              {step === 3 && (
                <div className="space-y-6 rounded-xl border border-white/[0.08] bg-[#111827] p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-semibold text-white">
                      Fecha y franja horaria
                    </h2>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex items-center gap-1 text-xs text-[#94A3B8] hover:text-white"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Atrás
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                    <div>
                      <label htmlFor="booking-date" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                        Selecciona el día
                      </label>
                      <input
                        id="booking-date"
                        type="date"
                        value={dateStr}
                        min={minDateInput}
                        max={maxDateInput}
                        onChange={(e) => {
                          setDateStr(e.target.value);
                          setSelectedSlotIso('');
                        }}
                        className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm font-mono text-white focus:border-[var(--tenant-primary)] focus:outline-none"
                      />
                    </div>
                    <p className="text-xs text-[#64748B]">
                      Ventana máxima: {slice.rules.ventanaReservaDias} días · Buffer entre citas: {slice.rules.bufferMin} min
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-[#CBD5E1] mb-3">
                      Horarios disponibles (América/La Habana)
                    </p>
                    {availableSlots.length === 0 ? (
                      <div className="rounded-lg border border-white/[0.08] bg-[#0B0F17] p-6 text-center text-sm text-[#94A3B8]">
                        No hay horario configurado para este día. Prueba otra fecha.
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                        {availableSlots.map((slot) => {
                          const active = selectedSlotIso === slot.inicio;
                          return (
                            <button
                              key={slot.inicio}
                              type="button"
                              disabled={!slot.disponible}
                              onClick={() => setSelectedSlotIso(slot.inicio)}
                              title={
                                !slot.disponible
                                  ? slot.motivo === 'ocupado'
                                    ? 'Franja ocupada'
                                    : 'No disponible'
                                  : `Reservar de ${slot.label} a ${slot.endLabel}`
                              }
                              className={`rounded-lg border px-2.5 py-2.5 text-center font-mono text-sm tabular-nums transition-colors ${
                                active
                                  ? 'text-white font-semibold'
                                  : slot.disponible
                                    ? 'border-white/10 bg-[#0B0F17] text-white hover:border-white/30'
                                    : 'border-white/[0.04] bg-[#0B0F17]/40 text-[#475569] line-through cursor-not-allowed'
                              }`}
                              style={
                                active
                                  ? {
                                      backgroundColor: 'var(--tenant-primary)',
                                      borderColor: 'var(--tenant-primary)',
                                    }
                                  : undefined
                              }
                            >
                              {slot.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      disabled={!selectedSlotIso}
                      onClick={() => setStep(4)}
                      className="tenant-btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold"
                    >
                      Continuar a tus datos
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 4: CUSTOMER DETAILS */}
              {step === 4 && (
                <div className="space-y-5 rounded-xl border border-white/[0.08] bg-[#111827] p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-semibold text-white">
                      Tus datos de contacto
                    </h2>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="inline-flex items-center gap-1 text-xs text-[#94A3B8] hover:text-white"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Cambiar horario
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label htmlFor="cus-name" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                        Nombre y apellidos
                      </label>
                      <input
                        id="cus-name"
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Ej. Luis Miguel González"
                        className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:border-[var(--tenant-primary)] focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="cus-phone" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                          Teléfono cubano
                        </label>
                        <input
                          id="cus-phone"
                          type="tel"
                          required
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="+53 52345678"
                          className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm font-mono text-white placeholder-[#64748B] focus:border-[var(--tenant-primary)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="cus-email" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                          Correo electrónico
                        </label>
                        <input
                          id="cus-email"
                          type="email"
                          required
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          placeholder="cliente@correo.cu"
                          className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:border-[var(--tenant-primary)] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="cus-notes" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                        Notas o preferencia (opcional)
                      </label>
                      <textarea
                        id="cus-notes"
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Ej. Prefiero mesa junto a la baranda"
                        className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:border-[var(--tenant-primary)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={handleAdvanceToConfirm}
                      className="tenant-btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold"
                    >
                      Revisar reserva
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 5: REVIEW & CONFIRM */}
              {step === 5 && (
                <div className="space-y-6 rounded-xl border border-white/[0.08] bg-[#111827] p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-semibold text-white">
                      Revisa y confirma tu reserva
                    </h2>
                    <button
                      type="button"
                      onClick={() => setStep(4)}
                      className="inline-flex items-center gap-1 text-xs text-[#94A3B8] hover:text-white"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Editar datos
                    </button>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-t border-b border-white/[0.08] py-5">
                    <div>
                      <dt className="text-xs text-[#64748B]">Cliente</dt>
                      <dd className="mt-1 font-medium text-white">{customerName}</dd>
                      <dd className="text-xs text-[#94A3B8] font-mono">{customerPhone} · {customerEmail}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#64748B]">Fecha y hora</dt>
                      <dd className="mt-1 font-mono text-white tabular-nums">
                        {selectedSlot && `${formatDateES(selectedSlot.inicio)} · ${selectedSlot.label}–${selectedSlot.endLabel}`}
                      </dd>
                    </div>
                  </dl>

                  {slice.rules.requierePago && slice.integrations.pasarelaActiva !== 'ninguna' && (
                    <div className="space-y-3">
                      <p className="text-xs font-medium text-[#CBD5E1]">
                        Método de pago para confirmar la cita
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(slice.integrations.pasarelaActiva === 'transfermovil' ||
                          slice.integrations.pasarelaActiva === 'ambas') && (
                          <button
                            type="button"
                            onClick={() => setSelectedGateway('transfermovil')}
                            className={`rounded-lg border p-3.5 text-left transition-colors ${
                              selectedGateway === 'transfermovil'
                                ? 'tenant-border-active tenant-surface-soft'
                                : 'border-white/10 bg-[#0B0F17] hover:border-white/25'
                            }`}
                          >
                            <p className="text-sm font-semibold text-white">Transfermóvil</p>
                            <p className="mt-0.5 text-xs text-[#94A3B8]">
                              QR Bulevar MiTransfer
                            </p>
                          </button>
                        )}
                        {(slice.integrations.pasarelaActiva === 'enzona' ||
                          slice.integrations.pasarelaActiva === 'ambas') && (
                          <button
                            type="button"
                            onClick={() => setSelectedGateway('enzona')}
                            className={`rounded-lg border p-3.5 text-left transition-colors ${
                              selectedGateway === 'enzona'
                                ? 'tenant-border-active tenant-surface-soft'
                                : 'border-white/10 bg-[#0B0F17] hover:border-white/25'
                            }`}
                          >
                            <p className="text-sm font-semibold text-white">Enzona</p>
                            <p className="mt-0.5 text-xs text-[#94A3B8]">
                              Pago en línea CUP / USD
                            </p>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-[#64748B]">
                    Al confirmar se retendrá tu franja por {slice.rules.holdMinutos} minutos. Cancelación gratuita hasta {slice.rules.cancelacionHoras} horas antes de la cita.
                  </p>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleCreateBooking}
                      className="tenant-btn-primary inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold"
                    >
                      Confirmar y retener franja
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Live Booking Summary Sidebar */}
            <aside className="lg:col-span-4 rounded-xl border border-white/[0.08] bg-[#111827] p-5 space-y-4 lg:sticky lg:top-24">
              <h3 className="font-display text-sm font-semibold text-white">
                Resumen de tu reserva
              </h3>
              <dl className="space-y-3 text-xs border-t border-white/[0.08] pt-4">
                <div>
                  <dt className="text-[#64748B]">Servicio</dt>
                  <dd className="mt-0.5 text-sm font-medium text-white">
                    {selectedService?.nombre ?? 'Por seleccionar'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Sucursal</dt>
                  <dd className="mt-0.5 text-sm text-[#E2E8F0]">
                    {selectedBranch?.nombre ?? 'Por seleccionar'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Recurso</dt>
                  <dd className="mt-0.5 text-sm text-[#E2E8F0]">
                    {selectedResource?.nombre ?? 'Por seleccionar'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Fecha y hora</dt>
                  <dd className="mt-0.5 font-mono text-sm text-[#E2E8F0] tabular-nums">
                    {selectedSlot
                      ? `${formatDateES(selectedSlot.inicio)} · ${selectedSlot.label}`
                      : 'Por seleccionar'}
                  </dd>
                </div>
              </dl>

              <div className="border-t border-white/[0.08] pt-4 flex items-baseline justify-between">
                <span className="text-xs text-[#94A3B8]">Total estimado</span>
                <span className="font-mono text-lg font-semibold text-white tabular-nums">
                  {selectedService
                    ? formatCurrency(selectedService.precio, selectedService.moneda)
                    : '—'}
                </span>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
