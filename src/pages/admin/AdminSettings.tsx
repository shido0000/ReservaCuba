import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Trash2 } from 'lucide-react';
import { AdminLayout } from '../../components/AdminLayout';
import { BrandAvatar } from '../../components/BrandAvatar';
import { PLAN_LIST, formatLimit } from '../../lib/plans';
import {
  addTeamMember,
  getTenantUsage,
  removeTeamMember,
  renewTenantPlan,
  updateBranding,
  updateIntegrations,
  updateRules,
  updateTenantCurrencyAndPlan,
} from '../../lib/store';
import { formatCurrency, formatDateES } from '../../lib/time';
import { brandingSchema, rulesSchema } from '../../lib/validation';
import {
  CurrencyCode,
  PaymentGatewayType,
  PlanId,
  SessionState,
  TenantDatabaseSlice,
  UserRole,
} from '../../types/domain';

interface AdminSettingsProps {
  slice: TenantDatabaseSlice;
  session: SessionState;
}

type SettingsTab = 'branding' | 'rules' | 'payments' | 'team' | 'billing';

export function AdminSettings({ slice, session }: AdminSettingsProps) {
  const initialTab = useMemo<SettingsTab>(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (
      t === 'branding' ||
      t === 'rules' ||
      t === 'payments' ||
      t === 'team' ||
      t === 'billing'
    ) {
      return t;
    }
    return 'branding';
  }, []);

  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Branding state
  const [branding, setBranding] = useState(slice.branding);
  // Rules state
  const [rules, setRules] = useState(slice.rules);
  const [moneda, setMoneda] = useState<CurrencyCode>(slice.tenant.moneda);
  // Integrations state
  const [integrations, setIntegrations] = useState(slice.integrations);
  // Team form
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberPass, setMemberPass] = useState('demo1234');
  const [memberRole, setMemberRole] = useState<UserRole>('staff');
  const [memberBranchId, setMemberBranchId] = useState(slice.branches[0]?.id ?? '');

  const usage = getTenantUsage(slice.tenant.id);

  const handleSaveBranding = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const parsed = brandingSchema.safeParse(branding);
    if (!parsed.success) {
      setNotice({ type: 'err', text: parsed.error.issues[0]?.message ?? 'Revisa el branding.' });
      return;
    }
    updateBranding(slice.tenant.id, parsed.data);
    setNotice({ type: 'ok', text: 'Identidad visual actualizada y aplicada en vivo.' });
  };

  const handleSaveRules = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const parsed = rulesSchema.safeParse({
      ventanaReservaDias: Number(rules.ventanaReservaDias),
      cancelacionHoras: Number(rules.cancelacionHoras),
      bufferMin: Number(rules.bufferMin),
      requierePago: rules.requierePago,
      holdMinutos: Number(rules.holdMinutos),
    });
    if (!parsed.success) {
      setNotice({ type: 'err', text: parsed.error.issues[0]?.message ?? 'Revisa las reglas.' });
      return;
    }
    updateRules(slice.tenant.id, parsed.data);
    updateTenantCurrencyAndPlan(slice.tenant.id, { moneda });
    setNotice({ type: 'ok', text: 'Reglas de reserva y moneda guardadas.' });
  };

  const handleSavePayments = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    updateIntegrations(slice.tenant.id, integrations);
    setNotice({ type: 'ok', text: 'Configuración de pasarelas guardada.' });
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const res = addTeamMember(slice.tenant.id, {
      nombre: memberName,
      email: memberEmail,
      password: memberPass,
      role: memberRole,
      branchIds: memberBranchId ? [memberBranchId] : [],
    });
    if (!res.ok) {
      setNotice({ type: 'err', text: res.error });
      return;
    }
    setMemberName('');
    setMemberEmail('');
    setNotice({ type: 'ok', text: `Miembro ${res.user.nombre} agregado.` });
  };

  const handleRenewPlan = (planId?: PlanId) => {
    const updated = renewTenantPlan(slice.tenant.id, planId);
    if (updated) {
      setNotice({
        type: 'ok',
        text: `Plan ${updated.plan.toUpperCase()} renovado. Próximo cobro: ${formatDateES(updated.proximoCobro)}.`,
      });
    }
  };

  return (
    <AdminLayout
      slice={slice}
      session={session}
      currentPath="/admin/settings"
      title="Configuración"
      subtitle="Personaliza branding, reglas, pasarelas cubanas, equipo y plan de suscripción."
    >
      {/* Tabs */}
      <div className="mb-6 flex items-center gap-1 p-1 rounded-lg bg-[#111827] border border-white/[0.08] overflow-x-auto w-fit max-w-full">
        {(
          [
            ['branding', 'Branding'],
            ['rules', 'Reglas'],
            ['payments', 'Pagos'],
            ['team', 'Equipo'],
            ['billing', 'Plan y facturación'],
          ] as Array<[SettingsTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              setNotice(null);
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
              tab === id ? 'bg-white/10 text-white' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {notice && (
        <div
          className={`mb-5 flex items-start gap-2.5 rounded-lg border p-3.5 text-sm ${
            notice.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
              : 'border-red-500/30 bg-red-500/10 text-red-200'
          }`}
        >
          {notice.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-red-400" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* TAB: BRANDING */}
      {tab === 'branding' && (
        <form
          onSubmit={handleSaveBranding}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6"
        >
          <div className="lg:col-span-7 rounded-xl border border-white/[0.08] bg-[#111827] p-6 space-y-4">
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">Nombre comercial</label>
              <input
                type="text"
                required
                value={branding.nombreComercial}
                onChange={(e) => setBranding({ ...branding, nombreComercial: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[var(--tenant-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">Texto de bienvenida</label>
              <textarea
                rows={3}
                required
                value={branding.textoBienvenida}
                onChange={(e) => setBranding({ ...branding, textoBienvenida: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[var(--tenant-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">URL del logotipo (opcional)</label>
              <input
                type="text"
                value={branding.logoUrl}
                onChange={(e) => setBranding({ ...branding, logoUrl: e.target.value })}
                placeholder="/src/assets/images/... o https://..."
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm font-mono text-white focus:border-[var(--tenant-primary)] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#CBD5E1] mb-1">Color primario</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={branding.colorPrimario}
                    onChange={(e) => setBranding({ ...branding, colorPrimario: e.target.value })}
                    className="h-9 w-11 rounded border border-white/10 bg-transparent cursor-pointer"
                  />
                  <input
                    type="text"
                    value={branding.colorPrimario}
                    onChange={(e) => setBranding({ ...branding, colorPrimario: e.target.value })}
                    className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 font-mono text-xs text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#CBD5E1] mb-1">Color secundario</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={branding.colorSecundario}
                    onChange={(e) => setBranding({ ...branding, colorSecundario: e.target.value })}
                    className="h-9 w-11 rounded border border-white/10 bg-transparent cursor-pointer"
                  />
                  <input
                    type="text"
                    value={branding.colorSecundario}
                    onChange={(e) => setBranding({ ...branding, colorSecundario: e.target.value })}
                    className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 font-mono text-xs text-white"
                  />
                </div>
              </div>
            </div>
            <button type="submit" className="tenant-btn-primary rounded-lg px-5 py-2.5 text-sm font-semibold">
              Aplicar branding
            </button>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-white/[0.08] bg-[#111827] p-6 space-y-4">
            <p className="text-xs font-medium text-[#94A3B8]">Vista previa de cabecera</p>
            <div className="rounded-lg border border-white/[0.08] bg-[#0B0F17] p-4 space-y-4">
              <div className="flex items-center gap-3">
                <BrandAvatar name={branding.nombreComercial} logoUrl={branding.logoUrl} />
                <div>
                  <p className="font-display text-sm font-bold text-white">
                    {branding.nombreComercial}
                  </p>
                  <p className="font-mono text-[11px] text-[#64748B]">
                    {slice.tenant.slug}.reservacuba.app
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                {branding.textoBienvenida}
              </p>
              <button
                type="button"
                className="rounded-lg px-4 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: branding.colorPrimario }}
              >
                Confirmar reserva
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB: RULES */}
      {tab === 'rules' && (
        <form
          onSubmit={handleSaveRules}
          className="max-w-2xl rounded-xl border border-white/[0.08] bg-[#111827] p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">Ventana máxima (días)</label>
              <input
                type="number"
                min={1}
                max={365}
                value={rules.ventanaReservaDias}
                onChange={(e) => setRules({ ...rules, ventanaReservaDias: Number(e.target.value) })}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">Anticipación para cancelar (horas)</label>
              <input
                type="number"
                min={0}
                max={168}
                value={rules.cancelacionHoras}
                onChange={(e) => setRules({ ...rules, cancelacionHoras: Number(e.target.value) })}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">Buffer entre reservas (minutos)</label>
              <input
                type="number"
                min={0}
                max={120}
                value={rules.bufferMin}
                onChange={(e) => setRules({ ...rules, bufferMin: Number(e.target.value) })}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">Retención temporal (minutos)</label>
              <input
                type="number"
                min={5}
                max={60}
                value={rules.holdMinutos}
                onChange={(e) => setRules({ ...rules, holdMinutos: Number(e.target.value) })}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">Moneda del negocio</label>
              <select
                value={moneda}
                onChange={(e) => setMoneda(e.target.value as CurrencyCode)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white"
              >
                <option value="CUP">CUP — Peso cubano</option>
                <option value="USD">USD — Dólar estadounidense</option>
              </select>
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-sm text-[#CBD5E1] cursor-pointer">
            <input
              type="checkbox"
              className="mt-1"
              checked={rules.requierePago}
              onChange={(e) => setRules({ ...rules, requierePago: e.target.checked })}
            />
            <span>
              Exigir pago en línea para confirmar automáticamente las reservas (Transfermóvil o Enzona).
            </span>
          </label>

          <button type="submit" className="tenant-btn-primary rounded-lg px-5 py-2.5 text-sm font-semibold">
            Guardar reglas
          </button>
        </form>
      )}

      {/* TAB: PAYMENTS */}
      {tab === 'payments' && (
        <form
          onSubmit={handleSavePayments}
          className="max-w-2xl rounded-xl border border-white/[0.08] bg-[#111827] p-6 space-y-5"
        >
          <div>
            <label className="block text-xs text-[#CBD5E1] mb-1">Pasarela habilitada</label>
            <select
              value={integrations.pasarelaActiva}
              onChange={(e) =>
                setIntegrations({
                  ...integrations,
                  pasarelaActiva: e.target.value as PaymentGatewayType,
                })
              }
              className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white"
            >
              <option value="ambas">Ambas (Transfermóvil y Enzona)</option>
              <option value="transfermovil">Solo Transfermóvil (Bulevar MiTransfer)</option>
              <option value="enzona">Solo Enzona</option>
              <option value="ninguna">Ninguna (cobro presencial)</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">
                Teléfono/ID comercio Transfermóvil
              </label>
              <input
                type="text"
                value={integrations.transfermovilNumeroComercio}
                onChange={(e) =>
                  setIntegrations({
                    ...integrations,
                    transfermovilNumeroComercio: e.target.value,
                  })
                }
                placeholder="52849103"
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#CBD5E1] mb-1">
                Alias comercio Enzona
              </label>
              <input
                type="text"
                value={integrations.enzonaMerchantAlias}
                onChange={(e) =>
                  setIntegrations({
                    ...integrations,
                    enzonaMerchantAlias: e.target.value,
                  })
                }
                placeholder="mi-negocio-cu"
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-sm text-[#CBD5E1] cursor-pointer">
            <input
              type="checkbox"
              className="mt-1"
              checked={integrations.mockPayment}
              onChange={(e) =>
                setIntegrations({ ...integrations, mockPayment: e.target.checked })
              }
            />
            <span>
              Activar bandera <span className="font-mono text-xs text-white">MOCK_PAYMENT</span> (simula confirmación de pago exitosa en 3 segundos para pruebas sin credenciales reales).
            </span>
          </label>

          <p className="text-xs text-[#64748B]">
            Nota de seguridad: en producción las llaves privadas de Transfermóvil y Enzona residen únicamente en variables de entorno de Cloud Run / Firebase Functions, nunca en el cliente.
          </p>

          <button type="submit" className="tenant-btn-primary rounded-lg px-5 py-2.5 text-sm font-semibold">
            Guardar pasarelas
          </button>
        </form>
      )}

      {/* TAB: TEAM */}
      {tab === 'team' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddMember}
            className="rounded-xl border border-white/[0.08] bg-[#111827] p-5 space-y-4"
          >
            <h2 className="font-display text-base font-semibold text-white">
              Agregar miembro al equipo
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                type="text"
                required
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                placeholder="Nombre"
                className="rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white"
              />
              <input
                type="email"
                required
                value={memberEmail}
                onChange={(e) => setMemberEmail(e.target.value)}
                placeholder="correo@negocio.cu"
                className="rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white"
              />
              <select
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value as UserRole)}
                className="rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white"
              >
                <option value="staff">Personal (solo reservas)</option>
                <option value="manager">Gerente de sucursal</option>
              </select>
              <select
                value={memberBranchId}
                onChange={(e) => setMemberBranchId(e.target.value)}
                className="rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white"
              >
                {slice.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nombre}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="tenant-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
              >
                Agregar
              </button>
            </div>
            <div className="text-[11px] text-[#64748B]">
              Contraseña temporal inicial:{' '}
              <input
                type="text"
                value={memberPass}
                onChange={(e) => setMemberPass(e.target.value)}
                className="ml-1 rounded border border-white/10 bg-[#0B0F17] px-2 py-0.5 font-mono text-white w-28"
              />
            </div>
          </form>

          <div className="rounded-xl border border-white/[0.08] bg-[#111827] overflow-hidden">
            <table className="w-full text-sm">
              <thead className="border-b border-white/[0.08] text-xs text-[#64748B]">
                <tr>
                  <th className="py-3 px-5 text-left font-medium">Miembro</th>
                  <th className="py-3 px-4 text-left font-medium">Rol</th>
                  <th className="py-3 px-4 text-left font-medium">Sucursales</th>
                  <th className="py-3 px-5 text-right font-medium">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {slice.users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-5">
                      <p className="font-medium text-white">{u.nombre}</p>
                      <p className="text-xs text-[#64748B]">{u.email}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#CBD5E1] capitalize">{u.role}</td>
                    <td className="py-3 px-4 text-xs text-[#94A3B8]">
                      {u.role === 'owner' || u.branchIds.length === 0
                        ? 'Todas'
                        : slice.branches
                            .filter((b) => u.branchIds.includes(b.id))
                            .map((b) => b.nombre)
                            .join(', ')}
                    </td>
                    <td className="py-3 px-5 text-right">
                      {u.role !== 'owner' && (
                        <button
                          type="button"
                          onClick={() => removeTeamMember(slice.tenant.id, u.id)}
                          className="p-1.5 text-[#94A3B8] hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: BILLING */}
      {tab === 'billing' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-white/[0.08] bg-[#111827] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#94A3B8]">Suscripción actual</p>
              <h2 className="mt-1 font-display text-xl font-bold text-white capitalize">
                Plan {slice.tenant.plan}
              </h2>
              <p className="mt-1 text-xs text-[#64748B] font-mono">
                Próximo cobro: {formatDateES(slice.tenant.proximoCobro)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleRenewPlan(slice.tenant.plan)}
              className="tenant-btn-primary rounded-lg px-5 py-2.5 text-sm font-semibold whitespace-nowrap"
            >
              Renovar plan
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PLAN_LIST.map((p) => {
              const current = p.id === slice.tenant.plan;
              return (
                <div
                  key={p.id}
                  className={`rounded-xl border p-5 flex flex-col justify-between ${
                    current
                      ? 'border-[var(--tenant-primary)] bg-[#131C2B]'
                      : 'border-white/[0.08] bg-[#111827]'
                  }`}
                >
                  <div>
                    <div className="flex items-baseline justify-between">
                      <h3 className="font-display text-base font-semibold text-white">
                        {p.nombre}
                      </h3>
                      {current && (
                        <span className="text-xs tenant-text-primary font-medium">Actual</span>
                      )}
                    </div>
                    <p className="mt-3 font-mono text-2xl font-semibold text-white tabular-nums">
                      {formatCurrency(p.precioCupMes, 'CUP')}
                    </p>
                    <p className="text-[11px] text-[#64748B]">por mes</p>
                    <ul className="mt-4 space-y-1.5 text-xs text-[#CBD5E1]">
                      <li>Sucursales: {formatLimit(p.maxBranches)}</li>
                      <li>Recursos: {formatLimit(p.maxResources)}</li>
                      <li>Reservas/mes: {formatLimit(p.maxBookingsMes)}</li>
                    </ul>
                  </div>

                  {!current && (
                    <button
                      type="button"
                      onClick={() => handleRenewPlan(p.id)}
                      className="mt-5 w-full rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-white hover:bg-white/5"
                    >
                      Cambiar a {p.nombre}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {usage && (
            <p className="text-xs text-[#64748B]">
              Consumo actual: {usage.branchesCount} sucursales · {usage.resourcesCount} recursos · {usage.bookingsThisMonth} reservas este mes. Facturación simulada para entorno de demostración.
            </p>
          )}
        </div>
      )}
    </AdminLayout>
  );
}
