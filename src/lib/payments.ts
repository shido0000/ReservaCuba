import { CurrencyCode, IntegrationsSettings } from '../types/domain';

export interface PaymentInitRequest {
  bookingId: string;
  tenantId: string;
  amount: number;
  currency: CurrencyCode;
  description: string;
  customerPhone: string;
  settings: IntegrationsSettings;
}

export interface PaymentInitResponse {
  gateway: 'transfermovil' | 'enzona';
  reference: string;
  qrPayload: string;
  redirectUrl: string | null;
  status: 'pending' | 'paid' | 'failed';
  instructions: string;
  isMock: boolean;
}

export interface PaymentVerifyResponse {
  reference: string;
  status: 'pending' | 'paid' | 'failed';
  paidAt: string | null;
  gateway: 'transfermovil' | 'enzona';
}

export interface PaymentGateway {
  readonly id: 'transfermovil' | 'enzona';
  readonly displayName: string;
  initiatePayment(req: PaymentInitRequest): Promise<PaymentInitResponse>;
  verifyPayment(reference: string, mockPayment: boolean): Promise<PaymentVerifyResponse>;
}

function buildRef(prefix: string, bookingId: string): string {
  const tail = bookingId.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${tail}-${rand}`;
}

/**
 * Transfermóvil / Bulevar MiTransfer Adapter.
 * En producción, la creación del QR y la verificación del webhook se ejecutan
 * exclusivamente en Cloud Run / Firebase Functions sin exponer credenciales.
 */
export class TransfermovilAdapter implements PaymentGateway {
  readonly id = 'transfermovil' as const;
  readonly displayName = 'Transfermóvil (Bulevar MiTransfer)';

  async initiatePayment(req: PaymentInitRequest): Promise<PaymentInitResponse> {
    const reference = buildRef('TMV', req.bookingId);
    const merchant = req.settings.transfermovilNumeroComercio || '50000000';
    const qrPayload = JSON.stringify({
      canal: 'BULEVAR_MITRANSFER',
      id_transaccion: reference,
      comercio: merchant,
      importe: req.amount,
      moneda: req.currency,
      concepto: req.description,
      mock: req.settings.mockPayment,
    });

    if (!req.settings.mockPayment) {
      // Endpoint de referencia para proxy server-side en producción
      return {
        gateway: 'transfermovil',
        reference,
        qrPayload,
        redirectUrl: `/api/payments/transfermovil/qr?ref=${encodeURIComponent(reference)}`,
        status: 'pending',
        instructions: `Escanea el código QR desde Transfermóvil o transfiere ${req.amount} ${req.currency} al comercio ${merchant} con referencia ${reference}.`,
        isMock: false,
      };
    }

    return {
      gateway: 'transfermovil',
      reference,
      qrPayload,
      redirectUrl: null,
      status: 'pending',
      instructions: `Escanea el código QR de Bulevar MiTransfer o confirma la simulación de pago (${req.amount} ${req.currency}) para validar la reserva automáticamente en 3 segundos.`,
      isMock: true,
    };
  }

  async verifyPayment(reference: string, mockPayment: boolean): Promise<PaymentVerifyResponse> {
    if (mockPayment) {
      return {
        reference,
        status: 'paid',
        paidAt: new Date().toISOString(),
        gateway: 'transfermovil',
      };
    }
    return {
      reference,
      status: 'pending',
      paidAt: null,
      gateway: 'transfermovil',
    };
  }
}

/**
 * Enzona Adapter.
 * En producción, la autenticación OAuth contra api.enzona.net y el polling
 * se ejecutan a través de un proxy server-side.
 */
export class EnzonaAdapter implements PaymentGateway {
  readonly id = 'enzona' as const;
  readonly displayName = 'Enzona (Pago en línea)';

  async initiatePayment(req: PaymentInitRequest): Promise<PaymentInitResponse> {
    const reference = buildRef('ENZ', req.bookingId);
    const alias = req.settings.enzonaMerchantAlias || 'reservacuba-demo';
    const qrPayload = `https://pago.enzona.net/checkout?merchant=${encodeURIComponent(
      alias
    )}&ref=${encodeURIComponent(reference)}&amount=${req.amount}&currency=${req.currency}`;

    return {
      gateway: 'enzona',
      reference,
      qrPayload,
      redirectUrl: req.settings.mockPayment
        ? null
        : `/api/payments/enzona/checkout?ref=${encodeURIComponent(reference)}`,
      status: 'pending',
      instructions: req.settings.mockPayment
        ? `Orden iniciada en Enzona (${alias}) por ${req.amount} ${req.currency}. Modo simulación activo: se confirmará automáticamente en 3 segundos.`
        : `Serás redirigido a Enzona (${alias}) para completar el pago de ${req.amount} ${req.currency}.`,
      isMock: req.settings.mockPayment,
    };
  }

  async verifyPayment(reference: string, mockPayment: boolean): Promise<PaymentVerifyResponse> {
    if (mockPayment) {
      return {
        reference,
        status: 'paid',
        paidAt: new Date().toISOString(),
        gateway: 'enzona',
      };
    }
    return {
      reference,
      status: 'pending',
      paidAt: null,
      gateway: 'enzona',
    };
  }
}

export function getPaymentAdapter(type: 'transfermovil' | 'enzona'): PaymentGateway {
  return type === 'enzona' ? new EnzonaAdapter() : new TransfermovilAdapter();
}

/**
 * Deterministic visual QR-like matrix SVG generator from any reference payload
 * so Transfermóvil / Enzona mock QR codes render sharply with zero external libs.
 */
export function buildQrMatrix(payload: string, size = 21): boolean[][] {
  const matrix: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        matrix[r0 + r][c0 + c] = border || inner;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;

      hash ^= (r * 31 + c * 17) >>> 0;
      hash = Math.imul(hash, 16777619);
      matrix[r][c] = (hash & 1) === 1;
    }
  }

  return matrix;
}
