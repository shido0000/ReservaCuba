import { PlanId } from '../types/domain';

export interface PlanDefinition {
  id: PlanId;
  nombre: string;
  subtitulo: string;
  precioCupMes: number;
  precioUsdRef: number;
  maxResources: number | null; // null = ilimitado
  maxBookingsMes: number | null;
  maxBranches: number | null;
  caracteristicas: string[];
}

export const PLANS: Record<PlanId, PlanDefinition> = {
  basico: {
    id: 'basico',
    nombre: 'Básico',
    subtitulo: 'Para emprendedores y negocios de una sede',
    precioCupMes: 599,
    precioUsdRef: 5,
    maxResources: 3,
    maxBookingsMes: 100,
    maxBranches: 1,
    caracteristicas: [
      'Subdominio propio .reservacuba.app',
      'Hasta 3 recursos y 1 sucursal',
      '100 reservas mensuales',
      'Branding básico y reglas de cancelación',
    ],
  },
  profesional: {
    id: 'profesional',
    nombre: 'Profesional',
    subtitulo: 'Para salones, barberías y clínicas en crecimiento',
    precioCupMes: 1299,
    precioUsdRef: 11,
    maxResources: 15,
    maxBookingsMes: 1000,
    maxBranches: 3,
    caracteristicas: [
      'Hasta 15 recursos y 3 sucursales',
      '1,000 reservas mensuales',
      'Integración Transfermóvil y Enzona',
      'Roles de equipo (Propietario, Gerente, Personal)',
    ],
  },
  empresa: {
    id: 'empresa',
    nombre: 'Empresa',
    subtitulo: 'Para grupos gastronómicos y cadenas multisucursal',
    precioCupMes: 2499,
    precioUsdRef: 21,
    maxResources: null,
    maxBookingsMes: null,
    maxBranches: null,
    caracteristicas: [
      'Recursos, sucursales y reservas ilimitadas',
      'Moneda dual CUP / USD por negocio',
      'Soporte prioritario y reglas personalizadas',
      'Exportación y auditoría avanzada de agenda',
    ],
  },
};

export const PLAN_LIST: PlanDefinition[] = [
  PLANS.basico,
  PLANS.profesional,
  PLANS.empresa,
];

export function formatLimit(limit: number | null): string {
  return limit === null ? 'Ilimitado' : limit.toLocaleString('es-CU');
}

export function getNextPlan(current: PlanId): PlanId | null {
  if (current === 'basico') return 'profesional';
  if (current === 'profesional') return 'empresa';
  return null;
}
