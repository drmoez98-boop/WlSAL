import { createHmac, timingSafeEqual } from "node:crypto";
type JsonRecord = Record<string, unknown>;
const isRecord = (value: unknown): value is JsonRecord => typeof value === "object" && value !== null && !Array.isArray(value);
const valueAt = (root: JsonRecord, path: string[]): unknown => {
  let value: unknown = root;
  for (const part of path) value = isRecord(value) ? value[part] : undefined;
  return value;
};
const asPaymobString = (value: unknown): string => {
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "string" || typeof value === "number") return String(value);
  throw new Error("Paymob HMAC payload is missing a required signed field");
};
const HMAC_PATHS = [
  ["amount_cents"], ["created_at"], ["currency"], ["error_occured"],
  ["has_parent_transaction"], ["id"], ["integration_id"], ["is_3d_secure"],
  ["is_auth"], ["is_capture"], ["is_refunded"], ["is_standalone_payment"],
  ["is_voided"], ["order", "id"], ["owner"], ["pending"],
  ["source_data", "pan"], ["source_data", "sub_type"], ["source_data", "type"], ["success"],
] as const;

/** Paymob transaction POST HMAC: SHA-512 over 20 ordered fields, no separators. */
export function verifyPaymobTransactionHmac(payload: unknown, received: string | null, secret: string): boolean {
  if (!isRecord(payload) || !isRecord(payload.obj) || !received || !secret) return false;
  try {
    const signed = HMAC_PATHS.map((path) => asPaymobString(valueAt(payload.obj as JsonRecord, [...path]))).join("");
    const expected = createHmac("sha512", secret).update(signed).digest();
    const supplied = Buffer.from(received, "hex");
    return supplied.length === expected.length && timingSafeEqual(expected, supplied);
  } catch { return false; }
}
