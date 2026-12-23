import {
  AppDatabase,
  AvailabilityRule,
  Booking,
  BookingRules,
  BookingStatus,
  Branch,
  BrandingSettings,
  CurrencyCode,
  Customer,
  IntegrationsSettings,
  PlanId,
  Resource,
  Service,
  SessionState,
  Tenant,
  TenantDatabaseSlice,
  TenantUser,
  TimeSlot,
  UserRole,
} from '../types/domain';
import { PLANS } from './plans';
import { buildSeedDatabase } from './seed';
import {
  generateAvailableSlots,
  getMonthKey,
  rangesOverlapWithBuffer,
} from './time';
import { normalizeSlug, slugSchema } from './validation';

const STORAGE_KEY = 'reservacuba_db_v1';
const CONFLICT_ERROR_MSG = 'Esta franja ya no está disponible. Elige otro horario.';

type Listener = () => void;
const listeners = new Set<Listener>();

function uid(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36).slice(-4);
  return `${prefix}-${ts}${rand}`;
}

function loadDb(): AppDatabase {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = buildSeedDatabase();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as AppDatabase;
    if (!parsed || !parsed.tenants || !parsed.slugToTenantId) {
      const seed = buildSeedDatabase();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch {
    const seed = buildSeedDatabase();
    return seed;
  }
}

let memoryDb: AppDatabase = loadDb();

function persistAndNotify(nextDb: AppDatabase) {
  memoryDb = nextDb;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextDb));
  } catch {
    // Storage quota fallback: keep in memory
  }
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY && event.newValue) {
      try {
        memoryDb = JSON.parse(event.newValue) as AppDatabase;
        listeners.forEach((l) => l());
      } catch {
        // ignore malformed external event
      }
    }
  });
}

export function subscribeStore(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getDbSnapshot(): AppDatabase {
  return memoryDb;
}

export function resetDemoDatabase() {
  const seed = buildSeedDatabase();
  persistAndNotify(seed);
}

/**
 * Cancela automáticamente cualquier reserva en estado "pendiente" cuyo holdExpira haya vencido,
 * liberando la franja horaria de inmediato.
 */
export function sweepExpiredHolds(tenantId?: string): number {
  const nowMs = Date.now();
  let changed = 0;
  const tenantIds = tenantId ? [tenantId] : Object.keys(memoryDb.tenants);
  const nextTenants = { ...memoryDb.tenants };

  for (const tid of tenantIds) {
    const slice = nextTenants[tid];
    if (!slice) continue;
    let sliceChanged = false;
    const updatedBookings = slice.bookings.map((bk) => {
      if (
        bk.estado === 'pendiente' &&
        new Date(bk.holdExpira).getTime() < nowMs
      ) {
        sliceChanged = true;
        changed += 1;
        return {
          ...bk,
          estado: 'cancelada' as BookingStatus,
          notas: bk.notas
            ? `${bk.notas} · Cancelada automáticamente por expiración de retención.`
            : 'Cancelada automáticamente por expiración de retención.',
          actualizadoEn: new Date(nowMs).toISOString(),
        };
      }
      return bk;
    });

    if (sliceChanged) {
      nextTenants[tid] = {
        ...slice,
        bookings: updatedBookings,
      };
    }
  }

  if (changed > 0) {
    persistAndNotify({ ...memoryDb, tenants: nextTenants });
  }
  return changed;
}

// ----- READ HELPERS -----

export function listPublicTenants(): TenantDatabaseSlice[] {
  return Object.values(memoryDb.tenants);
}

export function resolveTenantBySlug(slug: string | null): TenantDatabaseSlice | null {
  if (!slug) return null;
  const normalized = slug.trim().toLowerCase();
  const tid = memoryDb.slugToTenantId[normalized];
  if (!tid) return null;
  return memoryDb.tenants[tid] ?? null;
}

export function getTenantSlice(tenantId: string): TenantDatabaseSlice | null {
  return memoryDb.tenants[tenantId] ?? null;
}

export function isSlugAvailable(slug: string): boolean {
  const normalized = normalizeSlug(slug);
  return !memoryDb.slugToTenantId[normalized];
}

export function getSession(): SessionState | null {
  return memoryDb.session;
}

export function canUserAccess(
  session: SessionState | null,
  tenantId: string,
  permission:
    | 'view_dashboard'
    | 'manage_bookings'
    | 'manage_branches'
    | 'manage_services'
    | 'manage_resources'
    | 'manage_availability'
    | 'manage_settings'
    | 'manage_billing'
    | 'manage_team',
  targetBranchId?: string | null
): boolean {
  if (!session || session.tenantId !== tenantId) return false;
  if (session.role === 'owner') return true;

  const branchAllowed =
    !targetBranchId ||
    session.branchIds.length === 0 ||
    session.branchIds.includes(targetBranchId);

  if (session.role === 'manager') {
    if (
      permission === 'manage_settings' ||
      permission === 'manage_billing' ||
      permission === 'manage_team' ||
      permission === 'manage_branches'
    ) {
      return false;
    }
    return branchAllowed;
  }

  // staff: view/manage bookings for assigned branch only
  if (permission === 'view_dashboard' || permission === 'manage_bookings') {
    return branchAllowed;
  }
  return false;
}

// ----- AUTH -----

export function signInWithEmail(
  tenantId: string,
  email: string,
  password: string
): { ok: true; session: SessionState } | { ok: false; error: string } {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return { ok: false, error: 'Negocio no encontrado.' };

  const normalizedEmail = email.trim().toLowerCase();
  const user = slice.users.find(
    (u) => u.email.toLowerCase() === normalizedEmail
  );
  if (!user || user.passwordHash !== password) {
    return {
      ok: false,
      error: 'Credenciales inválidas. Verifica tu correo y contraseña.',
    };
  }

  const session: SessionState = {
    userId: user.id,
    tenantId: user.tenantId,
    email: user.email,
    nombre: user.nombre,
    role: user.role,
    branchIds: user.branchIds,
    provider: user.provider,
  };
  persistAndNotify({ ...memoryDb, session });
  return { ok: true, session };
}

export function signInWithGoogleDemo(tenantId: string): {
  ok: true;
  session: SessionState;
} | { ok: false; error: string } {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return { ok: false, error: 'Negocio no encontrado.' };
  const owner = slice.users.find((u) => u.role === 'owner') ?? slice.users[0];
  if (!owner) return { ok: false, error: 'No hay cuentas configuradas en este negocio.' };

  const session: SessionState = {
    userId: owner.id,
    tenantId: owner.tenantId,
    email: owner.email,
    nombre: owner.nombre,
    role: owner.role,
    branchIds: owner.branchIds,
    provider: 'google',
  };
  persistAndNotify({ ...memoryDb, session });
  return { ok: true, session };
}

export function signInAsDemoRole(
  tenantId: string,
  role: UserRole
): { ok: true; session: SessionState } | { ok: false; error: string } {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return { ok: false, error: 'Negocio no encontrado.' };
  const match = slice.users.find((u) => u.role === role) ?? slice.users[0];
  if (!match) return { ok: false, error: 'Usuario de demostración no disponible.' };

  const session: SessionState = {
    userId: match.id,
    tenantId: match.tenantId,
    email: match.email,
    nombre: match.nombre,
    role: match.role,
    branchIds: match.branchIds,
    provider: match.provider,
  };
  persistAndNotify({ ...memoryDb, session });
  return { ok: true, session };
}

export function signOut() {
  persistAndNotify({ ...memoryDb, session: null });
}

// ----- PROVISIONING FLOW (/registro) -----

export function provisionTenant(input: {
  businessName: string;
  slug: string;
  ownerName: string;
  email: string;
  password: string;
  moneda: CurrencyCode;
  plan: PlanId;
}): { ok: true; tenant: Tenant; session: SessionState } | { ok: false; error: string } {
  const slugParsed = slugSchema.safeParse(input.slug.trim().toLowerCase());
  if (!slugParsed.success) {
    return {
      ok: false,
      error: slugParsed.error.issues[0]?.message ?? 'Subdominio inválido.',
    };
  }
  const slug = slugParsed.data;
  if (memoryDb.slugToTenantId[slug]) {
    return {
      ok: false,
      error: 'Este subdominio ya está ocupado. Prueba con otro nombre.',
    };
  }

  const now = new Date();
  const nextBilling = new Date(now.getTime() + 30 * 86_400_000).toISOString();
  const tenantId = uid('tenant');
  const branchId = uid('br');
  const ownerId = uid('usr');

  const tenant: Tenant = {
    id: tenantId,
    slug,
    nombre: input.businessName.trim(),
    plan: input.plan,
    estado: 'activo',
    moneda: input.moneda,
    zonaHoraria: 'America/Havana',
    creadoEn: now.toISOString(),
    proximoCobro: nextBilling,
    categoria: 'Negocio recién registrado',
    onboardingCompletado: false,
  };

  const branding: BrandingSettings = {
    logoUrl: '',
    colorPrimario: '#3B82F6',
    colorSecundario: '#10B981',
    nombreComercial: input.businessName.trim(),
    textoBienvenida: 'Reserva tu cita',
  };

  const rules: BookingRules = {
    ventanaReservaDias: 30,
    cancelacionHoras: 4,
    bufferMin: 10,
    requierePago: false,
    holdMinutos: 15,
  };

  const integrations: IntegrationsSettings = {
    pasarelaActiva: 'transfermovil',
    mockPayment: true,
    transfermovilNumeroComercio: '',
    transfermovilNombreComercio: input.businessName.trim(),
    enzonaMerchantAlias: slug,
  };

  const defaultBranch: Branch = {
    id: branchId,
    tenantId,
    nombre: 'Sucursal principal',
    direccion: 'Por configurar',
    telefono: '+53 50000000',
    activa: true,
  };

  const owner: TenantUser = {
    id: ownerId,
    tenantId,
    email: input.email.trim().toLowerCase(),
    nombre: input.ownerName.trim(),
    role: 'owner',
    branchIds: [],
    passwordHash: input.password,
    provider: 'password',
    creadoEn: now.toISOString(),
  };

  const slice: TenantDatabaseSlice = {
    tenant,
    branding,
    rules,
    integrations,
    branches: [defaultBranch],
    services: [],
    resources: [],
    availabilityRules: [],
    customers: [],
    bookings: [],
    users: [owner],
  };

  const session: SessionState = {
    userId: ownerId,
    tenantId,
    email: owner.email,
    nombre: owner.nombre,
    role: 'owner',
    branchIds: [],
    provider: 'password',
  };

  persistAndNotify({
    ...memoryDb,
    tenants: { ...memoryDb.tenants, [tenantId]: slice },
    slugToTenantId: { ...memoryDb.slugToTenantId, [slug]: tenantId },
    session,
  });

  return { ok: true, tenant, session };
}

// ----- PLAN QUOTA CHECKS -----

export function getTenantUsage(tenantId: string) {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return null;
  const plan = PLANS[slice.tenant.plan];
  const currentMonth = getMonthKey(new Date());
  const bookingsThisMonth = slice.bookings.filter(
    (b) => getMonthKey(b.creadoEn) === currentMonth && b.estado !== 'cancelada'
  ).length;

  return {
    plan,
    branchesCount: slice.branches.length,
    resourcesCount: slice.resources.length,
    bookingsThisMonth,
    canAddBranch:
      plan.maxBranches === null || slice.branches.length < plan.maxBranches,
    canAddResource:
      plan.maxResources === null || slice.resources.length < plan.maxResources,
    canAddBooking:
      plan.maxBookingsMes === null || bookingsThisMonth < plan.maxBookingsMes,
  };
}

// ----- BOOKING ENGINE -----

export function queryAvailableSlots(params: {
  tenantId: string;
  resourceId: string;
  serviceId: string;
  dateStr: string;
}): TimeSlot[] {
  sweepExpiredHolds(params.tenantId);
  const slice = memoryDb.tenants[params.tenantId];
  if (!slice) return [];

  const service = slice.services.find((s) => s.id === params.serviceId);
  if (!service) return [];

  return generateAvailableSlots({
    dateStr: params.dateStr,
    resourceId: params.resourceId,
    durationMin: service.duracionMin,
    bufferMin: slice.rules.bufferMin,
    ventanaReservaDias: slice.rules.ventanaReservaDias,
    availabilityRules: slice.availabilityRules,
    existingBookings: slice.bookings,
  });
}

/**
 * Creación transaccional de reserva con validación de solapamiento y buffer.
 * Equivale a runTransaction en Cloud Firestore.
 */
export function createBookingAtomic(input: {
  tenantId: string;
  branchId: string;
  serviceId: string;
  resourceId: string;
  inicioIso: string;
  customer: { nombre: string; telefono: string; email: string; notas?: string };
  metodoPago?: 'transfermovil' | 'enzona' | 'presencial' | null;
}): { ok: true; booking: Booking; customer: Customer } | { ok: false; error: string } {
  sweepExpiredHolds(input.tenantId);

  const slice = memoryDb.tenants[input.tenantId];
  if (!slice) return { ok: false, error: 'Negocio no encontrado.' };

  const usage = getTenantUsage(input.tenantId);
  if (usage && !usage.canAddBooking) {
    return {
      ok: false,
      error: `Este negocio alcanzó el límite mensual de reservas de su plan ${usage.plan.nombre}.`,
    };
  }

  const branch = slice.branches.find((b) => b.id === input.branchId && b.activa);
  const service = slice.services.find((s) => s.id === input.serviceId && s.activo);
  const resource = slice.resources.find(
    (r) => r.id === input.resourceId && r.branchId === input.branchId && r.activo
  );

  if (!branch || !service || !resource) {
    return {
      ok: false,
      error: 'La sucursal, servicio o recurso seleccionado no está disponible.',
    };
  }

  const startMs = new Date(input.inicioIso).getTime();
  if (Number.isNaN(startMs) || startMs <= Date.now()) {
    return { ok: false, error: 'Selecciona una fecha y hora futura.' };
  }
  const endMs = startMs + service.duracionMin * 60_000;

  // Conflict check with bufferMin
  const bufferMin = slice.rules.bufferMin;
  const hasOverlap = slice.bookings.some((existing) => {
    if (existing.resourceId !== resource.id) return false;
    if (existing.estado !== 'pendiente' && existing.estado !== 'confirmada') return false;
    return rangesOverlapWithBuffer(
      new Date(existing.inicio).getTime(),
      new Date(existing.fin).getTime(),
      startMs,
      endMs,
      bufferMin
    );
  });

  if (hasOverlap) {
    return { ok: false, error: CONFLICT_ERROR_MSG };
  }

  const now = new Date();
  const normalizedEmail = input.customer.email.trim().toLowerCase();
  const normalizedPhone = input.customer.telefono.trim();

  // Reuse customer document across branches within the same tenant
  let customer = slice.customers.find(
    (c) =>
      c.email.toLowerCase() === normalizedEmail ||
      c.telefono.replace(/\s+/g, '') === normalizedPhone.replace(/\s+/g, '')
  );

  let nextCustomers = slice.customers;
  if (!customer) {
    customer = {
      id: uid('cus'),
      tenantId: input.tenantId,
      nombre: input.customer.nombre.trim(),
      telefono: normalizedPhone,
      email: normalizedEmail,
      creadoEn: now.toISOString(),
    };
    nextCustomers = [...slice.customers, customer];
  } else if (customer.nombre !== input.customer.nombre.trim()) {
    customer = { ...customer, nombre: input.customer.nombre.trim() };
    nextCustomers = slice.customers.map((c) => (c.id === customer!.id ? customer! : c));
  }

  const holdMin = slice.rules.holdMinutos || 15;
  const booking: Booking = {
    id: uid('bk'),
    tenantId: input.tenantId,
    branchId: branch.id,
    serviceId: service.id,
    resourceId: resource.id,
    customerId: customer.id,
    inicio: new Date(startMs).toISOString(),
    fin: new Date(endMs).toISOString(),
    estado: 'pendiente',
    monto: service.precio,
    moneda: service.moneda,
    pagoRef: null,
    metodoPago: input.metodoPago ?? (slice.rules.requierePago ? 'transfermovil' : 'presencial'),
    holdExpira: new Date(now.getTime() + holdMin * 60_000).toISOString(),
    notas: input.customer.notas?.trim() || undefined,
    creadoEn: now.toISOString(),
    actualizadoEn: now.toISOString(),
  };

  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [input.tenantId]: {
        ...slice,
        customers: nextCustomers,
        bookings: [booking, ...slice.bookings],
      },
    },
  });

  return { ok: true, booking, customer };
}

export function confirmBookingPayment(
  tenantId: string,
  bookingId: string,
  pagoRef: string,
  metodoPago: 'transfermovil' | 'enzona'
): { ok: true; booking: Booking } | { ok: false; error: string } {
  sweepExpiredHolds(tenantId);
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return { ok: false, error: 'Negocio no encontrado.' };

  const target = slice.bookings.find((b) => b.id === bookingId);
  if (!target) return { ok: false, error: 'Reserva no encontrada.' };
  if (target.estado === 'cancelada') {
    return {
      ok: false,
      error: 'Esta reserva fue cancelada o expiró su tiempo de retención.',
    };
  }

  const updated: Booking = {
    ...target,
    estado: 'confirmada',
    pagoRef,
    metodoPago,
    actualizadoEn: new Date().toISOString(),
  };

  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [tenantId]: {
        ...slice,
        bookings: slice.bookings.map((b) => (b.id === bookingId ? updated : b)),
      },
    },
  });

  return { ok: true, booking: updated };
}

export function cancelBookingByCustomer(
  tenantId: string,
  bookingId: string
): { ok: true; booking: Booking } | { ok: false; error: string } {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return { ok: false, error: 'Negocio no encontrado.' };

  const target = slice.bookings.find((b) => b.id === bookingId);
  if (!target) return { ok: false, error: 'Reserva no encontrada.' };
  if (target.estado === 'cancelada') {
    return { ok: true, booking: target };
  }
  if (target.estado === 'completada') {
    return { ok: false, error: 'No puedes cancelar una reserva completada.' };
  }

  const hoursUntil =
    (new Date(target.inicio).getTime() - Date.now()) / 3_600_000;
  if (
    target.estado === 'confirmada' &&
    hoursUntil < slice.rules.cancelacionHoras
  ) {
    return {
      ok: false,
      error: `Solo se permiten cancelaciones con al menos ${slice.rules.cancelacionHoras} horas de anticipación.`,
    };
  }

  const updated: Booking = {
    ...target,
    estado: 'cancelada',
    actualizadoEn: new Date().toISOString(),
  };

  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [tenantId]: {
        ...slice,
        bookings: slice.bookings.map((b) => (b.id === bookingId ? updated : b)),
      },
    },
  });

  return { ok: true, booking: updated };
}

export function updateBookingStatusAdmin(
  tenantId: string,
  bookingId: string,
  estado: BookingStatus,
  pagoRef?: string | null
): { ok: true; booking: Booking } | { ok: false; error: string } {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return { ok: false, error: 'Negocio no encontrado.' };
  const target = slice.bookings.find((b) => b.id === bookingId);
  if (!target) return { ok: false, error: 'Reserva no encontrada.' };

  const updated: Booking = {
    ...target,
    estado,
    pagoRef: pagoRef !== undefined ? pagoRef : target.pagoRef,
    actualizadoEn: new Date().toISOString(),
  };

  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [tenantId]: {
        ...slice,
        bookings: slice.bookings.map((b) => (b.id === bookingId ? updated : b)),
      },
    },
  });

  return { ok: true, booking: updated };
}

// ----- ADMIN CRUD: BRANCHES -----

export function saveBranch(
  tenantId: string,
  data: Omit<Branch, 'id' | 'tenantId'> & { id?: string }
): { ok: true; branch: Branch } | { ok: false; error: string } {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return { ok: false, error: 'Negocio no encontrado.' };

  if (data.id) {
    const branch: Branch = {
      id: data.id,
      tenantId,
      nombre: data.nombre,
      direccion: data.direccion,
      telefono: data.telefono,
      activa: data.activa,
    };
    persistAndNotify({
      ...memoryDb,
      tenants: {
        ...memoryDb.tenants,
        [tenantId]: {
          ...slice,
          branches: slice.branches.map((b) => (b.id === data.id ? branch : b)),
        },
      },
    });
    return { ok: true, branch };
  }

  const usage = getTenantUsage(tenantId);
  if (usage && !usage.canAddBranch) {
    return {
      ok: false,
      error: `Has alcanzado el límite de ${usage.plan.maxBranches} sucursal(es) del plan ${usage.plan.nombre}. Actualiza tu plan para agregar más.`,
    };
  }

  const branch: Branch = {
    id: uid('br'),
    tenantId,
    nombre: data.nombre,
    direccion: data.direccion,
    telefono: data.telefono,
    activa: data.activa,
  };
  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [tenantId]: {
        ...slice,
        branches: [...slice.branches, branch],
      },
    },
  });
  return { ok: true, branch };
}

export function deleteBranch(
  tenantId: string,
  branchId: string
): { ok: true } | { ok: false; error: string } {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return { ok: false, error: 'Negocio no encontrado.' };
  if (slice.branches.length <= 1) {
    return { ok: false, error: 'El negocio debe mantener al menos una sucursal.' };
  }
  const hasResources = slice.resources.some((r) => r.branchId === branchId);
  if (hasResources) {
    return {
      ok: false,
      error: 'Reasigna o elimina los recursos de esta sucursal antes de borrarla.',
    };
  }

  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [tenantId]: {
        ...slice,
        branches: slice.branches.filter((b) => b.id !== branchId),
      },
    },
  });
  return { ok: true };
}

// ----- ADMIN CRUD: SERVICES -----

export function saveService(
  tenantId: string,
  data: Omit<Service, 'id' | 'tenantId'> & { id?: string }
): { ok: true; service: Service } | { ok: false; error: string } {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return { ok: false, error: 'Negocio no encontrado.' };

  const service: Service = {
    id: data.id ?? uid('srv'),
    tenantId,
    nombre: data.nombre,
    descripcion: data.descripcion,
    duracionMin: data.duracionMin,
    precio: data.precio,
    moneda: data.moneda,
    branchId: data.branchId,
    activo: data.activo,
  };

  const nextServices = data.id
    ? slice.services.map((s) => (s.id === data.id ? service : s))
    : [...slice.services, service];

  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [tenantId]: {
        ...slice,
        services: nextServices,
      },
    },
  });
  return { ok: true, service };
}

export function deleteService(tenantId: string, serviceId: string) {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return;
  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [tenantId]: {
        ...slice,
        services: slice.services.filter((s) => s.id !== serviceId),
      },
    },
  });
}

// ----- ADMIN CRUD: RESOURCES -----

export function saveResource(
  tenantId: string,
  data: Omit<Resource, 'id' | 'tenantId'> & { id?: string }
): { ok: true; resource: Resource } | { ok: false; error: string } {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return { ok: false, error: 'Negocio no encontrado.' };

  if (data.id) {
    const resource: Resource = {
      id: data.id,
      tenantId,
      branchId: data.branchId,
      tipo: data.tipo,
      nombre: data.nombre,
      capacidad: data.capacidad,
      activo: data.activo,
    };
    persistAndNotify({
      ...memoryDb,
      tenants: {
        ...memoryDb.tenants,
        [tenantId]: {
          ...slice,
          resources: slice.resources.map((r) => (r.id === data.id ? resource : r)),
        },
      },
    });
    return { ok: true, resource };
  }

  const usage = getTenantUsage(tenantId);
  if (usage && !usage.canAddResource) {
    return {
      ok: false,
      error: `Has alcanzado el límite de ${usage.plan.maxResources} recursos del plan ${usage.plan.nombre}. Actualiza tu plan para continuar.`,
    };
  }

  const resourceId = uid('res');
  const resource: Resource = {
    id: resourceId,
    tenantId,
    branchId: data.branchId,
    tipo: data.tipo,
    nombre: data.nombre,
    capacidad: data.capacidad,
    activo: data.activo,
  };

  // Seed default Mon–Sat 09:00–18:00 schedule so newly created resource is immediately bookable
  const defaultRules: AvailabilityRule[] = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    id: `av-${resourceId}-${day}`,
    tenantId,
    resourceId,
    dayOfWeek: day,
    startTime: '09:00',
    endTime: '18:00',
    activo: day >= 1 && day <= 6,
  }));

  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [tenantId]: {
        ...slice,
        resources: [...slice.resources, resource],
        availabilityRules: [...slice.availabilityRules, ...defaultRules],
      },
    },
  });
  return { ok: true, resource };
}

export function deleteResource(tenantId: string, resourceId: string) {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return;
  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [tenantId]: {
        ...slice,
        resources: slice.resources.filter((r) => r.id !== resourceId),
        availabilityRules: slice.availabilityRules.filter(
          (a) => a.resourceId !== resourceId
        ),
      },
    },
  });
}

// ----- AVAILABILITY RULES -----

export function saveResourceAvailability(
  tenantId: string,
  resourceId: string,
  rules: Array<Pick<AvailabilityRule, 'dayOfWeek' | 'startTime' | 'endTime' | 'activo'>>
) {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return;
  const others = slice.availabilityRules.filter((r) => r.resourceId !== resourceId);
  const next: AvailabilityRule[] = rules.map((r) => ({
    id: `av-${resourceId}-${r.dayOfWeek}`,
    tenantId,
    resourceId,
    dayOfWeek: r.dayOfWeek,
    startTime: r.startTime,
    endTime: r.endTime,
    activo: r.activo,
  }));

  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [tenantId]: {
        ...slice,
        availabilityRules: [...others, ...next],
      },
    },
  });
}

// ----- SETTINGS, TEAM & BILLING -----

export function updateBranding(tenantId: string, branding: BrandingSettings) {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return;
  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [tenantId]: { ...slice, branding },
    },
  });
}

export function updateRules(tenantId: string, rules: BookingRules) {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return;
  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [tenantId]: { ...slice, rules },
    },
  });
}

export function updateIntegrations(
  tenantId: string,
  integrations: IntegrationsSettings
) {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return;
  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [tenantId]: { ...slice, integrations },
    },
  });
}

export function updateTenantCurrencyAndPlan(
  tenantId: string,
  updates: { moneda?: CurrencyCode; plan?: PlanId; proximoCobro?: string; onboardingCompletado?: boolean }
) {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return;
  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [tenantId]: {
        ...slice,
        tenant: { ...slice.tenant, ...updates },
      },
    },
  });
}

export function renewTenantPlan(tenantId: string, plan?: PlanId): Tenant | null {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return null;
  const nextDate = new Date(Date.now() + 30 * 86_400_000).toISOString();
  const updatedTenant: Tenant = {
    ...slice.tenant,
    plan: plan ?? slice.tenant.plan,
    estado: 'activo',
    proximoCobro: nextDate,
  };
  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [tenantId]: {
        ...slice,
        tenant: updatedTenant,
      },
    },
  });
  return updatedTenant;
}

export function addTeamMember(
  tenantId: string,
  input: {
    nombre: string;
    email: string;
    password: string;
    role: UserRole;
    branchIds: string[];
  }
): { ok: true; user: TenantUser } | { ok: false; error: string } {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return { ok: false, error: 'Negocio no encontrado.' };
  const email = input.email.trim().toLowerCase();
  if (slice.users.some((u) => u.email.toLowerCase() === email)) {
    return { ok: false, error: 'Ya existe un miembro con este correo.' };
  }

  const user: TenantUser = {
    id: uid('usr'),
    tenantId,
    email,
    nombre: input.nombre.trim(),
    role: input.role,
    branchIds: input.role === 'owner' ? [] : input.branchIds,
    passwordHash: input.password,
    provider: 'password',
    creadoEn: new Date().toISOString(),
  };

  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [tenantId]: {
        ...slice,
        users: [...slice.users, user],
      },
    },
  });
  return { ok: true, user };
}

export function removeTeamMember(
  tenantId: string,
  userId: string
): { ok: true } | { ok: false; error: string } {
  const slice = memoryDb.tenants[tenantId];
  if (!slice) return { ok: false, error: 'Negocio no encontrado.' };
  const target = slice.users.find((u) => u.id === userId);
  if (!target) return { ok: false, error: 'Miembro no encontrado.' };
  if (target.role === 'owner') {
    return { ok: false, error: 'No puedes eliminar al propietario principal.' };
  }

  persistAndNotify({
    ...memoryDb,
    tenants: {
      ...memoryDb.tenants,
      [tenantId]: {
        ...slice,
        users: slice.users.filter((u) => u.id !== userId),
      },
    },
  });
  return { ok: true };
}
