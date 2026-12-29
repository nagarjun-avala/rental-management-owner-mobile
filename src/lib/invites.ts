import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Share } from "react-native";
import type { InviteDTO, inviteInputSchema } from "@/contracts";
import type { z } from "zod";
import { api } from "./api";
import { useOwnerQuery } from "./queries";

export type InviteBody = z.input<typeof inviteInputSchema>;

export const useInvites = () => useOwnerQuery<{ items: InviteDTO[] }>(["invites"], "/invites");

export function useCreateInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: InviteBody) => api<InviteDTO>("/invites", { method: "POST", json: body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["invites"] }),
  });
}

export function useCancelInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<InviteDTO>(`/invites/${id}/cancel`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["invites"] }),
  });
}

/** Opens the phone's share sheet (WhatsApp, SMS…) with the sign-up link. */
export function shareInvite(i: InviteDTO) {
  if (!i.url) return;
  return Share.share({ message: `${i.name ? `Hi ${i.name}, ` : ""}here is the lease for ${i.propertyTitle} on HomeLedger. Create your tenant account to see it: ${i.url}` }).catch(() => undefined);
}
