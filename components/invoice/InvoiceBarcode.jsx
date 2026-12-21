"use client";

import React from "react";
import { generateBarcodeBars } from "@/lib/invoice/format";

export default function InvoiceBarcode({ value, height = 34, className = "" }) {
  const { bars, totalWidth } = generateBarcodeBars(value);

  return (
    <div className={`inline-flex flex-col items-center gap-1 ${className}`}>
      <svg
        viewBox={`0 0 ${totalWidth} ${height}`}
        preserveAspectRatio="none"
        className="h-8 w-44 text-neutral-900"
        aria-label={`Kode referensi ${value}`}
        role="img"
      >
        {bars.map((bar, idx) => (
          <rect
            key={idx}
            x={bar.x}
            y={0}
            width={bar.width}
            height={height}
            fill="currentColor"
          />
        ))}
      </svg>
      <span className="font-mono text-[9px] font-semibold tracking-[0.18em] text-neutral-700">
        *{value}*
      </span>
    </div>
  );
}
