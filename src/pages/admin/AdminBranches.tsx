import React, { useState } from 'react';
import { AlertCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import { AdminLayout } from '../../components/AdminLayout';
import { navigateTo } from '../../lib/router';
import {
  deleteBranch,
  getTenantUsage,
  saveBranch,
} from '../../lib/store';
import { branchSchema } from '../../lib/validation';
import { Branch, SessionState, TenantDatabaseSlice } from '../../types/domain';

interface AdminBranchesProps {
  slice: TenantDatabaseSlice;
  session: SessionState;
}

export function AdminBranches({ slice, session }: AdminBranchesProps) {
  const usage = getTenantUsage(slice.tenant.id);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
  const [telefono, setTelefono] = useState('+53 5');
  const [activa, setActiva] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setError(null);
    setEditingId(null);
    setNombre('');
    setDireccion('');
    setTelefono('+53 5');
    setActiva(true);
    setShowForm(true);
  };

  const openEdit = (branch: Branch) => {
    setError(null);
    setEditingId(branch.id);
    setNombre(branch.nombre);
    setDireccion(branch.direccion);
    setTelefono(branch.telefono);
    setActiva(branch.activa);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = branchSchema.safeParse({ nombre, direccion, telefono, activa });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Datos inválidos.');
      return;
    }

    const res = saveBranch(slice.tenant.id, {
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

  const handleDelete = (id: string) => {
    setError(null);
    const res = deleteBranch(slice.tenant.id, id);
    if (!res.ok) setError(res.error);
  };

  return (
    <AdminLayout
      slice={slice}
      session={session}
      currentPath="/admin/branches"
      title="Sucursales"
      subtitle="Administra las sedes físicas donde ocurren tus reservas."
      actions={
        <button
          type="button"
          onClick={openCreate}
          className="tenant-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          Nueva sucursal
        </button>
      }
    >
      {usage && !usage.canAddBranch && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <span>
            Límite alcanzado: tu plan {usage.plan.nombre} permite hasta {usage.plan.maxBranches} sucursal(es).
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
            {editingId ? 'Editar sucursal' : 'Agregar sucursal'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">Nombre</label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Sucursal Centro Habana"
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[var(--tenant-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">Teléfono</label>
              <input
                type="tel"
                required
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="+53 52345678"
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm font-mono text-white focus:border-[var(--tenant-primary)] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#CBD5E1] mb-1">Dirección</label>
              <input
                type="text"
                required
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
                placeholder="Calle, número, municipio, provincia"
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[var(--tenant-primary)] focus:outline-none"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
            <input
              type="checkbox"
              checked={activa}
              onChange={(e) => setActiva(e.target.checked)}
              className="rounded border-white/20"
            />
            Sucursal activa para reservas públicas
          </label>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              className="tenant-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
            >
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
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-white/[0.08] text-xs text-[#64748B]">
              <tr>
                <th className="py-3 px-5 text-left font-medium">Sucursal</th>
                <th className="py-3 px-4 text-left font-medium">Dirección</th>
                <th className="py-3 px-4 text-left font-medium">Teléfono</th>
                <th className="py-3 px-4 text-left font-medium">Recursos</th>
                <th className="py-3 px-4 text-left font-medium">Estado</th>
                <th className="py-3 px-5 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {slice.branches.map((br) => {
                const resCount = slice.resources.filter((r) => r.branchId === br.id).length;
                return (
                  <tr key={br.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-5 font-medium text-white whitespace-nowrap">
                      {br.nombre}
                    </td>
                    <td className="py-3 px-4 text-[#94A3B8] max-w-xs truncate">
                      {br.direccion}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#CBD5E1] whitespace-nowrap">
                      {br.telefono}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#94A3B8] tabular-nums">
                      {resCount}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span className={br.activa ? 'text-emerald-400' : 'text-[#64748B]'}>
                        {br.activa ? 'Activa' : 'Inactiva'}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        aria-label={`Editar ${br.nombre}`}
                        onClick={() => openEdit(br)}
                        className="p-1.5 text-[#94A3B8] hover:text-white"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Eliminar ${br.nombre}`}
                        onClick={() => handleDelete(br.id)}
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
      </div>
    </AdminLayout>
  );
}
