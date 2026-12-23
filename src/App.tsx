import { useEffect, useState } from 'react';
import { applyTenantBranding } from './lib/branding';
import { useRouter } from './lib/router';
import {
  canUserAccess,
  getSession,
  resolveTenantBySlug,
  subscribeStore,
  sweepExpiredHolds,
} from './lib/store';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { ManageBookingPage } from './pages/ManageBookingPage';
import { PublicBookingPage } from './pages/PublicBookingPage';
import { ReadmePage } from './pages/ReadmePage';
import { RegisterPage } from './pages/RegisterPage';
import { TenantNotFound } from './pages/TenantNotFound';
import { AdminAvailability } from './pages/admin/AdminAvailability';
import { AdminBookings } from './pages/admin/AdminBookings';
import { AdminBranches } from './pages/admin/AdminBranches';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminResources } from './pages/admin/AdminResources';
import { AdminServices } from './pages/admin/AdminServices';
import { AdminSettings } from './pages/admin/AdminSettings';

export default function App() {
  const { pathname, tenantSlug, navigate } = useRouter();
  const [, setTick] = useState(0);

  // Subscribe to persistent store mutations and cross-tab updates
  useEffect(() => {
    sweepExpiredHolds();
    const unsubscribe = subscribeStore(() => setTick((t) => t + 1));
    // Periodic sweep for expired pendiente holds (freeing slots)
    const interval = window.setInterval(() => {
      sweepExpiredHolds();
    }, 30_000);

    return () => {
      unsubscribe();
      window.clearInterval(interval);
    };
  }, []);

  const tenantSlice = tenantSlug ? resolveTenantBySlug(tenantSlug) : null;
  const session = getSession();

  // Dynamic tenant branding via :root CSS variables
  useEffect(() => {
    if (tenantSlice) {
      applyTenantBranding(tenantSlice.branding);
      document.title = `${tenantSlice.branding.nombreComercial} — Reservas`;
    } else {
      applyTenantBranding(null);
      document.title = 'ReservaCuba — Plataforma Multi-Tenant de Reservas';
    }
  }, [tenantSlice]);

  // Platform-level routes when no tenant subdomain/param is present
  if (!tenantSlug) {
    if (pathname === '/registro') return <RegisterPage />;
    if (pathname === '/readme') return <ReadmePage />;
    if (pathname === '/login') {
      const firstTenant = resolveTenantBySlug('barberia-malecon');
      return firstTenant ? (
        <LoginPage slice={firstTenant} />
      ) : (
        <LandingPage />
      );
    }
    return <LandingPage />;
  }

  // Allow global docs & signup even if query param was present
  if (pathname === '/registro') return <RegisterPage />;
  if (pathname === '/readme') return <ReadmePage />;

  // Unknown tenant slug -> Branded 404
  if (!tenantSlice) {
    return <TenantNotFound slug={tenantSlug} />;
  }

  // Customer manage/cancel booking route
  if (pathname.startsWith('/gestionar/')) {
    const bookingId = decodeURIComponent(pathname.replace('/gestionar/', '').split('/')[0] ?? '');
    return <ManageBookingPage slice={tenantSlice} bookingId={bookingId} />;
  }

  // Login route on tenant context
  if (pathname === '/login') {
    return <LoginPage key={tenantSlice.tenant.id} slice={tenantSlice} redirectPath="/admin" />;
  }

  // Admin routes protected by tenant-scoped auth + RBAC
  if (pathname.startsWith('/admin')) {
    if (!session || session.tenantId !== tenantSlice.tenant.id) {
      return <LoginPage key={tenantSlice.tenant.id} slice={tenantSlice} redirectPath={pathname} />;
    }

    if (pathname.startsWith('/admin/branches')) {
      if (!canUserAccess(session, tenantSlice.tenant.id, 'manage_branches')) {
        return <AdminDashboard slice={tenantSlice} session={session} />;
      }
      return <AdminBranches slice={tenantSlice} session={session} />;
    }
    if (pathname.startsWith('/admin/services')) {
      if (!canUserAccess(session, tenantSlice.tenant.id, 'manage_services')) {
        return <AdminDashboard slice={tenantSlice} session={session} />;
      }
      return <AdminServices slice={tenantSlice} session={session} />;
    }
    if (pathname.startsWith('/admin/resources')) {
      if (!canUserAccess(session, tenantSlice.tenant.id, 'manage_resources')) {
        return <AdminDashboard slice={tenantSlice} session={session} />;
      }
      return <AdminResources slice={tenantSlice} session={session} />;
    }
    if (pathname.startsWith('/admin/availability')) {
      if (!canUserAccess(session, tenantSlice.tenant.id, 'manage_availability')) {
        return <AdminDashboard slice={tenantSlice} session={session} />;
      }
      return <AdminAvailability slice={tenantSlice} session={session} />;
    }
    if (pathname.startsWith('/admin/bookings')) {
      return <AdminBookings slice={tenantSlice} session={session} />;
    }
    if (pathname.startsWith('/admin/settings')) {
      if (!canUserAccess(session, tenantSlice.tenant.id, 'manage_settings')) {
        return <AdminDashboard slice={tenantSlice} session={session} />;
      }
      return <AdminSettings key={tenantSlice.tenant.id} slice={tenantSlice} session={session} />;
    }
    if (pathname.startsWith('/admin/guia')) {
      navigate('/readme', { tenantSlug: null, preserveTenant: false });
      return <ReadmePage />;
    }
    return <AdminDashboard slice={tenantSlice} session={session} />;
  }

  // Public booking page (/ or /book)
  return <PublicBookingPage key={tenantSlice.tenant.id} slice={tenantSlice} />;
}
