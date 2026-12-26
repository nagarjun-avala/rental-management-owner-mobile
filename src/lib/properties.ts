import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { InvoiceDTO, LeaseDTO, PropertyCapDTO, PropertyDTO, PropertyInput } from "@/contracts";
import { api } from "./api";
import { useLeases, useMyListings, useOpenInvoices, useProperties, type OwnerListing } from "./queries";
import { useSession } from "./session";
import { putBytes, readImage, type PickedFile, type PresignedUpload } from "./upload";

const PHOTO_MAX = 10 * 1024 * 1024;
export const MAX_PHOTOS = 20;

export type PropertyStatus = { label: string; tone: "good" | "warn" | "bad" | "info" | "accent" | "muted" };

/** One property with its open lease, its live listing and its unpaid invoices: what the Homes cards and the detail screen show. */
export type PortfolioRow = { property: PropertyDTO; lease?: LeaseDTO; listing?: OwnerListing; invoices: InvoiceDTO[]; status: PropertyStatus };

export function usePortfolio() {
  const props = useProperties();
  const listings = useMyListings();
  const leases = useLeases();
  const open = useOpenInvoices();
  const rows: PortfolioRow[] = (props.data?.items ?? []).map((p) => {
    const lease = leases.data?.items.find((l) => l.propertyId === p.id && ["ACTIVE", "NOTICE", "PENDING_TENANT"].includes(l.status));
    const ls = (listings.data?.items ?? []).filter((l) => l.property.id === p.id);
    const listing = ls.find((l) => l.status === "ACTIVE") ?? ls.find((l) => l.status === "PAUSED") ?? ls.find((l) => l.status === "DRAFT");
    const invoices = lease ? (open.data?.items ?? []).filter((i) => i.leaseId === lease.id) : [];
    return { property: p, lease, listing, invoices, status: statusFor(lease, listing, invoices) };
  });
  return { rows, listings, isLoading: props.isLoading || listings.isLoading || leases.isLoading, error: props.error ?? listings.error ?? leases.error, refetch: () => Promise.all([props.refetch(), listings.refetch(), leases.refetch(), open.refetch()]) };
}

function statusFor(lease: LeaseDTO | undefined, listing: OwnerListing | undefined, invoices: InvoiceDTO[]): PropertyStatus {
  if (lease?.status === "PENDING_TENANT") return { label: "Lease sent", tone: "info" };
  if (lease?.status === "NOTICE" && lease.moveOutDate) {
    const d = new Date(lease.moveOutDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    return { label: `Moving ${d}`, tone: "accent" };
  }
  if (lease) {
    if (invoices.some((i) => i.pendingPaise > 0)) return { label: "To confirm", tone: "warn" };
    if (invoices.some((i) => i.displayStatus === "OVERDUE")) return { label: "Overdue", tone: "bad" };
    if (invoices.length) return { label: "Rent due", tone: "muted" };
    return { label: "Paid", tone: "good" };
  }
  if (listing?.status === "ACTIVE") return listing.enquiryCount ? { label: `${listing.enquiryCount} ${listing.enquiryCount === 1 ? "enquiry" : "enquiries"}`, tone: "info" } : { label: "Listed", tone: "info" };
  if (listing?.status === "DRAFT") return { label: "Draft listing", tone: "muted" };
  if (listing?.status === "PAUSED") return { label: "Listing paused", tone: "muted" };
  return { label: "Vacant", tone: "muted" };
}

export function useProperty(id?: string) {
  const userId = useSession((s) => s.user?.id);
  return useQuery({ queryKey: ["property", id, userId], queryFn: () => api<PropertyDTO>(`/properties/${id}`), enabled: !!id && !!userId });
}

export function useSaveProperty() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: PropertyInput }) =>
      id ? api<PropertyDTO>(`/properties/${id}`, { method: "PATCH", json: input }) : api<PropertyDTO>("/properties", { method: "POST", json: input }),
    onSuccess: (p) => {
      qc.setQueryData(["property", p.id, p.ownerId], p);
      qc.invalidateQueries({ queryKey: ["properties"] });
      qc.invalidateQueries({ queryKey: ["listings"] });
    },
  });
}

/** Uploads photos one by one (ask for a URL, PUT the bytes, confirm). Returns the property after the last one. */
export function useUploadPhotos(propertyId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (files: PickedFile[]) => {
      let last: PropertyDTO | undefined;
      for (const file of files) {
        const { bytes, contentType } = await readImage(file, PHOTO_MAX);
        const r = await api<{ photoId: string; upload: PresignedUpload }>(`/properties/${propertyId}/photos/upload-url`, { method: "POST", json: { contentType, sizeBytes: bytes.length } });
        await putBytes(r.upload, bytes);
        last = await api<PropertyDTO>(`/properties/${propertyId}/photos/${r.photoId}/confirm`, { method: "POST" });
        qc.setQueryData(["property", propertyId, last.ownerId], last);
      }
      return last;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["property", propertyId] });
      qc.invalidateQueries({ queryKey: ["properties"] });
    },
  });
}

export function useDeletePhoto(propertyId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (photoId: string) => api(`/properties/${propertyId}/photos/${photoId}`, { method: "DELETE" }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["property", propertyId] });
      qc.invalidateQueries({ queryKey: ["properties"] });
    },
  });
}

export function useRepairCap(propertyId: string) {
  const userId = useSession((s) => s.user?.id);
  return useQuery({ queryKey: ["repair-cap", propertyId, userId], queryFn: () => api<PropertyCapDTO>(`/properties/${propertyId}/repair-credit-cap`), enabled: !!userId });
}

export function useSetRepairCap(propertyId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (bps: number | null) => api<PropertyCapDTO>(`/properties/${propertyId}/repair-credit-cap`, { method: "PUT", json: { repairCreditCapBps: bps } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["repair-cap", propertyId] });
      qc.invalidateQueries({ queryKey: ["leases"] });
    },
  });
}
