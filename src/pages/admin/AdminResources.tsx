import React, { useState } from 'react';
import { AlertCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import { AdminLayout } from '../../components/AdminLayout';
import { navigateTo } from '../../lib/router';
import { deleteResource, getTenantUsage, saveResource } from '../../lib/store';
import { RESOURCE_TYPE_LABELS } from '../../lib/time';
import { resourceSchema } from '../../lib/validation';
import { Resource, ResourceType, SessionState, TenantDatabaseSlice } from '../../types/domain';

interface AdminResourcesProps {
  slice: TenantDatabaseSlice;
  session: SessionState;
}

export function AdminResources({ slice, session }: AdminResourcesProps) {
  const usage = getTenantUsage(slice.tenant.id);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [branchId, setBranchId] = useState(slice.branches[0]?.id ?? '');
  const [tipo, setTipo] = useState<ResourceType>('profesional');
  const [capacidad, setCapacidad] = useState(1);
  const [activo, setActivo] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setError(null);
    setEditingId(null);
    setNombre('');
    setBranchId(slice.branches[0]?.id ?? '');
    setTipo('profesional');
    setCapacidad(1);
    setActivo(true);
    setShowForm(true);
  };

  const openEdit = (r: Resource) => {
    setError(null);
    setEditingId(r.id);
    setNombre(r.nombre);
    setBranchId(r.branchId);
    setTipo(r.tipo);
    setCapacidad(r.capacidad);
    setActivo(r.activo);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = resourceSchema.safeParse({
      nombre,
      branchId,
      tipo,
      capacidad: Number(capacidad),
      activo,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Datos inválidos.');
      return;
    }

    const res = saveResource(slice.tenant.id, {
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
      currentPath="/admin/resources"
      title="Recursos"
      subtitle="Asigna mesas, profesionales, salas o equipos a cada sucursal."
      actions={
        <button
          type="button"
          onClick={openCreate}
          className="tenant-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          Nuevo recurso
        </button>
      }
    >
      {usage && !usage.canAddResource && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <span>
            Límite alcanzado: tu plan {usage.plan.nombre} permite hasta {usage.plan.maxResources} recursos.
          </span>
          <button
            type="button"
            onClick={() =>
              navigateTo('/admin/settings', {
                tenantSlug: slice.tenant.slug,
                query: { tab: 'billing' },
              })
            }
            className="text-xs font-semibold text-white underline"
          >
            Mejorar plan
          </button>
        </div>
      )}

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
            {editingId ? 'Editar recurso' : 'Nuevo recurso'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#CBD5E1] mb-1">Nombre</label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Mesa 05 o Barbero Senior"
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[var(--tenant-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">Sucursal</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[var(--tenant-primary)] focus:outline-none"
              >
                {slice.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">Tipo</label>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value as ResourceType)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[var(--tenant-primary)] focus:outline-none"
              >
                <option value="profesional">Profesional</option>
                <option value="mesa">Mesa</option>
                <option value="sala">Sala</option>
                <option value="equipo">Equipo</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">Capacidad</label>
              <input
                type="number"
                required
                min={1}
                max={200}
                value={capacidad}
                onChange={(e) => setCapacidad(Number(e.target.value))}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm font-mono text-white focus:border-[var(--tenant-primary)] focus:outline-none"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
            <input
              type="checkbox"
              checked={activo}
              onChange={(e) => setActivo(e.target.checked)}
            />
            Recurso activo para recibir reservas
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
        {slice.resources.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#94A3B8]">
            Aún no tienes recursos configurados. Al crear uno se genera un horario base de lunes a sábado.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-white/[0.08] text-xs text-[#64748B]">
                <tr>
                  <th className="py-3 px-5 text-left font-medium">Recurso</th>
                  <th className="py-3 px-4 text-left font-medium">Sucursal</th>
                  <th className="py-3 px-4 text-left font-medium">Tipo</th>
                  <th className="py-3 px-4 text-right font-medium">Capacidad</th>
                  <th className="py-3 px-4 text-left font-medium">Estado</th>
                  <th className="py-3 px-5 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {slice.resources.map((res) => {
                  const br = slice.branches.find((b) => b.id === res.branchId);
                  return (
                    <tr key={res.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-5 font-medium text-white whitespace-nowrap">
                        {res.nombre}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#CBD5E1] whitespace-nowrap">
                        {br?.nombre ?? '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#94A3B8] whitespace-nowrap">
                        {RESOURCE_TYPE_LABELS[res.tipo] ?? res.tipo}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-white tabular-nums">
                        {res.capacidad}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span className={res.activo ? 'text-emerald-400' : 'text-[#64748B]'}>
                          {res.activo ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(res)}
                          className="p-1.5 text-[#94A3B8] hover:text-white"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteResource(slice.tenant.id, res.id)}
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
