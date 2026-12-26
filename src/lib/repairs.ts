import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react-native";
import { Bug, CircleHelp, Droplets, Hammer, Lock, PaintRoller, Refrigerator, Zap } from "lucide-react-native";
import {
  OPEN_TICKET_STATUSES,
  type ExpenseDTO,
  type expenseReviewSchema,
  type ExpenseStatus,
  type LeaseCreditDTO,
  type TicketCategory,
  type TicketDTO,
  type TicketStatus,
  type TicketUrgency,
  type VendorDTO,
} from "@/contracts";
import type { z } from "zod";
import type { Tone } from "@/components/pill";
import { api } from "./api";
import { useOwnerQuery } from "./queries";
import { pickImages, putBytes, readImage, type PickedFile, type PresignedUpload } from "./upload";

type Items<T> = { items: T[] };
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const OPEN = new Set<string>(OPEN_TICKET_STATUSES);
/** Tickets where the owner still has work to do. FIXED waits on the tenant, so it sits with the closed ones. */
export const isOpenTicket = (t: Pick<TicketDTO, "status">) => OPEN.has(t.status);

export const CATEGORY_UI: Record<TicketCategory, { label: string; icon: LucideIcon; tone: Tone }> = {
  PLUMBING: { label: "Plumbing", icon: Droplets, tone: "info" },
  ELECTRICAL: { label: "Electrical", icon: Zap, tone: "warn" },
  APPLIANCE: { label: "Appliance", icon: Refrigerator, tone: "warn" },
  CARPENTRY: { label: "Carpentry", icon: Hammer, tone: "accent" },
  PAINTING: { label: "Painting", icon: PaintRoller, tone: "accent" },
  PEST: { label: "Pest control", icon: Bug, tone: "good" },
  SECURITY: { label: "Locks", icon: Lock, tone: "bad" },
  OTHER: { label: "Other", icon: CircleHelp, tone: "muted" },
};

export const STATUS_UI: Record<TicketStatus, { label: string; tone: Tone }> = {
  OPEN: { label: "New", tone: "bad" },
  ACKNOWLEDGED: { label: "Acknowledged", tone: "info" },
  SCHEDULED: { label: "Visit booked", tone: "info" },
  FIXED: { label: "Waiting for tenant", tone: "good" },
  CONFIRMED: { label: "Closed", tone: "muted" },
  REOPENED: { label: "Reopened", tone: "bad" },
  CANCELLED: { label: "Cancelled", tone: "muted" },
};

export const EXPENSE_UI: Record<ExpenseStatus, { label: string; tone: Tone }> = {
  PENDING: { label: "To review", tone: "warn" },
  APPROVED: { label: "Approved", tone: "good" },
  PARTLY_APPROVED: { label: "Partly approved", tone: "info" },
  DISPUTED: { label: "Disputed", tone: "bad" },
  REJECTED: { label: "Rejected", tone: "muted" },
  WITHDRAWN: { label: "Withdrawn", tone: "muted" },
};

export const urgencyTone = (u: TicketUrgency): Tone => (u === "URGENT" ? "warn" : u === "HIGH" ? "warn" : "accent");

/** Raised, Acknowledged, Visit, Fixed, Confirmed: how many steps are done. */
export function ticketStep(t: TicketDTO) {
  if (t.status === "CONFIRMED") return 5;
  if (t.status === "FIXED") return 4;
  if (t.status === "SCHEDULED") return 3;
  if (t.acknowledgedAt && t.status !== "REOPENED") return 2;
  return 1;
}

export const useTickets = () => useOwnerQuery<Items<TicketDTO>>(["tickets", "all"], "/tickets");
export const useTicket = (id?: string) => useOwnerQuery<TicketDTO>(["ticket", id], `/tickets/${id}`, { enabled: !!id });
export const useExpenses = () => useOwnerQuery<Items<ExpenseDTO>>(["expenses", "all"], "/expenses");
export const useExpense = (id?: string) => useOwnerQuery<ExpenseDTO>(["expense", id], `/expenses/${id}`, { enabled: !!id });
export const useLeaseCredit = (leaseId?: string) => useOwnerQuery<LeaseCreditDTO>(["credit", leaseId], `/leases/${leaseId}/credit`, { enabled: !!leaseId });
export const useVendors = () => useOwnerQuery<Items<VendorDTO>>(["vendors"], "/vendors", { staleTime: 300_000 });

function useRefresh() {
  const qc = useQueryClient();
  return (t?: TicketDTO | null) => {
    if (t) qc.setQueryData(["ticket", t.id, t.owner.id], t);
    qc.invalidateQueries({ queryKey: ["tickets"] });
    qc.invalidateQueries({ queryKey: ["ticket"] });
  };
}

async function uploadTicketPhotos(ticketId: string, files: PickedFile[]) {
  let latest: TicketDTO | null = null;
  for (const f of files) {
    const { bytes, contentType } = await readImage(f, MAX_PHOTO_BYTES);
    const r = await api<{ photoId: string; upload: PresignedUpload }>(`/tickets/${ticketId}/photos/upload-url`, { method: "POST", json: { contentType, sizeBytes: bytes.length } });
    await putBytes(r.upload, bytes);
    latest = await api<TicketDTO>(`/tickets/${ticketId}/photos/${r.photoId}/confirm`, { method: "POST" });
  }
  return latest;
}

export function useAddPhotos(ticket?: TicketDTO) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async () => {
      if (!ticket) return null;
      const files = await pickImages(Math.max(1, 6 - ticket.photos.length));
      return uploadTicketPhotos(ticket.id, files);
    },
    onSuccess: refresh,
  });
}

export function useComment(ticketId: string, onDone: () => void) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: string) => api<TicketDTO>(`/tickets/${ticketId}/comments`, { method: "POST", json: { body } }),
    onSuccess: (t) => {
      refresh(t);
      onDone();
    },
  });
}

type OwnerStep = { action: "acknowledge" } | { action: "schedule"; scheduledAt: string; vendorId: string | null } | { action: "fixed"; note: string };

/** Owner steps: acknowledge, book (or move) a visit, mark fixed. */
export function useTicketStep(ticketId: string) {
  const refresh = useRefresh();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ action, ...body }: OwnerStep) => api<TicketDTO>(`/tickets/${ticketId}/${action}`, { method: "POST", json: body }),
    onSuccess: (t) => {
      refresh(t);
      qc.invalidateQueries({ queryKey: ["vendors"] });
    },
  });
}

export function useReviewExpense(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: z.input<typeof expenseReviewSchema>) => api<ExpenseDTO>(`/expenses/${id}/review`, { method: "POST", json: input }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["expense"] });
      qc.invalidateQueries({ queryKey: ["credit"] });
    },
  });
}

/** "Reply by 10 am tomorrow" / "Fix by 29 Dec · 3 days left", and how far along the clock is (0 to 1). */
export function ticketClock(t: TicketDTO, now = Date.now()) {
  const acked = !!t.acknowledgedAt && t.status !== "OPEN";
  const due = new Date(acked ? t.resolveDueAt : t.ackDueAt);
  const start = new Date(acked && t.acknowledgedAt ? t.acknowledgedAt : t.createdAt).getTime();
  const left = due.getTime() - now;
  const pct = Math.min(1, Math.max(0.04, (now - start) / Math.max(1, due.getTime() - start)));
  const late = left < 0;
  if (!acked) {
    const hours = Math.round(left / 3_600_000);
    const time = due.toLocaleTimeString("en-IN", { hour: "numeric", minute: due.getMinutes() ? "2-digit" : undefined, hour12: true });
    const day = sameDay(due, new Date(now)) ? "today" : sameDay(due, new Date(now + 86_400_000)) ? "tomorrow" : due.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    return { pct, late, text: late ? `Reply was due ${day === "today" ? `at ${time}` : day}` : hours < 1 ? "Reply within the hour" : `Reply by ${time} ${day}` };
  }
  const days = Math.ceil(left / 86_400_000);
  const date = due.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return { pct, late, text: late ? `Fix was due ${date}` : `Fix by ${date} · ${days <= 1 ? "1 day left" : `${days} days left`}` };
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
