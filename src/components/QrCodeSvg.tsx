import { useMemo } from 'react';
import { buildQrMatrix } from '../lib/payments';

interface QrCodeSvgProps {
  payload: string;
  size?: number;
  label?: string;
}

export function QrCodeSvg({ payload, size = 168, label = 'Código QR de pago' }: QrCodeSvgProps) {
  const matrix = useMemo(() => buildQrMatrix(payload, 21), [payload]);
  const cells = matrix.length;
  const viewSize = cells + 2;

  return (
    <div
      className="inline-flex items-center justify-center rounded-xl bg-white p-3"
      style={{ width: size + 24, height: size + 24 }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${viewSize} ${viewSize}`}
        role="img"
        aria-label={label}
        shapeRendering="crispEdges"
      >
        <rect x="0" y="0" width={viewSize} height={viewSize} fill="#FFFFFF" />
        {matrix.map((row, r) =>
          row.map((on, c) =>
            on ? (
              <rect
                key={`${r}-${c}`}
                x={c + 1}
                y={r + 1}
                width={1}
                height={1}
                fill="#0F172A"
              />
            ) : null
          )
        )}
      </svg>
    </div>
  );
}
