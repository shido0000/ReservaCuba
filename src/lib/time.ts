import { AvailabilityRule, Booking, CurrencyCode, TimeSlot } from '../types/domain';

export const DEFAULT_TIMEZONE = 'America/Havana';

export const DAY_NAMES_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

export const DAY_SHORT_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export const RESOURCE_TYPE_LABELS: Record<string, string> = {
  mesa: 'Mesa',
  profesional: 'Profesional',
  sala: 'Sala',
  equipo: 'Equipo',
};

export const BOOKING_STATUS_LABELS: Record<string, string> = {
  pendiente: 'Pendiente',
  confirmada: 'Confirmada',
  cancelada: 'Cancelada',
  completada: 'Completada',
};

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const formatted = new Intl.NumberFormat('es-CU', {
    minimumFractionDigits: currency === 'USD' ? 2 : 0,
    maximumFractionDigits: currency === 'USD' ? 2 : 0,
  }).format(amount);
  return currency === 'USD' ? `US$${formatted}` : `${formatted} CUP`;
}

export function formatDateES(isoOrDate: string | Date, timeZone = DEFAULT_TIMEZONE): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat('es-CU', {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatShortDateES(isoOrDate: string | Date, timeZone = DEFAULT_TIMEZONE): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat('es-CU', {
    timeZone,
    day: 'numeric',
    month: 'short',
  }).format(d);
}

export function formatTimeES(isoOrDate: string | Date, timeZone = DEFAULT_TIMEZONE): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat('es-CU', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export function toDateInputValue(date: Date, timeZone = DEFAULT_TIMEZONE): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function getDayOfWeekFromDateStr(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay();
}

export function combineDateAndTime(dateStr: string, timeStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  // Treat slot times as local wall clock for consistent browser preview
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

export function isSameDay(a: Date | string, b: Date | string, timeZone = DEFAULT_TIMEZONE): boolean {
  return (
    toDateInputValue(typeof a === 'string' ? new Date(a) : a, timeZone) ===
    toDateInputValue(typeof b === 'string' ? new Date(b) : b, timeZone)
  );
}

export function rangesOverlapWithBuffer(
  existingStartMs: number,
  existingEndMs: number,
  newStartMs: number,
  newEndMs: number,
  bufferMin: number
): boolean {
  const bufMs = Math.max(0, bufferMin) * 60_000;
  // Extend effective end time by bufferMin on both sides so gaps respect turnaround buffer
  return existingStartMs < newEndMs + bufMs && existingEndMs + bufMs > newStartMs;
}

export function generateAvailableSlots(params: {
  dateStr: string;
  resourceId: string;
  durationMin: number;
  bufferMin: number;
  ventanaReservaDias: number;
  availabilityRules: AvailabilityRule[];
  existingBookings: Booking[];
  now?: Date;
}): TimeSlot[] {
  const {
    dateStr,
    resourceId,
    durationMin,
    bufferMin,
    ventanaReservaDias,
    availabilityRules,
    existingBookings,
    now = new Date(),
  } = params;

  const dayOfWeek = getDayOfWeekFromDateStr(dateStr);
  const dayRules = availabilityRules.filter(
    (r) => r.resourceId === resourceId && r.dayOfWeek === dayOfWeek && r.activo
  );

  if (dayRules.length === 0) return [];

  const maxDate = new Date(now.getTime() + ventanaReservaDias * 86_400_000);
  const activeBookings = existingBookings.filter(
    (b) =>
      b.resourceId === resourceId &&
      (b.estado === 'pendiente' || b.estado === 'confirmada')
  );

  const stepMin = Math.max(15, Math.min(30, durationMin));
  const slots: TimeSlot[] = [];

  for (const rule of dayRules) {
    const startWindow = combineDateAndTime(dateStr, rule.startTime);
    const endWindow = combineDateAndTime(dateStr, rule.endTime);
    let cursor = startWindow.getTime();
    const limit = endWindow.getTime();

    while (cursor + durationMin * 60_000 <= limit) {
      const slotStart = cursor;
      const slotEnd = cursor + durationMin * 60_000;
      const startObj = new Date(slotStart);
      const endObj = new Date(slotEnd);

      const label = `${String(startObj.getHours()).padStart(2, '0')}:${String(
        startObj.getMinutes()
      ).padStart(2, '0')}`;
      const endLabel = `${String(endObj.getHours()).padStart(2, '0')}:${String(
        endObj.getMinutes()
      ).padStart(2, '0')}`;

      let disponible = true;
      let motivo: TimeSlot['motivo'];

      if (slotStart <= now.getTime() + 5 * 60_000) {
        disponible = false;
        motivo = 'pasado';
      } else if (slotStart > maxDate.getTime()) {
        disponible = false;
        motivo = 'fuera_ventana';
      } else {
        const hasConflict = activeBookings.some((b) =>
          rangesOverlapWithBuffer(
            new Date(b.inicio).getTime(),
            new Date(b.fin).getTime(),
            slotStart,
            slotEnd,
            bufferMin
          )
        );
        if (hasConflict) {
          disponible = false;
          motivo = 'ocupado';
        }
      }

      slots.push({
        inicio: startObj.toISOString(),
        fin: endObj.toISOString(),
        label,
        endLabel,
        disponible,
        motivo,
      });

      cursor += stepMin * 60_000;
    }
  }

  return slots;
}

export function formatCountdown(expiresIso: string, nowMs = Date.now()): string {
  const diff = Math.max(0, new Date(expiresIso).getTime() - nowMs);
  const totalSec = Math.floor(diff / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getMonthKey(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
