import { useMutation, useQueryClient } from "@tanstack/react-query";
import { fyOf, type InvoiceDTO, type InvoiceFilter, type InvoiceListDTO, type OwnerIncomeReportDTO, type PaymentDTO, type RentUpiDTO } from "@/contracts";
import { api } from "./api";
import { useOwnerQuery } from "./queries";

/** The Rent tab's list. "OPEN" is what the design calls Unpaid. */
export const useInvoices = (filter: InvoiceFilter) => useOwnerQuery<InvoiceListDTO>(["invoices", "list", filter], `/invoices?filter=${filter}&pageSize=100`);
export const useInvoice = (id?: string) => useOwnerQuery<InvoiceDTO>(["invoices", "one", id], `/invoices/${id}`, { enabled: !!id });
export const useRentUpi = () => useOwnerQuery<RentUpiDTO>(["payout", "upi"], "/payout-account/upi", { staleTime: 300_000 });
/** Short-lived (5 minute) link to the tenant's proof file. */
export const usePaymentProof = (id: string, enabled: boolean) =>
  useOwnerQuery<{ url: string; contentType: string | null }>(["payments", "proof", id], `/payments/${id}/proof`, { enabled, staleTime: 240_000 });

/** Tenant-reported payments that wait for the owner, newest first. */
export function pendingPayments(invoices: InvoiceDTO[]) {
  return invoices
    .flatMap((invoice) => invoice.payments.filter((p) => p.status === "PENDING_CONFIRMATION").map((payment) => ({ invoice, payment })))
    .sort((a, b) => (b.payment.paidAt ?? b.payment.createdAt).localeCompare(a.payment.paidAt ?? a.payment.createdAt));
}

export type PendingPayment = { invoice: InvoiceDTO; payment: PaymentDTO };

/** Confirm ("It's in my bank") or reject ("Not received") a tenant-reported payment. Both answer with the updated invoice. */
export function usePaymentDecision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: "confirm" | "reject"; reason?: string }) =>
      api<InvoiceDTO>(`/payments/${id}/${action}`, { method: "POST", json: action === "reject" ? { reason } : {} }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export const methodLabel = (m: string | null) => ({ UPI: "UPI", BANK_TRANSFER: "bank transfer", CASH: "cash", CHEQUE: "cheque" })[m ?? ""] ?? "another way";

/** "4021 8830 7781": UTRs are easier to compare with a bank app in groups of four. */
export const groupRef = (r: string) => (/^\d{8,}$/.test(r) ? r.replace(/(\d{4})(?=\d)/g, "$1 ") : r);

/** Every invoice of one lease (the tenant's rent months on Tenants). */
export const useLeaseInvoices = (leaseId?: string) =>
  useOwnerQuery<InvoiceListDTO>(["invoices", "lease", leaseId], `/invoices?filter=ALL&leaseId=${leaseId}&pageSize=100`, { enabled: !!leaseId });

/** Today's financial year in India (FY 2026 = Apr 2026 to Mar 2027), by Indian time. */
export const currentFy = () => fyOf(new Date(Date.now() + 330 * 60_000));

/** Income statement per property for a financial year. */
export const useIncomeReport = (fy: number, propertyId: string, enabled = true) =>
  useOwnerQuery<OwnerIncomeReportDTO>(["income-report", fy, propertyId], `/reports/income?${incomeQuery(fy, propertyId)}`, { enabled });

export const incomeQuery = (fy: number, propertyId: string) => new URLSearchParams({ fy: String(fy), ...(propertyId ? { propertyId } : {}) }).toString();
