import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import type { z } from "zod";
import type { ApplicantScoreDTO, EnquiryDTO, EnquiryStatus, LeaseDTO, leaseInputSchema, ListingDTO, listingInputSchema as listingInputSchemaT, listingUpdateSchema } from "@/contracts";
import { api } from "./api";
import { useReceivedEnquiries } from "./queries";
import { useSession } from "./session";

export type LeaseBody = z.input<typeof leaseInputSchema>;

function useUserId() {
  return useSession((s) => s.user?.id);
}

export function useListing(id?: string) {
  const userId = useUserId();
  return useQuery({ queryKey: ["listing", id, userId], queryFn: () => api<ListingDTO>(`/listings/${id}`), enabled: !!id && !!userId });
}

export function useListingEnquiries(id?: string) {
  const userId = useUserId();
  return useQuery({ queryKey: ["enquiries", id, userId], queryFn: () => api<{ items: EnquiryDTO[] }>(`/listings/${id}/enquiries`), enabled: !!id && !!userId });
}

/** One enquiry, from the owner's received list (there is no single-enquiry endpoint). */
export function useEnquiry(id?: string) {
  const q = useReceivedEnquiries();
  return { ...q, enquiry: q.data?.items.find((e) => e.id === id) };
}

/** The applicant's score and breakdown, only while they share it for this enquiry. */
export function useApplicantScore(enquiryId: string | undefined, shared: boolean) {
  const userId = useUserId();
  return useQuery({
    queryKey: ["applicant-score", enquiryId, userId],
    queryFn: () => api<ApplicantScoreDTO>(`/enquiries/${enquiryId}/applicant-score`),
    enabled: !!enquiryId && shared && !!userId,
    retry: false,
  });
}

/** The current tenant's score during an active lease. */
export function useTenantScore(leaseId: string | undefined, active: boolean) {
  const userId = useUserId();
  return useQuery({
    queryKey: ["tenant-score", leaseId, userId],
    queryFn: () => api<ApplicantScoreDTO>(`/leases/${leaseId}/tenant-score`),
    enabled: !!leaseId && active && !!userId,
    retry: false,
    staleTime: 5 * 60_000,
  });
}

export function useSetEnquiryStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: EnquiryStatus }) => api<EnquiryDTO>(`/enquiries/${id}`, { method: "PATCH", json: { status } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["enquiries"] });
      qc.invalidateQueries({ queryKey: ["listings"] });
    },
  });
}

/** Creates a listing (as a draft) or saves changes, then publishes it when asked. */
export function useSaveListing() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, create, update, publish }: { id?: string; create?: z.input<typeof listingInputSchemaT>; update?: z.input<typeof listingUpdateSchema>; publish: boolean }) => {
      let l = id ? await api<ListingDTO>(`/listings/${id}`, { method: "PATCH", json: update }) : await api<ListingDTO>("/listings", { method: "POST", json: create });
      if (publish && l.status !== "ACTIVE") l = await api<ListingDTO>(`/listings/${l.id}/status`, { method: "POST", json: { status: "ACTIVE" } });
      return l;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["listings"] });
      qc.invalidateQueries({ queryKey: ["listing"] });
    },
  });
}

export function useListingStatus(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (status: "ACTIVE" | "PAUSED" | "ARCHIVED") => api<ListingDTO>(`/listings/${id}/status`, { method: "POST", json: { status } }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["listings"] });
      qc.invalidateQueries({ queryKey: ["listing"] });
    },
  });
}

/** A lease starts as a draft; sending it hands it to the tenant to accept. Both happen here in one go. */
export function useSendLease(renewFrom?: string) {
  const qc = useQueryClient();
  // If sending fails after the draft was made, a retry updates that draft instead of making a second one.
  const draftId = useRef<string | null>(null);
  return useMutation({
    mutationFn: async (input: LeaseBody) => {
      if (draftId.current) {
        const { listingId: _l, tenantEmail: _t, enquiryId: _e, ...terms } = input;
        await api<LeaseDTO>(`/leases/${draftId.current}`, { method: "PATCH", json: terms });
      } else {
        // A renewal takes the same terms; the server knows the home and tenant from the earlier lease.
        const { listingId: _l, tenantEmail: _t, enquiryId: _e, ...terms } = input;
        draftId.current = (await api<LeaseDTO>(renewFrom ? `/leases/${renewFrom}/renew` : "/leases", { method: "POST", json: renewFrom ? terms : input })).id;
      }
      const sent = await api<LeaseDTO>(`/leases/${draftId.current}/send`, { method: "POST" });
      draftId.current = null;
      return sent;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["leases"] });
      qc.invalidateQueries({ queryKey: ["enquiries"] });
    },
  });
}
