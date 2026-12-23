import React, { useState } from 'react';
import {
  BookOpen,
  Building2,
  CalendarClock,
  ClipboardList,
  ExternalLink,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Scissors,
  Settings,
  X,
} from 'lucide-react';
import { BrandAvatar } from './BrandAvatar';
import { navigateTo } from '../lib/router';
import { canUserAccess, signOut } from '../lib/store';
import { SessionState, TenantDatabaseSlice } from '../types/domain';

interface AdminLayoutProps {
  slice: TenantDatabaseSlice;
  session: SessionState;
  currentPath: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

const ROLE_LABELS: Record<string, string> = {
  owner: 'Propietario',
  manager: 'Gerente',
  staff: 'Personal',
};

export function AdminLayout({
  slice,
  session,
  currentPath,
  title,
  subtitle,
  actions,
  children,
}: AdminLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { path: '/admin', label: 'Resumen', icon: LayoutDashboard, show: true },
    {
      path: '/admin/bookings',
      label: 'Reservas',
      icon: ClipboardList,
      show: canUserAccess(session, slice.tenant.id, 'manage_bookings'),
    },
    {
      path: '/admin/branches',
      label: 'Sucursales',
      icon: Building2,
      show: canUserAccess(session, slice.tenant.id, 'manage_branches'),
    },
    {
      path: '/admin/services',
      label: 'Servicios',
      icon: Scissors,
      show: canUserAccess(session, slice.tenant.id, 'manage_services'),
    },
    {
      path: '/admin/resources',
      label: 'Recursos',
      icon: Layers,
      show: canUserAccess(session, slice.tenant.id, 'manage_resources'),
    },
    {
      path: '/admin/availability',
      label: 'Horarios',
      icon: CalendarClock,
      show: canUserAccess(session, slice.tenant.id, 'manage_availability'),
    },
    {
      path: '/admin/settings',
      label: 'Configuración',
      icon: Settings,
      show: canUserAccess(session, slice.tenant.id, 'manage_settings'),
    },
  ].filter((i) => i.show);

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 px-5 border-b border-white/[0.08]">
        <BrandAvatar
          name={slice.branding.nombreComercial}
          logoUrl={slice.branding.logoUrl}
          size="sm"
        />
        <div className="min-w-0">
          <p className="font-display text-sm font-bold text-white truncate">
            {slice.branding.nombreComercial}
          </p>
          <p className="font-mono text-[11px] text-[#64748B] truncate">
            {slice.tenant.slug}
          </p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const active =
            item.path === '/admin'
              ? currentPath === '/admin' || currentPath === '/admin/'
              : currentPath.startsWith(item.path);
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                setMobileOpen(false);
                navigateTo(item.path, { tenantSlug: slice.tenant.slug });
              }}
              className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'tenant-surface-soft text-white'
                  : 'text-[#94A3B8] hover:bg-white/[0.04] hover:text-white'
              }`}
            >
              <Icon
                className="h-4 w-4 shrink-0"
                style={active ? { color: 'var(--tenant-primary)' } : undefined}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}

        <div className="pt-4 mt-4 border-t border-white/[0.08] space-y-1">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              navigateTo('/readme', { tenantSlug: null, preserveTenant: false });
            }}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-[#94A3B8] hover:bg-white/[0.04] hover:text-white transition-colors whitespace-nowrap"
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            <span>Guía Cloud Run</span>
          </button>
        </div>
      </nav>

      <div className="border-t border-white/[0.08] p-4 space-y-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-white truncate">{session.nombre}</p>
          <p className="text-[11px] text-[#64748B] truncate">
            {ROLE_LABELS[session.role]} · {session.email}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            signOut();
            navigateTo('/login', { tenantSlug: slice.tenant.slug });
          }}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-white/5 transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
          Cerrar sesión
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F1F5F9] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-white/[0.08] bg-[#0D121C] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-[#0D121C] border-r border-white/[0.08] h-full">
            <button
              type="button"
              aria-label="Cerrar menú"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 p-1.5 text-[#94A3B8] hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 border-b border-white/[0.08] bg-[#0B0F17]/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Abrir menú"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#94A3B8] hover:text-white"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-[#64748B] truncate">
                {slice.branding.nombreComercial} / {title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigateTo('/', { tenantSlug: slice.tenant.slug })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-[#E2E8F0] hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ver página pública</span>
              <span className="sm:hidden">Sitio</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-6xl w-full mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-white">{title}</h1>
              {subtitle && <p className="mt-1 text-sm text-[#94A3B8]">{subtitle}</p>}
            </div>
            {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
          </div>

          {children}
        </main>
      </div>
    </div>
  );
}
