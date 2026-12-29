import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Href } from "expo-router";
import type { EnquiryDTO, ExpenseDTO, InvoiceListDTO, LeaseDTO, ListingDTO, MaintenanceSummaryDTO, NotificationListDTO, OwnerRentSummaryDTO, PropertyDTO, ScoreDTO } from "@/contracts";
import { api } from "./api";
import { currentFirst } from "./leases";
import { useSession } from "./session";

type Items<T> = { items: T[] };
export type OwnerListing = ListingDTO & { enquiryCount: number };

/** Every query waits for a signed-in user and keys on their id, so a new sign-in never sees the last owner's data. */
function useUserId() {
  return useSession((s) => s.user?.id);
}

export function useOwnerQuery<T>(key: unknown[], path: string, extra: { refetchInterval?: number; staleTime?: number; enabled?: boolean; select?: (d: T) => T } = {}) {
  const userId = useUserId();
  const { enabled = true, ...rest } = extra;
  return useQuery({ queryKey: [...key, userId], queryFn: () => api<T>(path), enabled: !!userId && enabled, ...rest });
}

export const useProperties = () => useOwnerQuery<Items<PropertyDTO>>(["properties"], "/properties");
export const useMyListings = () => useOwnerQuery<Items<OwnerListing>>(["listings", "all"], "/listings/mine");
export const useLeases = () => useOwnerQuery<Items<LeaseDTO>>(["leases"], "/leases", { select: currentFirst });
export const useReceivedEnquiries = () => useOwnerQuery<Items<EnquiryDTO>>(["enquiries", "all"], "/enquiries/received");
export const useRentSummary = () => useOwnerQuery<OwnerRentSummaryDTO>(["invoices", "summary"], "/invoices/summary");
export const useOpenInvoices = () => useOwnerQuery<InvoiceListDTO>(["invoices", "OPEN"], "/invoices?filter=OPEN&pageSize=100");
export const useMaintenanceSummary = () => useOwnerQuery<MaintenanceSummaryDTO>(["tickets", "summary"], "/tickets/summary");
export const usePendingExpenses = () => useOwnerQuery<Items<ExpenseDTO>>(["expenses", "PENDING"], "/expenses?status=PENDING");
export const useMyScore = () => useOwnerQuery<ScoreDTO>(["score", "me"], "/scores/me", { staleTime: 60_000 });
export const useNotifications = () => useOwnerQuery<NotificationListDTO>(["notifications"], "/notifications", { refetchInterval: 60_000 });

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { ids?: string[]; all?: boolean }) => api("/notifications/read", { method: "POST", json: body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

/** Homes with their open lease: how many there are and how many are let. */
export function usePortfolioCounts() {
  const props = useProperties();
  const leases = useLeases();
  const homes = props.data?.items.length ?? 0;
  const let_ = new Set((leases.data?.items ?? []).filter((l) => l.status === "ACTIVE" || l.status === "NOTICE").map((l) => l.propertyId)).size;
  return { homes, let: let_, isLoading: props.isLoading || leases.isLoading };
}

/**
 * Maps an owner web-app link from a notification to a screen in this app.
 * Links without a screen of their own open the matching tab.
 */
export function noticeHref(link: string | null): Href | null {
  if (!link) return null;
  const path = link.split(/[?#]/)[0];
  const chat = path.match(/^\/messages\/([^/]+)$/);
  if (chat) return `/messages/${chat[1]}`;
  if (path.startsWith("/messages")) return "/messages";
  const bill = link.match(/[?&]bill=([^&#]+)/);
  if (path.startsWith("/maintenance") && bill) return `/bill/${bill[1]}`;
  const ticket = path.match(/^\/maintenance\/([^/]+)$/);
  if (ticket) return `/repair/${ticket[1]}`;
  if (path.startsWith("/maintenance") || path.startsWith("/disputes")) return "/repairs";
  if (path.startsWith("/rent") || path.startsWith("/payments")) return "/rent";
  const listing = path.match(/^\/listings\/([^/]+)$/);
  if (listing && listing[1] !== "new") return `/enquiries/${listing[1]}`;
  if (path.startsWith("/properties") || path.startsWith("/listings") || path.startsWith("/leases") || path.startsWith("/tenants")) return "/homes";
  if (path.startsWith("/verification")) return "/verification";
  if (path.startsWith("/reviews")) return "/reviews";
  if (path.startsWith("/hometrust") || path.startsWith("/score")) return "/hometrust";
  if (path.startsWith("/dashboard")) return "/";
  return null;
}
