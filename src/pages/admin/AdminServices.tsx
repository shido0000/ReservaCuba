import React, { useState } from 'react';
import { AlertCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import { AdminLayout } from '../../components/AdminLayout';
import { deleteService, saveService } from '../../lib/store';
import { formatCurrency } from '../../lib/time';
import { serviceSchema } from '../../lib/validation';
import { CurrencyCode, Service, SessionState, TenantDatabaseSlice } from '../../types/domain';

interface AdminServicesProps {
  slice: TenantDatabaseSlice;
  session: SessionState;
}

export function AdminServices({ slice, session }: AdminServicesProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [duracionMin, setDuracionMin] = useState(45);
  const [precio, setPrecio] = useState(1000);
  const [moneda, setMoneda] = useState<CurrencyCode>(slice.tenant.moneda);
  const [branchId, setBranchId] = useState<string>('');
  const [activo, setActivo] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setError(null);
    setEditingId(null);
    setNombre('');
    setDescripcion('');
    setDuracionMin(45);
    setPrecio(slice.tenant.moneda === 'USD' ? 15 : 1000);
    setMoneda(slice.tenant.moneda);
    setBranchId('');
    setActivo(true);
    setShowForm(true);
  };

  const openEdit = (srv: Service) => {
    setError(null);
    setEditingId(srv.id);
    setNombre(srv.nombre);
    setDescripcion(srv.descripcion);
    setDuracionMin(srv.duracionMin);
    setPrecio(srv.precio);
    setMoneda(srv.moneda);
    setBranchId(srv.branchId ?? '');
    setActivo(srv.activo);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = serviceSchema.safeParse({
      nombre,
      descripcion,
      duracionMin: Number(duracionMin),
      precio: Number(precio),
      moneda,
      branchId: branchId || null,
      activo,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Revisa los datos.');
      return;
    }

    const res = saveService(slice.tenant.id, {
      id: editingId ?? undefined,
      ...parsed.data,
    });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setShowForm(false);
    setEditingId(null);
  };

  return (
    <AdminLayout
      slice={slice}
      session={session}
      currentPath="/admin/services"
      title="Servicios"
      subtitle="Define servicios globales o asignados a una sucursal específica."
      actions={
        <button
          type="button"
          onClick={openCreate}
          className="tenant-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          Nuevo servicio
        </button>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-6 rounded-xl border border-white/[0.08] bg-[#111827] p-5 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-white">
            {editingId ? 'Editar servicio' : 'Crear servicio'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#CBD5E1] mb-1">Nombre</label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[var(--tenant-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">Duración (min)</label>
              <input
                type="number"
                required
                min={10}
                max={480}
                value={duracionMin}
                onChange={(e) => setDuracionMin(Number(e.target.value))}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm font-mono text-white focus:border-[var(--tenant-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">Alcance</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[var(--tenant-primary)] focus:outline-none"
              >
                <option value="">Global (todas las sedes)</option>
                {slice.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#CBD5E1] mb-1">Descripción</label>
              <input
                type="text"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[var(--tenant-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">Precio</label>
              <input
                type="number"
                required
                min={0}
                step="0.01"
                value={precio}
                onChange={(e) => setPrecio(Number(e.target.value))}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm font-mono text-white focus:border-[var(--tenant-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">Moneda</label>
              <select
                value={moneda}
                onChange={(e) => setMoneda(e.target.value as CurrencyCode)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[var(--tenant-primary)] focus:outline-none"
              >
                <option value="CUP">CUP</option>
                <option value="USD">USD</option>
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
            <input
              type="checkbox"
              checked={activo}
              onChange={(e) => setActivo(e.target.checked)}
            />
            Servicio visible y reservable
          </label>

          <div className="flex items-center gap-2 pt-2">
            <button type="submit" className="tenant-btn-primary rounded-lg px-4 py-2 text-xs font-semibold">
              Guardar
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-white/15 px-4 py-2 text-xs text-[#CBD5E1] hover:bg-white/5"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-white/[0.08] bg-[#111827] overflow-hidden">
        {slice.services.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#94A3B8]">
            Aún no hay servicios registrados. Crea el primero para habilitar la agenda pública.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-white/[0.08] text-xs text-[#64748B]">
                <tr>
                  <th className="py-3 px-5 text-left font-medium">Servicio</th>
                  <th className="py-3 px-4 text-left font-medium">Alcance</th>
                  <th className="py-3 px-4 text-left font-medium">Duración</th>
                  <th className="py-3 px-4 text-right font-medium">Precio</th>
                  <th className="py-3 px-4 text-left font-medium">Estado</th>
                  <th className="py-3 px-5 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {slice.services.map((srv) => {
                  const scope = srv.branchId
                    ? slice.branches.find((b) => b.id === srv.branchId)?.nombre ?? 'Sucursal'
                    : 'Global';
                  return (
                    <tr key={srv.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-5">
                        <p className="font-medium text-white">{srv.nombre}</p>
                        {srv.descripcion && (
                          <p className="text-xs text-[#64748B] truncate max-w-sm">
                            {srv.descripcion}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#CBD5E1] whitespace-nowrap">{scope}</td>
                      <td className="py-3 px-4 font-mono text-xs text-[#94A3B8] tabular-nums whitespace-nowrap">
                        {srv.duracionMin} min
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-white tabular-nums whitespace-nowrap">
                        {formatCurrency(srv.precio, srv.moneda)}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span className={srv.activo ? 'text-emerald-400' : 'text-[#64748B]'}>
                          {srv.activo ? 'Activo' : 'Oculto'}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(srv)}
                          className="p-1.5 text-[#94A3B8] hover:text-white"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteService(slice.tenant.id, srv.id)}
                          className="p-1.5 text-[#94A3B8] hover:text-red-400 ml-1"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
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
