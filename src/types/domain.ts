export type CurrencyCode = 'CUP' | 'USD';

export type PlanId = 'basico' | 'profesional' | 'empresa';

export type TenantStatus = 'activo' | 'suspendido' | 'prueba';

export type ResourceType = 'mesa' | 'profesional' | 'sala' | 'equipo';

export type BookingStatus = 'pendiente' | 'confirmada' | 'cancelada' | 'completada';

export type UserRole = 'owner' | 'manager' | 'staff';

export type PaymentGatewayType = 'transfermovil' | 'enzona' | 'ambas' | 'ninguna';

export interface Tenant {
  id: string;
  slug: string;
  nombre: string;
  plan: PlanId;
  estado: TenantStatus;
  moneda: CurrencyCode;
  zonaHoraria: string;
  creadoEn: string;
  proximoCobro: string;
  categoria?: string;
  coverImageUrl?: string;
  onboardingCompletado?: boolean;
}

export interface BrandingSettings {
  logoUrl: string;
  colorPrimario: string;
  colorSecundario: string;
  nombreComercial: string;
  textoBienvenida: string;
}

export interface BookingRules {
  ventanaReservaDias: number;
  cancelacionHoras: number;
  bufferMin: number;
  requierePago: boolean;
  holdMinutos: number;
}

export interface IntegrationsSettings {
  pasarelaActiva: PaymentGatewayType;
  mockPayment: boolean;
  transfermovilNumeroComercio: string;
  transfermovilNombreComercio: string;
  enzonaMerchantAlias: string;
}

export interface Branch {
  id: string;
  tenantId: string;
  nombre: string;
  direccion: string;
  telefono: string;
  activa: boolean;
}

export interface Service {
  id: string;
  tenantId: string;
  nombre: string;
  descripcion: string;
  duracionMin: number;
  precio: number;
  moneda: CurrencyCode;
  branchId: string | null;
  activo: boolean;
}

export interface Resource {
  id: string;
  tenantId: string;
  branchId: string;
  tipo: ResourceType;
  nombre: string;
  capacidad: number;
  activo: boolean;
}

export interface AvailabilityRule {
  id: string;
  tenantId: string;
  resourceId: string;
  dayOfWeek: number; // 0 = Domingo ... 6 = Sábado
  startTime: string; // "HH:mm"
  endTime: string; // "HH:mm"
  activo: boolean;
}

export interface Customer {
  id: string;
  tenantId: string;
  nombre: string;
  telefono: string;
  email: string;
  creadoEn: string;
}

export interface Booking {
  id: string;
  tenantId: string;
  branchId: string;
  serviceId: string;
  resourceId: string;
  customerId: string;
  inicio: string; // ISO string
  fin: string; // ISO string
  estado: BookingStatus;
  monto: number;
  moneda: CurrencyCode;
  pagoRef: string | null;
  metodoPago: 'transfermovil' | 'enzona' | 'presencial' | null;
  holdExpira: string; // ISO string
  notas?: string;
  creadoEn: string;
  actualizadoEn: string;
}

export interface TenantUser {
  id: string;
  tenantId: string;
  email: string;
  nombre: string;
  role: UserRole;
  branchIds: string[]; // empty means all branches for owner
  passwordHash: string; // simulated client-side hash for local preview
  provider: 'password' | 'google';
  creadoEn: string;
}

export interface SessionState {
  userId: string;
  tenantId: string;
  email: string;
  nombre: string;
  role: UserRole;
  branchIds: string[];
  provider: 'password' | 'google';
}

export interface TenantDatabaseSlice {
  tenant: Tenant;
  branding: BrandingSettings;
  rules: BookingRules;
  integrations: IntegrationsSettings;
  branches: Branch[];
  services: Service[];
  resources: Resource[];
  availabilityRules: AvailabilityRule[];
  customers: Customer[];
  bookings: Booking[];
  users: TenantUser[];
}

export interface AppDatabase {
  version: number;
  tenants: Record<string, TenantDatabaseSlice>;
  slugToTenantId: Record<string, string>;
  session: SessionState | null;
}

export interface TimeSlot {
  inicio: string; // ISO
  fin: string; // ISO
  label: string; // "09:00"
  endLabel: string; // "09:45"
  disponible: boolean;
  motivo?: 'ocupado' | 'pasado' | 'fuera_ventana';
}
