/**
 * Utility formatting & Indonesian accounting helpers for invoices and cashier receipts.
 */

export function formatRupiah(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Math.round(Number(amount) || 0));
}

export function formatRupiahPlain(amount) {
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0,
  }).format(Math.round(Number(amount) || 0));
}

const ONES = [
  "",
  "Satu",
  "Dua",
  "Tiga",
  "Empat",
  "Lima",
  "Enam",
  "Tujuh",
  "Delapan",
  "Sembilan",
  "Sepuluh",
  "Sebelas",
];

function numberToWordsID(n) {
  if (n < 12) return ONES[n];
  if (n < 20) return `${numberToWordsID(n - 10)} Belas`;
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const rest = n % 10;
    return `${ONES[tens]} Puluh${rest ? ` ${numberToWordsID(rest)}` : ""}`;
  }
  if (n < 200) {
    const rest = n - 100;
    return `Seratus${rest ? ` ${numberToWordsID(rest)}` : ""}`;
  }
  if (n < 1000) {
    const hundreds = Math.floor(n / 100);
    const rest = n % 100;
    return `${ONES[hundreds]} Ratus${rest ? ` ${numberToWordsID(rest)}` : ""}`;
  }
  if (n < 2000) {
    const rest = n - 1000;
    return `Seribu${rest ? ` ${numberToWordsID(rest)}` : ""}`;
  }
  if (n < 1_000_000) {
    const thousands = Math.floor(n / 1000);
    const rest = n % 1000;
    return `${numberToWordsID(thousands)} Ribu${rest ? ` ${numberToWordsID(rest)}` : ""}`;
  }
  if (n < 1_000_000_000) {
    const millions = Math.floor(n / 1_000_000);
    const rest = n % 1_000_000;
    return `${numberToWordsID(millions)} Juta${rest ? ` ${numberToWordsID(rest)}` : ""}`;
  }
  if (n < 1_000_000_000_000) {
    const billions = Math.floor(n / 1_000_000_000);
    const rest = n % 1_000_000_000;
    return `${numberToWordsID(billions)} Miliar${rest ? ` ${numberToWordsID(rest)}` : ""}`;
  }
  const trillions = Math.floor(n / 1_000_000_000_000);
  const rest = n % 1_000_000_000_000;
  return `${numberToWordsID(trillions)} Triliun${rest ? ` ${numberToWordsID(rest)}` : ""}`;
}

export function terbilangRupiah(amount) {
  const num = Math.round(Math.abs(Number(amount) || 0));
  if (num === 0) return "Nol Rupiah";
  return `${numberToWordsID(num)} Rupiah`;
}

export function formatDateWIB(value, withTime = false) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  const formatted = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: withTime ? "short" : "long",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
  }).format(date);

  return withTime ? `${formatted} WIB` : formatted;
}

export function formatDateShortWIB(value, withTime = false) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  const formatted = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
  }).format(date);

  return withTime ? `${formatted} WIB` : formatted;
}

export function formatSessionDate(dateStr) {
  if (!dateStr) return "-";
  const parts = String(dateStr).split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return formatDateWIB(dateStr);
  }
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0));
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatTimeRange(startTime, endTime) {
  if (!startTime || !endTime) return "-";
  return `${String(startTime).slice(0, 5)} - ${String(endTime).slice(0, 5)} WIB`;
}

export function getPackageCode(slug, name) {
  const source = String(slug || name || "PKT").trim();
  const initials = source
    .split(/[-\s_]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase())
    .slice(0, 4)
    .join("");
  return `PKT-${initials || "STD"}`;
}

/**
 * Generates deterministic visual barcode bars from an invoice code (pure SSR-safe).
 */
export function generateBarcodeBars(code = "ILUXY") {
  const str = String(code || "ILUXY").toUpperCase();
  const pattern = [2, 1, 1, 2]; // start guard
  for (let i = 0; i < str.length; i++) {
    const val = str.charCodeAt(i);
    pattern.push(1 + (val % 3));
    pattern.push(1 + ((val >> 2) % 2));
    pattern.push(1 + ((val >> 3) % 3));
    pattern.push(1);
  }
  pattern.push(2, 1, 2); // end guard

  const bars = [];
  let x = 0;
  for (let i = 0; i < pattern.length; i++) {
    const width = pattern[i];
    if (i % 2 === 0) {
      bars.push({ x, width });
    }
    x += width;
  }

  return { bars, totalWidth: x };
}
