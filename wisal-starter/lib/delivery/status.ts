import type { DeliveryStatus } from "./types";

const TRANSITIONS: Record<DeliveryStatus, readonly DeliveryStatus[]> = {
  not_requested: ["quoted", "dispatch_pending", "cancelled", "needs_manual_review"],
  quoted: ["dispatch_pending", "cancelled", "needs_manual_review"],
  dispatch_pending: ["accepted", "rejected", "failed", "cancelled", "needs_manual_review"],
  accepted: ["courier_assigned", "picked_up", "cancelled", "failed", "needs_manual_review"],
  courier_assigned: ["picked_up", "cancelled", "failed", "needs_manual_review"],
  picked_up: ["in_transit", "delivered", "failed", "needs_manual_review"],
  in_transit: ["delivered", "failed", "needs_manual_review"],
  delivered: [],
  rejected: ["dispatch_pending", "cancelled", "needs_manual_review"],
  cancelled: [],
  failed: ["dispatch_pending", "needs_manual_review"],
  needs_manual_review: ["dispatch_pending", "accepted", "courier_assigned", "picked_up", "in_transit", "delivered", "cancelled", "failed"],
};

export function canTransitionDelivery(
  current: DeliveryStatus,
  next: DeliveryStatus,
): boolean {
  return current === next || TRANSITIONS[current].includes(next);
}

export function assertDeliveryTransition(
  current: DeliveryStatus,
  next: DeliveryStatus,
): void {
  if (!canTransitionDelivery(current, next)) {
    throw new Error(`Invalid delivery transition: ${current} -> ${next}`);
  }
}

const PROVIDER_STATUS_MAP: Record<string, DeliveryStatus> = {
  pending: "dispatch_pending",
  created: "dispatch_pending",
  accepted: "accepted",
  assigned: "courier_assigned",
  driver_assigned: "courier_assigned",
  picked_up: "picked_up",
  collected: "picked_up",
  in_transit: "in_transit",
  on_the_way: "in_transit",
  delivered: "delivered",
  completed: "delivered",
  rejected: "rejected",
  declined: "rejected",
  cancelled: "cancelled",
  canceled: "cancelled",
  failed: "failed",
};

/** Unknown external states fail closed into manual review; raw provider state should also be persisted. */
export function normalizeProviderStatus(value: string): DeliveryStatus {
  const key = value.trim().toLowerCase().replace(/[ -]+/g, "_");
  return PROVIDER_STATUS_MAP[key] ?? "needs_manual_review";
}
