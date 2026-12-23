import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, LogIn } from 'lucide-react';
import { BrandAvatar } from '../components/BrandAvatar';
import { navigateTo } from '../lib/router';
import { signInAsDemoRole, signInWithEmail, signInWithGoogleDemo } from '../lib/store';
import { TenantDatabaseSlice, UserRole } from '../types/domain';

interface LoginPageProps {
  slice: TenantDatabaseSlice;
  redirectPath?: string;
}

const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Propietario',
  manager: 'Gerente de sucursal',
  staff: 'Personal / Recepción',
};

export function LoginPage({ slice, redirectPath = '/admin' }: LoginPageProps) {
  const [email, setEmail] = useState(slice.users[0]?.email ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleEmailLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = signInWithEmail(slice.tenant.id, email, password);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    navigateTo(redirectPath, { tenantSlug: slice.tenant.slug });
  };

  const handleGoogleLogin = () => {
    setError(null);
    const res = signInWithGoogleDemo(slice.tenant.id);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    navigateTo(redirectPath, { tenantSlug: slice.tenant.slug });
  };

  const handleQuickRole = (role: UserRole) => {
    setError(null);
    const res = signInAsDemoRole(slice.tenant.id, role);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    navigateTo(redirectPath, { tenantSlug: slice.tenant.slug });
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F1F5F9] flex flex-col">
      <header className="border-b border-white/[0.08]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <button
            type="button"
            onClick={() => navigateTo('/', { tenantSlug: slice.tenant.slug })}
            className="inline-flex items-center gap-2.5 whitespace-nowrap"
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
            className="inline-flex items-center gap-1.5 text-sm text-[#94A3B8] hover:text-white transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver a reservas
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              Acceso al panel administrativo
            </h1>
            <p className="mt-1.5 text-sm text-[#94A3B8]">
              Inicia sesión para gestionar agenda, sucursales y reglas de{' '}
              <span className="text-white">{slice.branding.nombreComercial}</span>.
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#111827] p-6 space-y-5">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200"
              >
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full inline-flex items-center justify-center gap-2.5 rounded-lg border border-white/15 bg-white/[0.03] px-4 py-2.5 text-sm font-medium text-white hover:bg-white/[0.07] transition-colors"
            >
              Continuar con Google
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-white/[0.08]" />
              <span className="mx-3 text-xs text-[#64748B]">o con correo</span>
              <div className="flex-grow border-t border-white/[0.08]" />
            </div>

            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Correo electrónico
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white focus:border-[var(--tenant-primary)] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="login-pass" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Contraseña
                </label>
                <input
                  id="login-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Contraseña demo: demo1234"
                  className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:border-[var(--tenant-primary)] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="tenant-btn-primary w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold"
              >
                <LogIn className="h-4 w-4" />
                Iniciar sesión
              </button>
            </form>
          </div>

          {/* Quick Role Testing Box */}
          <div className="rounded-xl border border-white/[0.08] bg-[#111827] p-5">
            <p className="text-xs font-medium text-[#CBD5E1] mb-3">
              Acceso rápido para probar permisos por rol
            </p>
            <div className="space-y-2">
              {slice.users.map((u) => {
                const branchNames =
                  u.branchIds.length === 0
                    ? 'Todas las sucursales'
                    : slice.branches
                        .filter((b) => u.branchIds.includes(b.id))
                        .map((b) => b.nombre)
                        .join(', ');
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleQuickRole(u.role)}
                    className="w-full flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#0B0F17] px-3.5 py-2.5 text-left hover:border-white/25 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        {ROLE_LABELS[u.role]} — {u.nombre}
                      </p>
                      <p className="text-xs text-[#64748B] truncate">
                        {u.email} · {branchNames}
                      </p>
                    </div>
                    <span className="text-xs font-medium tenant-text-primary shrink-0">
                      Entrar
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
