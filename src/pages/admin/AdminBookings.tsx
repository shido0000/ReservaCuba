import { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { AdminLayout } from '../../components/AdminLayout';
import { updateBookingStatusAdmin } from '../../lib/store';
import {
  BOOKING_STATUS_LABELS,
  formatCurrency,
  formatDateES,
  formatTimeES,
} from '../../lib/time';
import { BookingStatus, SessionState, TenantDatabaseSlice } from '../../types/domain';

interface AdminBookingsProps {
  slice: TenantDatabaseSlice;
  session: SessionState;
}

const STATUS_TABS: Array<{ id: 'todas' | BookingStatus; label: string }> = [
  { id: 'todas', label: 'Todas' },
  { id: 'pendiente', label: 'Pendientes' },
  { id: 'confirmada', label: 'Confirmadas' },
  { id: 'completada', label: 'Completadas' },
  { id: 'cancelada', label: 'Canceladas' },
];

export function AdminBookings({ slice, session }: AdminBookingsProps) {
  const [statusFilter, setStatusFilter] = useState<'todas' | BookingStatus>('todas');
  const [branchFilter, setBranchFilter] = useState<string>('todas');
  const [search, setSearch] = useState('');

  const scopedBookings = useMemo(() => {
    return slice.bookings
      .filter((b) => {
        if (session.role !== 'owner' && session.branchIds.length > 0) {
          if (!session.branchIds.includes(b.branchId)) return false;
        }
        if (branchFilter !== 'todas' && b.branchId !== branchFilter) return false;
        if (statusFilter !== 'todas' && b.estado !== statusFilter) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const cus = slice.customers.find((c) => c.id === b.customerId);
          const srv = slice.services.find((s) => s.id === b.serviceId);
          const hit =
            b.id.toLowerCase().includes(q) ||
            (b.pagoRef?.toLowerCase().includes(q) ?? false) ||
            (cus?.nombre.toLowerCase().includes(q) ?? false) ||
            (cus?.telefono.toLowerCase().includes(q) ?? false) ||
            (srv?.nombre.toLowerCase().includes(q) ?? false);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.inicio).getTime() - new Date(a.inicio).getTime());
  }, [slice.bookings, slice.customers, slice.services, session, branchFilter, statusFilter, search]);

  const handleStatusChange = (bookingId: string, nextStatus: BookingStatus) => {
    const manualRef =
      nextStatus === 'confirmada'
        ? `MAN-${bookingId.slice(-5).toUpperCase()}`
        : undefined;
    updateBookingStatusAdmin(slice.tenant.id, bookingId, nextStatus, manualRef);
  };

  return (
    <AdminLayout
      slice={slice}
      session={session}
      currentPath="/admin/bookings"
      title="Reservas"
      subtitle="Filtra, confirma pagos manualmente o cancela franjas desde el panel."
    >
      {/* Filters */}
      <div className="mb-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111827] border border-white/[0.08] overflow-x-auto w-fit max-w-full">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                statusFilter === tab.id
                  ? 'bg-white/10 text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {slice.branches.length > 1 && session.role === 'owner' && (
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="rounded-lg border border-white/10 bg-[#111827] px-3 py-2 text-xs text-white focus:outline-none"
            >
              <option value="todas">Todas las sucursales</option>
              {slice.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nombre}
                </option>
              ))}
            </select>
          )}
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente, ref..."
              className="rounded-lg border border-white/10 bg-[#111827] pl-8 pr-3 py-2 text-xs text-white placeholder-[#64748B] focus:border-[var(--tenant-primary)] focus:outline-none w-52"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-white/[0.08] bg-[#111827] overflow-hidden">
        {scopedBookings.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#94A3B8]">
            No se encontraron reservas con los filtros seleccionados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-white/[0.08] text-xs text-[#64748B]">
                <tr>
                  <th className="py-3 px-5 text-left font-medium">Fecha y hora</th>
                  <th className="py-3 px-4 text-left font-medium">Cliente</th>
                  <th className="py-3 px-4 text-left font-medium">Servicio / Recurso</th>
                  <th className="py-3 px-4 text-left font-medium">Pago</th>
                  <th className="py-3 px-4 text-left font-medium">Estado</th>
                  <th className="py-3 px-4 text-right font-medium">Monto</th>
                  <th className="py-3 px-5 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {scopedBookings.map((bk) => {
                  const cus = slice.customers.find((c) => c.id === bk.customerId);
                  const srv = slice.services.find((s) => s.id === bk.serviceId);
                  const res = slice.resources.find((r) => r.id === bk.resourceId);
                  return (
                    <tr key={bk.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-5 whitespace-nowrap">
                        <p className="font-mono text-xs text-white tabular-nums">
                          {formatDateES(bk.inicio)}
                        </p>
                        <p className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                          {formatTimeES(bk.inicio)} – {formatTimeES(bk.fin)}
                        </p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="text-white font-medium">{cus?.nombre ?? 'Cliente'}</p>
                        <p className="font-mono text-[11px] text-[#64748B]">{cus?.telefono}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-[#CBD5E1] whitespace-nowrap">{srv?.nombre ?? '—'}</p>
                        <p className="text-[11px] text-[#64748B] whitespace-nowrap">{res?.nombre ?? '—'}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#94A3B8] whitespace-nowrap">
                        {bk.pagoRef ?? (bk.metodoPago === 'presencial' ? 'En local' : 'Pendiente')}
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
                      <td className="py-3 px-4 text-right font-mono text-xs text-white tabular-nums whitespace-nowrap">
                        {formatCurrency(bk.monto, bk.moneda)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {bk.estado === 'pendiente' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(bk.id, 'confirmada')}
                              title="Confirmar manualmente"
                              className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                            >
                              <Check className="h-3 w-3" />
                              Confirmar
                            </button>
                          )}
                          {bk.estado === 'confirmada' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(bk.id, 'completada')}
                              className="rounded border border-white/15 px-2 py-1 text-[11px] text-[#CBD5E1] hover:bg-white/5"
                            >
                              Completar
                            </button>
                          )}
                          {(bk.estado === 'pendiente' || bk.estado === 'confirmada') && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(bk.id, 'cancelada')}
                              title="Cancelar reserva"
                              className="p-1.5 text-[#94A3B8] hover:text-red-400"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
