import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  XCircle,
} from 'lucide-react';
import { BrandAvatar } from '../components/BrandAvatar';
import { QrCodeSvg } from '../components/QrCodeSvg';
import { getPaymentAdapter, PaymentInitResponse } from '../lib/payments';
import { navigateTo } from '../lib/router';
import {
  cancelBookingByCustomer,
  confirmBookingPayment,
} from '../lib/store';
import {
  BOOKING_STATUS_LABELS,
  formatCountdown,
  formatCurrency,
  formatDateES,
  formatTimeES,
} from '../lib/time';
import { TenantDatabaseSlice } from '../types/domain';

interface ManageBookingPageProps {
  slice: TenantDatabaseSlice;
  bookingId: string;
}

export function ManageBookingPage({ slice, bookingId }: ManageBookingPageProps) {
  const booking = slice.bookings.find((b) => b.id === bookingId) ?? null;
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [paying, setPaying] = useState(false);
  const [paySession, setPaySession] = useState<PaymentInitResponse | null>(null);

  useEffect(() => {
    if (!booking || booking.estado !== 'pendiente') return;
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [booking]);

  if (!booking) {
    return (
      <div className="min-h-screen bg-[#0B0F17] text-[#F1F5F9] flex flex-col items-center justify-center px-6 text-center">
        <h1 className="font-display text-2xl font-bold text-white">
          Reserva no encontrada
        </h1>
        <p className="mt-2 text-sm text-[#94A3B8]">
          El código de reserva no corresponde a {slice.branding.nombreComercial}.
        </p>
        <button
          type="button"
          onClick={() => navigateTo('/', { tenantSlug: slice.tenant.slug })}
          className="tenant-btn-primary mt-6 rounded-lg px-5 py-2.5 text-sm font-semibold"
        >
          Volver a reservar
        </button>
      </div>
    );
  }

  const service = slice.services.find((s) => s.id === booking.serviceId);
  const branch = slice.branches.find((b) => b.id === booking.branchId);
  const resource = slice.resources.find((r) => r.id === booking.resourceId);
  const customer = slice.customers.find((c) => c.id === booking.customerId);

  const handleCancel = () => {
    const res = cancelBookingByCustomer(slice.tenant.id, booking.id);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error });
    } else {
      setFeedback({ type: 'ok', text: 'Tu reserva ha sido cancelada y la franja quedó liberada.' });
    }
  };

  const handlePayNow = async (gw: 'transfermovil' | 'enzona') => {
    setFeedback(null);
    setPaying(true);
    const adapter = getPaymentAdapter(gw);
    const init = await adapter.initiatePayment({
      bookingId: booking.id,
      tenantId: slice.tenant.id,
      amount: booking.monto,
      currency: booking.moneda,
      description: service?.nombre ?? 'Reserva',
      customerPhone: customer?.telefono ?? '',
      settings: slice.integrations,
    });
    setPaySession(init);

    window.setTimeout(async () => {
      const verify = await adapter.verifyPayment(init.reference, slice.integrations.mockPayment);
      if (verify.status === 'paid') {
        const res = confirmBookingPayment(slice.tenant.id, booking.id, verify.reference, gw);
        if (res.ok) {
          setFeedback({ type: 'ok', text: `Pago confirmado (${verify.reference}).` });
        } else {
          setFeedback({ type: 'err', text: res.error });
        }
      }
      setPaying(false);
    }, 3000);
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F1F5F9]">
      <header className="border-b border-white/[0.08]">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-6">
          <button
            type="button"
            onClick={() => navigateTo('/', { tenantSlug: slice.tenant.slug })}
            className="inline-flex items-center gap-2.5"
          >
            <BrandAvatar
              name={slice.branding.nombreComercial}
              logoUrl={slice.branding.logoUrl}
              size="sm"
            />
            <span className="font-display text-base font-semibold text-white">
              {slice.branding.nombreComercial}
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigateTo('/', { tenantSlug: slice.tenant.slug })}
            className="inline-flex items-center gap-1.5 text-sm text-[#94A3B8] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Nueva reserva
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-10 space-y-6">
        {feedback && (
          <div
            className={`flex items-start gap-2.5 rounded-lg border p-3.5 text-sm ${
              feedback.type === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-red-500/30 bg-red-500/10 text-red-200'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-red-400" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="rounded-xl border border-white/[0.08] bg-[#111827] p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-xs text-[#64748B]">
                Código #{booking.id.toUpperCase()}
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-white">
                Estado: {BOOKING_STATUS_LABELS[booking.estado]}
              </h1>
            </div>
            {booking.estado === 'confirmada' && <CheckCircle2 className="h-7 w-7 text-emerald-400 shrink-0" />}
            {booking.estado === 'pendiente' && <Clock className="h-7 w-7 text-amber-400 shrink-0" />}
            {booking.estado === 'cancelada' && <XCircle className="h-7 w-7 text-red-400 shrink-0" />}
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-b border-white/[0.08] py-5 text-sm">
            <div>
              <dt className="text-xs text-[#64748B]">Cliente</dt>
              <dd className="mt-1 text-white font-medium">{customer?.nombre ?? '—'}</dd>
              <dd className="text-xs text-[#94A3B8] font-mono">{customer?.telefono}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Servicio</dt>
              <dd className="mt-1 text-white font-medium">{service?.nombre ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Sucursal y recurso</dt>
              <dd className="mt-1 text-white">
                {branch?.nombre} · {resource?.nombre}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Fecha y hora</dt>
              <dd className="mt-1 font-mono text-white tabular-nums">
                {formatDateES(booking.inicio)} · {formatTimeES(booking.inicio)}–{formatTimeES(booking.fin)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Importe</dt>
              <dd className="mt-1 font-mono font-semibold text-white tabular-nums">
                {formatCurrency(booking.monto, booking.moneda)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Referencia de pago</dt>
              <dd className="mt-1 font-mono text-[#CBD5E1]">{booking.pagoRef ?? 'Pendiente'}</dd>
            </div>
          </dl>

          {booking.estado === 'pendiente' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm">
                <span className="text-amber-200">Tiempo restante para confirmar el pago</span>
                <span className="font-mono font-semibold text-amber-300 tabular-nums">
                  {formatCountdown(booking.holdExpira, nowMs)}
                </span>
              </div>

              {paySession && (
                <div className="flex items-center gap-5 rounded-lg border border-white/[0.08] bg-[#0B0F17] p-4">
                  <QrCodeSvg payload={paySession.qrPayload} size={112} />
                  <p className="text-xs text-[#94A3B8] leading-relaxed">{paySession.instructions}</p>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={paying}
                  onClick={() => handlePayNow('transfermovil')}
                  className="tenant-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold"
                >
                  {paying ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                  Pagar con Transfermóvil
                </button>
                <button
                  type="button"
                  disabled={paying}
                  onClick={() => handlePayNow('enzona')}
                  className="rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/5"
                >
                  Pagar con Enzona
                </button>
              </div>
            </div>
          )}

          {(booking.estado === 'pendiente' || booking.estado === 'confirmada') && (
            <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-[#64748B]">
                Política: cancelaciones permitidas hasta {slice.rules.cancelacionHoras} h antes.
              </p>
              <button
                type="button"
                onClick={handleCancel}
                className="rounded-lg border border-red-500/40 px-4 py-2 text-sm font-medium text-red-300 hover:bg-red-500/10 transition-colors"
              >
                Cancelar reserva
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
