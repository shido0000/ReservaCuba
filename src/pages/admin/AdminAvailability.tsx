import { useEffect, useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { AdminLayout } from '../../components/AdminLayout';
import { saveResourceAvailability } from '../../lib/store';
import { DAY_NAMES_ES } from '../../lib/time';
import { SessionState, TenantDatabaseSlice } from '../../types/domain';

interface AdminAvailabilityProps {
  slice: TenantDatabaseSlice;
  session: SessionState;
}

interface DayDraft {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  activo: boolean;
}

export function AdminAvailability({ slice, session }: AdminAvailabilityProps) {
  const [resourceId, setResourceId] = useState(slice.resources[0]?.id ?? '');
  const [drafts, setDrafts] = useState<DayDraft[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!resourceId && slice.resources[0]) {
      setResourceId(slice.resources[0].id);
    }
  }, [slice.resources, resourceId]);

  useEffect(() => {
    if (!resourceId) return;
    const existing = slice.availabilityRules.filter((r) => r.resourceId === resourceId);
    const orderedDays = [1, 2, 3, 4, 5, 6, 0];
    setDrafts(
      orderedDays.map((day) => {
        const match = existing.find((e) => e.dayOfWeek === day);
        return {
          dayOfWeek: day,
          startTime: match?.startTime ?? '09:00',
          endTime: match?.endTime ?? '18:00',
          activo: match?.activo ?? day !== 0,
        };
      })
    );
    setSaved(false);
  }, [resourceId, slice.availabilityRules]);

  const updateDay = (dayOfWeek: number, patch: Partial<DayDraft>) => {
    setSaved(false);
    setDrafts((prev) =>
      prev.map((d) => (d.dayOfWeek === dayOfWeek ? { ...d, ...patch } : d))
    );
  };

  const handleSave = () => {
    if (!resourceId) return;
    saveResourceAvailability(slice.tenant.id, resourceId, drafts);
    setSaved(true);
  };

  return (
    <AdminLayout
      slice={slice}
      session={session}
      currentPath="/admin/availability"
      title="Horarios semanales"
      subtitle="Define la disponibilidad operativa por día de la semana para cada recurso."
      actions={
        resourceId ? (
          <button
            type="button"
            onClick={handleSave}
            className="tenant-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
          >
            <Save className="h-4 w-4" />
            Guardar horario
          </button>
        ) : undefined
      }
    >
      {slice.resources.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#111827] p-10 text-center text-sm text-[#94A3B8]">
          Primero crea al menos un recurso en la sección Recursos para definir sus horarios.
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#111827] p-4">
            <div className="flex-1 max-w-md">
              <label htmlFor="av-res" className="block text-xs text-[#94A3B8] mb-1">
                Recurso seleccionado
              </label>
              <select
                id="av-res"
                value={resourceId}
                onChange={(e) => setResourceId(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[var(--tenant-primary)] focus:outline-none"
              >
                {slice.resources.map((r) => {
                  const br = slice.branches.find((b) => b.id === r.branchId);
                  return (
                    <option key={r.id} value={r.id}>
                      {r.nombre} — {br?.nombre ?? ''}
                    </option>
                  );
                })}
              </select>
            </div>
            {saved && (
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Horarios actualizados
              </p>
            )}
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#111827] divide-y divide-white/[0.06]">
            {drafts.map((d) => (
              <div
                key={d.dayOfWeek}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4"
              >
                <label className="inline-flex items-center gap-3 min-w-[160px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={d.activo}
                    onChange={(e) => updateDay(d.dayOfWeek, { activo: e.target.checked })}
                  />
                  <span className={`text-sm font-medium ${d.activo ? 'text-white' : 'text-[#64748B]'}`}>
                    {DAY_NAMES_ES[d.dayOfWeek]}
                  </span>
                </label>

                <div className="flex items-center gap-3">
                  <input
                    type="time"
                    disabled={!d.activo}
                    value={d.startTime}
                    onChange={(e) => updateDay(d.dayOfWeek, { startTime: e.target.value })}
                    className="rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-1.5 font-mono text-sm text-white disabled:opacity-40 focus:border-[var(--tenant-primary)] focus:outline-none"
                  />
                  <span className="text-xs text-[#64748B]">a</span>
                  <input
                    type="time"
                    disabled={!d.activo}
                    value={d.endTime}
                    onChange={(e) => updateDay(d.dayOfWeek, { endTime: e.target.value })}
                    className="rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-1.5 font-mono text-sm text-white disabled:opacity-40 focus:border-[var(--tenant-primary)] focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
