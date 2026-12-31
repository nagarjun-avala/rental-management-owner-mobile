import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { OwnerExpenseDTO, OwnerExpenseInput, OwnerExpenseListDTO, OwnerExpenseUpdate, OwnerProfitReportDTO } from "@/contracts";
import { api } from "./api";
import { useOwnerQuery } from "./queries";
import { incomeQuery } from "./rent";

/** Owner expenses (property tax, society fees...) for a financial year, newest first. */
export const useOwnerExpenses = (fy: number, propertyId: string) =>
  useOwnerQuery<OwnerExpenseListDTO>(["owner-expenses", fy, propertyId], `/owner-expenses?${incomeQuery(fy, propertyId)}`);

/** Income against expenses per home and month for a financial year. */
export const useProfitReport = (fy: number, propertyId: string) =>
  useOwnerQuery<OwnerProfitReportDTO>(["profit-report", fy, propertyId], `/reports/profit?${incomeQuery(fy, propertyId)}`);

function useRefresh() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["owner-expenses"] });
    qc.invalidateQueries({ queryKey: ["profit-report"] });
  };
}

export function useSaveExpense(onDone: () => void) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: OwnerExpenseInput | OwnerExpenseUpdate }) =>
      id ? api<OwnerExpenseDTO>(`/owner-expenses/${id}`, { method: "PATCH", json: body }) : api<OwnerExpenseDTO>("/owner-expenses", { method: "POST", json: body }),
    onSuccess: () => {
      refresh();
      onDone();
    },
  });
}

export function useDeleteExpense(onDone: () => void) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/owner-expenses/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      refresh();
      onDone();
    },
  });
}
