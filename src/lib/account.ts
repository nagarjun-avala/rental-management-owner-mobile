import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { KycDocType, KycDocumentDTO, KycMeDTO, MyReviewsDTO, PayoutAccountDTO, RentUpiDTO, ReviewDTO, ReviewInput, ScoreEventDTO, ScoreHistoryDTO, VendorDTO } from "@/contracts";
import { api } from "./api";
import { useOwnerQuery } from "./queries";
import { putBytes, readBytes, sniffImageType, type PickedFile, type PresignedUpload } from "./upload";

const KYC_MAX = 10 * 1024 * 1024;

export const useScoreHistory = () => useOwnerQuery<ScoreHistoryDTO>(["score", "history"], "/scores/me/history", { staleTime: 60_000 });
export const useScoreEvents = () => useOwnerQuery<{ items: ScoreEventDTO[] }>(["score", "events"], "/scores/me/events?limit=20", { staleTime: 60_000 });
export const useKyc = () => useOwnerQuery<KycMeDTO>(["kyc"], "/kyc/me");
export const useMyReviews = () => useOwnerQuery<MyReviewsDTO>(["reviews", "me"], "/reviews/me");
export const usePayoutAccount = () => useOwnerQuery<{ account: PayoutAccountDTO | null; gateway: string }>(["payout", "account"], "/payout-account", { staleTime: 300_000 });

export function useSetRentUpi(onDone: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (upiId: string | null) => api<RentUpiDTO>("/payout-account/upi", { method: "PUT", json: { upiId } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payout"] });
      onDone();
    },
  });
}

export type VendorBody = { name: string; trade: string; phone?: string; notes?: string; archived?: boolean };

/** Adds a vendor, or saves changes (including archiving) when given an id. */
export function useSaveVendor(onDone: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<VendorBody> & { id?: string }) =>
      api<VendorDTO>(id ? `/vendors/${id}` : "/vendors", { method: id ? "PATCH" : "POST", json: body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vendors"] });
      onDone();
    },
  });
}

export type KycUpload = { type: KycDocType; file: PickedFile; pan?: string; propertyId?: string };

/** Uploads a photo of a PAN card or ownership document and sends it for review. */
export function useUploadKyc(onDone: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, ...input }: KycUpload) => {
      const bytes = await readBytes(file.uri);
      const contentType = sniffImageType(bytes);
      if (!contentType) throw new Error("Attach a JPG, PNG or WebP photo of the document");
      if (bytes.length > KYC_MAX) throw new Error("The photo must be under 10 MB");
      const up = await api<{ key: string; upload: PresignedUpload }>("/kyc/documents/upload-url", { method: "POST", json: { type: input.type, contentType, sizeBytes: bytes.length } });
      await putBytes(up.upload, bytes, "The document");
      return api<KycDocumentDTO>("/kyc/documents", { method: "POST", json: { ...input, key: up.key } });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kyc"] });
      onDone();
    },
  });
}

export function useWithdrawKyc() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/kyc/documents/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["kyc"] }),
  });
}

export function useSubmitReview(onDone: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<ReviewInput> & Pick<ReviewInput, "kind" | "leaseId" | "rating">) => api<ReviewDTO>("/reviews", { method: "POST", json: body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reviews"] });
      onDone();
    },
  });
}

export function useReportReview(onDone: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api(`/reviews/${id}/report`, { method: "POST", json: { reason } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reviews"] });
      onDone();
    },
  });
}
