/**
 * Parse a non-negative SAR/USD-style decimal amount into integer minor units.
 * Accepts numeric values or database decimal strings. Extra fractional zeroes
 * are tolerated, but non-zero precision beyond two decimal places is rejected.
 */
export function parseNonNegativeMoneyToMinorUnits(value) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "number" && !Number.isFinite(value)) return null;
  const text = String(value).trim();
  const match = /^(\d{1,10})(?:\.(\d{1,2})(?:0*)?)?$/.exec(text);
  if (!match) return null;

  const whole = Number(match[1]);
  if (!Number.isSafeInteger(whole) || whole > 1_000_000_000) return null;
  const fraction = Number((match[2] ?? "").padEnd(2, "0"));
  const minorUnits = whole * 100 + fraction;
  return Number.isSafeInteger(minorUnits) && minorUnits <= 100_000_000_000
    ? minorUnits
    : null;
}

export function formatMinorUnits(minorUnits) {
  if (!Number.isSafeInteger(minorUnits) || minorUnits < 0) {
    throw new RangeError("Minor units must be a non-negative safe integer.");
  }
  const whole = Math.floor(minorUnits / 100);
  const fraction = String(minorUnits % 100).padStart(2, "0");
  return `${whole}.${fraction}`;
}
