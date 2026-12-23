import { z } from 'zod';

export const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])?$/;
export const CUBAN_PHONE_REGEX = /^(\+?53[\s-]?)?([2345]\d{7}|5\d{7}|7\d{7})$/;
export const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

export const RESERVED_SLUGS = new Set([
  'www',
  'api',
  'admin',
  'app',
  'registro',
  'login',
  'soporte',
  'mail',
  'reservacuba',
  'static',
  'cdn',
  'docs',
]);

export function normalizeSlug(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 30);
}

export function cleanCubanPhone(input: string): string {
  return input.replace(/[^\d+]/g, '');
}

export const slugSchema = z
  .string()
  .min(3, 'El subdominio debe tener al menos 3 caracteres.')
  .max(30, 'El subdominio no puede superar los 30 caracteres.')
  .regex(
    /^[a-z0-9-]+$/,
    'Solo se permiten letras minúsculas, números y guiones.'
  )
  .refine(
    (val) => !val.startsWith('-') && !val.endsWith('-'),
    'El subdominio no puede iniciar ni terminar con guion.'
  )
  .refine(
    (val) => !RESERVED_SLUGS.has(val),
    'Este subdominio está reservado por la plataforma.'
  );

export const cubanPhoneSchema = z
  .string()
  .trim()
  .refine((val) => {
    const cleaned = val.replace(/[\s()-]/g, '');
    return CUBAN_PHONE_REGEX.test(cleaned);
  }, 'Ingresa un teléfono cubano válido (ej. +53 52345678 o 52345678).');

export const registrationSchema = z.object({
  businessName: z
    .string()
    .trim()
    .min(2, 'Ingresa el nombre de tu negocio.')
    .max(80, 'El nombre no debe exceder 80 caracteres.'),
  slug: slugSchema,
  email: z.string().trim().email('Ingresa un correo electrónico válido.'),
  password: z
    .string()
    .min(6, 'La contraseña debe tener al menos 6 caracteres.')
    .max(100),
  ownerName: z
    .string()
    .trim()
    .min(2, 'Ingresa tu nombre completo.')
    .max(80),
  moneda: z.enum(['CUP', 'USD']),
  plan: z.enum(['basico', 'profesional', 'empresa']),
});

export const customerSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, 'Ingresa tu nombre y apellidos.')
    .max(80, 'El nombre es demasiado largo.'),
  telefono: cubanPhoneSchema,
  email: z.string().trim().email('Ingresa un correo electrónico válido.'),
  notas: z.string().trim().max(300).optional(),
});

export const branchSchema = z.object({
  nombre: z.string().trim().min(2, 'Nombre requerido.').max(80),
  direccion: z.string().trim().min(4, 'Dirección requerida.').max(140),
  telefono: cubanPhoneSchema,
  activa: z.boolean(),
});

export const serviceSchema = z.object({
  nombre: z.string().trim().min(2, 'Nombre requerido.').max(80),
  descripcion: z.string().trim().max(240),
  duracionMin: z.number().int().min(10, 'Mínimo 10 min.').max(480, 'Máximo 480 min.'),
  precio: z.number().min(0, 'El precio no puede ser negativo.').max(1000000),
  moneda: z.enum(['CUP', 'USD']),
  branchId: z.string().nullable(),
  activo: z.boolean(),
});

export const resourceSchema = z.object({
  nombre: z.string().trim().min(2, 'Nombre requerido.').max(80),
  branchId: z.string().min(1, 'Selecciona una sucursal.'),
  tipo: z.enum(['mesa', 'profesional', 'sala', 'equipo']),
  capacidad: z.number().int().min(1, 'Mínimo 1.').max(200, 'Máximo 200.'),
  activo: z.boolean(),
});

export const rulesSchema = z.object({
  ventanaReservaDias: z.number().int().min(1).max(365),
  cancelacionHoras: z.number().int().min(0).max(168),
  bufferMin: z.number().int().min(0).max(120),
  requierePago: z.boolean(),
  holdMinutos: z.number().int().min(5).max(60),
});

export const brandingSchema = z.object({
  nombreComercial: z.string().trim().min(2).max(80),
  textoBienvenida: z.string().trim().min(4).max(200),
  colorPrimario: z.string().regex(HEX_COLOR_REGEX, 'Color hexadecimal inválido.'),
  colorSecundario: z.string().regex(HEX_COLOR_REGEX, 'Color hexadecimal inválido.'),
  logoUrl: z.string().trim().max(300),
});
