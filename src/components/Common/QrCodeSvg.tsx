import React, { useMemo } from 'react';
import { generateQrMatrix } from '../../utils/qrCode';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  className?: string;
}

export const QrCodeSvg: React.FC<QrCodeSvgProps> = ({ value, size = 148, className = '' }) => {
  const matrix = useMemo(() => generateQrMatrix(value), [value]);
  const quiet = 2;
  const total = matrix.size + quiet * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={`Código QR de verificação ${value}`}
      className={`bg-white ${className}`}
    >
      <rect width={total} height={total} fill="#FFFFFF" />
      {matrix.modules.map((row, r) =>
        row.map((dark, c) =>
          dark ? (
            <rect key={`${r}-${c}`} x={c + quiet} y={r + quiet} width={1} height={1} fill="#0F172A" />
          ) : null
        )
      )}
    </svg>
  );
};
