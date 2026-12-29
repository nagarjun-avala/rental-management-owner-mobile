import { label, type LeaseDTO, type LeaseStatus } from "@/contracts";
import type { Tone } from "@/components/pill";

export const LEASE_TONE: Record<LeaseStatus, Tone> = { DRAFT: "muted", PENDING_TENANT: "info", ACTIVE: "good", NOTICE: "warn", ENDED: "muted", CANCELLED: "muted" };
export const leaseStatusText = (l: Pick<LeaseDTO, "status">) => (l.status === "PENDING_TENANT" ? "Sent" : label(l.status));

/** Leases that count as a current tenant: running, on notice, or sent and waiting (not a renewal that hasn't started). */
export const CURRENT = new Set<LeaseStatus>(["ACTIVE", "NOTICE", "PENDING_TENANT"]);
