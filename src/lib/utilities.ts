import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { InvoiceDTO, UtilityChargeDTO, UtilityChargeInput, UtilityChargeListDTO } from "@/contracts";
import { api } from "./api";
import { useOwnerQuery } from "./queries";

/** Utility bills (electricity, water, society...) on one lease: waiting for the next invoice, or on an invoice. */
export const useUtilityBills = (leaseId?: string) => useOwnerQuery<UtilityChargeListDTO>(["utility-charges", leaseId], `/utility-charges?leaseId=${leaseId}`, { enabled: !!leaseId });

const todayISO = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
/** Open rent invoices not yet past their due date: the ones a bill can still go on. */
export const takesBills = (i: InvoiceDTO) => i.kind === "RENT" && (i.status === "ISSUED" || i.status === "PARTLY_PAID") && i.dueDate >= todayISO();

function useRefresh() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["utility-charges"] });
    qc.invalidateQueries({ queryKey: ["invoices"] });
  };
}

export function useAddBill(onDone: () => void) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: UtilityChargeInput) => api<UtilityChargeDTO>("/utility-charges", { method: "POST", json: body }),
    onSuccess: () => {
      refresh();
      onDone();
    },
  });
}

export function useRemoveBill() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (id: string) => api<void>(`/utility-charges/${id}`, { method: "DELETE" }), onSuccess: refresh });
}
